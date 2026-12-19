// What one of the frame's passes costs the GPU, finer than the cost table
// (./cost.mjs) can tell: the pass is drawn TIMES times a frame in turn with
// once, in one page, and the extra GPU time shared out among the extra
// draws. Each argument is a page to load, `label=extra query`, measured one
// after another:
//
//   node scripts/perf/pass.mjs "as it is=" "no substeps=off=cloudsteps"
//
// Env: PART which pass, by its name in src/components/scene/cost.ts (clouds
// the march, history, soft the blur, volume the haze compute pass), VIEW the view's query (the city view
// under 2026-11-30's two broken layers), TIMES (4), CYCLES (4), PHASE ms a
// spell (2500), PORT (3100).
//
// The buildings, trees and other costly objects are hidden throughout, for
// room under the display's 16.7 ms with the pass drawn several times; they
// take little of the sky away from a march. Within a page a figure repeats
// to ±0.03 ms, but the same page loaded again reads up to ±0.1 different
// (the whole frame's GPU time moves 2 ms between loads, and the figure
// with it): to compare two builds of a shader, load each a few times in
// turn. Needs what cost.mjs needs.

import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "../..");

const { chromium } = createRequire(REPO + "/")("playwright-core");

const VIEW =
  process.env.VIEW ??
  "cam=1749480,5426450,170,1748650,5427380,20&freeze&t=2026-11-30T02:00:00Z";

const PORT = process.env.PORT ?? "3100";
const CYCLES = Number(process.env.CYCLES ?? 4);
const PHASE = Number(process.env.PHASE ?? 2500);
const TIMES = Number(process.env.TIMES ?? 4);
const PART = process.env.PART ?? "clouds";

/** Hidden for the whole run, by name. */
const HIDDEN =
  /^(buildings|trees|shrubs|fences|power lines|.*towers|.*turbine.*|rail.*|.*train.*|roads|signs)$/;

const busy = () =>
  Number(
    execSync("ioreg -r -d 1 -w 0 -c IOAccelerator")
      .toString()
      .match(/"Device Utilization %"=(\d+)/)?.[1] ?? NaN
  );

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

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

for (const arg of process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["="]) {
  const [label, ...rest] = arg.split("=");
  const extra = rest.join("=");

  const context = await browser.newContext({
    viewport: { width: 1420, height: 688 },
    deviceScaleFactor: 2,
  });

  const page = await context.newPage();

  page.on("pageerror", (e) =>
    console.log("pageerror", e.message.slice(0, 300))
  );

  const params = new URLSearchParams(VIEW + "&" + extra);

  if (PART === "volume") {
    // A stationary camera can otherwise reuse three out of four fills.
    params.set(
      "off",
      [...params.getAll("off"), "stillhaze"].filter(Boolean).join(",")
    );
  }

  await page.goto(`http://localhost:${PORT}/scene?${params}&cost`);

  await page.waitForFunction(
    (quiet) => {
      const status = document.querySelector("[role=status][data-settled]");
      const now = performance.now();
      const state = (window.__settle ??= { since: now });

      if (!status || status.getAttribute("data-loads") !== "0") {
        state.since = now;
      }

      return now - state.since >= quiet && globalThis.__cost?.scene;
    },
    3000,
    { timeout: 180_000, polling: 100 }
  );

  await page.waitForTimeout(3000);

  await page.evaluate(
    ([source]) => {
      const hidden = new RegExp(source);
      let last = null;

      for (const o of globalThis.__cost.scene.children) {
        if (o.isLight) continue;

        const name = o.name || last;

        if (o.name) last = o.name;

        if (name && hidden.test(name)) {
          Object.defineProperty(o, "visible", {
            get: () => false,
            set() {},
            configurable: true,
          });
        }
      }
    },
    [HIDDEN.source]
  );

  await page.waitForTimeout(1500);

  if (PART === "volume") {
    const state = await page.evaluate(() =>
      globalThis.__cost.volume?.inspect()
    );

    if (!state?.ready) throw Error("No active haze compute pass");
    console.log(label, state);
  }

  /** Has the pass drawn `times` times a frame. */
  const draw = (times) =>
    page.evaluate(
      ([times, part]) => {
        const C = globalThis.__cost;
        const node = C[part];
        const method = part === "volume" ? "update" : "updateBefore";

        if (!node?.[method]) throw new Error(`No active ${part} pass`);
        const once = (C.once ??= node[method]);

        node[method] =
          times === 1
            ? once
            : (...args) => {
                let result;

                for (let i = 0; i < times; i++) result = once.apply(node, args);

                return result;
              };
      },
      [times, PART]
    );

  /** GPU ms a frame and frames a second, over PHASE ms once settled. */
  const read = async () => {
    const samples = [];
    const timer = setInterval(() => samples.push(busy()), 250);

    const gaps = await page.evaluate(
      (phase) =>
        new Promise((resolve) => {
          const list = [];
          let frames = -30;
          let last = 0;
          let start = 0;

          const tick = (now) => {
            if (frames === 0) start = now;

            if (frames > 0) list.push(now - last);
            last = now;
            frames++;

            if (frames > 0 && now - start > phase) resolve(list);
            else requestAnimationFrame(tick);
          };

          requestAnimationFrame(tick);
        }),
      PHASE
    );

    clearInterval(timer);

    const frame = mean(gaps);

    return {
      gpu: (mean(samples.slice(3).filter(Number.isFinite)) / 100) * frame,
      fps: 1000 / frame,
    };
  };

  const each = [];
  const bases = [];
  let slowest = Infinity;

  await draw(1);

  let before = await read();

  for (let cycle = 0; cycle < CYCLES; cycle++) {
    await draw(TIMES);

    const many = await read();

    await draw(1);

    const after = await read();

    each.push((many.gpu - (before.gpu + after.gpu) / 2) / (TIMES - 1));
    bases.push(after.gpu);
    slowest = Math.min(slowest, many.fps);
    before = after;
  }

  const m = mean(each);

  const se = Math.sqrt(
    each.reduce((a, v) => a + (v - m) ** 2, 0) / (each.length - 1) / each.length
  );

  // Under the display's rate the busy share no longer measures a frame.
  console.log(
    `${label.padEnd(24)} ${PART} ${m.toFixed(3)} ±${se.toFixed(3)} ms a draw (frame ${mean(bases).toFixed(2)} ms, slowest spell ${slowest.toFixed(1)} fps${slowest < 58 ? ": too slow to trust, lower TIMES" : ""})`
  );

  await context.close();
}

await browser.close();
