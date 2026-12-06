// How much the clouds flicker and smear with the camera moving: the view's
// orbited (or walked) a step a frame at a made-up 60 fps with the cloud held
// (?freeze), FRAMES consecutive frames are kept, and then the camera's put
// back at each frame's pose and left to settle, for what that frame should
// have shown. Each argument is a page to film, `label=extra query`:
//
//   node scripts/perf/sweep.mjs "as it is=off=dof" "no substeps=off=dof,cloudsteps"
//
// Two figures a page, in levels of 255 over the sky's rows. "Off settled" is
// how far the moving frames are from the settled ones: smear and flicker
// together. "Frame to frame" is how much that difference changes from one
// frame to the next: flicker, and at a fast move the smear's edges sliding
// too.
//
// Env: VIEW the view's query (the city view under 2026-11-30's two broken
// layers), MOVE (orbit | walk), STEP degrees or metres a frame (0.15: 9
// degrees a second; 2 for a walk), FRAMES (24), LEAD frames of the move
// before filming (40), SETTLE frames a pose is left (72), TOP the share of
// the frame's rows from the top that's measured (0.27: the sky and no hills
// in the city view), RUN a folder name, PORT (3100). Writes the frames (m
// moving, s settled) and pictures of the worst of each figure (x8) to
// .cache/shots/sweep/<RUN>/<label>/.
//
// Needs ?cost for the camera's controls (src/components/scene/cost.ts). Two
// runs of the same code read within about 0.02 of each other in the share
// over 4 levels (2026-12-03). It can't judge ?off=cloudhistory: with no
// history a frame is the same moving or settled, and both figures read 0.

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
  "cam=1749480,5426450,170,1748650,5427380,20&t=2026-11-30T02:00:00Z&freeze";

const PORT = process.env.PORT ?? "3100";
const MOVE = process.env.MOVE ?? "orbit";
const STEP = Number(process.env.STEP ?? (MOVE === "orbit" ? 0.15 : 2));
const FRAMES = Number(process.env.FRAMES ?? 24);
const LEAD = Number(process.env.LEAD ?? 40);
const SETTLE = Number(process.env.SETTLE ?? 72);
const WARM = Number(process.env.WARM ?? 120);
const TOP = Number(process.env.TOP ?? 0.27);
const RUN = process.env.RUN ?? "run";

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
  const out = join(REPO, ".cache/shots/sweep", RUN, label);

  await mkdir(out, { recursive: true });

  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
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
      const c = globalThis.__cost.controls;

      if (kind === "orbit") c.rotate((step * Math.PI) / 180, 0, false);
      else c.forward(step, false);
    };

    window.__pose = () => {
      const c = globalThis.__cost.controls;
      const p = c.getPosition();
      const t = c.getTarget();

      return [p.x, p.y, p.z, t.x, t.y, t.z];
    };

    window.__place = (pose) =>
      globalThis.__cost.controls.setLookAt(...pose, false);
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
        globalThis.__cost?.layers &&
        globalThis.__cost?.controls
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

  const shot = async (name) => {
    const png = await page.screenshot({
      clip: { x: 0, y: 0, width: WIDTH, height: rows },
    });

    await writeFile(join(out, name), png);

    return sharp(png).greyscale().raw().toBuffer();
  };

  for (let i = 0; i < LEAD; i++) {
    await page.evaluate(
      ([kind, step]) => {
        window.__move(kind, step);

        return window.__step(1);
      },
      [MOVE, STEP]
    );
  }

  const moving = [];
  const poses = [];

  for (let f = 0; f < FRAMES; f++) {
    await page.evaluate(
      ([kind, step]) => {
        window.__move(kind, step);

        return window.__step(1);
      },
      [MOVE, STEP]
    );

    poses.push(await page.evaluate(() => window.__pose()));
    moving.push(await shot(`m${String(f).padStart(2, "0")}.png`));
  }

  const settled = [];

  for (let f = 0; f < FRAMES; f++) {
    await page.evaluate((pose) => window.__place(pose), poses[f]);

    for (let i = 0; i < SETTLE; i += 12) {
      await page.evaluate(() => window.__step(12));
    }

    settled.push(await shot(`s${String(f).padStart(2, "0")}.png`));
  }

  await context.close();

  const count = WIDTH * rows;
  let off = 0;
  let off8 = 0;
  let flick = 0;
  let flick4 = 0;
  let flick8 = 0;
  const worst = Buffer.alloc(count);
  const flicker = Buffer.alloc(count);

  for (let f = 0; f < FRAMES; f++) {
    for (let i = 0; i < count; i++) {
      const e = moving[f][i] - settled[f][i];

      off += Math.abs(e);

      if (Math.abs(e) > 8) off8++;

      worst[i] = Math.max(worst[i], Math.min(255, Math.abs(e) * 8));

      if (f > 0) {
        const d = Math.abs(e - (moving[f - 1][i] - settled[f - 1][i]));

        flick += d;

        if (d > 4) flick4++;

        if (d > 8) flick8++;

        flicker[i] = Math.max(flicker[i], Math.min(255, d * 8));
      }
    }
  }

  const raw = { raw: { width: WIDTH, height: rows, channels: 1 } };

  await sharp(worst, raw).png().toFile(join(out, "off.png"));
  await sharp(flicker, raw).png().toFile(join(out, "flicker.png"));

  const all = count * FRAMES;
  const pairs = count * (FRAMES - 1);
  const share = (n, of) => `${((n / of) * 100).toFixed(3)}%`;

  console.log(
    `${label.padEnd(22)} off settled: mean ${(off / all).toFixed(3)}, over 8: ${share(off8, all)} | frame to frame: mean ${(flick / pairs).toFixed(3)}, over 4: ${share(flick4, pairs)}, over 8: ${share(flick8, pairs)}`
  );
}

await browser.close();
