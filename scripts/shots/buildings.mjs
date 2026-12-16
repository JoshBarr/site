// PORT=3000 node scripts/shots/buildings.mjs [--webgl]
// Hold back an offscreen caster. The camera can refine while the shadow
// map needs the parent. Check the real draw lists after each refresh.
import assert from "node:assert/strict";
import { checkPage, replayScene } from "./browser.mjs";

await checkPage({ width: 1024, height: 640 }, async (page, base, webgl) => {
  await replayScene(page);
  const key = "7/67/65";
  const parent = "6/33/32";
  const siblings = ["7/66/64", "7/66/65"];
  const release = Promise.withResolvers();
  const intercepted = Promise.withResolvers();
  let requests = 0;

  await page.context().route("**/buildings/" + key + ".bin*", async (route) => {
    requests++;
    intercepted.resolve();
    await release.promise;
    await route.continue();
  });

  const query =
    "worldQuery&cost&cam=1749397,5427344,9,1749370,5427400,4&t=2026-11-10T00:00:00Z&cloud=0&rain=0&freeze";

  const snapshot = () => page.evaluate(() => window.__worldQuery());

  const wait = async (held) => {
    await page.waitForFunction(
      ({ held, key, parent, siblings }) => {
        const report = window.__worldQuery?.();
        const plan = report?.buildings;
        const cast = report?.shadow?.existing.tiles;

        return (
          plan &&
          cast &&
          siblings.every((id) => plan.camera.includes(id)) &&
          plan.near.includes(held ? parent : key) &&
          cast.includes("building/" + (held ? parent : key))
        );
      },
      { held, key, parent, siblings },
      { timeout: 60000 }
    );

    const { buildings, camera, shadow } = await snapshot();
    const drawn = (view, id) => view.existing.tiles.includes("building/" + id);
    assert.ok(!drawn(camera, key) && !drawn(camera, parent));
    assert.ok(!buildings.camera.includes(key));
    assert.ok(buildings.wanted.includes(key));
    assert.equal(drawn(shadow, parent), held);
    assert.equal(drawn(shadow, key), !held);

    for (const id of siblings) {
      assert.ok(drawn(camera, id));
      assert.equal(drawn(shadow, id), !held);
    }

    assert.equal(requests, 1);
    console.log(held ? "Held" : "Released", {
      camera: camera.existing.tiles,
      shadow: shadow.existing.tiles,
    });
  };

  try {
    await page.goto(base + "/scene?" + query + (webgl ? "&webgl" : ""));
    await Promise.race([
      intercepted.promise,
      page
        .waitForTimeout(30000)
        .then(() => assert.fail("Caster request never arrived")),
    ]);
    await wait(true);
  } finally {
    release.resolve();
  }

  await wait(false);

  const before = (await snapshot()).buildings.camera;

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
      window.__worldQuery()?.buildings?.missing === 0,
    null,
    { timeout: 30000 }
  );

  const after = (await snapshot()).buildings;
  assert.ok(after.camera.length && after.near.length);
  assert.notDeepEqual(after.camera, before);
  assert.equal(new Set(after.wanted).size, after.wanted.length);
  console.log("After cut", {
    camera: after.camera.length,
    near: after.near.length,
    mid: after.mid.length,
    mirror: after.mirror.length,
  });
});
