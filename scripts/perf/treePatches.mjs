// PORT=3000 node scripts/perf/treePatches.mjs [view ...]
// Add --report to re-read the JSON without launching Chrome.
// ROUNDS defaults to 3 so every size goes first, second and last.
// RETINA=1 matches the cost table's 1420 x 688 viewport at device scale 2.
// Each size gets the same shadow policy, fixed view and repeatable sweep.
// Capture only after streaming has settled. No ?worldQuery in timed frames.
// GPU timestamps bracket the actual render passes containing tree cards,
// including everything else in them. CPU runs from pacing to last submit.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { checkPage, replayScene } from "../shots/browser.mjs";
import { VIEWS } from "../shots/views.mjs";
import { countFragments, rememberPipelines } from "./treeFragments.mjs";

const names = process.argv.slice(2).filter((arg) => arg !== "--report");

if (!names.length)
  names.push(
    "trees-kanuka-belmont-noon-fine",
    "trees-fern-karori-noon-fine",
    "trees-orongorongo-noon-fine",
    "overview-noon-half",
    "park-sunset"
  );

const rounds = Number(process.env.ROUNDS ?? 3);
const retina = process.env.RETINA === "1";

const folder =
  process.env.OUT ?? ".cache/perf/tree-patches" + (retina ? "-retina" : "");

const sizes = [1024, 512, 256];
const file = (view, round, size) => `${folder}/${view}-${round}-${size}.json`;

assert.ok(
  Number.isInteger(rounds) && rounds > 0,
  "ROUNDS must be a positive integer"
);

function summary({ moving, still, control, coverage }) {
  function median(frames, key) {
    const a = frames.map((f) => f[key]).sort((a, b) => a - b);

    return a[Math.floor(a.length / 2)];
  }

  // Older recordings predate the coverage and cards-off controls.
  const on = control?.filter((f) => !f.hidden);
  const off = control?.filter((f) => f.hidden);

  return {
    cards: median(still, "cards"),
    draws: median(still, "draws"),
    alphaCuts: coverage?.rejected,
    cardMs: control && median(on, "camera") - median(off, "camera"),
    stillGPU: median(still, "camera"),
    movingGPU: median(moving, "camera"),
    movingCPU: median(moving, "cpu"),
    shadowPerFrame:
      moving.reduce((sum, f) => sum + (f.shadow ?? 0), 0) / moving.length,
  };
}

