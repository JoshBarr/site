// PORT=3000 node scripts/shots/models.mjs [--webgl]
// Exercise the development /models viewer and save paired lighting samples.
import assert from "node:assert/strict";
import sharp from "sharp";
import { checkPage } from "./browser.mjs";

// At the grass cut a blade can occupy a fraction of one pixel. Compare the
// mean visible grey on each side, allowing silhouettes and AA to differ.
// The hidden left side supplies the bare ground for both identical views.
async function checkGrass(pair, hidden) {
  const { data, info } = await sharp(pair)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const ground = await sharp(hidden).greyscale().raw().toBuffer();
  const width = info.width;
  const left = Math.floor(width / 4) - 50;
  const top = Math.floor(info.height / 2) - 50;

  function mean(offset) {
    let sum = 0;
    let count = 0;

    for (let y = top; y < top + 100; y++) {
      for (let x = left; x < left + 100; x++) {
        const i = y * width + x;
        const value = data[i + offset];

        if (Math.abs(value - ground[i]) <= 4) continue;
        sum += value;
        count++;
      }
    }

    assert.ok(count > 200, "Missing grass at the cut");

    return sum / count;
  }

  const mesh = mean(0);
  const card = mean(Math.floor(width / 2));
  console.log(
    "Low sun at 57 px, mesh and card",
    mesh.toFixed(1),
    card.toFixed(1)
  );
  assert.ok(Math.abs(mesh - card) < 20, "Grass changes brightness at the cut");
}

