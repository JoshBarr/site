// npx jiti scripts/perf/streamReplay.ts [directory from cameraPaths.mjs --stream ...]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { TreeIndex } from "../../src/components/scene/trees/manifest";
import { replayStream, type Recording } from "./treeStream";

const out = process.env.OUT ?? ".cache/perf/stream-review";
const folders = process.argv.slice(2);

if (!folders.length) folders.push(".cache/perf/streams");

const index = new TreeIndex(
  JSON.parse(readFileSync("public/trees/pages/manifest.json", "utf8"))
);

function replay(folder: string, route: string) {
  const file = join(folder, route + ".json");
  const trace: Recording = JSON.parse(readFileSync(file, "utf8"));

  if (!trace.stream) throw Error("Record " + file + " with --stream");

  const { samples, stream } = trace;
  const { run, typical, charge } = replayStream(index, trace);
  const observed = run("observed");
  const current = run("current");

  function compare(result: typeof current) {
    return {
      ...result,
      shortfall: result.demand ? result.missing / result.demand : 0,
      reduction: current.missing ? 1 - result.missing / current.missing : 0,
      worse: result.timeline.filter((v, i) => v > current.timeline[i]).length,
      extraBytes: result.bytes - current.bytes,
      extraUploads: result.uploads - current.uploads,
    };
  }

  // Check the simulation against actual installations before interpreting
  // the policy deltas. The observed column never drives the scheduler.
  const different = observed.timeline.filter(
    (v, i) => v !== current.timeline[i]
  ).length;

  const results = [
    observed,
    current,
    run("fetch"),
    run("warm"),
    run("short"),
    run("long"),
    run("install"),
    run("guarded"),
  ].map(compare);

  console.log(
    route.padEnd(7),
    String(different).padStart(5),
    results
      .slice(0, 2)
      .map((r) => (100 * r.shortfall).toFixed(3).padStart(9))
      .join(" "),
    results
      .slice(2)
      .map((r) => (100 * r.reduction).toFixed(1).padStart(7))
      .join(" ")
  );

  return {
    route,
    scenario: basename(folder),
    cap: stream.cap,
    delay: stream.delay,
    initial: stream.initial.reduce((sum, e) => sum + e[3], 0),
    blocked: stream.frames.filter((f) => f.blocked).length,
    different,
    typical,
    charge,
    seconds: samples.map((s) => s.time - samples[0].time),
    results,
  };
}

const data = folders.flatMap((folder) => {
  console.log(
    "\n" +
      folder +
      "   | Frames differing | % unmet (observed, simulated) | % less unmet vs simulation"
  );
  console.log(
    "route    diff  observed   current   fetch    warm   short    long install guarded"
  );

  return ["free", "orbit", "flight", "cut", "map"].map((route) =>
    replay(folder, route)
  );
});

mkdirSync(out, { recursive: true });

const json = JSON.stringify(data);

writeFileSync(join(out, "results.json"), json);

const template = readFileSync("scripts/perf/streamReview.html", "utf8");

writeFileSync(
  join(out, "review.html"),
  template.replace("/*RESULTS*/", () => json.replaceAll("<", "\\u003c"))
);

console.log("\n" + out + "/review.html");
