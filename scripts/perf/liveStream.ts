// npx jiti scripts/perf/liveStream.ts <cameraPaths --stream> <cameraPaths --ahead>
// Or --residency <layer-first --stream> <demand-first --stream>
// Reconstruct only the reads and installations that happened in Chrome.
// The two runs drive the controls independently and may differ in duration.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TreeIndex } from "../../src/components/scene/trees/manifest";
import { Demand, Layer } from "../../src/components/scene/world/residency";
import { replayStream, type Recording } from "./treeStream";

const index = new TreeIndex(
  JSON.parse(readFileSync("public/trees/manifest.json", "utf8"))
);

const residency = process.argv.includes("--residency");
const folders = process.argv.slice(2).filter((arg) => arg !== "--residency");

assert.equal(folders.length, 2, "Provide two trace folders");

function report(folder: string, route: string, second: boolean) {
  const trace: Recording = JSON.parse(
    readFileSync(join(folder, route + ".json"), "utf8")
  );

  const { stream } = trace;
  const ahead = !residency && second;
  assert.equal(stream.ahead, ahead);

  if (residency) assert.equal(stream.byLayer, !second);
  const { frames, jobs } = stream;
  const actual = replayStream(index, trace).run("observed");
  const early = jobs.filter((j) => j.early);

  if (route === "map") assert.equal(early.length, 0, "Unexpected map read");
  const foreground: number[] = [];

  for (const job of jobs) {
    if (!job.early)
      foreground.push(frames[job.install].time! - frames[job.start].time!);
  }

  foreground.sort((a, b) => a - b);

  let late = 0,
    preparation = 0;

  for (const [i, frame] of frames.entries()) {
    assert.ok(Number.isFinite(frame.time), "Missing animation timestamp");

    if (i && frame.time! - frames[i - 1].time! > 20) late++;
    preparation += frame.prepare ?? 0;
  }

  const duration = frames.at(-1)!.time! - frames[0].time!;

  const mode = residency
    ? second
      ? "demand"
      : "layer"
    : ahead
      ? "ahead"
      : "current";

  const common = {
    route,
    mode,
    delay: stream.delay,
    cap: stream.cap,
    frames: frames.length,
    fps: +(((frames.length - 1) * 1000) / duration).toFixed(2),
    late,
    "unmet %": +((100 * actual.missing) / actual.demand).toFixed(3),
    "gap ms": Math.round(actual.gaps),
    "late records": actual.lateRecords,
    "current p95 ms": foreground.length
      ? +foreground[Math.floor(0.95 * foreground.length)].toFixed(1)
      : null,
  };

  if (residency) {
    const installs = frames.flatMap((frame) => frame.installs!);
    const visible = installs.filter((item) => item.demand < Demand.Secondary);

    const waits = (rank: number) =>
      visible.reduce(
        (sum, item) => sum + (item.rank === rank ? item.waited : 0),
        0
      );

    return {
      ...common,
      inversions: frames.filter((frame) => frame.inversion).length,
      visible: visible.length,
      "ground waits": waits(Layer.Terrain),
      "city waits": waits(Layer.Buildings),
      "tree waits": waits(Layer.Trees),
    };
  }

  return {
    ...common,
    "planning µs/frame": Math.round((1000 * preparation) / frames.length),
    "read KiB": Math.round(actual.bytes / 1024),
    "upload KiB": Math.round(actual.uploads / 1024),
    early: early.length,
    promoted: early.filter((j) => j.promoted).length,
    dropped: early.filter((j) => !j.installed).length,
    evicted: actual.evictions,
  };
}

const results = ["free", "orbit", "flight", "cut", "map"].flatMap((route) => {
  const current = report(folders[0], route, false);
  const trial = report(folders[1], route, true);
  assert.equal(current.cap, trial.cap);
  assert.equal(current.delay, trial.delay);

  return [current, trial];
});

console.table(results);
