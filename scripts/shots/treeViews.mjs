// PORT=3000 node scripts/shots/treeViews.mjs [--webgl] [--patches] [--pressure]
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { checkPage, replayScene } from "./browser.mjs";
import { VIEWS } from "./views.mjs";

await checkPage({ width: 1024, height: 640 }, async (page, base, webgl) => {
  await replayScene(page);
  const sunset = VIEWS.find((view) => view.name === "park-sunset");
  const patches = process.argv.includes("--patches");
  const paths = [];

  page.on("request", (request) => {
    const { pathname } = new URL(request.url());

    if (/\/trees\/(pages|\d+)\/.*\.bin$/.test(pathname)) paths.push(pathname);
  });

  const open = async (params) => {
    paths.length = 0;
    await page.goto(
      base +
        "/scene?" +
        sunset.query +
        (webgl ? "&webgl" : "") +
        (patches ? "&treepatches" : "") +
        (process.argv.includes("--pressure") ? "&residencymb=1" : "") +
        params
    );
    await page.waitForSelector('[role=status][data-settled][data-loads="0"]', {
      state: "attached",
      timeout: 90000,
    });
  };

  const snapshot = () => page.evaluate(() => window.__worldQuery().trees);

  await open("");
  const cameraRequests = [...paths].sort();
  assert.ok(cameraRequests.length);
  await open("&cost&worldQuery");
  const baseline = await snapshot();
  assert.deepEqual([...paths].sort(), cameraRequests);
  assert.ok(!baseline.independent && baseline.offscreen.length > 0);
  assert.ok(baseline.offscreen.every((p) => !p.cast));
  const tile = baseline.offscreen.find((p) => p.targetBands === 4);
  assert.ok(tile);
  const key = tile.key;
  console.log("Camera only", {
    requests: cameraRequests.length,
    camera: baseline.cameraTrees,
    near: baseline.nearTrees,
    extraBytes: baseline.extraBytes,
    offscreen: baseline.offscreen.length,
  });

  const release = Promise.withResolvers();
  let held = 0;

  await page.route("**/trees/3/" + key + ".bin*", async (route) => {
    held++;
    await release.promise;
    await route.continue();
  });

  // Check the list seen by the last actual shadow pass. During the hold
  // the partial prefix should cast, without blocking the first reveal.
  async function check(partial) {
    await page.waitForFunction(
      ({ key, partial }) => {
        const { trees, shadow } = window.__worldQuery();
        const p = trees?.offscreen.find((p) => p.key === key);

        return (
          p?.cast > 0 &&
          p.residentBands === (partial ? 3 : 4) &&
          trees.pending.includes(key) === partial &&
          shadow?.treeCasters?.[key] === p.cast &&
          trees.pending.length === Number(partial)
        );
      },
      { key, partial },
      { timeout: 45000 }
    );

    const report = await snapshot();
    assert.equal(held, 1);
    assert.ok(report.independent);
    assert.equal(report.patchSize, patches ? 512 : 1024);
    assert.deepEqual(report.camera, baseline.camera);
    assert.equal(report.cameraTrees, baseline.cameraTrees);
    assert.deepEqual(report.failed, []);
    assert.ok(!report.camera.includes(key));
    assert.ok(report.near.includes(key));
    const p = report.offscreen.find((p) => p.key === key);

    if (patches && !partial) assert.ok(p.cast < p.loaded);
    console.log(partial ? "Held" : "Released", p, report.nearTrees);

    return p.cast;
  }

  let before;

  try {
    await open("&cost&worldQuery&treeviews");
    before = await check(true);
  } finally {
    release.resolve();
  }

  assert.ok((await check(false)) > before);
  assert.equal(new Set(paths).size, paths.length);
  let bytes = 0;

  for (const path of paths) {
    if (!cameraRequests.includes(path)) bytes += statSync("public" + path).size;
  }

  assert.equal(bytes, baseline.extraBytes);
  console.log("Additional band and page bytes", bytes);

  const press = (name) =>
    page.getByRole("button", { name, exact: true }).click();

  await press("Camera");
  await press("Cut");
  await page.keyboard.press("Escape");
  await press("Places");
  await press("Up the harbour");
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () =>
      window.__cost.history.lastReset === "cut" &&
      window.__worldQuery().trees?.pending.length === 0,
    null,
    { timeout: 45000 }
  );
  const after = await snapshot();
  assert.notDeepEqual(after.camera, baseline.camera);
  assert.ok(after.camera.length && after.near.length);
  assert.ok(after.offscreen.every((p) => !after.camera.includes(p.key)));
  console.log("After cut", after.camera.length, after.near.length);
});
