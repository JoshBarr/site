// PORT=3000 node scripts/perf/flyover.mjs
// One fresh browser, two continuous laps. LEGS=0,1,2 LAPS=1 for a local
// check. Keep FRAMES=150 for comparisons, as it determines flight speed.
// EXTRA=memory records tile storage at each leg. PHONE=1 runs the mobile
// quality settings in a touch viewport on the same desktop GPU.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const {
  PORT = "3000",
  OUT = ".cache/perf/flyover",
  TIME = "2026-11-10T00:00:00Z",
  WEATHER = "cloud=50&rain=0&wind=8,340",
  EXTRA = "",
  INFO = "1",
} = process.env;

// Easting and northing relative to Wellington's origin, elevation, bearing
// anticlockwise from east, pitch below horizontal. Last leg closes the loop.
const route = [
  ["Runway", 3100, -6500, 70, 95, 10],
  ["Miramar", 3440, -4230, 220, 138, 15],
  ["Mt Victoria", 2100, -2300, 330, 148, 22],
  ["Te Aro", 1080, -1730, 145, 118, 22],
  ["CBD", 665, -628, 194, 89, 22],
  ["Quays", 1080, 48, 85, 124, 18],
  ["Rail yard", 1430, 1060, 115, 75, 15],
  ["Kaiwharawhara", 2260, 2270, 150, 62, 17],
  ["Ngauranga", 2440, 3410, 160, 40, 14],
  ["SH2", 4600, 4260, 160, 31, 16],
  ["Petone", 9430, 5750, 137, 46, 21],
  ["Hutt", 11600, 8820, 210, 115, 21],
  ["Belmont", 11300, 12040, 680, 154, 25],
  ["Porirua East", 8600, 16340, 390, 183, 20],
  ["Porirua", 5760, 17310, 260, 232, 17],
  ["Tawa", 4860, 12440, 540, 250, 18],
  ["Johnsonville", 3070, 6800, 565, 245, 17],
  ["Khandallah", 650, 3900, 580, 240, 15],
  ["Wilton", -1930, 830, 420, 213, 20],
  ["Karori", -3050, -120, 355, 280, 24],
  ["Zealandia", -3030, -2280, 485, 332, 23],
  ["Brooklyn", -1520, -3150, 455, 380, 19],
  ["Newtown", 790, -3230, 270, 350, 21],
  ["Lyall Bay", 2070, -5680, 220, 368, 18],
];

const legs = process.env.LEGS?.split(",").map(Number) ?? route.map((_, i) => i);
const laps = Number(process.env.LAPS ?? 2);
const frames = Number(process.env.FRAMES ?? 150);
const east = 1748000;
const north = 5428000;
const late = 20;

assert.ok(legs.every((i) => Number.isInteger(i) && route[i]));

assert.ok([laps, frames].every((n) => Number.isInteger(n) && n > 0));

async function fly({ route, legs, laps, frames, east, north, late }) {
  const { controls, renderer, scenePass, ao, memory } = window.__cost;
  const log = window.__longFrames;
  const queue = renderer.backend.device.queue;
  const { submit } = queue;
  const { frame } = log;
  const tick = () => new Promise(requestAnimationFrame);
  const lerp = (a, b, t) => a + (b - a) * t;
  const data = [];
  const storage = [];

  const sample = (lap, name) => {
    storage.push({ lap, name, ...memory.snapshot() });
    memory.resetPeaks();
  };

  let start, end;

  log.frame = (...args) => {
    start = performance.now();
    end = undefined;
    frame(...args);
  };

  queue.submit = function (commands) {
    submit.call(this, commands);
    end = performance.now();
  };

  try {
    if (memory) sample(0, "start");
    let previous = await tick();
    let callback = performance.now();

    for (let lap = 1; lap <= laps; lap++) {
      for (const leg of legs) {
        const p = route[leg],
          q = route[(leg + 1) % route.length];

        const turn = ((q[4] - p[4] + 540) % 360) - 180;
        const from = previous;
        let missed = 0;

        for (let f = 0; f < frames; f++) {
          const t = f / frames;

          const x = lerp(p[1], q[1], t),
            z = -lerp(p[2], q[2], t),
            y = lerp(p[3], q[3], t);

          const yaw = ((p[4] + turn * t) * Math.PI) / 180;
          const pitch = (lerp(p[5], q[5], t) * Math.PI) / 180;
          const distance = Math.max(100, y * 2.7);

          const target = [
            x + distance * Math.cos(yaw),
            y - distance * Math.tan(pitch),
            z - distance * Math.sin(yaw),
          ];

          controls.setLookAt(x, y, z, ...target, false);
          start = end = undefined;
          const now = await tick();
          const wall = performance.now();

          if (start === undefined || end === undefined)
            throw Error("Missing scene submission");

          const gap = now - previous;

          if (gap > late) missed++;
          data.push({
            lap,
            leg,
            name: p[0],
            f,
            gap,
            cb: wall - callback,
            cpu: end - start,
            scale: scenePass.getResolutionScale(),
            ao: ao?.shown,
            notes: log.noted,
            cam: [
              east + x,
              north - z,
              y,
              east + target[0],
              north - target[2],
              target[1],
            ].map((v) => +v.toFixed(2)),
          });
          previous = now;
          callback = wall;
        }

        const fps = ((1000 * frames) / (previous - from)).toFixed(2);
        console.log("leg", lap, p[0], fps, "fps,", missed, "late");

        if (memory) sample(lap, p[0]);
      }
    }

    return { rows: data, storage };
  } finally {
    log.frame = frame;
    queue.submit = submit;
  }
}

