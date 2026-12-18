// PORT=3000 node scripts/perf/cameraPaths.mjs [--webgl] [--stream | --ahead]
// --stream also records tree residency, reads and upload budgets. DELAY
// adds milliseconds per tree file after startup. CAP overrides treecap.
// --visibility checks all three tile selectors against each main draw.
// EXTRA=off=residency compares the layer-first upload queue.
// Record actual camera poses. Offline scoring never drives the scene.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { streamCapture } from "./streamCapture.mjs";
import { checkPage, replayScene } from "../shots/browser.mjs";

// Each selector reports its occupied slots once, including when it reuses a
// settled list. Observe that boundary without advancing the camera or asking
// a selector to traverse twice. Skip shadow, mirror and precompile draws.
function checkVisibility() {
  const { camera, scenePass, treeStream } = window.__cost;
  const { reads } = treeStream;
  const { occupy, dispatch } = reads;
  const { updateBefore } = scenePass;

  const views = ["terrain", "buildings", "trees"].map((name) => ({
    name,
    inverse: camera.matrixWorldInverse.clone(),
    lens: camera.projectionMatrix.clone(),
    seen: false,
  }));

  let ready = false;
  let frames = 0;
  let failure;

  reads.occupy = function (layer, count) {
    const view = views[layer];

    if (ready || view.seen) failure ??= view.name + " out of order";
    view.inverse.copy(camera.matrixWorldInverse);
    view.lens.copy(camera.projectionMatrix);
    view.seen = true;

    return occupy.call(this, layer, count);
  };

  reads.dispatch = function () {
    if (ready) failure ??= "missing main draw";
    ready = true;

    return dispatch.call(this);
  };

  scenePass.updateBefore = function (frame) {
    const result = updateBefore.call(this, frame);
    frames++;

    if (!ready) failure ??= "draw before dispatch";

    for (const view of views) {
      if (!view.seen) failure ??= view.name + " missed selection";

      if (
        !view.inverse.equals(camera.matrixWorldInverse) ||
        !view.lens.equals(camera.projectionMatrix)
      )
        failure ??= view.name + " used a stale camera at frame " + frames;
      view.seen = false;
    }

    ready = false;

    return result;
  };

  window.checkVisibility = () => {
    if (failure) throw Error(failure);
    const checked = frames;
    frames = 0;

    return checked;
  };
}

