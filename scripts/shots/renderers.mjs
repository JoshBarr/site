// node scripts/shots/renderers.mjs [--webgl]
// Bundle a browser-only probe in memory. No fixture route in the application.
import assert from "node:assert/strict";
import { build } from "vite";
import { checkPage } from "./browser.mjs";

const [bundle] = await build({
  configFile: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  logLevel: "error",
  build: {
    lib: {
      entry: "scripts/shots/rendererProbe.mjs",
      name: "renderers",
      formats: ["iife"],
    },
    write: false,
    minify: false,
  },
});

await checkPage({ width: 400, height: 240 }, async (page, base, webgl) => {
  const url = base + "/renderer-probe" + (webgl ? "?webgl" : "");
  await page.route(url, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Renderer probe</title>",
    })
  );
  await page.goto(url);
  page.on("pageerror", (error) => console.error(error.message));
  await page.addScriptTag({ content: bundle.output[0].code });

  const { first, second, repeat, survivor, low, overcast, relit } =
    await page.evaluate((webgl) => window.renderers.probe(webgl), webgl);

  console.log({ first, second, repeat, survivor, low, overcast, relit });
  assert.deepEqual(first, repeat);
  assert.deepEqual(second, survivor);
  assert.notEqual(first[0], second[0]);
  assert.notEqual(first[1], second[1]);
  assert.ok(Math.abs(first[2] - 64) <= 1 && Math.abs(second[2] - 191) <= 1);
  assert.notEqual(first[3], second[3]);

  for (const { actual, expected } of [low, overcast, relit]) {
    expected.forEach((x, i) => assert.ok(Math.abs(actual[i] - x) <= 1));
  }

  assert.ok(low.actual[1] > low.actual[2]);
  assert.equal(overcast.actual[1], overcast.actual[2]);
  assert.deepEqual(relit.actual, low.actual);
});
