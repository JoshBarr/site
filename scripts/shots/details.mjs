// PORT=3000 node scripts/shots/details.mjs [--webgl]
// Delay a close tile during a real camera cut. The coarse model must cover
// the whole interval, then yield to the full model without a duplicate draw.
import assert from "node:assert/strict";
import { checkPage, replayScene } from "./browser.mjs";

await checkPage({ width: 1024, height: 640 }, async (page, base, webgl) => {
  await replayScene(page);
  const release = Promise.withResolvers();
  let requested = 0;
  await page.route("**/scenery/details/7/65/64.fine.bin*", async (route) => {
    requested++;
    await release.promise;
    await route.continue();
  });

  const query =
    "cost&shot=playground&t=2026-11-10T00:00:00Z&cloud=0&rain=0&freeze";

  await page.goto(base + "/scene?" + query + (webgl ? "&webgl" : ""));

  const wait = async (level) =>
    page.waitForFunction(
      (level) => {
        const scene = window.__cost?.scene;

        const meshes = scene?.getObjectsByProperty("name", "playground") ?? [];

        if (level === "absent") return meshes.length === 0;

        if (meshes.length !== 2) return false;
        const equipment = meshes.find((m) => m.geometry.attributes.tint);

        if (!equipment) return false;

        if (level === "ground")
          return !equipment.visible && meshes.some((m) => m.visible);

        if (!meshes.every((m) => m.visible)) return false;
        const { geometry } = equipment;

        const count =
          (geometry.index?.count ?? geometry.attributes.position.count) / 3;

        return level === "fine"
          ? count > 10000
          : level === "base"
            ? count > 64 && count <= 512
            : count <= 64;
      },
      level,
      { timeout: 65000 }
    );

  const count = () =>
    page.evaluate(() => {
      const meshes = window.__cost.scene.getObjectsByProperty(
        "name",
        "playground"
      );

      return meshes.reduce(
        (sum, { geometry, visible }) =>
          visible
            ? sum +
              (geometry.index?.count ?? geometry.attributes.position.count) / 3
            : sum,
        0
      );
    });

  await wait("base");
  const baseCount = await count();
  assert.equal(requested, 1);
  release.resolve();
  await wait("fine");
  const nearCount = await count();
  assert.ok(nearCount > baseCount);

  const cut = async (pose) =>
    page.evaluate((p) => {
      window.__cost.controls.setLookAt(...p, false);
    }, pose);

  // Keep the same lens. Aim each cut at the playground from above
  // the harbour, adding a radius for the nearest edge of the bounds.
  const focal = await page.evaluate(
    () => window.__cost.camera.projectionMatrix.elements[5] * 320
  );

  const at = (mpp) => {
    const d = focal * mpp + 20;

    return cut([949 + 0.8 * d, 3 + 0.6 * d, 79, 949, 3, 79]);
  };

  await at(0.25);
  await wait("base");
  assert.equal(await count(), baseCount);
  await at(1);
  await wait("far");
  const farCount = await count();
  assert.ok(farCount <= 128);
  await at(2.6);
  await wait("ground");
  const groundCount = await count();
  assert.ok(groundCount < farCount);
  await cut([14500, 3500, 9000, 949, 3, 79]);
  await wait("absent");
  await cut([972, 20, 112, 946, 3, 82]);
  await wait("fine");
  assert.equal(await count(), nearCount);
  assert.equal(requested, 2);
  console.log("Playground triangles", {
    nearCount,
    baseCount,
    farCount,
    groundCount,
    requested,
  });

  // The yard shares its material across levels, but its GPU instance
  // count must follow the selected buffer on every cut.
  for (const [mpp, expected] of [
    [0.1, 2672],
    [1.5, 932],
    [4, 71],
    [0.1, 2672],
  ]) {
    await cut([1650, 100 + focal * mpp, -695, 1650, 2, -775]);
    await page.waitForFunction(
      (n) => {
        const mesh = window.__cost.scene.getObjectByName("container yard");

        return (
          mesh?.visible &&
          mesh.count === n &&
          mesh.geometry.attributes.place.count === n
        );
      },
      expected,
      { timeout: 30000 }
    );
  }

  console.log("Container instances follow the selected yard level");
});
