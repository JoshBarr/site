// Installed in a fresh ?cost&predict page by cameraPaths. Wrap only this
// page's loader, never enqueue extra work or advance the camera.
export async function streamCapture(page, delay) {
  let running = false;

  if (delay)
    await page.route(/\/trees\/(pages|\d+)\/.*\.bin/, async (route) => {
      if (running) await new Promise((done) => setTimeout(done, delay));
      await route.continue();
    });

  return {
    async begin() {
      await page.waitForFunction(
        () => {
          const s = window.__cost?.treeStream;

          return (
            s?.lastPlan.current &&
            !s.state.inFlight.size &&
            !s.state.queued &&
            !s.arrivals.waiting
          );
        },
        null,
        { timeout: 30000 }
      );
      running = true;
      await page.evaluate(start, delay);
    },
  };
}

function start(delay) {
  const {
    state,
    store,
    reads,
    index,
    limits,
    slots,
    rank,
    arrivals,
    lastPlan,
    ahead,
  } = window.__cost.treeStream;

  if (
    state.inFlight.size ||
    state.queued ||
    arrivals.waiting ||
    state.failed.size
  )
    throw Error("Need a settled tree cache");

  const initial = Array.from(state.resident, ([key, e]) => [
    key,
    e.bands,
    e.lastUsed - state.frame,
    e.data.length / 4,
  ]);

  const packed = state.read.packed();

  const { read, plan } = state;
  const prepare = ahead?.prepare;
  const { settle, arrived } = arrivals;
  const remove = state.inFlight.delete;

  const tasks = new Map(),
    pending = new Map();

  const frames = [],
    jobs = [],
    views = [];

  const ids = new Map(index.tiles.map((tile, i) => [tile, i]));
  const byKey = new Map(index.tiles.map((tile, i) => [tile.key, i]));
  let frame, job;

  // Apply the shared budget's decisions at the same point in replay.
  const trim = store.trim;
  store.trim = (...args) => {
    const pages = read.packed();
    const keys = [...state.resident.keys()];
    const removed = trim(...args);

    if (removed) {
      const retained = new Set(read.packed());
      frame.droppedPages = pages.filter((path) => !retained.has(path));
      frame.droppedTiles = keys.flatMap((key) =>
        state.resident.has(key) ? [] : [byKey.get(key)]
      );
    }

    return removed;
  };

  // Use the camera actually seen by the tree layer (before the late
  // camera rig), including every requested prefix in manifest order.
  function view(camera) {
    const demand = [];

    for (const p of camera) demand.push(ids.get(p.tile), p.camera, p.distance);

    return views.push(demand) - 1;
  }

  let current = view(lastPlan.current.camera);

  if (ahead) {
    ahead.prepare = (...args) => {
      const start = performance.now();
      const result = prepare(...args);
      frame.prepare = performance.now() - start;

      return result;
    };
  }

  state.plan = (...args) => {
    const result = plan(...args);
    current = view(result.camera);
    frame.view = current;

    return result;
  };

  state.read = async (tile, band) => {
    const task = {
      id: ids.get(tile),
      band,
      start: frames.length - 1,
      early: state.background.has(tile.key),
    };

    if (
      task.early &&
      (!reads.canPreload ||
        state.inFlight.size >= slots ||
        state.background.size > 1 ||
        state.queued)
    )
      throw Error("Lookahead used a reserved slot or passed the current view");
    jobs.push(task);

    if (state.inFlight.size > slots) (frame.borrowed ??= []).push(task.id);
    tasks.set(tile.key, task);
    const before = performance.now();
    const result = await read(tile, band);
    task.ms = performance.now() - before;
    task.ready = frames.length;

    return result;
  };

  Object.assign(state.read, read);

  // The loader releases its slot synchronously inside the arrival's apply.
  state.inFlight.delete = function (key) {
    job = tasks.get(key);
    job.installed = (state.resident.get(key)?.bands ?? 0) > job.band;
    job.promoted = job.early && !state.background.has(key);
    tasks.delete(key);

    return remove.call(this, key);
  };

  arrivals.arrived = function (item) {
    const ready = frames.length;

    const other =
      item.rank < rank
        ? { rank: item.rank, bytes: item.bytes, claims: [], cost: 0 }
        : null;

    pending.set(item, other);
    const { apply } = item;
    item.apply = () => {
      pending.delete(item);
      frame.installs.push({
        rank: item.rank,
        demand: item.claim.demand,
        waited: frames.length - 1 - ready,
      });
      const before = performance.now();
      job = null;
      apply();
      const end = performance.now();

      if (other) other.cost = end - before;
      else if (job) {
        job.install = frames.length - 1;
        job.cost = end - before;
        job.bytes = item.bytes;
      }
    };

    arrived.call(this, item);
  };

  arrivals.settle = function (room, ...args) {
    if (!room) throw Error("Capture only after the first view");

    // The budget changes immediately after this drain. Finish the last
    // frame while its preload decision is still available.
    if (frame && !reads.canPreload) frame.paused = true;
    frame = {
      view: current,
      time: Number(document.timeline.currentTime),
      ms: room.ms,
      bytes: room.bytes,
      cut: room.cut,
      installs: [],
      others: [],
    };
    frames.push(frame);

    // Record each non-tree arrival once, with the claims the real queue
    // saw on successive drains. Never retain the decoded payload.
    for (const [item, other] of pending) {
      if (!other) continue;

      if (!other.claims.length) frame.others.push(other);
      const { demand, priority } = item.claim;
      other.claims.push({ demand, priority });
    }

    const count = settle.call(this, room, ...args);
    frame.blocked = false;

    // An order difference only costs a frame if more urgent work is
    // still waiting at the end of this drain.
    for (const item of pending.keys()) {
      if (item.rank < rank) frame.blocked = true;

      if (frame.installs.some((a) => a.demand > item.claim.demand))
        frame.inversion = true;
    }

    return count;
  };

  window.__prediction.reset();
  window.__cost.reads?.record();
  window.endStream = () => {
    const { samples } = window.__prediction.read();

    if (frame && !reads.canPreload) frame.paused = true;
    state.read = read;
    store.trim = trim;

    if (ahead) ahead.prepare = prepare;
    state.plan = plan;
    state.inFlight.delete = remove;
    arrivals.arrived = arrived;
    arrivals.settle = settle;
    delete window.endStream;

    if (
      state.failed.size ||
      frames.length !== samples.length ||
      jobs.some((t) => t.install === undefined)
    )
      throw Error(
        "Incomplete stream trace: " +
          JSON.stringify([
            frames.length,
            samples.length,
            state.failed.size,
            tasks.size,
          ])
      );

    return {
      version: index.manifest.version,
      reads: window.__cost.reads?.take(),
      byLayer:
        new URLSearchParams(location.search)
          .get("off")
          ?.split(",")
          .includes("residency") ?? false,
      ahead: !!ahead,
      delay,
      initial,
      packed,
      slots,
      cap: limits.cap,
      full: limits.full,
      most: limits.most,
      frames,
      jobs,
      views,
      final: state.loadedTrees,
    };
  };
}
