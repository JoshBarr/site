// Measure popping as distant trees thin out. Hold the clock, step the
// frames and compare consecutive crops of the hills.
// Each argument is a page to film, `label=extra query`:
//
//   node scripts/perf/swaps.mjs "default=" "earlier=treefull=2500"
//
// Three moves. "full" (the default) leaves the camera where it is and
// brings the distance the thinning starts at nearer, STEP thousandths a
// frame: the same swaps as drawing away, with nothing else in the frame
// moving, so what changes is the swaps. "walk" walks forward STEP metres a
// frame and "orbit" turns STEP degrees: those have the shimmer of
// everything that moves in them too, which is most of what they read, and
// are for what a swap looks like among it (and for what happens as tiles
// load).
//
// Figures, in levels of 255: each frame's averaged over 8 px squares, and a
// square that changes by over 2, 4 or 8 levels in a frame is a patch that
// changed together, which is what's seen as a pop; a tree fading a pixel at
// a time moves a square's average hardly at all. "Most" is the biggest
// change of any square. Then the frames with the most squares over 4.
//
// Env: VIEW the view's query (bush across the harbour, clear, no wind),
// MOVE (full | walk | orbit), STEP (0.75, 2, 0.15), FRAMES (90), CLIP
// "x,y,w,h" in css px of a 1420 x 688 window at two device pixels to one
// (the hills in the default view), RUN a folder name, PORT (3100). Writes
// the frames to .cache/shots/swaps/<RUN>/<label>/.
//
// Needs ?cost for the camera's controls and the trees' distance
// (src/components/scene/cost.ts). With the camera still, a run repeats to
// the figure; with it moving, the shoreline's and the houses' shimmer are
// the biggest things in the default crop, not the trees.

import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(REPO + "/");
const { chromium } = require("playwright-core");
const sharp = require("sharp");

const VIEW =
  process.env.VIEW ??
  "cam=1755500,5428500,500,1761000,5430000,150&t=2026-11-10T00:00:00Z&cloud=0&rain=0&wind=0,340&freeze";

const PORT = process.env.PORT ?? "3100";
const MOVE = process.env.MOVE ?? "full";

const STEP = Number(
  process.env.STEP ?? { full: 0.75, walk: 2, orbit: 0.15 }[MOVE]
);

const FRAMES = Number(process.env.FRAMES ?? 90);
const WARM = 60;
const RUN = process.env.RUN ?? "run";

const [X, Y, W, H] = (process.env.CLIP ?? "500,280,920,170")
  .split(",")
  .map(Number);

const SCALE = 2;
const BLOCK = 8;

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

for (const arg of process.argv.slice(2)) {
  const [label, ...rest] = arg.split("=");
  const extra = rest.join("=");
  const out = join(REPO, ".cache/shots/swaps", RUN, label);

  await mkdir(out, { recursive: true });

  const context = await browser.newContext({
    viewport: { width: 1420, height: 688 },
    deviceScaleFactor: SCALE,
  });

  const page = await context.newPage();

  page.on("pageerror", (e) =>
    console.log("pageerror", e.message.slice(0, 300))
  );

  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    const realNow = performance.now.bind(performance);
    let now = 0;
    let queue = [];
    let held = false;
    let id = 1e6;

    window.__hold = () => {
      held = true;
      now = realNow();
      performance.now = () => now;
    };

    window.requestAnimationFrame = (callback) => {
      if (!held) return real(callback);

      queue.push(callback);

      return ++id;
    };

    window.__step = (count = 1) => {
      for (let i = 0; i < count; i++) {
        now += 1000 / 60;

        const run = queue;

        queue = [];

        for (const callback of run) callback(now);
      }

      return new Promise((done) => real(() => real(() => done(queue.length))));
    };

    window.__move = (kind, step) => {
      const { controls, trees } = globalThis.__cost;

      if (kind === "full") trees.full.value *= 1 - step / 1000;
      else if (kind === "orbit") {
        controls.rotate((step * Math.PI) / 180, 0, false);
      } else controls.forward(step, false);
    };
  });

  await page.goto(
    `http://localhost:${PORT}/scene?${VIEW}${extra ? `&${extra}` : ""}&cost`
  );

  await page.waitForFunction(
    (quiet) => {
      const status = document.querySelector("[role=status][data-settled]");
      const now = performance.now();
      const state = (window.__settle ??= { since: now });

      if (!status || status.getAttribute("data-loads") !== "0") {
        state.since = now;
      }

      return (
        now - state.since >= quiet &&
        globalThis.__cost?.controls &&
        globalThis.__cost?.trees
      );
    },
    3000,
    { timeout: 180_000, polling: 100 }
  );

  await page.waitForTimeout(4000);
  await page.evaluate(() => window.__hold());
  await page.waitForTimeout(300);

  for (let i = 0; i < WARM; i += 10) {
    await page.evaluate(() => window.__step(10));
  }

  // Each frame as its squares' averages.
  const across = Math.floor((W * SCALE) / BLOCK);
  const down = Math.floor((H * SCALE) / BLOCK);
  const frames = [];

  for (let f = 0; f < FRAMES; f++) {
    await page.evaluate(
      ([kind, step]) => {
        window.__move(kind, step);

        return window.__step(1);
      },
      [MOVE, STEP]
    );

    const png = await page.screenshot({
      clip: { x: X, y: Y, width: W, height: H },
    });

    await writeFile(join(out, `m${String(f).padStart(3, "0")}.png`), png);

    const pixels = await sharp(png).greyscale().raw().toBuffer();
    const squares = new Float32Array(across * down);

    for (let y = 0; y < down * BLOCK; y++) {
      for (let x = 0; x < across * BLOCK; x++) {
        squares[Math.floor(y / BLOCK) * across + Math.floor(x / BLOCK)] +=
          pixels[y * W * SCALE + x] / (BLOCK * BLOCK);
      }
    }

    frames.push(squares);
  }

  await context.close();

  const over = [2, 4, 8].map(() => 0);
  const busiest = [];
  let mean = 0;
  let most = 0;

  for (let f = 1; f < FRAMES; f++) {
    let changed = 0;

    for (let i = 0; i < across * down; i++) {
      const d = Math.abs(frames[f][i] - frames[f - 1][i]);

      mean += d;
      most = Math.max(most, d);
      [2, 4, 8].forEach((levels, k) => d > levels && over[k]++);

      if (d > 4) changed++;
    }

    busiest.push([changed, f]);
  }

  const pairs = (FRAMES - 1) * across * down;
  const share = (n) => `${((n / pairs) * 100).toFixed(3)}%`;

  busiest.sort((a, b) => b[0] - a[0]);

  console.log(
    `${label}: mean ${(mean / pairs).toFixed(3)} levels a frame; squares over 2: ${share(over[0])}, over 4: ${share(over[1])}, over 8: ${share(over[2])}; most ${most.toFixed(1)}. Busiest frames: ${busiest
      .slice(0, 3)
      .map(([n, f]) => `${f} (${n} squares over 4)`)
      .join(", ")}.`
  );
}

await browser.close();
