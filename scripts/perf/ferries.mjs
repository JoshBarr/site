// node scripts/perf/ferries.mjs [--webgl]
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";
import { checkPage } from "../shots/browser.mjs";

const [bundle] = await build({
  configFile: false,
  logLevel: "error",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    lib: { entry: "scripts/perf/ferryProbe.ts", formats: ["es"] },
    rolldownOptions: { output: { codeSplitting: false } },
    write: false,
  },
});

await checkPage({ width: 512, height: 128 }, async (page, base, webgl) => {
  const script = base + "/turn.js";
  const requests = [];
  const files = new Map();
  await page.route("**/*", async (route) => {
    const request = route.request();
    const { origin, pathname } = new URL(request.url());

    if (origin !== base) return route.abort();

    if (pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Ferry turn</title>",
      });

    if (request.url() === script)
      return route.fulfill({
        contentType: "text/javascript",
        body: bundle.output[0].code,
      });

    const match = /^\/ships\/([a-z]+)-(64|128)\.bin$/.exec(pathname);

    if (!match) return route.abort();

    // Mirror the production host's 206 responses from the published packs.
    const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers().range);
    assert.ok(range);

    const start = Number(range[1]),
      end = Number(range[2]);

    if (!files.has(pathname))
      files.set(pathname, await readFile("public" + pathname));
    const pack = files.get(pathname);
    assert.ok(start <= end && end < pack.length);
    const body = pack.subarray(start, end + 1);
    requests.push({
      ship: match[1],
      size: Number(match[2]),
      start,
      bytes: body.length,
    });
    await route.fulfill({
      status: 206,
      headers: {
        "Content-Range": "bytes " + start + "-" + end + "/" + pack.length,
      },
      body,
    });
  });

  await page.goto(base + "/");
  const out = ".cache/perf/ferries-" + (webgl ? "webgl" : "webgpu");
  await mkdir(out, { recursive: true });

  for (const elevation of [5, 19]) {
    requests.length = 0;

    const results = await page.evaluate(
      async ({ script, webgl, elevation }) => {
        const { turn } = await import(script);

        return turn(webgl, elevation);
      },
      { script, webgl, elevation }
    );

    await writeFile(
      out + "/" + elevation + ".json",
      JSON.stringify({ elevation, results, requests })
    );

    for (const { size, cost, frames } of results) {
      const ranges = requests.filter((r) => r.size === size);
      assert.equal(new Set(ranges.map((r) => r.ship)).size, 4);
      assert.equal(frames.length, 181);
      assert.equal(cost.triangles, 8);
      assert.equal(cost.drawCalls, 1);
      assert.equal(cost.textureBytes, 4 * 4 * 8 * size * size);
      console.log({
        elevation,
        size,
        requests: ranges.length,
        bytes: ranges.reduce((n, r) => n + r.bytes, 0),
        texture: cost.textureBytes,
      });
      console.table(
        frames[0].row.map(({ name }, column) => {
          // Count north once in the totals and include the wrap in the jumps.
          const rows = frames.slice(0, -1).map((frame) => frame.row[column]);
          const sum = (k) => rows.reduce((n, r) => n + r[k], 0);

          const jump = (k) =>
            Math.max(
              ...rows.map((r, i) =>
                Math.abs(r[k] - frames[i + 1].row[column][k])
              )
            );

          assert.ok(sum("reference") > 0 && sum("glow") > 0);

          return {
            name,
            emissionError: (sum("difference") / sum("peak")).toFixed(3),
            meanErrorPx: (sum("difference") / rows.length).toFixed(3),
            brightness: (sum("glow") / sum("reference")).toFixed(3),
            maxJumpPx: jump("glow").toFixed(3),
            meshJumpPx: jump("reference").toFixed(3),
          };
        })
      );
    }
  }
});
