// What each part of the scene costs the GPU in one view, from one page load:
// each part is switched off in turn, between spells with everything on, and
// the GPU's busy share (macOS's ioreg) read while the page holds the
// display's rate. Each part's cost is how much less GPU time a frame takes
// without it, against the spells either side of it.
//
//   node scripts/perf/cost.mjs ["<view query>"]
//
// The view defaults to the city view over the Basin Reserve, live. Env:
// CYCLES rounds (2), PHASE ms read per spell (2500), ONLY a regex of the
// parts to run, PORT (3100), ORBIT degrees a second to swing the camera
// round its target the whole time, SWING degrees each way (30 by default).
// Use ORBIT=15 SWING=7.5 PHASE=2000 for one complete sweep per reading,
// so switching off a pass doesn't also change the view being measured.
// EXTRA points to a module of switches to try. Its default export maps
// each name to code run in the page with `C` that returns how to undo it.
// An optional prepare() runs in the page once and returns a baseline label.
// Writes the table to .cache/perf/.
//
// Needs `next dev` running, an M-series Mac (the meter's ioreg's), the GPU
// otherwise idle and no other Chrome measuring. The page is loaded with
// ?cost, which has it hand over what isn't an object in the scene
// (src/components/scene/cost.ts).
//
// What it can't do: time parts inside the one pass by the GPU's own clock
// (Apple's GPUs shade a pass tile by tile, every object at once), so this
// is the next best, by taking each away. Parts drawn inside others' passes
// take theirs with them: the sea hidden is its mirror and its share of the
// frame too. And what a hidden part covered is drawn instead: hiding the
// buildings shades the ground under them, about as dear, so they read near
// nothing; a part's figure is what the frame saves without it, not what it
// alone costs. Under ~0.3 ms a reading doesn't repeat well; "(nothing)" is a
// part that switches nothing off, to show how far that is in each run. The
// depth of field and final draw can be measured with parts-post.mjs.

import { execSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "../..");

const { chromium } = createRequire(REPO + "/")("playwright-core");

const VIEW =
  process.argv[2] ?? "cam=1749480,5426450,170,1748650,5427380,20&freeze";

const PORT = process.env.PORT ?? "3100";
const CYCLES = Number(process.env.CYCLES ?? 2);
const PHASE = Number(process.env.PHASE ?? 2500);
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, "i") : null;

const ORBIT = Number(process.env.ORBIT ?? 0);
const SWING = Number(process.env.SWING ?? 30);

if (!(SWING > 0 && Number.isFinite(SWING))) {
  throw new Error("SWING must be a positive angle in degrees");
}

const extra = process.env.EXTRA
  ? await import(pathToFileURL(resolve(process.env.EXTRA)).href)
  : {};

/**
 * Objects in the scene, by name, grouped into parts. An unnamed object is
 * taken with the named one before it (a layer's extra meshes follow it).
 * Named objects in none of these are a part each.
 */
const OBJECTS = [
  ["sea", /^(ocean|kept mirror|deep sea depth)$/],
  ["terrain", /terrain$/],
  ["lakes, rivers", /^(lakes|rivers)$/],
  ["far land", /^South Island$/],
  ["buildings", /^buildings$/],
  ["trees", /^trees$/],
  ["shrubs", /^shrubs$/],
  ["gardens", /^gardens$/],
  ["fences", /fences$/],
  ["power lines", /towers$|^power lines$|^Cook Strait cables$/],
  [
    "landmarks",
    /turbine|lattice tower|crane|container yard|lighthouse|playground|fountain|stadium|obstruction|airfield/,
  ],
  ["ships", /^(ships|ship trails|ship lights|detailed ships)$/],
  ["moored boats, marinas", /moored|^pontoons$|^breakwaters$/],
  ["trains", /rail|train|carriage|locomotive|level crossing/],
  ["cable car", /cable car/],
  ["roads, traffic", /^(roads|signs|tunnel cutaway|road tunnels)$/],
  ["buses", /bus/],
  [
    "aircraft",
    /jet|turboprop|^twins$|light aircraft|helicopter|prop|rotor|flight trails|aircraft lights|^detailed /,
  ],
  ["birds", /bird|kererū|kākā|tūī|geese|tākapu|pigeon|heron/],
];

/**
 * Passes that aren't objects, held as they last were (so what reads them
 * is shaded the same): run in the page with `C`, what ?cost handed over.
 * Each returns how to put it back.
 */
