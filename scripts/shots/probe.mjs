import { build } from "vite";
import { checkPage } from "./browser.mjs";

export async function checkProbe(entry, check) {
  const [bundle] = await build({
    configFile: false,
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    logLevel: "error",
    build: {
      lib: {
        entry,
        name: "fixture",
        formats: ["iife"],
      },
      write: false,
      minify: false,
    },
  });

  await checkPage({ width: 400, height: 240 }, async (page, base, webgl) => {
    const url = base + "/shader-probe" + (webgl ? "?webgl" : "");
    await page.route(url, (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Renderer probe</title>",
      })
    );
    await page.goto(url);
    page.on("pageerror", (error) => console.error(error.message));
    await page.addScriptTag({ content: bundle.output[0].code });

    await check(
      await page.evaluate((webgl) => window.fixture.probe(webgl), webgl)
    );
  });
}
