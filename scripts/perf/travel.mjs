// Stream across Wellington from the airport to Karori, then hold for
// late arrivals. Run against a dev server with a quiet GPU, for example
// PORT=3000 node scripts/perf/travel.mjs
// ROUTE=north flies through the northern suburbs with Scene info open.
// PORT=3000 ROUTE=north FRAMES=540 node scripts/perf/travel.mjs
// ROUTE=karori holds W from Karori through Wilton towards Johnsonville.
// PORT=3000 ROUTE=karori LIVE=1 node scripts/perf/travel.mjs
// FRAMES=160 for a faster crossing, HEIGHT=900 for a taller screen.
// TILES=1 counts tile requests and indirect draws in the streaming layers.
// ROUTE=owen follows 750 m of Owen Street and measures resident roadside buffers.
// Each run uses a new browser. Give the scene time for its first sweep.

import { chromium } from "playwright-core";

const port = process.env.PORT ?? "3100";
const owen = process.env.ROUTE === "owen";
const karori = process.env.ROUTE === "karori";
const north = karori || process.env.ROUTE === "north";
const live = process.env.LIVE === "1";

const view = owen
  ? "cam=1749291,5425350,48,1749297,5425310,44&freeze"
  : karori
    ? "cam=1744530,5426490,554,1745417,5427550,150"
    : north
      ? "cam=1748580.45,5431788.66,554.19,1749741.99,5432538.3,149.8"
      : "shot=airport&freeze";

const tiles = process.env.TILES === "1";
const frames = Number(process.env.FRAMES ?? (owen ? 1350 : karori ? 700 : 300));
const height = Number(process.env.HEIGHT ?? (north ? 704 : 688));
const time = process.env.TIME ?? "2026-11-10T00:00:00Z";

const browser = await chromium.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: false,
  args: [
    "--enable-unsafe-webgpu",
    "--window-position=-2400,0",
    "--disable-backgrounding-occluded-windows",
    "--enable-precise-memory-info",
  ],
});