const hold = (name) =>
  `const s = C.shadows?.${name}; if (!s) return null; const auto = s.autoUpdate; s.autoUpdate = false; Object.defineProperty(s, "needsUpdate", { configurable: true, get: () => false, set() {} }); return () => { delete s.needsUpdate; s.needsUpdate = true; s.autoUpdate = auto; };`;

const PASSES = {
  "(nothing)": `return () => {};`,
  // Under an empty sky (?cloud=0&rain=0) the three cloud passes and the
  // sun's map rest: kept going here, so negative is what resting saves, and
  // the cloud rows after it read nothing while they do.
  "clear sky rest": `const r = C.skyRest; if (!r) return null; r.settle = 0; r.allowed = false; return () => { r.allowed = true; };`,
  "cloud march": `const n = C.clouds; const f = n.updateBefore; n.updateBefore = () => {}; return () => { n.updateBefore = f; };`,
  "cloud history": `const n = C.history; if (!n) return null; const f = n.updateBefore; n.updateBefore = () => {}; return () => { n.updateBefore = f; };`,
  "cloud blur": `const n = C.soft; const f = n.updateBefore; n.updateBefore = () => {}; return () => { n.updateBefore = f; };`,
  // Not made and not read: the march toward the sun as it was. Negative
  // is what the map saves.
  "cloud sun map": `const m = C.sunMap; if (!m) return null; const f = m.update; m.update = () => {}; m.ready.value = 0; return () => { m.ready.value = 1; m.update = f; };`,
  "haze volume": `const v = C.volume; if (!v) return null; const f = v.update; v.update = () => true; return () => { v.update = f; };`,
  "sea waves": `const s = C.sea?.simulation; if (!s) return null; const f = s.update; s.update = () => {}; return () => { s.update = f; };`,
  // The whole disc drawn, not the wedge in view: negative is what the
  // wedge saves.
  "sea wedge": `const v = C.sea?.seaView; if (!v?.wedge) return null; v.wedge = false; return () => { v.wedge = true; };`,
  // Drawn and its waves worked out though the view has no sea in it (a
  // view down on the land): negative is what going without saves there.
  "sea skip": `const v = C.sea?.seaView; if (!v?.skip) return null; v.skip = false; return () => { v.skip = true; };`,
  // The ground cover worked out under the sea as well, where none of it
  // shows: negative is what leaving it out there saves (sea views).
  "sea floor cover": `const t = C.terrain; if (!t) return null; t.coverUnderSea(true); return () => { t.coverUnderSea(false); };`,
  // Every tower and wire drawn, not the squares of them in view: negative
  // is what drawing by the view saves.
  "power in view": `const p = C.power; if (!p?.on) return null; p.on = false; return () => { p.on = true; };`,
  // The buildings' ambient occlusion off: its two passes not drawn, and the
  // buildings' four lookups of them skipped.
  "ambient occlusion": `const a = C.ao; if (!a?.on) return null; a.on = false; return () => { a.on = true; };`,
  "motion blur": `const m = C.motion; if (!m) return null; const update = m.update; m.update = delta => update(delta, false); return () => { m.update = update; };`,
  "sea mirror": `const n = C.sea?.mirror; if (!n) return null; const f = n.updateBefore; n.updateBefore = () => {}; return () => { n.updateBefore = f; };`,
  // Its blur passes not drawn; the sum still reads the last glow (one
  // lookup), so this is the bloom less that read. Only at night.
  bloom: `const n = C.glow; if (!n) return null; const f = n.updateBefore; n.updateBefore = () => {}; return () => { n.updateBefore = f; };`,
  // Held as last rendered: three re-renders a map only when it's asked to.
  "near shadow": hold("near"),
  "live shadow draw": hold("live"),
  "live shadows": `const s = C.liveShadows; if (!s?.on) return null; s.on = false; return () => { s.on = true; };`,
  "mid shadow": hold("mid"),
  "shadow maps": `const lights = []; C.scene.traverse((o) => { if (o.isLight && o.castShadow && o.shadow) lights.push([o.shadow, o.shadow.autoUpdate]); }); for (const [s] of lights) { s.autoUpdate = false; s.needsUpdate = false; } return () => { for (const [s, auto] of lights) s.autoUpdate = auto; };`,
};

const busy = () =>
  Number(
    execSync("ioreg -r -d 1 -w 0 -c IOAccelerator")
      .toString()
      .match(/"Device Utilization %"=(\d+)/)?.[1] ?? NaN
  );