await checkPage({ width: 1024, height: 640 }, async (page, base, webgl) => {
  const ahead = process.argv.includes("--ahead");
  const streaming = ahead || process.argv.includes("--stream");

  const dir =
    process.env.OUT ??
    (ahead
      ? ".cache/perf/streams-ahead"
      : streaming
        ? ".cache/perf/streams"
        : ".cache/perf/camera-" + (webgl ? "webgl" : "webgpu"));

  await mkdir(dir, { recursive: true });
  await replayScene(page);

  const capture = streaming
    ? await streamCapture(page, Number(process.env.DELAY ?? 0))
    : null;

  const cap =
    streaming && process.env.CAP ? "&treecap=" + Number(process.env.CAP) : "";

  const params =
    "cam=1744530,5426490,554,1745417,5427550,150&t=2026-11-10T00:00:00Z&cloud=0&rain=0&wind=8,340&freeze&cost&predict";

  const trial = ahead ? "&treeahead" : "";
  const extra = process.env.EXTRA ? "&" + process.env.EXTRA : "";
  await page.goto(
    base + "/scene?" + params + cap + trial + extra + (webgl ? "&webgl" : "")
  );
  await page.waitForFunction(
    () =>
      window.__prediction?.latest.length &&
      window.__cost?.controls &&
      document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 90000 }
  );

  const storage = [];
  const visibility = process.argv.includes("--visibility");

  if (visibility) await page.evaluate(checkVisibility);

  const sample = async (name) => {
    if (!new URLSearchParams(process.env.EXTRA).has("memory")) return;

    const row = await page.evaluate(() => {
      const { memory } = window.__cost;
      const snapshot = memory.snapshot();
      memory.resetPeaks();

      return snapshot;
    });

    storage.push({ name, ...row });
  };

  const reset = () =>
    capture
      ? capture.begin()
      : page.evaluate(() => window.__prediction.reset());

  const record = async (name) => {
    if (capture)
      await page.waitForFunction(
        () => {
          const { state, arrivals } = window.__cost.treeStream;

          return !state.inFlight.size && !state.queued && !arrivals.waiting;
        },
        null,
        { timeout: 30000 }
      );

    const trace = await page.evaluate(() => {
      const data = window.__prediction.read();

      if (window.endStream) data.stream = window.endStream();

      return data;
    });

    const { samples } = trace;

    if (visibility) {
      const checked = await page.evaluate(() => window.checkVisibility());
      assert.ok(checked >= samples.length, name + " missed main draws");
      console.log(name, checked, "main draws checked");
    }

    await sample(name);

    if (streaming) assert.equal(trace.stream.ahead, ahead);
    assert.ok(samples.length > 10);
    assert.ok(samples.every((s, i) => !i || s.time > samples[i - 1].time));
    await writeFile(dir + "/" + name + ".json", JSON.stringify(trace));
    console.log(
      name,
      samples.length,
      "frames",
      (samples.at(-1).time - samples[0].time).toFixed(2),
      "seconds"
    );

    return samples;
  };

  const wait = (ms) => page.waitForTimeout(ms);

  const press = (name) =>
    page.getByRole("button", { name, exact: true }).click();

  const pick = async (name) => {
    await press("Places");
    await press(name);
    await page.keyboard.press("Escape");
  };

  await wait(800);
  await sample("start");
  await reset();
  await page.keyboard.down("w");
  await wait(2800);
  await page.keyboard.down("d");
  await wait(650);
  await page.keyboard.up("d");
  await page.keyboard.down("q");
  await wait(850);
  await page.keyboard.up("q");
  await page.keyboard.up("w");
  await page.keyboard.down("s");
  await wait(1150);
  await page.keyboard.up("s");
  await wait(1700);
  const free = await record("free");
  assert.ok(free.some(({ eye }) => Math.abs(eye[0] - free[0].eye[0]) > 50));
  assert.ok(free.every((s) => !s.planned));

  await reset();
  await page.evaluate(async () => {
    const { controls } = window.__cost;
    const start = performance.now();
    let last = 0;

    while (last < 3.5) {
      const t = await new Promise(requestAnimationFrame);
      const seconds = Math.max(0, (t - start) / 1000);
      controls.rotate((seconds - last) * 0.65, 0, false);
      last = seconds;
    }
  });
  await wait(1550);
  await record("orbit");

  await reset();
  await pick("Up the harbour");
  await page.waitForFunction(
    () => window.__prediction.latest[0]?.source === "flight"
  );
  await page.waitForFunction(
    () => window.__prediction.latest[0]?.source !== "flight"
  );
  await wait(1600);
  const flight = await record("flight");
  assert.ok(flight.some((s) => s.planned?.length === 3));

  await press("Camera");
  await press("Cut");
  await page.keyboard.press("Escape");
  await reset();
  await page.keyboard.down("w");
  await wait(650);
  await page.keyboard.up("w");
  await pick("Mt Victoria lookout");
  await wait(1800);
  const cut = await record("cut");
  assert.ok(cut.some((s) => s.change === "cut"));
  assert.ok(cut.every((s) => !s.planned));

  await press("Map view");
  await page.mouse.move(512, 320);
  await wait(500);
  await reset();
  await page.keyboard.down("d");
  await wait(1600);
  await page.mouse.wheel(0, -380);
  await wait(450);
  await page.keyboard.up("d");
  await page.keyboard.down("a");
  await wait(1200);
  await page.keyboard.up("a");
  await wait(1600);
  const map = await record("map");
  assert.ok(map.some(({ eye }) => Math.abs(eye[0] - map[0].eye[0]) > 50));

  if (storage.length)
    await writeFile(dir + "/memory.json", JSON.stringify(storage, null, 2));
});
