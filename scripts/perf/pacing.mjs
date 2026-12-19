// PORT=3000 node scripts/perf/pacing.mjs [road-ngauranga-rush]
// WIDTH=1728 HEIGHT=982 DPR=2 GOVERNOR=1 PORT=3000 node scripts/perf/pacing.mjs wet-night-overview
// Add MOVE=1 LIVE=1 to orbit with the clock and rain running.
// WARM=48000 gives water time to accumulate before the trace.
// LAPS=3 repeats the same 8.5-second orbit without stopping.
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

const orbit = process.env.MOVE === "1";
const laps = Number(process.env.LAPS ?? 1);

if (!Number.isSafeInteger(laps) || laps < 1) {
  throw new Error("LAPS must be a positive integer");
}

const frames = orbit ? 510 : 360;
const inputs = new URLSearchParams(query);

if (process.env.LIVE === "1") inputs.delete("freeze");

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
    viewport: {
      width: Number(process.env.WIDTH ?? 1440),
      height: Number(process.env.HEIGHT ?? 900),
    },
    deviceScaleFactor: Number(process.env.DPR ?? 1),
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
  const governor = process.env.GOVERNOR === "1" ? "&governor" : "";
  await page.goto(
    `http://localhost:${port}/scene?cost&longframes&${inputs}${governor}`
  );
  await page.waitForFunction(
    () =>
      window.__cost?.renderer &&
      window.__longFrames &&
      document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 60000 }
  );
  await page.waitForTimeout(Number(process.env.WARM ?? 4000));
  const drops = await page.evaluate(() => window.__cost.lens?.water.count);

  if (drops !== undefined) console.log("Initial drops on the lens", drops);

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

  const { ticks, cpu, sizes } = await page.evaluate(
    async ({ frames, orbit, laps }) => {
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

      const sizes = {};
      let previous = 0;

      await new Promise((resolve) =>
        requestAnimationFrame(function tick(now) {
          if (end !== undefined && start !== undefined) cpu.push(end - start);
          ticks.push(now);
          const { renderer, scenePass } = window.__cost;
          const { width, height } = renderer.domElement;
          const target = scenePass.renderTarget;
          const size = `${width}×${height}, scene ${target.width}×${target.height}, ${target.samples}× MSAA`;
          sizes[size] = (sizes[size] ?? 0) + 1;

          const progress = (now - ticks[0]) / 8500;

          if (orbit) {
            const angle =
              (Math.sin(2 * Math.PI * Math.min(laps, progress)) * Math.PI) / 24;

            window.__cost.controls.rotate(angle - previous, 0, false);
            previous = angle;
          }

          if (orbit ? progress >= laps : ticks.length > frames) resolve();
          else requestAnimationFrame(tick);
        })
      );

      return { ticks, cpu, sizes };
    },
    { frames, orbit, laps }
  );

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
  console.log("Frames by size", sizes);
  console.log(
    "Scene FPS",
    ((1000 * (ticks.length - 1)) / (ticks.at(-1) - ticks[0])).toFixed(2)
  );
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