const busiest = () =>
  execSync(
    "ps -axo pcpu,comm -r | grep -v -E 'playwright|WindowServer|%CPU' | head -1"
  )
    .toString()
    .trim()
    .replace(/^(\S+)\s+.*\/([^/]+)$/, "$1% $2");

console.log(`GPU busy before: ${busy()}%, busiest process: ${busiest()}`);

const browser = await chromium.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: false,
  args: [
    "--enable-unsafe-webgpu",
    "--window-position=-2400,0",
    "--disable-backgrounding-occluded-windows",
  ],
});

const context = await browser.newContext({
  viewport: { width: 1420, height: 688 },
  deviceScaleFactor: 2,
});

const page = await context.newPage();

page.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 300)));

await page.goto(`http://localhost:${PORT}/scene?${VIEW}&cost`);

await page.waitForFunction(
  (quiet) => {
    const status = document.querySelector("[role=status][data-settled]");
    const now = performance.now();
    const state = (window.__settle ??= { since: now });

    if (!status || status.getAttribute("data-loads") !== "0") state.since = now;

    return now - state.since >= quiet && globalThis.__cost?.scene;
  },
  3000,
  { timeout: 180_000, polling: 100 }
);

await page.waitForTimeout(3000);

// The parts made of objects, kept in the page by the objects themselves:
// layers add and take away objects as they go, so places in the scene's
// list don't stay put.
const found = await page.evaluate(
  ([objects]) => {
    const rules = objects.map(([name, source]) => [name, new RegExp(source)]);
    const parts = {};
    const held = (globalThis.__cost.parts = {});
    let last = null;

    globalThis.__cost.scene.children.forEach((o, i) => {
      if (o.isLight) return;

      const name = o.name || last;

      if (o.name) last = o.name;

      if (!name) return;

      const part = rules.find(([, re]) => re.test(name))?.[0] ?? name;

      (parts[part] ??= []).push(i);
      (held[part] ??= []).push(o);
    });

    return parts;
  },
  [OBJECTS.map(([name, re]) => [name, re.source])]
);

// Swung to and fro round what it looks at, at a steady ORBIT a second.
if (ORBIT) {
  await page.evaluate(
    ([rate, angle]) => {
      const { controls } = globalThis.__cost;
      const speed = (rate * Math.PI) / 180;
      const swing = (angle * Math.PI) / 180;
      const start = performance.now();
      let at = 0;

      const step = (now) => {
        // Reflect at each end without losing the fraction of a frame past it.
        const travel = (Math.abs(speed) * (now - start)) / 1000;
        const phase = (travel + swing) % (4 * swing);
        const next = Math.sign(speed) * (swing - Math.abs(phase - 2 * swing));

        controls.rotate(next - at, 0, false);
        at = next;
        requestAnimationFrame(step);
      };

      requestAnimationFrame(step);
    },
    [ORBIT, SWING]
  );

  await page.waitForTimeout(2000);
}

const switches = {
  ...Object.fromEntries(
    Object.keys(found).map((part) => [
      part,
      // Hidden however its layer sets `visible` meanwhile; then as it was.
      `const was = C.parts[${JSON.stringify(part)}].map((o) => [o, o.visible]); for (const [o] of was) Object.defineProperty(o, "visible", { get: () => false, set: () => {}, configurable: true }); return () => { for (const [o, v] of was) { delete o.visible; o.visible = v; } };`,
    ])
  ),
  ...PASSES,
  ...extra.default,
};

const baseline = extra.prepare
  ? await page.evaluate(extra.prepare)
  : "With everything on";

const names = Object.keys(switches).filter((n) => !ONLY || ONLY.test(n));

/** Switches `part` off (or, with null, everything back on). */
const set = (part) =>
  page.evaluate(
    ([code]) => {
      const C = globalThis.__cost;

      C.undo?.();
      C.undo = null;

      if (code === null) return true;

      const undo = new Function("C", code)(C);

      C.undo = undo;

      return undo !== null;
    },
    [part === null ? null : switches[part]]
  );

// A resolution change between spells can look like a saving from a pass.
const scales = new Set();

