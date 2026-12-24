// PORT=3000 node scripts/shots/power.mjs [--webgl]
import { checkPage, replayScene } from "./browser.mjs";
import assert from "node:assert/strict";

// The inland view needs a subset of the grid. Cutting to the strait
// should stream the cables and hide the steel still in the tile cache.
await checkPage({ width: 1024, height: 640 }, async (page, base, webgl) => {
  await replayScene(page);
  const loaded = new Set();
  page.on("response", (response) => {
    const { pathname } = new URL(response.url());

    if (response.ok() && pathname.startsWith("/scenery/power/"))
      loaded.add(pathname);
  });

  const query =
    "cost&cam=1765780,5441950,405,1766284,5442555,180&t=2026-11-10T08:00:00Z&grid=lit&hvdc=-600&load=40&farms=40&cloud=0&rain=0&freeze";

  await page.goto(base + "/scene?" + query + (webgl ? "&webgl" : ""));
  await page.waitForFunction(
    () => {
      const scene = window.__cost?.scene;
      const wires = scene?.getObjectByName("power lines");

      return (
        wires?.visible &&
        wires.geometry.attributes.carries.array.some(
          (a) => Math.abs(a - 0.4) < 0.00001
        ) &&
        scene.children.some((c) => c.visible && c.geometry?.attributes.stands)
      );
    },
    null,
    { timeout: 65000 }
  );
  await page.waitForFunction(() => window.__cost?.controls);
  const initial = loaded.size;
  assert.ok(loaded.has("/scenery/power/index.bin"));
  await page.evaluate(() =>
    window.__cost.controls.setLookAt(
      -5000,
      1050,
      4000,
      -12900,
      100,
      9450,
      false
    )
  );
  await page.waitForFunction(
    () => {
      const { scene } = window.__cost;

      return (
        scene.getObjectByName("Cook Strait cables")?.visible &&
        !scene.getObjectByName("power lines").visible &&
        !scene.children.some((c) => c.visible && c.geometry?.attributes.stands)
      );
    },
    null,
    { timeout: 25000 }
  );
  assert.ok(loaded.size > initial);
  console.log(
    webgl ? "WebGL" : "WebGPU",
    initial - 1,
    "initial power tiles,",
    loaded.size - initial,
    "additional tiles after cut"
  );
});
