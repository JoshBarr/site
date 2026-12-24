// npx jiti scripts/perf/predict.ts [path/to/camera.json ...]
// A trace can come from cameraPaths.mjs or window.__prediction.save().
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename } from "node:path";
import { TreeIndex } from "../../src/components/scene/trees/manifest";
import {
  discontinuity,
  type Forecast,
  type Pose,
  type ViewSample,
} from "../../src/components/scene/world/prediction";
import { overlap, poseError, replay, treeDemand } from "./cameraReplay";

const folder = process.env.OUT ?? ".cache/perf/camera-review";
const files = process.argv.slice(2);

if (!files.length) {
  for (const name of ["free", "orbit", "flight", "cut", "map"])
    files.push(".cache/perf/camera-webgpu/" + name + ".json");
}

const index = new TreeIndex(
  JSON.parse(readFileSync("public/trees/pages/manifest.json", "utf8"))
);

const pages = treeDemand(index);
const strategies = ["hold", "linear", "motion", "planned"] as const;

interface Estimate
  extends ReturnType<typeof poseError>, ReturnType<typeof overlap> {
  strategy: (typeof strategies)[number];
  eye: Pose["eye"];
}

interface Row extends Pick<
  Forecast,
  "ahead" | "source" | "confidence" | "eye"
> {
  time: number;
  actual: Pose["eye"];
  estimates: Estimate[];
}

function score(file: string) {
  const trace = JSON.parse(readFileSync(file, "utf8"));
  const samples: ViewSample[] = trace.samples;

  if (trace.version !== 1 || !Array.isArray(samples) || samples.length < 2)
    throw Error("Expected a camera trace from ?predict in " + file);
  const name = basename(file, ".json");
  const rows: Row[] = [];
  let last = -1;
  let current = new Map<string, number>();
  const interrupted = new Map<number, number>();

  for (const { i, now, ahead, actual, forecast } of replay(samples)) {
    if (!actual) {
      interrupted.set(ahead, (interrupted.get(ahead) ?? 0) + 1);
      continue;
    }

    if (last !== i) {
      last = i;
      current = pages(now, now);
    }

    const target = pages(actual, actual);
    const { source, confidence } = forecast.planned;

    const estimates = strategies.map((strategy) => {
      const guess = forecast[strategy];
      const demand = strategy === "hold" ? current : pages(guess, now);

      return {
        strategy,
        eye: guess.eye,
        ...poseError(actual, guess),
        ...overlap(current, target, demand),
      };
    });

    rows.push({
      time: now.time - samples[0].time,
      eye: now.eye,
      ahead,
      source,
      confidence,
      actual: actual.eye,
      estimates,
    });
  }

  const summary: Record<string, string | number | null>[] = [];

  for (const ahead of new Set(rows.map((r) => r.ahead))) {
    const group = rows.filter((r) => r.ahead === ahead);

    for (const [i, strategy] of strategies.entries()) {
      const points = group.map((r) => r.estimates[i]);

      const sum = (key: keyof ReturnType<typeof overlap>) =>
        points.reduce((n, p) => n + p[key], 0);

      const q = (key: "metres" | "degrees" | "fov", p: number) => {
        const values = points.map((row) => row[key]).sort((a, b) => a - b);

        return +values[Math.floor(p * values.length)].toFixed(2);
      };

      const pct = (denom: number) =>
        denom ? +((100 * sum("useful")) / denom).toFixed(1) : null;

      summary.push({
        ahead,
        strategy,
        samples: points.length,
        interrupted: interrupted.get(ahead) ?? 0,
        medianM: q("metres", 0.5),
        p90M: q("metres", 0.9),
        p90Deg: q("degrees", 0.9),
        p90Fov: q("fov", 0.9),
        precision: pct(sum("proposed")),
        recall: pct(sum("needed")),
      });
    }
  }

  console.log(name);
  console.table(summary);

  if (!rows.length) throw Error("No uninterrupted forecast windows in " + file);

  const track = samples.map((s, i) => ({
    eye: s.eye,
    start: i === 0 || discontinuity(samples[i - 1], s),
  }));

  return { name, summary, rows, track };
}

mkdirSync(folder, { recursive: true });

const results = files.map(score);

const json = JSON.stringify(results);
const template = readFileSync("scripts/perf/cameraReview.html", "utf8");

writeFileSync(folder + "/scores.json", json);

writeFileSync(
  folder + "/review.html",
  template.replace("__CAMERA_DATA__", () => json.replaceAll("<", "\\u003c"))
);

console.log("Review", folder + "/review.html");
