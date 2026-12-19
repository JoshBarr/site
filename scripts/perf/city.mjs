// node scripts/perf/city.mjs 3000 3000:signeddof
// The two city views with a running clock and Scene info open. Give one
// local port per build, optionally followed by the ?off= list to compare.
// WebDriver disables adaptive quality by default. GOVERNOR=1 opts back
// into the site's policy. SCALE=0.8 fixes the main pass at another size.
// ROUNDS=2 reverses the order on the second round. MS=6000 samples for 6 s.
// PHONE=1 selects a touch viewport in desktop Chrome. WEBGL=1 tests fallback.
// MOVE=1 orbits 7.5 degrees either side of the selected camera.
// MOVE=zoom dollies by 14.5% of the initial distance to the target.
// MOVE=walk moves forward and back by 10% of that distance.
// DISTRICTS=1 selects the CBD, Miramar and Kilbirnie, in that order.
// SWING=35 widens the orbit to 35 degrees each way to cross street tiles.
// Compare 3000 with 3000:orbitao,distantfacades for the building changes.
// Each JSON sample records refresh requests admitted and AO maps drawn.
// SWEEPS=3 repeats the orbit three times during the sample window.
// CAM=... replaces the pair with the six coordinates from a shared view.
// WIDTH and HEIGHT override the desktop viewport. TIME accepts an ISO date.
// BENCH_60HZ=1 opts out of energy saver in a disposable test profile only.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { replayScene } from "../shots/browser.mjs";

const cameras = process.env.CAM
  ? [process.env.CAM]
  : process.env.DISTRICTS === "1"
    ? [
        "1749030,5427500,176,1748640,5427860,45",
        "1751830,5424450,122,1752150,5424830,7",
        "1750810,5424010,134,1750390,5424410,8",
      ]
    : [
        "1750624.63,5425215.81,825.47,1749524.53,5427381.43,150",
        "1750420.75,5422605.67,1048.71,1750152.74,5427582.92,150",
      ];

const ports = process.argv.slice(2);

if (!ports.length) ports.push("3000");

const folder = process.env.OUT ?? ".cache/perf/city";
const phone = process.env.PHONE === "1";

const motion =
  { 1: "orbit", zoom: "zoom", walk: "walk" }[process.env.MOVE] ?? "still";

const moving = motion !== "still";
const sweeps = Number(process.env.SWEEPS ?? 1);
const rounds = Number(process.env.ROUNDS ?? 1);
const ms = Number(process.env.MS ?? 6500);
const webgl = process.env.WEBGL === "1";
const fixed = process.env.SCALE;
const governed = process.env.GOVERNOR === "1";
const cloud = Number(process.env.CLOUD ?? 0);

const viewport = {
  width: Number(process.env.WIDTH ?? 1407),
  height: Number(process.env.HEIGHT ?? 706),
};

await mkdir(folder, { recursive: true });

// As in cost.mjs. Device utilisation includes the compositor and any other
// GPU clients. Only compare like runs on an otherwise quiet Mac.
function busy() {
  const data = execFileSync(
    "ioreg",
    ["-r", "-d", "1", "-w", "0", "-c", "IOAccelerator"],
    { encoding: "utf8" }
  );

  return Number(data.match(/"Device Utilization %"=(\d+)/)?.[1] ?? NaN);
}

async function measure({ duration, motion, cycles, swing }) {
  const { renderer, scenePass, controls, ao, refresh, camera } = window.__cost;
  const canvas = renderer.domElement;

  const intervals = [],
    scales = [];

  const visibility = [];

  const raf = () => new Promise(requestAnimationFrame);
  const start = await raf();
  const initial = refresh?.();
  const initialAO = ao?.draws;
  const origin = camera.position.clone();
  const distance = origin.distanceTo(controls.getTarget());
  let travel = 0;
  let t = start;
  let previous = 0;

  do {
    const offset = Math.sin((2 * Math.PI * cycles * (t - start)) / duration);

    if (motion === "orbit") {
      controls.rotate(
        ((Math.PI * swing) / 180) * (offset - previous),
        0,
        false
      );
    } else if (motion === "zoom") {
      controls.dollyTo(distance * (1 - 0.145 * offset), false);
    } else if (motion === "walk") {
      controls.forward(0.1 * distance * (offset - previous), false);
    }

    previous = offset;

    const last = t;
    t = await raf();
    intervals.push(t - last);
    travel = Math.max(travel, camera.position.distanceTo(origin));
    scales.push(scenePass.getResolutionScale());

    if (ao) visibility.push(ao.shown);
  } while (t - start < duration);

  const final = refresh?.();
  const count = (job) => Object.values(job.counts).reduce((n, k) => n + k, 0);
  const refreshes = {};

  if (final) {
    for (const [key, job] of Object.entries(final.jobs)) {
      refreshes[key] = count(job) - count(initial.jobs[key]);
    }
  }

  if (initialAO !== undefined) refreshes.ao = ao.draws - initialAO;

  return {
    motion,
    orbit: motion === "orbit",
    cycles,
    swing,
    travel,
    sceneFrames: final ? final.frame - initial.frame : null,
    refreshes,
    width: canvas.width,
    height: canvas.height,
    webgl: !renderer.backend.isWebGPUBackend,
    mobile: matchMedia("(pointer: coarse)").matches,
    info: document.querySelector('section[aria-label="Scene info"]').innerText,
    intervals,
    scales,
    visibility,
  };
}

