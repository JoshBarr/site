// PORT=3000 node scripts/shots/history.mjs [--webgl]
// Verify actual temporal resolves across view changes on one canvas.
import assert from "node:assert/strict";
import { checkPage, replayScene } from "./browser.mjs";

await checkPage({ width: 1200, height: 760 }, async (page, base, webgl) => {
  // Back to live stays in daylight, so the seek keeps the same graph.
  await page.clock.setFixedTime(new Date("2026-11-11T00:00:00Z"));
  await replayScene(page);

  const backend = webgl ? "&webgl" : "";

  await page.goto(
    `${base}/scene?shot=overview&cost&freeze&t=2026-11-10T00:00:00Z&cloud=50&rain=0&wind=8,340${backend}`
  );
  await page.waitForFunction(
    () =>
      window.__cost?.history?.resetCount &&
      document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 90000 }
  );

  const inspect = () =>
    page.evaluate(() => {
      const { resetCount, lastReset, resting } = window.__cost.history;

      return { resetCount, lastReset, resting };
    });

  const initial = await inspect();
  console.log("Frozen view", initial);
  const history = await page.evaluateHandle(() => window.__cost.history);
  const schedule = await page.evaluateHandle(() => window.__cost.refresh);

  async function expectRefresh(reason) {
    await page.waitForFunction(
      ({ reason, webgl }) => {
        const { jobs } = window.__cost.refresh();

        return (
          jobs.near.counts[reason] &&
          jobs.cloudShadow.counts[reason] &&
          (webgl || window.__mirrorKept?.why[reason])
        );
      },
      { reason, webgl },
      { timeout: 15000 }
    );
    const { jobs } = await page.evaluate(() => window.__cost.refresh());
    assert.equal(jobs.near.counts[reason], 1);
    assert.ok(jobs.cloudShadow.counts[reason] >= 1);

    if (webgl) assert.equal(jobs.picture.last, 0);
    else assert.equal(jobs.picture.counts[reason], 1);
    console.log("Secondary views", reason, {
      near: jobs.near.counts,
      picture: jobs.picture.counts,
      mid: jobs.mid.counts,
      far: jobs.far.counts,
      cloud: jobs.cloudShadow.counts,
    });
  }

  const position = () =>
    page.evaluate(() => window.__cost.camera.position.toArray());

  const before = await position();
  let count = initial.resetCount;

  const expectReset = async (reason) => {
    await page.waitForFunction(
      (previous) => window.__cost.history.resetCount > previous,
      count,
      { timeout: 15000 }
    );
    const state = await inspect();
    console.log(reason, state);
    assert.equal(state.lastReset, reason);
    assert.equal(state.resetCount, ++count);
  };

  const press = (name) =>
    page.getByRole("button", { name, exact: true }).click();

  await page.mouse.move(600, 350);
  await page.mouse.down();
  await page.mouse.move(650, 340, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  assert.notDeepEqual(await position(), before);
  assert.deepEqual(await inspect(), initial);

  await press("Camera");
  await press("Cut");
  await page.keyboard.press("Escape");
  await press("Places");
  await press("Up the harbour");
  await page.keyboard.press("Escape");
  await expectReset("cut");
  await expectRefresh("cut");

  await page.setViewportSize({ width: 1120, height: 710 });
  await expectReset("resize");
  await press("Back to live");
  await expectReset("seek");
  await expectRefresh("seek");

  await press("Clouds and rain");
  await page.waitForFunction(() => window.__cost.history.resting);
  await press("Clouds and rain");
  await expectReset("rest");
  await page.waitForTimeout(500);
  assert.equal((await inspect()).resetCount, count);
  assert.ok(await history.evaluate((node) => window.__cost.history === node));
  assert.ok(
    await schedule.evaluate((inspect) => window.__cost.refresh === inspect)
  );
});
