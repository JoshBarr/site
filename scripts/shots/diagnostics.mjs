// PORT=3000 node scripts/shots/diagnostics.mjs [--webgl] [--air | --world]
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import sharp from "sharp";
import { checkPage, replayScene } from "./browser.mjs";

// Read the independent depth mask before measuring agreement on the card.
// The occluders and sky outside the card are deliberately visible for context.
function checkAir({ depth, error, overlap, light, transmission }) {
  const errors = [];
  const overlapErrors = [];
  let rejected = 0;
  let transmitted = 0;
  let added = 0;

  for (let i = 0; i < depth.length; i += 3) {
    if (depth[i] === 255 && depth[i + 1] === 0) rejected++;

    if (depth[i] !== 0 || depth[i + 1] !== 255) continue;

    errors.push(Math.max(error[i], error[i + 1], error[i + 2]) / (255 * 32));
    overlapErrors.push(
      Math.max(overlap[i], overlap[i + 1], overlap[i + 2]) / (255 * 32)
    );
    transmitted += transmission[i];
    added += light[i];
  }

  const n = errors.length;
  assert.ok(n > 1000 && rejected > 1000, "Expected visible and occluded card");
  errors.sort((a, b) => a - b);
  overlapErrors.sort((a, b) => a - b);
  const p95 = errors[Math.floor(0.95 * n)];
  const overlapP95 = overlapErrors[Math.floor(0.95 * n)];
  const t = transmitted / (255 * n);
  const l = added / (255 * n);
  console.log("Haze card", { visible: n, rejected, t, l, p95, overlapP95 });
  // At this altitude and 15 km visibility the 4 km card transmits about
  // 70% from the centre. Catch a missing or uniform clear-colour frame.
  assert.ok(t > 0.5 && t < 0.9 && l > 0.01, "Missing haze contribution");
  assert.ok(p95 < 0.005, "Unexpected haze error on the visible card");
  assert.ok(
    overlapP95 < 0.005,
    "Two weather layers disagree with the reference"
  );
}

await checkPage({ width: 1024, height: 640 }, async (page, base, webgl) => {
  await replayScene(page);
  const folder = ".cache/shots/diagnostics-" + (webgl ? "webgl" : "webgpu");

  const conditions =
    "t=2026-11-10T00:00:00Z&cloud=0&rain=0&vis=15000&wind=0,340&freeze";

  async function capture(query, name) {
    const url = `${base}/scene?${conditions}&${query}${webgl ? "&webgl" : ""}`;
    const response = await page.goto(url);
    assert.ok(response?.ok(), "Could not open " + url);
    const canvas = page.locator("canvas").first();

    // The first settled frame can still show the clear colour while
    // WebGL finishes compiling. Never compare a blank image to the reference.
    for (let attempt = 0; attempt < 5; attempt++) {
      await page.waitForSelector(
        '[role=status][data-settled][data-loads="0"]',
        {
          state: "attached",
          timeout: 90000,
        }
      );
      await page.waitForTimeout(1500);
      await canvas.evaluate((canvas) => {
        for (const element of document.querySelectorAll("body *"))
          if (!element.contains(canvas) && !canvas.contains(element))
            element.style.visibility = "hidden";
      });
      const image = await canvas.screenshot({ path: `${folder}/${name}.png` });
      const { channels } = await sharp(image).stats();

      if (channels[0].stdev > 1) return image;
    }

    assert.fail("Blank frame in " + name);
  }

  if (!process.argv.includes("--world")) {
    const samples = {};

    for (const mode of ["depth", "error", "overlap", "transmission", "light"]) {
      const image = await capture("shot=overview&air=" + mode, mode);
      samples[mode] = await sharp(image).removeAlpha().raw().toBuffer();
    }

    checkAir(samples);
  }

  if (!process.argv.includes("--air")) {
    for (const [name, cam] of [
      ["waterfront", "1749410,5427590,80,1749370,5427400,4"],
      ["wetland", "1749397,5427344,9,1749370,5427400,4"],
    ]) {
      await capture("worldQuery&cam=" + cam, name);
      const report = await page.evaluate(() => window.__worldQuery());
      await writeFile(
        folder + "/" + name + ".json",
        JSON.stringify(report, null, 2)
      );
      assert.ok(report.camera?.existing.tiles.length, "No camera selection");
      assert.ok(report.camera.candidate.tiles.length, "No candidate tiles");
      assert.ok(report.pages.resident.length, "No resident pages");
      assert.ok(report.pages.needed.length, "No demand from any view");

      for (const pass of ["camera", "shadow", "mirror"]) {
        const view = report[pass];
        console.log(
          name,
          pass,
          view
            ? {
                existing: view.existing.batches,
                candidate: view.candidate.batches,
                differences: view.differences.length,
              }
            : "No pass observed"
        );
      }
    }
  }

  console.log("Review", folder);
});
