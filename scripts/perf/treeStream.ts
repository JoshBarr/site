// Replay settled, camera-only prefix streaming. All state is local to one
// run. Only the offline benchmark imports this file.
import assert from "node:assert/strict";
import { createArrivals } from "../../src/components/scene/arrivals";
import {
  type Claim,
  Demand,
  Layer,
} from "../../src/components/scene/world/residency";
import {
  bandEnd,
  TREE_BYTES,
  type TreeIndex,
} from "../../src/components/scene/trees/manifest";
import { treePages } from "../../src/components/scene/trees/pages";
import {
  createPredictor,
  type ViewSample,
} from "../../src/components/scene/world/prediction";
import { projectedTrees } from "../../src/components/scene/trees/ahead";

interface Room {
  cut?: boolean;
  /** Confirmed page slices granted spare slots during this selection. */
  borrowed?: number[];
  droppedPages?: string[];
  droppedTiles?: number[];
  paused?: boolean;
  installs?: { rank: number; demand: Demand; waited: number }[];
  inversion?: boolean;
  view: number;
  time?: number;
  prepare?: number;
  ms: number;
  bytes: number;
  others?: { rank: number; bytes: number; cost: number; claims: Claim[] }[];
  /** Legacy layer-first recordings only priced the whole frame. */
  otherCount?: number;
  otherBytes?: number;
  otherMs?: number;
  blocked: boolean;
}

interface Read {
  id: number;
  band: number;
  early?: boolean;
  installed?: boolean;
  promoted?: boolean;
  start: number;
  ready: number;
  install: number;
  ms: number;
  cost: number;
  bytes: number;
}

export interface Recording {
  samples: ViewSample[];
  stream: {
    ahead?: boolean;
    byLayer?: boolean;
    version: string;
    delay: number;
    cap: number;
    slots: number;
    full: number;
    most: number;
    initial: [string, number, number, number][];
    packed: string[];
    frames: Room[];
    views: number[][];
    jobs: Read[];
    final: number;
  };
}

interface Band {
  path: string;
  packed: boolean;
  bytes: number;
  upload: number;
  records: number;
  next: number;
}

function layout(index: TreeIndex) {
  const { ranges, bands } = treePages(index);
  const manifest = index.manifest;

  return index.tiles.map((tile) => {
    const removed = manifest.roadExclusions?.[tile.key] ?? [];
    const ends = [0, ...manifest.bands.map((r) => bandEnd(tile.count, r))];

    const counts = ends.map(
      (end) => end - removed.filter((i) => i < end).length
    );

    return manifest.bands.map((_, i): Band => {
      const page = i === 0 ? ranges.get(tile)?.page : undefined;
      const next = page ? bands : i + 1;
      const raw = (ends[next] - ends[i]) * TREE_BYTES;

      return {
        path: page?.path ?? index.url(tile, i),
        packed: !!page,
        bytes: page?.bytes ?? raw,
        // The arrival budget reserves room for a possible relocation.
        upload: counts[i] * TREE_BYTES + raw,
        records: counts[next],
        next,
      };
    });
  });
}

interface Entry {
  band: number;
  size: number;
  last: number;
}

interface Task {
  demand: Demand;
  id: number;
  part: Band;
  ready: number;
  priority: number;
  background: boolean;
  queued: boolean;
}

export type Policy =
  | "observed"
  | "current"
  | "fetch"
  | "warm"
  | "install"
  | "guarded"
  | "short"
  | "long";

const stagingLimit = 1024 * 1024;

