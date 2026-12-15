// Stream across Wellington from the airport to Karori, then hold for
// late arrivals. Run against a dev server with a quiet GPU, for example
// PORT=3000 node scripts/perf/travel.mjs
// FRAMES=160 for a faster crossing, HEIGHT=900 for a taller screen.
// TILES=1 counts tile requests and indirect draws in the streaming layers.
// Each run uses a new browser. Give the scene time for its first sweep.

import { chromium } from "playwright-core";

const port = process.env.PORT ?? "3100";
const tiles = process.env.TILES === "1";
const frames = Number(process.env.FRAMES ?? 300);
const height = Number(process.env.HEIGHT ?? 688);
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
    viewport: { width: 1420, height },
    deviceScaleFactor: 2,
  });

  const requests = new Map();

  if (tiles) {
    // Include the initial sweep. Repeated URLs can hit the browser cache
    // but still cost a decode and upload.
    page.on("request", (request) => {
      const url = new URL(request.url());

      const layer = url.pathname.match(
        /^\/(?:details\/)?(terrain|trees|buildings|fences)\/(?:\d+\/|-?\d+_-?\d+\.bin$)/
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
  await page.goto(
    `http://localhost:${port}/scene?shot=airport&t=${time}&cloud=50&rain=0&wind=8,340&freeze&cost&longframes`
  );
  await page.waitForFunction(
    () =>
      window.__cost?.controls &&
      document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 60000 }
  );
  await page.waitForTimeout(3200);

  const run = async ({ frames, tiles }) => {
    const { controls, renderer } = window.__cost;
    const log = window.__longFrames;
    const origin = controls.getPosition();
    const aim = controls.getTarget();
    const heading = Math.atan2(aim.z - origin.z, aim.x - origin.x);
    const turn = Math.PI * 2 + Math.atan2(-3100, -7000) - heading;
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

    for (let i = 1; i <= frames + 140; i++) {
      if (i <= frames) {
        const t = i / frames;
        const x = origin.x - 7000 * t;
        const z = origin.z - 3100 * t;
        const y = origin.y + 120 * t + 74 * Math.sin(t * Math.PI);
        const angle = heading + turn * Math.min(t * 6, 1);
        controls.setLookAt(
          x,
          y,
          z,
          x + 1300 * Math.cos(angle),
          y - 250,
          z + 1300 * Math.sin(angle),
          false
        );
      }

      const now = await raf();
      const callback = performance.now();

      if (end === undefined) throw new Error("Missing scene submission");
      samples.push({
        frame: i,
        cpu: end - start,
        gap: now - previous,
        interval: callback - lastCallback,
        notes: log.noted,
      });
      previous = now;
      lastCallback = callback;
    }

    const delta = heap() - before;

    const distribution = (key) => {
      const values = samples.map((s) => s[key]).sort((a, b) => a - b);

      return [0.5, 0.95, 0.99, 1].map(
        (q) => +values[Math.floor(q * (values.length - 1))].toFixed(1)
      );
    };

    return {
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

  const result = await page.evaluate(run, { frames, tiles });

  for (const [layer, { count, urls }] of requests) {
    console.log(layer, count, "tile requests,", count - urls.size, "repeats");
  }

  console.log("Times in ms (median, p95, p99, maximum)");
  console.dir(result, { depth: null });
} finally {
  await browser.close();
}