async function run(browser, spec, view, round) {
  const [port, off] = spec.split(":");

  const page = await browser.newPage(
    phone
      ? {
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: true,
          deviceScaleFactor: 3,
        }
      : { viewport, deviceScaleFactor: 2 }
  );

  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /WebGPU|THREE|WebGL/.test(m.text()))
      errors.push(m.text().slice(0, 200));
  });
  await replayScene(page);

  const params = new URLSearchParams({
    cam: cameras[view],
    t: process.env.TIME ?? "2026-12-17T11:40:00Z",
    cloud: String(cloud),
    wind: "8,340",
    rain: "0",
    cost: "",
  });

  if (fixed) params.set("scale", fixed);
  else if (governed) params.set("governor", "");

  if (off) params.set("off", off);

  if (webgl) params.set("webgl", "");
  await page.goto("http://localhost:" + port + "/?" + params, {
    timeout: 60000,
  });
  await page.waitForFunction(
    () =>
      window.__cost?.controls &&
      document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 90000 }
  );
  await page.getByRole("button", { name: "Scene info", exact: true }).click();
  await page.waitForTimeout(3000);
  const readings = [];

  const timer =
    process.platform === "darwin"
      ? setInterval(() => readings.push(busy()), 250)
      : undefined;

  let sample;

  try {
    sample = await page.evaluate(measure, {
      duration: ms,
      motion,
      cycles: sweeps,
      swing: Number(process.env.SWING ?? 7.5),
    });
  } finally {
    clearInterval(timer);
  }

  assert.deepEqual(errors, []);
  assert.equal(sample.mobile, phone);
  assert.equal(sample.webgl, webgl);

  if (moving)
    assert.ok(sample.travel > 0, "Camera stayed still during " + motion);
  const name = [view + 1, spec.replace(":", "-"), round].join("_");
  const file = folder + "/" + name;
  await page.screenshot({ path: file + ".png" });
  await page.close();
  const mean = (a) => a.reduce((sum, t) => sum + t, 0) / a.length;
  const dt = sample.intervals;
  const sorted = dt.slice().sort((a, b) => a - b);
  const utilisation = readings.slice(3).filter(Number.isFinite);

  const summary = {
    name,
    fps: 1000 / mean(dt),
    sceneFps:
      sample.sceneFrames === null
        ? null
        : (1000 * sample.sceneFrames) / (dt.length * mean(dt)),
    p95: sorted[Math.floor(sorted.length * 0.95)],
    late: (100 * dt.filter((t) => t > 21).length) / dt.length,
    scale: mean(sample.scales),
    gpu: utilisation.length ? (mean(utilisation) * mean(dt)) / 100 : null,
  };

  await writeFile(
    file + ".json",
    JSON.stringify({ summary, params: params.toString(), sample, readings })
  );
  console.log(
    name,
    ...[
      summary.fps,
      summary.sceneFps,
      summary.p95,
      summary.late,
      summary.scale,
      summary.gpu,
    ].map((n) => n?.toFixed(2) ?? "-")
  );
}

const options = {
  executablePath:
    process.env.CHROME ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: false,
  args: [
    "--enable-unsafe-webgpu",
    "--window-position=-2400,0",
    "--disable-backgrounding-occluded-windows",
  ],
};

async function benchmark(browser) {
  // A blank page catches Chrome's 30 Hz energy saver ceiling before we
  // mistake it for the price of drawing Wellington.
  const blank = await browser.newPage();

  const hz = await blank.evaluate(async () => {
    const tick = () => new Promise(requestAnimationFrame);
    await tick();
    const first = await tick();
    let last;

    for (let i = 0; i < 30; i++) last = await tick();

    return 30000 / (last - first);
  });

  await blank.close();
  console.log("Blank page Hz", hz.toFixed(1));

  if (hz < 55)
    console.warn("Browser refresh below target. Check energy saver.");
  console.log(
    "view_port_round RAF-FPS scene-FPS p95-ms late-% scale est-device-busy-ms"
  );

  for (let r = 0; r < rounds; r++) {
    for (const view of cameras.keys()) {
      const order = (view + r) % 2 ? ports.slice().reverse() : ports;

      for (const spec of order) await run(browser, spec, view, r);
    }
  }
}

// Preserve the ordinary browser policy unless a controlled run is requested.
const dir =
  process.env.BENCH_60HZ === "1"
    ? await mkdtemp(join(tmpdir(), "wellington-city-"))
    : null;

try {
  if (dir) {
    const settings = {
      performance_tuning: { battery_saver_mode: { state: 0 } },
    };

    await writeFile(join(dir, "Local State"), JSON.stringify(settings));
  }

  const session = dir
    ? await chromium.launchPersistentContext(dir, options)
    : await chromium.launch(options);

  try {
    await benchmark(dir ? session.browser() : session);
  } finally {
    await session.close();
  }
} finally {
  if (dir) await rm(dir, { recursive: true, force: true });
}