// Take a middle run for each metric so a single hitch or fast load
// doesn't dominate. Each view gets equal weight in the final table.
async function report() {
  const rows = [];

  for (const size of sizes) {
    const views = [];

    for (const view of names) {
      const runs = [];

      for (let r = 0; r < rounds; r++) {
        const data = JSON.parse(await readFile(file(view, r, size), "utf8"));
        runs.push(summary(data));
      }

      const row = {};

      for (const key of Object.keys(runs[0])) {
        const a = runs
          .flatMap((run) => (Number.isFinite(run[key]) ? [run[key]] : []))
          .sort((a, b) => a - b);

        assert.ok(a.length, "No samples for " + key);
        row[key] =
          (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2;
      }

      views.push(row);
    }

    const average = { size };

    for (const key of Object.keys(views[0])) {
      const sum = views.reduce((total, view) => total + view[key], 0);
      average[key] = +(sum / views.length).toFixed(3);
    }

    rows.push(average);
  }

  console.table(rows);
}

async function profile(size) {
  const { renderer, scene, controls } = window.__cost;
  const backend = renderer.backend;
  const { device } = backend;

  if (!device?.features.has("timestamp-query"))
    throw Error("This benchmark needs WebGPU timestamp queries");
  const cards = new Map();
  scene.traverse((o) => {
    const g = o.geometry;

    if (g?.attributes.tree && g.attributes.corner && g.indirect) {
      if (!!g.attributes.treeOrder !== (size !== 1024))
        throw Error("Unexpected tree layout");
      cards.set(o, o.castShadow ? "shadow" : "camera");
    }
  });

  if (cards.size !== 2) throw Error("Expected pooled camera and shadow trees");

  const queries = device.createQuerySet({ type: "timestamp", count: 2048 });

  const resolve = device.createBuffer({
    size: 16384,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
  });

  const read = device.createBuffer({
    size: 16384,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });

  const proto = GPUCommandEncoder.prototype;

  const { beginRenderPass } = proto,
    { draw } = backend;

  const log = window.__longFrames,
    { frame } = log,
    { submit } = device.queue;

  const offsets = new WeakMap();

  let current,
    next = 0,
    start;

  log.frame = (...args) => {
    if (current) start = performance.now();
    frame(...args);
  };

  device.queue.submit = function (commands) {
    submit.call(this, commands);

    if (current) current.cpu = performance.now() - start;
  };

  proto.beginRenderPass = function (desc) {
    if (!current) return beginRenderPass.call(this, desc);
    const i = next;
    next += 2;

    if (next > 2048) throw Error("Timestamp query pool full");

    const pass = beginRenderPass.call(this, {
      ...desc,
      timestampWrites: {
        querySet: queries,
        beginningOfPassWriteIndex: i,
        endOfPassWriteIndex: i + 1,
      },
    });

    offsets.set(pass, i);

    return pass;
  };

  backend.draw = function (ro, info) {
    const key = cards.get(ro.object);

    if (current && key) {
      const pass = this.get(ro.context).currentPass;
      current[key] = offsets.get(pass);

      if (current.hidden && key === "camera") return;
    }

    return draw.call(this, ro, info);
  };

  const camera = [...cards.keys()].find((o) => !o.castShadow).geometry;
  const tick = () => new Promise(requestAnimationFrame);

  // One complete sweep centred on the view, +/- 7.5 degrees. Drive by
  // frame index so a late frame never skips a part of the path.
  async function sweep(mode) {
    const frames = [];
    const moving = mode === "moving" || mode === "warmup";
    let last = 0;

    for (let i = 0; i < 120; i++) {
      const angle = moving
        ? (Math.sin((2 * Math.PI * (i + 1)) / 120) * Math.PI) / 24
        : 0;

      if (moving) controls.rotate(angle - last, 0, false);
      last = angle;
      current = mode === "warmup" ? null : {};

      // ABBA alternation in a separate static run estimates the cost
      // of the cards on this page, including any depth rejection lost
      // when they're gone. All normal timings use the complete scene.
      if (mode === "control") current.hidden = i % 4 === 1 || i % 4 === 2;
      const time = await tick();

      if (current) {
        current.time = time;
        current.draws = camera.indirectOffset.length;
        let n = 0;

        for (const off of camera.indirectOffset)
          n += camera.indirect.array[off / 4 + 1];
        current.cards = n;
        frames.push(current);
        current = null;
      }

      if (next && (i + 1) % 24 === 0) {
        const e = device.createCommandEncoder();
        e.resolveQuerySet(queries, 0, next, resolve, 0);
        e.copyBufferToBuffer(resolve, 0, read, 0, next * 8);
        device.queue.submit([e.finish()]);
        await read.mapAsync(GPUMapMode.READ);
        const a = new BigUint64Array(read.getMappedRange());

        for (const f of frames.slice(-24)) {
          if (!Number.isFinite(f.cpu) || f.camera === undefined)
            throw Error("Missing frame data " + JSON.stringify(f));

          for (const key of ["camera", "shadow"]) {
            const at = f[key];

            if (at !== undefined) f[key] = Number(a[at + 1] - a[at]) / 1e6;
          }
        }

        read.unmap();
        next = 0;
      }
    }

    return frames;
  }

  await tick();
  const still = await sweep("still");
  const control = await sweep("control");
  await sweep("warmup");
  const moving = await sweep("moving");
  const { width, height } = renderer.domElement;

  return { width, height, still, control, moving };
}

async function measure(page, base) {
  await replayScene(page);
  await page.addInitScript(rememberPipelines);

  for (let r = 0; r < rounds; r++) {
    for (const [i, name] of names.entries()) {
      const { query } = VIEWS.find((v) => v.name === name);

      for (let j = 0; j < sizes.length; j++) {
        const size = sizes[(i + j + r) % sizes.length];
        const flag = size === 1024 ? "" : "&treepatches=" + size;
        await page.goto(
          base + "/scene?cost&longframes&treeviews&" + query + flag
        );
        await page.waitForFunction(
          () =>
            window.__cost?.renderer &&
            window.__longFrames &&
            document.querySelector(
              '[role=status][data-settled][data-loads="0"]'
            ),
          null,
          { timeout: 90000 }
        );
        await page.waitForTimeout(2000);
        const coverage = await page.evaluate(countFragments);
        const data = await page.evaluate(profile, size);
        data.coverage = coverage;

        for (const frames of [data.still, data.control, data.moving]) {
          assert.equal(frames.length, 120);
          assert.ok(
            frames.every((f) => f.camera > 0 && f.cpu > 0 && f.draws > 0)
          );
        }

        await writeFile(file(name, r, size), JSON.stringify(data));
        console.log(name, r, size, summary(data));
      }
    }
  }
}

if (!process.argv.includes("--report")) {
  await mkdir(folder, { recursive: true });

  const viewport = retina
    ? { width: 1420, height: 688, deviceScaleFactor: 2 }
    : { width: 1024, height: 640 };

  await checkPage(viewport, measure);
}

await report();
