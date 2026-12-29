// Everything that's made before the site is built, as many at once as what
// each needs allows. One after another they left half of Vercel's two cores
// idle, and a build there is stopped at 45 minutes.
//
//   node scripts/prebuild.mjs
import { spawn } from "node:child_process";
import { constants, setPriority } from "node:os";

const node = (...args) => [process.execPath, ...args];
const jiti = (file) => node("node_modules/jiti/lib/jiti-cli.mjs", file);

/**
 * `after` is whose files a step reads, sharp's reads too: a step can pass
 * without it wherever the other happens to finish first. Where there aren't
 * cores for them all the buildings go first, as they only ever use one, and
 * the `patient` fill the rest: the terrain uses as many as there are.
 */
const STEPS = {
  terrain: { run: node("scripts/traffic/bake_terrain.mjs"), patient: true },
  buildings: { run: node("scripts/buildings/bake.mjs") },
  // The ground under Waitangi Park (../cities/wellington/park.ts), and where
  // glass walls have left holes (fronts/glass.json).
  models: {
    run: jiti("scripts/models/bake.ts"),
    after: ["terrain", "buildings"],
  },
  trees: { run: jiti("scripts/trees/pack.ts"), patient: true },
  // The ground they stand on, and what's been cleared round the models.
  plants: {
    run: jiti("scripts/trees/plant.ts"),
    after: ["terrain", "models"],
  },
  survey: { run: jiti("scripts/traffic/bakeSurvey.ts"), patient: true },
  roads: { run: jiti("scripts/traffic/bakeRoads.ts"), patient: true },
};

const started = performance.now();
const since = (from) => ((performance.now() - from) / 1000).toFixed(1) + " s";

/** Stops the rest once one has failed, and keeps any more from starting. */
const stop = new AbortController();

function run(name, { run: [command, ...args], patient }) {
  const from = performance.now();

  const child = spawn(command, args, {
    stdio: ["ignore", "pipe", "pipe"],
    signal: stop.signal,
  });

  const said = [];

  if (patient && child.pid)
    try {
      setPriority(child.pid, constants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      // It may have finished already, and it's only slower without.
    }

  // Kept together, or several steps' lines would be mixed.
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (text) => said.push(text));

  return new Promise((done, failed) => {
    child.on("error", failed);
    child.on("close", (code, signal) => {
      console.log(`${name}: ${since(from)}\n${Buffer.concat(said)}`);

      if (code === 0) done();
      else failed(Error(`${name} failed: ${signal ?? "exit " + code}`));
    });
  });
}

const steps = new Map();

for (const [name, step] of Object.entries(STEPS))
  steps.set(
    name,
    Promise.all((step.after ?? []).map((other) => steps.get(other))).then(() =>
      run(name, step)
    )
  );

try {
  await Promise.all(steps.values());
  console.log("Ready to build in", since(started));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
  stop.abort();
}