await checkPage({ width: 1400, height: 890 }, async (page, base, webgl) => {
  const url = base + "/models" + (webgl ? "?webgl" : "");
  const folder = ".cache/shots/models-" + (webgl ? "webgl" : "webgpu");

  const press = (name) =>
    page.getByRole("button", { name, exact: true }).click();

  const select = (name, value) =>
    page.getByLabel(name, { exact: true }).selectOption(value);

  const choose = (hasText) =>
    page.locator("nav button").filter({ hasText }).click();

  const size = (pixels) => page.getByRole("slider").fill(String(pixels));

  const rows = page
    .locator('[aria-live="polite"] small')
    .filter({ hasText: "Requested" });

  const expectDraw = async (level, drawn = level, side = 0) => {
    await rows
      .nth(side)
      .filter({ hasText: "Requested " + level })
      .filter({ hasText: "Drawn " + drawn })
      .waitFor({ timeout: 10000 });
  };

  async function shoot(name) {
    // Allow the on-demand canvas to submit the new material and light.
    await page.waitForTimeout(500);
    await page.screenshot({ path: folder + "/" + name + ".png" });
  }

  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(url);
  await press("Auto");
  assert.equal(await page.getByLabel("Lighting").inputValue(), "directional");
  await size(32);
  await expectDraw("Far");
  await size(33);
  await expectDraw("Low");
  await choose("Wetland grass");
  await size(4);
  await expectDraw("Hidden");
  await size(29);
  await expectDraw("Card");
  await size(105);
  await expectDraw("Mesh");
  await press("Compare");
  await expectDraw("Card", "Card", 1);
  await size(57);
  await expectDraw("Mesh");
  const canvas = page.locator("canvas").first();
  await page.waitForTimeout(500);
  const pair = await canvas.screenshot();
  await press("Hidden");
  await expectDraw("Hidden");
  await page.waitForTimeout(250);
  await checkGrass(pair, await canvas.screenshot());
  await press("Auto");
  await press("Façade");
  await press("Sun 300° ↻");
  await press("Sun 30° ↻");
  await expectDraw("Mesh");
  await shoot("grass-cut");
  await size(56);
  await expectDraw("Card");
  await press("Actual size");
  await press("Mesh");

  for (const sky of ["low", "overcast"]) {
    await select("Sky", sky);

    for (const light of ["hemisphere", "directional"]) {
      await select("Lighting", light);
      await shoot("grass-" + sky + "-" + light);
    }
  }

  let requests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/ships/kaitaki-128.bin")) requests++;
  });

  await choose("Kaitaki");
  await press("Auto");
  await size(50);
  await expectDraw("Far", "Far · 128 px");
  await expectDraw("Low", "Low", 1);
  const loaded = requests;
  assert.ok(loaded > 0);
  await size(51);
  await expectDraw("Low");
  await expectDraw("Far", "Far · 128 px", 1);
  await size(50);
  await expectDraw("Far", "Far · 128 px");
  await shoot("ship-cut");
  assert.equal(requests, loaded, "A side swap reloaded the same card");
  await size(16);
  await expectDraw("Far", "Far · 64 px");
  await select("Pixel ratio", "2");
  await expectDraw("Far", "Far · 128 px");

  await choose("RAV4");
  await size(8);
  await expectDraw("Far", "Far · 14 triangles");
  await expectDraw("Low", "Low", 1);
  await size(9);
  await expectDraw("Low");
  await expectDraw("Far", "Far · 14 triangles", 1);
  await press("Actual size");
  await shoot("car-silhouette");
  await press("Auto");
  await size(22);
  await expectDraw("Medium");
  await size(96);
  await expectDraw("Medium");
  await size(97);
  await expectDraw("Close");
  await choose("Box truck");
  await size(22);
  await expectDraw("Medium");
  await expectDraw("Far", "Far", 1);
  await choose("Scania · Tanker");
  await expectDraw("Far");
  await size(28);
  await expectDraw("Medium");

  // A ten-metre kānuka. Sample both directions through each overlap with
  // the same virtual lens as the viewer. On mobile the card meets Medium.
  const tree = async (reach) => {
    await page.goto(url + (webgl ? "&" : "?") + "treenear=" + reach);
    await choose("Kānuka");
    await press("Auto");
    await expectDraw("Card", "Card · 128 px");
    const height = await canvas.evaluate((el) => el.clientHeight);
    const focal = height / (2 * Math.tan((17.5 * Math.PI) / 180));

    return async (distance, levels) => {
      await size(Math.round((10 * focal) / distance));
      await expectDraw(levels);
      const [wanted, drawn] = (await rows.first().innerText()).split("\n");
      assert.equal(wanted.split(" · ")[0], "Requested " + levels);
      assert.equal(drawn.split(" · ")[0], "Drawn " + levels);
    };
  };

  const desktop = await tree(200);

  for (const [distance, levels] of [
    [184, "Low + Card"],
    [144, "Low"],
    [114, "Medium + Low"],
    [78, "Medium"],
    [54, "Close + Medium"],
    [46, "Close"],
    [54, "Close + Medium"],
    [114, "Medium + Low"],
    [184, "Low + Card"],
  ]) {
    await desktop(distance, levels);
  }

  await shoot("kanuka-transition");
  await press("Low");
  await press("Compare");
  await expectDraw("Low");
  await expectDraw("Card", "Card · 128 px", 1);
  await shoot("kanuka-pair");
  await press("Actual size");
  await shoot("kanuka-detail");

  const mobile = await tree(100);
  await mobile(92, "Medium + Card");
  await shoot("kanuka-mobile");
  await mobile(80, "Medium");
  await mobile(106, "Card");

  const shortened = await tree(125);
  await shortened(116, "Medium + Low + Card");

  // A fresh page drops resident bytes. Truncate the responses locally.
  const truncate = (route) => route.fulfill({ status: 200, body: "short" });
  await page.route("**/shrubs/wetland.ktx2*", truncate);
  await page.route("**/ships/kaitaki-*.bin", truncate);
  await page.route("**/ships/ferries.png", truncate);
  await page.route("**/trees/impostors.ktx2*", truncate);
  await page.reload();
  await choose("Kānuka");
  await press("Card");
  await expectDraw("Card", "Low fallback");
  await rows.filter({ hasText: "Atlas unavailable" }).waitFor();
  await choose("Wetland grass");
  await press("Card");
  await expectDraw("Card", "Mesh fallback");
  await rows.filter({ hasText: "Atlas unavailable" }).waitFor();
  await choose("Kaitaki");
  await press("Far");
  await expectDraw("Far", "Low fallback");
  await rows.filter({ hasText: "Atlas unavailable" }).waitFor();
  await press("Close");
  await rows.filter({ hasText: "Paint unavailable" }).waitFor();
  console.log("Verified cutoffs, residency and fallbacks. Review", folder);
});