/** GPU ms a frame and late frames, read over PHASE ms once settled. */
async function read(attempt = 0) {
  const samples = [];
  const timer = setInterval(() => samples.push(busy()), 250);

  const { gaps, resolutions } = await page.evaluate(
    (phase) =>
      new Promise((resolve) => {
        const list = [];
        const seen = new Set();
        const pass = globalThis.__cost.scenePass;
        let frames = -30;
        let last = 0;
        let start = 0;

        const tick = (now) => {
          if (frames === 0) start = now;

          if (frames > 0) {
            list.push(now - last);
            seen.add(pass.getResolutionScale());
          }

          last = now;
          frames++;

          if (frames > 0 && now - start > phase) {
            resolve({ gaps: list, resolutions: [...seen] });
          } else requestAnimationFrame(tick);
        };

        requestAnimationFrame(tick);
      }),
    PHASE
  );

  clearInterval(timer);

  for (const scale of resolutions) scales.add(scale);

  const shares = samples.slice(3).filter(Number.isFinite);

  // A gap in ioreg sampling used to poison the whole run with NaN.
  if (!shares.length) {
    if (attempt < 3) return read(attempt + 1);

    await browser.close();
    throw new Error("No GPU utilisation samples. Check ioreg and PHASE.");
  }

  const frame = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const share = shares.reduce((a, b) => a + b, 0) / shares.length;

  return {
    gpu: (share / 100) * frame,
    fps: 1000 / frame,
    late: (gaps.filter((g) => g > 20).length / gaps.length) * 100,
  };
}

const deltas = Object.fromEntries(names.map((n) => [n, []]));
const bases = [];
const skipped = new Set();
const started = Date.now();

for (let cycle = 0; cycle < CYCLES; cycle++) {
  const order = cycle % 2 ? [...names].reverse() : names;

  await set(null);
  let before = await read();
  bases.push(before);

  for (const part of order) {
    if (skipped.has(part)) continue;

    if (!(await set(part))) {
      skipped.add(part);
      continue;
    }

    const off = await read();
    await set(null);
    const after = await read();
    bases.push(after);
    deltas[part].push((before.gpu + after.gpu) / 2 - off.gpu);
    before = after;
  }

  console.log(
    `round ${cycle + 1} of ${CYCLES} done, ${Math.round((Date.now() - started) / 1000)} s`
  );
}

// How often the sea's kept picture was drawn again, and why (ocean/keptMirror.ts).
const kept = await page
  .evaluate(() => globalThis.__mirrorKept)
  .catch(() => null);

if (kept) {
  console.log(
    `kept mirror drawn ${kept.drawn} times in ${kept.frames} frames: ${JSON.stringify(kept.why)}`
  );
}

await browser.close();

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

const spread = (list) => {
  if (list.length < 2) return NaN;
  const m = mean(list);

  return Math.sqrt(
    list.reduce((a, v) => a + (v - m) ** 2, 0) / (list.length - 1) / list.length
  );
};

const rows = names
  .filter((n) => deltas[n].length)
  .map((n) => ({ part: n, ms: mean(deltas[n]), se: spread(deltas[n]) }))
  .sort((a, b) => b.ms - a.ms);

const base = {
  gpu: mean(bases.map((b) => b.gpu)),
  fps: mean(bases.map((b) => b.fps)),
  late: mean(bases.map((b) => b.late)),
};

const lines = [
  `# GPU cost by part, ${new Date().toISOString()}`,
  "",
  `View: \`${VIEW}\`${ORBIT ? `, orbiting ${ORBIT}°/s, ${SWING}° each way` : ", still"}. ${CYCLES} rounds of ${PHASE} ms spells.`,
  `${baseline}: ${base.gpu.toFixed(2)} ms of GPU a frame, ${base.fps.toFixed(1)} fps, ${base.late.toFixed(1)}% late.`,
  scales.size > 1
    ? `Scene resolution changed during the run (${[...scales].join(", ")}). Treat pass comparisons as unreliable.`
    : `Scene resolution scale held at ${[...scales][0]}.`,
  "",
  "| part | GPU ms a frame | ± |",
  "|---|---:|---:|",
  ...rows.map(
    ({ part, ms, se }) =>
      `| ${part} | ${ms.toFixed(2)} | ${Number.isFinite(se) ? se.toFixed(2) : "–"} |`
  ),
  "",
  skipped.size ? `Not in this page: ${[...skipped].join(", ")}.` : "",
  'Readings under ~0.3 ms, or near "(nothing)", don\'t repeat well.',
];

const table = lines.join("\n");

console.log("\n" + table);

const out = join(REPO, ".cache/perf");

await mkdir(out, { recursive: true });

const file = join(
  out,
  `cost-${new Date().toISOString().replace(/[:.]/g, "-")}.md`
);

await writeFile(file, table + "\n");

console.log(`\nbusiest process after: ${busiest()}\nwritten to ${file}`);
