// EXTRA=readtrace PORT=3000 node scripts/perf/cameraPaths.mjs --stream
// node scripts/perf/reads.mjs .cache/perf/streams
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const routes = ["free", "orbit", "flight", "cut", "map"];
const layers = ["terrain", "buildings", "trees"];

function p95(samples) {
  if (!samples.length) return null;
  samples.sort((a, b) => a - b);

  return +samples[Math.floor(samples.length * 0.95)].toFixed(1);
}

function report(folder) {
  const completed = [];
  let unfinished = 0;
  console.log(folder);

  const motion = routes.map((route) => {
    const { stream } = JSON.parse(
      readFileSync(join(folder, route + ".json"), "utf8")
    );

    const { frames, reads } = stream;
    assert.ok(reads, "Capture with EXTRA=readtrace and --stream");
    const done = reads.filter((s) => s.installed !== undefined);
    completed.push(...done);
    unfinished += reads.length - done.length;
    const active = [];
    const held = [];
    let late = 0;

    for (const [i, frame] of frames.entries()) {
      if (i && frame.time - frames[i - 1].time > 20) late++;

      const outstanding = reads.filter(
        (s) => s.start <= frame.time && !(s.installed <= frame.time)
      );

      held.push(outstanding.length);
      active.push(outstanding.filter((s) => !(s.ready <= frame.time)).length);
    }

    return {
      route,
      late,
      reads: reads.length,
      "reading p95": p95(active),
      "held p95": p95(held),
      "held peak": Math.max(...held),
      "backlog frames": frames.filter((f) => f.blocked).length,
      "coverage p95 ms": p95(
        done.filter((s) => !s.demand).map((s) => s.wait + s.installed - s.start)
      ),
    };
  });

  console.table(motion);
  console.log(
    "Completed reads, p95 ms. Unfinished at capture end:",
    unfinished
  );
  console.table(
    layers.flatMap((layer, rank) =>
      ["coverage", "detail", "secondary", "preload"].flatMap((kind, demand) => {
        const group = completed.filter(
          (s) => s.layer === rank && s.demand === demand
        );

        if (!group.length) return [];
        const timed = group.filter((s) => s.times);

        return [
          {
            layer,
            kind,
            count: group.length,
            wait: p95(group.map((s) => s.wait)),
            transfer: p95(timed.map((s) => s.times.transfer)),
            decode: p95(timed.map((s) => s.times.decode)),
            service: p95(group.map((s) => s.ready - s.start)),
            installation: p95(group.map((s) => s.installed - s.ready)),
            total: p95(group.map((s) => s.wait + s.installed - s.start)),
          },
        ];
      })
    )
  );
}

for (const folder of process.argv.slice(2)) report(folder);
