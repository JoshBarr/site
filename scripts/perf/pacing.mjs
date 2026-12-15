// PORT=3000 node scripts/perf/pacing.mjs [road-ngauranga-rush]
// Compare Chrome's incoming frame clock, the scene CPU work through its
// last WebGPU submit and compositor display events on the same timeline.
// Use a fresh Chrome window so other tabs don't contribute display events.
// The blank control runs afterwards in the same window at the same size.
import { chromium } from "playwright-core";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { VIEWS } from "../shots/views.mjs";

const view = process.argv[2] ?? "road-ngauranga-rush";
const query = VIEWS.find(({ name }) => name === view)?.query;

if (!query) throw new Error(`Unknown shot ${view}`);

const frames = 360;

function distribution(values) {
  if (!values.length) throw new Error("No samples recorded");
  const sorted = values.toSorted((a, b) => a - b);
  const at = (p) => Number(sorted[Math.floor(p * sorted.length)].toFixed(3));

  return {
    samples: values.length,
    median: at(0.5),
    p95: at(0.95),
    max: Number(sorted.at(-1).toFixed(3)),
    over25ms: values.filter((v) => v > 25).length,
  };
}

function gaps(times) {
  times.sort((a, b) => a - b);

  return times.slice(1).map((t, i) => t - times[i]);
}

const browser = await chromium.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: false,
  args: ["--enable-unsafe-webgpu", "--window-position=-2400,0"],
});

try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });

  // Reuse the shots' recorded inputs when present.
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());

    const key = createHash("sha1")
      .update(url.pathname + url.search)
      .digest("hex");

    const cached = await readFile(`.cache/shots/api/${key}.json`, "utf8").catch(
      () => null
    );

    if (!cached) return route.fulfill({ status: 502, body: "" });
    const { status, type, body } = JSON.parse(cached);

    return route.fulfill({ status, contentType: type, body });
  });
  const port = process.env.PORT ?? "3100";
  await page.goto(`http://localhost:${port}/scene?cost&longframes&${query}`);
  await page.waitForFunction(
    () =>
      window.__cost?.renderer &&
      window.__longFrames &&
      document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 60000 }
  );
  await page.waitForTimeout(4000);

  const session = await browser.newBrowserCDPSession();

  const begin = [],
    display = [];

  const presented = new Set(),
    dropped = new Set();

  session.on("Tracing.dataCollected", ({ value }) => {
    for (const e of value) {
      if (e.name === "BeginFrame") begin.push(e.ts / 1000);

      if (e.name === "Display::FrameDisplayed") display.push(e.ts / 1000);
      const report = e.args?.frame_reporter;

      if (e.name !== "PipelineReporter" || !report?.has_main_animation)
        continue;
      // Chrome can emit both partial and complete reports for one tick.
      const key = [e.pid, report.frame_source, report.frame_sequence].join("/");

      if (report.state === "STATE_PRESENTED_ALL") presented.add(key);

      if (report.state === "STATE_DROPPED") dropped.add(key);
    }
  });

  const complete = new Promise((resolve) =>
    session.once("Tracing.tracingComplete", resolve)
  );

  await session.send("Tracing.start", {
    categories:
      "benchmark,cc,disabled-by-default-devtools.timeline.frame,disabled-by-default-display.framedisplayed",
  });

  const { ticks, cpu } = await page.evaluate(async (frames) => {
    const log = window.__longFrames;
    const queue = window.__cost.renderer.backend.device.queue;

    const { frame } = log,
      { submit } = queue;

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

    const ticks = [],
      cpu = [];

    await new Promise((resolve) =>
      requestAnimationFrame(function tick(now) {
        if (end !== undefined && start !== undefined) cpu.push(end - start);
        ticks.push(now);

        if (ticks.length > frames) resolve();
        else requestAnimationFrame(tick);
      })
    );

    return { ticks, cpu };
  }, frames);

  await session.send("Tracing.end");
  await complete;
  await page.goto("about:blank");

  const control = await page.evaluate(async (frames) => {
    const times = [];
    await new Promise((resolve) =>
      requestAnimationFrame(function tick(now) {
        times.push(now);

        if (times.length > frames) resolve();
        else requestAnimationFrame(tick);
      })
    );

    return times;
  }, frames);

  console.log(view, "in milliseconds");
  console.table({
    "Blank tab rAF": distribution(gaps(control)),
    "Chrome BeginFrame": distribution(gaps(begin)),
    "Scene rAF": distribution(gaps(ticks)),
    "CPU to last submit": distribution(cpu),
    "Chrome FrameDisplayed": distribution(gaps(display)),
  });
  console.log("Chrome main animation sequences", {
    presented: presented.size,
    dropped: dropped.size,
  });
} finally {
  await browser.close();
}