function summary(samples) {
  const gaps = samples.map((r) => r.gap).sort((a, b) => a - b);
  const cpu = samples.map((r) => r.cpu).sort((a, b) => a - b);
  const count = gaps.length;
  const missed = gaps.filter((t) => t > late).length;
  const fixed = (n) => +n.toFixed(2);

  return {
    frames: count,
    fps: fixed((1000 * count) / gaps.reduce((s, g) => s + g, 0)),
    late: missed,
    latePercent: fixed((100 * missed) / count),
    p95: fixed(gaps[Math.floor(count * 0.95)]),
    max: fixed(gaps.at(-1)),
    cpuMedian: fixed(cpu[Math.floor(count * 0.5)]),
    cpuP95: fixed(cpu[Math.floor(count * 0.95)]),
    cpuP99: fixed(cpu[Math.floor(count * 0.99)]),
    cpuMax: fixed(cpu.at(-1)),
    minScale: Math.min(...samples.map((s) => s.scale)),
    minAO: samples.every((s) => Number.isFinite(s.ao))
      ? Math.min(...samples.map((s) => s.ao))
      : null,
  };
}

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: false,
  args: [
    "--enable-unsafe-webgpu",
    "--window-position=-2400,0",
    "--disable-backgrounding-occluded-windows",
  ],
});

try {
  const phone = process.env.PHONE === "1";

  const viewport = phone
    ? { width: 390, height: 844 }
    : { width: 1440, height: 704 };

  const page = await browser.newPage(
    phone
      ? { viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }
      : { viewport, deviceScaleFactor: 2 }
  );

  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.text().startsWith("leg ")) console.log(m.text());

    if (m.type() === "error" && /WebGPU|THREE/.test(m.text()))
      errors.push(m.text().slice(0, 200));
  });

  // The historical starting view looks 400 m ahead before movement begins.
  const [, x, n, h, yaw, pitch] = route[legs[0]],
    rad = Math.PI / 180;

  const cam = [
    east + x,
    north + n,
    h,
    east + x + 400 * Math.cos(yaw * rad),
    north + n + 400 * Math.sin(yaw * rad),
    h - 400 * Math.tan(pitch * rad),
  ];

  const url = `http://localhost:${PORT}/scene?cam=${cam.join(",")}&cost&longframes=40&t=${TIME}&${WEATHER}&${EXTRA}`;
  await page.goto(url, { timeout: 60000 });
  await page.waitForFunction(
    () =>
      window.__cost?.controls &&
      document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 90000 }
  );

  if (INFO === "1")
    await page.getByRole("button", { name: "Scene info", exact: true }).click();
  await page.waitForTimeout(3500);
  assert.equal(
    await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
    phone
  );

  const { rows, storage } = await page.evaluate(fly, {
    route,
    legs,
    laps,
    frames,
    east,
    north,
    late,
  });

  await writeFile(OUT + "/frames.json", JSON.stringify(rows));

  if (new URL(url).searchParams.has("memory")) {
    assert.equal(storage.length, legs.length * laps + 1);
    await writeFile(OUT + "/memory.json", JSON.stringify(storage, null, 2));
  }

  assert.deepEqual(errors.slice(0, 3), []);
  assert.equal(rows.length, legs.length * laps * frames);

  const results = Array.from({ length: laps }, (_, i) =>
    summary(rows.filter((r) => r.lap === i + 1))
  );

  const byLeg = legs.map((leg) => ({
    name: route[leg][0],
    ...summary(rows.filter((r) => r.leg === leg)),
  }));

  const report = {
    url,
    viewport,
    phone,
    info: INFO === "1",
    framesPerLeg: frames,
    lateAboveMs: late,
    laps: results,
    byLeg,
    total: summary(rows),
  };

  await writeFile(OUT + "/summary.json", JSON.stringify(report, null, 2));
  console.table([...results, report.total]);
  console.log(OUT);
} finally {
  await browser.close();
}