try {
  const page = await browser.newPage({
    viewport: { width: north ? 1440 : 1420, height },
    deviceScaleFactor: 2,
  });

  const requests = new Map();

  if (tiles) {
    // Include the initial sweep. Repeated URLs can hit the browser cache
    // but still cost a decode and upload.
    page.on("request", (request) => {
      const url = new URL(request.url());

      const layer = url.pathname.match(
        /^\/(?:details\/)?(terrain|trees|buildings|fences)(?:-baked)?\/(?:wellington\/)?(?:\d+\/|-?\d+_-?\d+\.bin$)/
      )?.[1];

      if (!layer) return;
      let stats = requests.get(layer);

      if (!stats) {
        stats = { count: 0, urls: new Set() };
        requests.set(layer, stats);
      }

      stats.count++;
      stats.urls.add(url.href);
    });
  }

  page.on("pageerror", (error) => console.error(error.message));

  if (owen) {
    page.on("response", (r) => {
      if (r.status() >= 400)
        console.warn(r.status(), new URL(r.url()).pathname);
    });
    page.on("console", (message) => {
      if (message.type() === "error")
        console.error(message.text().slice(0, 320));
    });
  }

  const weather = live
    ? ""
    : `&t=${time}&rain=0&wind=8,340&cloud=${north ? 85 : 50}`;

  await page.goto(
    `http://localhost:${port}/scene?${view}${weather}&cost&longframes`
  );
  await page.waitForFunction(
    () =>
      window.__cost?.controls &&
      document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 60000 }
  );

  if (north) await page.locator('button[aria-label="Scene info"]').click();
  await page.waitForTimeout(north ? 4000 : 3200);

  const run = async ({ frames, tiles, north, karori, owen }) => {
    const { controls, renderer, scenePass } = window.__cost;
    const log = window.__longFrames;
    const origin = controls.getPosition();
    const aim = controls.getTarget();
    const heading = Math.atan2(aim.z - origin.z, aim.x - origin.x);
    const turn = Math.PI * 2 + Math.atan2(-3100, -7000) - heading;

    const distance = north
      ? Math.hypot(aim.x - origin.x, aim.z - origin.z)
      : 1300;

    const drop = north ? origin.y - aim.y : 250;
    const raf = () => new Promise(requestAnimationFrame);
    const samples = [];

    // Measure CPU work from usePacing to the last GPU submission.
    // Record both the display timeline and actual time between callbacks.
    // A long CPU frame can finish late without skipping a display tick.
    const queue = renderer.backend.device.queue;
    const { submit } = queue;
    const { frame } = log;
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

    log.reset();
    let previous = await raf();
    let lastCallback = performance.now();
    const heap = () => performance.memory.usedJSHeapSize;
    const before = heap();
    const indirect = new Map();

    if (tiles) {
      // Three counts an entire indirect list as one object. WebGPU
      // encodes a separate draw for every offset in the list.
      const { backend } = renderer;
      const { draw } = backend;

      backend.draw = function (renderObject, info) {
        const offsets = renderObject.geometry?.indirectOffset;

        if (Array.isArray(offsets)) {
          let root = renderObject.object;

          while (root.parent && !root.parent.isScene) root = root.parent;
          const name = root.name || "unnamed";
          indirect.set(name, (indirect.get(name) ?? 0) + offsets.length);
        }

        return draw.call(this, renderObject, info);
      };
    }

    const forward = (type) =>
      window.dispatchEvent(
        new KeyboardEvent(type, {
          code: "KeyW",
          key: "w",
          bubbles: true,
          cancelable: true,
        })
      );

    if (karori) forward("keydown");

    // Local east and drawn eye height every 50 m south. Keep both runs
    // independent of streamed terrain and the changing street assets.
    const east = [
      1291, 1298, 1306, 1315, 1325, 1336, 1346, 1357, 1367, 1377, 1387, 1397,
      1408, 1418, 1429, 1439, 1449,
    ];

    const eye = [
      48, 47, 43, 39, 37, 37, 39, 41, 40, 40, 41, 42, 42, 43, 46, 48, 50,
    ];

    const sample = (v, t) =>
      v[Math.floor(t)] + (v[Math.floor(t) + 1] - v[Math.floor(t)]) * (t % 1);

    const streets = window.__cost.scene.getObjectByName("local streets");
    const edges = streets?.children.find((o) => o.isGroup);

    if (owen && !edges) throw Error("Wellington streets unavailable");
    const peak = { pages: 0, bytes: 0, triangles: 0 };

    for (let i = 1; i <= frames + 140; i++) {
      if (karori && i === frames + 1) forward("keyup");

      if (owen && i <= frames) {
        const t = (i / frames) * 15;
        const z = 2650 + t * 50;
        controls.setLookAt(
          sample(east, t),
          sample(eye, t),
          z,
          sample(east, t + 0.8),
          sample(eye, t + 0.8) - 3,
          z + 40,
          false
        );
      } else if (!karori && i <= frames) {
        const t = i / frames;
        const x = origin.x + (north ? 2100 : -7000) * t;
        const z = origin.z - (north ? 2650 : 3100) * t;

        const y = north
          ? origin.y + 50 * Math.sin(2 * t * Math.PI)
          : origin.y + 120 * t + 74 * Math.sin(t * Math.PI);

        const angle = heading + (north ? -1.1 * t : turn * Math.min(t * 6, 1));
        controls.setLookAt(
          x,
          y,
          z,
          x + distance * Math.cos(angle),
          y - drop,
          z + distance * Math.sin(angle),
          false
        );
      }

      const now = await raf();
      const callback = performance.now();

      if (owen && i % 10 === 0) {
        let bytes = 0,
          triangles = 0;

        for (const mesh of edges.children) {
          const g = mesh.geometry;
          bytes += g.index.array.byteLength;

          for (const a of Object.values(g.attributes))
            bytes += a.array.byteLength;

          if (mesh.visible) triangles += g.drawRange.count / 3;
        }

        peak.pages = Math.max(peak.pages, edges.children.length);
        peak.bytes = Math.max(peak.bytes, bytes);
        peak.triangles = Math.max(peak.triangles, triangles);
      }

      if (end === undefined)
        throw new Error("Missing scene submission at frame " + i);
      samples.push({
        frame: i,
        cpu: end - start,
        gap: now - previous,
        scale: scenePass.getResolutionScale(),
        interval: callback - lastCallback,
        notes: log.noted,
      });
      previous = now;
      lastCallback = callback;
    }

    if (karori && controls.getPosition().z >= origin.z) {
      throw new Error("W did not move the camera north");
    }

    const delta = heap() - before;

    const distribution = (key) => {
      const values = samples.map((s) => s[key]).sort((a, b) => a - b);

      return [0.5, 0.95, 0.99, 1].map(
        (q) => +values[Math.floor(q * (values.length - 1))].toFixed(1)
      );
    };

    // Keep the hold separate so a fast finish cannot hide drops in motion.
    const moving = samples.slice(0, frames);
    const elapsed = moving.reduce((sum, s) => sum + s.gap, 0);

    return {
      streetEdges: owen ? peak : undefined,
      movingFps: +((1000 * frames) / elapsed).toFixed(2),
      movingOver20ms: moving.filter((s) => s.gap > 20).length,
      scales: [...new Set(samples.map((s) => s.scale))],
      frames: samples.length,
      cpuMs: distribution("cpu"),
      timelineMs: distribution("gap"),
      callbackMs: distribution("interval"),
      callbacksOver25ms: samples.filter((s) => s.interval > 25).length,
      heapChangeMiB: Math.round(delta / 2 ** 20),
      indirectDrawsPerFrame: tiles
        ? Object.fromEntries(
            Array.from(indirect, ([name, n]) => [
              name,
              +(n / samples.length).toFixed(1),
            ])
          )
        : undefined,
      worst: samples.sort((a, b) => b.cpu - a.cpu).slice(0, 5),
    };
  };

  const result = await page.evaluate(run, {
    frames,
    tiles,
    north,
    karori,
    owen,
  });

  for (const [layer, { count, urls }] of requests) {
    console.log(layer, count, "tile requests,", count - urls.size, "repeats");
  }

  console.log("Times in ms (median, p95, p99, maximum)");
  console.dir(result, { depth: null });
} finally {
  await browser.close();
}
