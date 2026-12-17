// PORT=3000 node scripts/shots/treePatches.mjs [--webgl] [--fine]
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { checkPage, replayScene } from "./browser.mjs";
import { VIEWS } from "./views.mjs";

await checkPage({ width: 1024, height: 640 }, async (page, base, webgl) => {
  await replayScene(page);
  const backend = webgl ? "webgl" : "webgpu";
  const size = process.argv.includes("--fine") ? 256 : 512;
  const folder = ".cache/shots/tree-patches-" + backend + "-" + size;
  await mkdir(folder, { recursive: true });
  const requests = [];

  page.on("request", (request) => {
    const { pathname } = new URL(request.url());

    if (/\/trees\/(pages|\d+)\/.*\.bin$/.test(pathname))
      requests.push(pathname);
  });

  async function capture(view, patched) {
    requests.length = 0;

    const params =
      "worldQuery&treeviews&" +
      view.query +
      (webgl ? "&webgl" : "") +
      (patched ? "&treepatches=" + size : "");

    await page.goto(base + "/scene?" + params);
    await page.waitForFunction(
      () => {
        const report = window.__worldQuery?.();
        const trees = report?.trees;

        return (
          trees?.independent &&
          !trees.pending.length &&
          report.shadow?.treeCasters &&
          trees.near.length &&
          trees.near.every((key) => report.shadow.treeCasters[key]) &&
          document.querySelector('[role=status][data-settled][data-loads="0"]')
        );
      },
      null,
      { timeout: 90000 }
    );
    await page.waitForTimeout(1500);
    const report = await page.evaluate(() => window.__worldQuery());
    const trees = report.trees;
    assert.equal(trees.patchSize, patched ? size : 1024);
    assert.deepEqual(trees.failed, []);
    assert.ok(trees.cameraTrees && trees.nearTrees);
    assert.ok(trees.offscreen.every((p) => !trees.camera.includes(p.key)));
    const path = folder + "/" + view.name + (patched ? "-patches" : "-tiles");

    await writeFile(path + ".json", JSON.stringify(trees, null, 2));
    await page
      .locator("canvas")
      .first()
      .screenshot({ path: path + ".png" });

    return { trees, paths: [...requests].sort() };
  }

  for (const name of [
    "trees-kanuka-belmont-noon-fine",
    "trees-fern-karori-noon-fine",
    "trees-orongorongo-noon-fine",
    "park-sunset",
    "overview-noon-half",
  ]) {
    const view = VIEWS.find((v) => v.name === name);
    const a = await capture(view, false);
    const b = await capture(view, true);
    assert.deepEqual(b.paths, a.paths);
    assert.equal(a.trees.resident, b.trees.resident);
    assert.ok(b.trees.cameraTrees < a.trees.cameraTrees);
    assert.ok(b.trees.nearTrees <= a.trees.nearTrees);
    assert.ok(b.trees.camera.every((id) => a.trees.camera.includes(id)));
    assert.ok(b.trees.near.every((id) => a.trees.near.includes(id)));
    console.log(
      name,
      a.paths.length,
      "requests",
      [a, b].map(({ trees: t }) => ({
        camera: t.cameraTrees,
        near: t.nearTrees,
        draws: t.cameraDraws,
        shadowDraws: t.shadowDraws,
      }))
    );
  }
});