export function replayStream(index: TreeIndex, trace: Recording) {
  const { stream: s, samples } = trace;
  assert.equal(s.version, index.manifest.version, "Survey version changed");
  assert.equal(samples.length, s.frames.length);
  assert.ok(
    samples.length > 1 &&
      samples.every((v, i) => !i || v.time > samples[i - 1].time),
    "Expected increasing sample times"
  );
  const tiles = layout(index);
  const byKey = new Map(index.tiles.map((tile, i) => [tile.key, i]));
  const predict = createPredictor();
  const project = projectedTrees(index, s.full, s.most);
  // Selection sees only this frame's forecast. Never use subsequent
  // camera poses to decide which pages to prepare.
  const forecasts = samples.map((sample) => predict(sample));
  const starts: Read[][] = samples.map(() => []);
  const installs: Read[][] = samples.map(() => []);
  const latency = new Map<string, number>();
  const costs = new Map<Band, number>();
  const known = new Set(s.packed);
  let cost = 0;

  for (const job of s.jobs) {
    const part = tiles[job.id][job.band];
    assert.ok(
      job.start < job.ready &&
        job.ready <= job.install &&
        job.install < samples.length,
      "Incomplete tree read"
    );
    assert.equal(part.upload, job.bytes, "Unexpected upload charge");
    starts[job.start].push(job);
    installs[job.install].push(job);
    cost += job.cost;
    costs.set(part, job.cost);

    if (!part.bytes || known.has(part.path)) continue;
    latency.set(part.path, job.ms);
    known.add(part.path);
  }

  const times = [...latency.values()].sort((a, b) => a - b);
  const typical = times[Math.floor(times.length / 2)] ?? s.delay;
  const charge = s.jobs.length ? cost / s.jobs.length : 0;

  function run(policy: Policy) {
    const measured = policy === "observed";
    assert.ok(
      measured || !s.ahead,
      "Use a camera-only recording for offline policy replay"
    );
    const resident = new Map<number, Entry>();
    const pending = new Map<number, Task>();
    const packed = new Map(s.packed.map((path) => [path, 0]));
    // Fetch-only trials keep at most 1 MiB of uninstalled fine files.
    const staged = new Map<string, number>();
    // Legacy traces were all captured with layer-first uploads.
    const byLayer = s.byLayer ?? true;
    const queue = createArrivals({ on: true, byLayer });
    queue.drain();

    let count = 0,
      stagedBytes = 0,
      requests = 0,
      bytes = 0,
      uploads = 0,
      reads = 0,
      evictions = 0,
      prepared = 0;

    let missing = 0,
      demand = 0,
      gaps = 0,
      waiting = 0,
      spent = 0;

    const timeline: number[] = [];
    // Bounds may be occluded. Count only the newly delivered records
    // requested both before and after installation as potential pop-in.
    let lateRecords = 0;

    function requested(i: number, id: number) {
      const view = s.views[s.frames[i].view];

      for (let k = 0; k < view.length; k += 3) {
        if (view[k] === id) return view[k + 1];
      }

      return 0;
    }

    for (const [key, band, last, size] of s.initial) {
      const id = byKey.get(key);
      assert.ok(
        id !== undefined && tiles[id][band - 1].records === size,
        "Wrong warm prefix"
      );
      resident.set(id, { band, size, last });
      count += size;
    }

    let frame = 0;

    function install(task: Task) {
      const { id, part } = task;
      const old = resident.get(id)?.size ?? 0;

      if (frame > 0) {
        const common = Math.min(
          requested(frame - 1, id),
          requested(frame, id),
          part.records
        );

        lateRecords += Math.max(0, common - old);
      }

      count += part.records - old;
      resident.set(id, { band: part.next, size: part.records, last: frame });
      pending.delete(id);
      uploads += part.upload;
      spent += costs.get(part) ?? charge;
    }

    function load(id: number, priority: number, background: boolean) {
      const band = resident.get(id)?.band ?? 0;
      const part = tiles[id][band];
      const now = samples[frame].time * 1000;
      let ready = packed.get(part.path);

      if (staged.delete(part.path)) {
        stagedBytes -= part.bytes;
        ready = now;
      }

      if (ready === undefined) {
        ready = now + (part.bytes ? (latency.get(part.path) ?? typical) : 0);
        bytes += part.bytes;

        if (part.bytes) requests++;

        if (background) prepared += part.bytes;

        if (part.packed) packed.set(part.path, ready);
      }

      reads++;

      const demand = background
        ? Demand.Preload
        : resident.get(id)?.size
          ? Demand.Detail
          : Demand.Coverage;

      pending.set(id, {
        id,
        part,
        demand,
        priority,
        background,
        ready,
        queued: false,
      });
    }

    function settle(room: Room) {
      for (const task of pending.values()) {
        if (task.queued || task.ready > samples[frame].time * 1000) continue;
        const { part } = task;

        if (task.background && policy === "fetch") {
          pending.delete(task.id);

          if (!part.packed) {
            while (stagedBytes + part.bytes > stagingLimit && staged.size) {
              const first = staged.keys().next().value!;
              stagedBytes -= staged.get(first)!;
              staged.delete(first);
            }

            staged.set(part.path, part.bytes);
            stagedBytes += part.bytes;
          }

          continue;
        }

        task.queued = true;
        queue.arrived({
          rank: Layer.Trees,
          claim: task,
          bytes: part.upload,
          apply: () => install(task),
        });
      }

      spent = 0;

      if (room.others) {
        // Hold non-tree readiness fixed while varying the tree policy.
        // Beyond a recorded installation, retain its last known claim.
        const ready = frame;

        for (const { rank, bytes, claims, cost } of room.others)
          queue.arrived({
            rank,
            bytes,
            get claim() {
              return claims[Math.min(frame - ready, claims.length - 1)];
            },
            apply: () => {
              spent += cost;
            },
          });
      } else if (room.blocked) return;
      else if (room.otherCount)
        queue.arrived({
          rank: Layer.Terrain,
          claim: { demand: Demand.Coverage, priority: 0 },
          bytes: room.otherBytes!,
          apply: () => {
            spent += room.otherMs!;
          },
        });
      queue.settle(room, () => spent);
    }

    function prepare() {
      // At most one speculative tile. Keep one more slot immediately
      // available for the current view. Normal requests always go first.
      if (pending.size >= s.slots - 1) return;

      // Also try leaving 20% of the target for future foreground demand.
      let reserved = count + (policy === "guarded" ? s.cap * 0.2 : 0);

      for (const task of pending.values()) {
        if (task.background) return;
        reserved += task.part.records - (resident.get(task.id)?.size ?? 0);
      }

      const [short, long] = forecasts[frame];

      const guess =
        policy === "long" || (policy !== "short" && short.source === "flight")
          ? long
          : short;

      if (guess.confidence < 0.15) return;

      let best = Infinity,
        pick = -1;

      for (const { tile, camera, distance } of project(guess, samples[frame])) {
        const id = byKey.get(tile.key)!;

        if (pending.has(id)) continue;
        const entry = resident.get(id);
        const band = entry?.band ?? 0;
        const part = tiles[id][band];

        if (!part || camera <= (entry?.size ?? 0)) continue;

        if (
          policy === "warm" &&
          (packed.get(part.path) ?? Infinity) > samples[frame].time * 1000
        )
          continue;

        if (policy === "fetch") {
          if (
            packed.has(part.path) ||
            staged.has(part.path) ||
            !part.bytes ||
            part.bytes > stagingLimit
          )
            continue;
        } else if (reserved + part.records - (entry?.size ?? 0) > s.cap)
          continue;
        const priority = band * 1e6 + distance;

        if (priority < best) {
          best = priority;
          pick = id;
        }
      }

      if (pick >= 0) load(pick, 1e9 + best, true);
    }

    for (const [i, room] of s.frames.entries()) {
      frame = i;

      if (measured) {
        for (const job of installs[i]) {
          if (job.installed === false) pending.delete(job.id);
          else install(pending.get(job.id)!);
        }
      } else settle(room);

      for (const task of pending.values()) task.demand = Demand.Preload;

      const wanted: { id: number; priority: number }[] = [];
      const view = s.views[room.view];

      let total = 0,
        deficit = 0,
        absent = false;

      for (let k = 0; k < view.length; k += 3) {
        const id = view[k],
          target = view[k + 1];

        const entry = resident.get(id);

        if (entry) entry.last = i;
        const available = entry?.size ?? 0;
        const needed = Math.min(target, tiles[id].at(-1)!.records);
        total += needed;
        deficit += Math.max(0, needed - available);

        if (needed && !available) absent = true;
        const band = entry?.band ?? 0;
        const priority = band * 1e6 + view[k + 2];
        const task = pending.get(id);

        if (task && available < target) {
          task.demand = available ? Demand.Detail : Demand.Coverage;
          task.background = false;
          task.priority = priority;
        }

        if (!task && available < target && tiles[id][band])
          wanted.push({ id, priority });
      }

      const dt =
        ((samples[i + 1]?.time ?? samples[i].time) - samples[i].time) * 1000;

      demand += total * dt;
      missing += deficit * dt;

      if (absent) gaps += dt;

      if (deficit) waiting += dt;
      timeline.push(deficit);

      if (measured) {
        for (const job of starts[i]) {
          assert.equal(resident.get(job.id)?.band ?? 0, job.band);
          load(job.id, 0, !!job.early);
        }
      } else {
        wanted.sort((a, b) => a.priority - b.priority);

        for (const { id, priority } of wanted) {
          if (pending.size >= s.slots) {
            // Hold the other families' admissions fixed, just as for
            // their decoded arrivals. A different tree policy must still
            // have the shared page in memory to use this opportunity.
            if (!room.borrowed) break;
            const first = tiles[id][0];

            if (
              !room.borrowed.includes(id) ||
              resident.has(id) ||
              !first.packed ||
              (packed.get(first.path) ?? Infinity) > samples[i].time * 1000
            )
              continue;
          }

          load(id, priority, false);
        }

        if (policy !== "current" && !room.paused && queue.canPreload) prepare();
      }

      if (count > s.cap) {
        const idle = [...resident].filter(
          ([id, e]) => e.last < i && !pending.has(id)
        );

        idle.sort((a, b) => a[1].last - b[1].last);

        for (const [id, e] of idle) {
          if (count <= s.cap) break;
          resident.delete(id);
          evictions++;
          count -= e.size;
        }
      }

      for (const path of room.droppedPages ?? []) packed.delete(path);

      for (const id of room.droppedTiles ?? []) {
        const entry = resident.get(id);

        if (!entry || entry.last === i || pending.has(id)) continue;
        count -= entry.size;
        resident.delete(id);
        evictions++;
      }
    }

    if (measured)
      assert.equal(count, s.final, "Replay disagrees with resident tree count");

    return {
      policy,
      bytes,
      requests,
      prepared,
      reads,
      uploads,
      evictions,
      final: count,
      waiting,
      gaps,
      lateRecords,
      missing,
      demand,
      timeline,
      pending: pending.size,
    };
  }

  return { run, typical, charge };
}
