import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

/** Reuse shoot.mjs's recorded answers without contacting the live site. */
export async function replayScene(page) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());

    const key = createHash("sha1")
      .update(url.pathname + url.search)
      .digest("hex");

    const cached = await readFile(`.cache/shots/api/${key}.json`, "utf8").catch(
      () => null
    );

    if (!cached) return route.fulfill({ status: 502, body: "" });
    const { status, type, body } = JSON.parse(cached);

    return route.fulfill({ status, contentType: type, body });
  });
}

/** Headed Chrome with a fixed CSS viewport, as in shoot.mjs. */
export async function checkPage({ deviceScaleFactor = 1, ...viewport }, check) {
  const browser = await chromium.launch({
    executablePath:
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: false,
    args: ["--enable-unsafe-webgpu", "--window-position=-2400,0"],
  });

  try {
    const page = await browser.newPage({ viewport, deviceScaleFactor });
    const errors = [];

    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        /THREE|shader|WebGPU|WebGL/.test(message.text())
      )
        errors.push(message.text().slice(0, 256));
    });

    const port = process.env.PORT ?? "3100";
    const webgl = process.argv.includes("--webgl");

    await check(page, `http://localhost:${port}`, webgl);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
