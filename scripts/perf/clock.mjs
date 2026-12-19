// PORT=3000 WARM=28000 ROUNDS=2 node scripts/perf/clock.mjs
// WARM is milliseconds of live rain before measurement. Each round runs
// five 8.5 s orbits. Even rounds reverse the order of the modes.
// Frozen and dry both keep rain streaks in the scene. Only dry advances
// time. Field draws the stationary water texture, held adds refraction,
// and live advances both the clock and the lens simulation.
// One loaded scene, fixed quality. Rotate the modes across equal parts of
// the orbit so each mode sees the same camera path and a mix of run times.
import { checkPage, replayScene } from "../shots/browser.mjs";
import { VIEWS } from "../shots/views.mjs";

const view = VIEWS.find(({ name }) => name === "wet-night-overview");
const viewport = { width: 1728, height: 982, deviceScaleFactor: 2 };

async function sample({ rounds, warm }) {
  const C = window.__cost;
  const { lens, renderer, controls, scenePass, pauseClock, volume } = C;
  const { water, wet } = lens;
  const log = window.__longFrames;
  const queue = renderer.backend.device.queue;
  const target = scenePass.renderTarget;
  const size = [target.width, target.height, target.samples];

  const dry = { count: 0, threads: 0, step() {} };
  const modes = ["frozen", "dry", "field", "held", "live"];

  const data = Object.fromEntries(
    modes.map((name) => [
      name,
      {
        gaps: [],
        cpu: [],
        step: [],
        beads: [],
        trails: [],
        fills: 0,
        sunRefreshes: 0,
      },
    ])
  );

  const { frame } = log;
  const { submit } = queue;
  const { step } = water;
  const { update } = volume;
  const { render } = renderer;
  let mode, started, end, waterTime;
  let fills = 0;

  log.frame = function (...args) {
    started = performance.now();
    end = undefined;
    waterTime = 0;
    fills = 0;

    return frame.apply(this, args);
  };

  queue.submit = function (...args) {
    submit.apply(this, args);
    end = performance.now();
  };

  water.step = function (...args) {
    const before = performance.now();
    step.apply(this, args);
    waterTime = performance.now() - before;
  };

  volume.update = function (...args) {
    fills++;

    return update.apply(this, args);
  };

  renderer.render = function (object, ...args) {
    const result = render.call(this, object, ...args);

    // Draw the same beads and trails, but skip refraction in the final pass.
    if (mode === "field" && object === lens.scene) wet.value = 0;

    return result;
  };

  const raf = () => new Promise(requestAnimationFrame);
  const far = () => C.refresh().jobs.far.counts.sun ?? 0;
  const orbit = 8500;
  // Alternate several times per lap to distribute unrelated GPU load.
  const slots = 3 * modes.length;
  const slot = orbit / slots;
  let previous = 0;

  try {
    pauseClock(false);
    await new Promise((resolve) => setTimeout(resolve, warm));
    const initial = [water.count, water.threads];

    if (water.count === 0) throw Error("No water on the lens after warmup");
    const start = await raf();
    let last = start;

    for (let lap = 0; lap < rounds * modes.length; lap++) {
      for (let i = 0; i < slots; i++) {
        const index = (i * 2 + lap) % modes.length;
        mode =
          modes[
            Math.floor(lap / modes.length) % 2
              ? modes.length - 1 - index
              : index
          ];
        pauseClock(mode !== "dry" && mode !== "live");
        lens.water = mode === "frozen" || mode === "dry" ? dry : water;
        const row = data[mode];
        const before = far();
        const from = start + lap * orbit + i * slot;

        while (last < from + slot) {
          const now = await raf();

          if (
            window.__cost.volume !== volume ||
            window.__cost.lens !== lens ||
            target.width !== size[0] ||
            target.height !== size[1] ||
            scenePass.getResolutionScale() !== 1 ||
            end === undefined
          )
            throw Error(
              "Frame graph, timing hook or quality changed during measurement"
            );

          const angle =
            (Math.sin((2 * Math.PI * (now - start)) / orbit) * Math.PI) / 24;

          controls.rotate(angle - previous, 0, false);
          previous = angle;

          // Exclude the transition and queued work from the preceding mode.
          if (last - from >= 140) {
            if (mode === "field" && wet.value !== 0)
              throw Error("Wet lens still visible");
            row.fills += fills;
            row.gaps.push(now - last);
            row.cpu.push(end - started);
            row.step.push(waterTime);
            row.beads.push(lens.water.count);
            row.trails.push(lens.water.threads);
          }

          last = now;
        }

        row.sunRefreshes += far() - before;
      }
    }

    const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

    const quantile = (a, p) =>
      a.toSorted((a, b) => a - b)[Math.floor(a.length * p)];

    const round = (x) => +x.toFixed(3);
    const table = {};

    for (const [mode, row] of Object.entries(data)) {
      const { gaps, cpu, step, beads, trails, fills, sunRefreshes } = row;
      table[mode] = {
        frames: gaps.length,
        fps: round(1000 / mean(gaps)),
        avgMs: round(mean(gaps)),
        late: gaps.filter((x) => x > 25).length,
        cpu50: round(quantile(cpu, 0.5)),
        cpu95: round(quantile(cpu, 0.95)),
        waterMs: round(mean(step)),
        drops: Math.round(mean(beads)),
        trails: Math.round(mean(trails)),
        fills,
        sunRefreshes,
      };
    }

    return { initial, size, table };
  } finally {
    controls.rotate(-previous, 0, false);
    lens.water = water;
    pauseClock(true);
    log.frame = frame;
    queue.submit = submit;
    water.step = step;
    volume.update = update;
    renderer.render = render;
  }
}

await checkPage(viewport, async (page, base) => {
  await replayScene(page);
  await page.goto(base + "/scene?cost&longframes&scale=1&" + view.query);
  await page.waitForFunction(
    () =>
      window.__cost?.volume?.inspect().ready &&
      window.__cost?.lens &&
      window.__longFrames &&
      document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 90000 }
  );

  const result = await page.evaluate(sample, {
    rounds: Number(process.env.ROUNDS ?? 1),
    warm: Number(process.env.WARM ?? 18000),
  });

  console.log(
    "Scene size and MSAA",
    result.size,
    "Initial drops and trails",
    result.initial
  );
  console.table(result.table);
});
