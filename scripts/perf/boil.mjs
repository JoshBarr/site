// How much the clouds boil: FRAMES consecutive frames at a made-up 60 fps,
// the camera still and the wind moving the cloud, and for each pixel of the
// sky how far it wobbles about its own steady drift (its RMS about a
// straight-line fit), in levels of 255. Each argument is a page to film,
// `label=extra query`:
//
//   node scripts/perf/boil.mjs "as it is=off=dof" "no substeps=off=dof,cloudsteps"
//
// Env: VIEW the view's query (the city view under 2026-11-30's two broken
// layers, wind 8 m/s; give ?wind= with your own, or the wind's whatever is
// live), TOP the share of the frame's rows from the top that's measured
// (0.45: the sky), FRAMES (48), WARM frames stepped first for the history to
// settle (120), RUN a folder name, PORT (3100). Writes the frames and a
// picture of the boil (×64) to .cache/shots/boil/<RUN>/<label>/.
//
// The page's clock and frames are held and stepped from here, and the cloud
// layers' drift is put back to where it began before filming (with ?cost
// the page hands the layers over, src/components/scene/cost.ts), so every
// run films the same sky: three runs of the same code read 0.45 to 0.47% of
// pixels over 1 level (2026-12-02). The first page after the dev server has
// built anew reads high: film it twice. `off=dof` keeps the lens blur out
// of it. What isn't cloud boils too (turbines, aircraft): look at boil.png
// before believing a figure, and at the frames before calling less boil
// better, since a change that draws less far cloud boils less.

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
  "cam=1749480,5426450,170,1748650,5427380,20&t=2026-11-30T02:00:00Z&wind=8,340";

const PORT = process.env.PORT ?? "3100";
const FRAMES = Number(process.env.FRAMES ?? 48);
const WARM = Number(process.env.WARM ?? 120);
const TOP = Number(process.env.TOP ?? 0.45);
const RUN = process.env.RUN ?? "run";

/** The page's size, CSS px. */
const WIDTH = 1280;
const HEIGHT = 800;

const rows = Math.round(HEIGHT * TOP);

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
  const out = join(REPO, ".cache/shots/boil", RUN, label);

  await mkdir(out, { recursive: true });

  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
  });

  const page = await context.newPage();

  page.on("pageerror", (e) =>
    console.log("pageerror", e.message.slice(0, 300))
  );

  // Once held, the page's frames are run from here, each 1/60 s on from
  // the last by its own clock.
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

    // Resolves once the frames are on screen, with how many callbacks wait.
    window.__step = (count = 1) => {
      for (let i = 0; i < count; i++) {
        now += 1000 / 60;

        const run = queue;

        queue = [];

        for (const callback of run) callback(now);
      }

      return new Promise((done) => real(() => real(() => done(queue.length))));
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

      return now - state.since >= quiet && globalThis.__cost?.layers;
    },
    3000,
    { timeout: 180_000, polling: 100 }
  );

  await page.waitForTimeout(4000);

  await page.evaluate(() => {
    window.__hold();

    for (const layer of Object.values(globalThis.__cost.layers)) {
      layer.offset.value.set(0, 0);
    }
  });

  await page.waitForTimeout(300);

  for (let i = 0; i < WARM; i += 10) {
    await page.evaluate(() => window.__step(10));
  }

  const frames = [];

  for (let f = 0; f < FRAMES; f++) {
    const waiting = await page.evaluate(() => window.__step(1));

    if (f === 0 && !waiting)
      console.log("warning: the page asked for no frame");

    const png = await page.screenshot({
      clip: { x: 0, y: 0, width: WIDTH, height: rows },
    });

    await writeFile(join(out, `f${String(f).padStart(2, "0")}.png`), png);
    frames.push(await sharp(png).greyscale().raw().toBuffer());
  }

  await context.close();

  // Each pixel's RMS about its own straight line through the frames.
  const count = WIDTH * rows;
  const middle = (FRAMES - 1) / 2;
  const boil = Buffer.alloc(count);
  let spread = 0;

  for (let f = 0; f < FRAMES; f++) spread += (f - middle) ** 2;

  let sum = 0;
  let over1 = 0;
  let over2 = 0;

  for (let i = 0; i < count; i++) {
    let mean = 0;

    for (let f = 0; f < FRAMES; f++) mean += frames[f][i];
    mean /= FRAMES;

    let slope = 0;

    for (let f = 0; f < FRAMES; f++) {
      slope += (f - middle) * (frames[f][i] - mean);
    }

    slope /= spread;

    let squares = 0;

    for (let f = 0; f < FRAMES; f++) {
      squares += (frames[f][i] - mean - slope * (f - middle)) ** 2;
    }

    const rms = Math.sqrt(squares / FRAMES);

    boil[i] = Math.min(255, rms * 64);
    sum += rms;

    if (rms > 1) over1++;

    if (rms > 2) over2++;
  }

  await sharp(boil, { raw: { width: WIDTH, height: rows, channels: 1 } })
    .png()
    .toFile(join(out, "boil.png"));

  const share = (n) => `${((n / count) * 100).toFixed(3)}%`;

  console.log(
    `${label.padEnd(24)} mean ${(sum / count).toFixed(4)} levels, over 1: ${share(over1)}, over 2: ${share(over2)}`
  );
}

await browser.close();
