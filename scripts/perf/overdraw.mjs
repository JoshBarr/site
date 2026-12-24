// Profile a warmed WebGPU camera pass. Diagnostic replays are never timed
// as frames. PORT=3000 node scripts/perf/overdraw.mjs [<scene query> ...]
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { dirname } from "node:path";
import { checkPage, replayScene } from "../shots/browser.mjs";
import { capture, profile } from "./raster.mjs";
import { visibility } from "./visibility.mjs";

// Compare drawing the original cards, copying whole records and drawing by ID.
const cards = process.env.CARDS ?? "all";

if (!["all", "records", "ids"].includes(cards))
  throw Error("Expected CARDS=records or CARDS=ids");

const rounds = Number(process.env.ROUNDS ?? 6);

if (!Number.isSafeInteger(rounds) || rounds < 1)
  throw Error("ROUNDS must be a positive integer");

const queries = process.argv.slice(2);

const {
  OUT = ".cache/perf/overdraw.json",
  WIDTH = 1440,
  HEIGHT = 704,
  DPR = 2,
} = process.env;

const views = queries.length
  ? queries
  : [
      "cam=1749080,5426270,145,1748892,5426623,-16",
      "shot=harbour",
      "cam=1767156,5422746,440,1768110,5426450,310&cloud=0&vis=30000",
    ];

const results = [];

await mkdir(dirname(OUT), { recursive: true });

await checkPage(
  { width: +WIDTH, height: +HEIGHT, deviceScaleFactor: +DPR },
  async (page, url) => {
    await replayScene(page);
    await page.addInitScript(capture);

    const code =
      process.env.HIZ === "1" || cards !== "all"
        ? await readFile(new URL("visibility.wgsl", import.meta.url), "utf8")
        : null;

    if (code)
      await page.addInitScript({
        content: "window.__visibility=" + visibility.toString(),
      });
    page.on("pageerror", (e) => console.warn(e.message));

    for (const view of views) {
      const params = new URLSearchParams(view);

      for (const [key, value] of Object.entries({
        t: "2026-11-10T00:00:00Z",
        cloud: 50,
        rain: 0,
        wind: "8,340",
        freeze: "",
        cost: "",
      })) {
        if (!params.has(key)) params.set(key, value);
      }

      await page.goto(url + "/scene?" + params);
      await page.waitForFunction(
        () =>
          window.__cost?.scenePass &&
          document.querySelector('[role=status][data-settled][data-loads="0"]'),
        null,
        { timeout: 90000 }
      );
      await page.waitForTimeout(3000);
      const result = await page.evaluate(profile, { code, rounds, cards });
      console.log(view, result.width, result.height, result.samples + "x MSAA");
      console.table(result.rows);
      const attachments = result.passes.flatMap((p) => p.attachments);
      const stored = attachments.filter((a) => a.store === "store");
      const bytes = stored.reduce((n, a) => n + (a.bytes ?? 0), 0);
      console.log(
        "Logical attachment stores, MiB",
        (bytes / 2 ** 20).toFixed(1),
        stored.some((a) => a.bytes === null) ? "(some formats unknown)" : ""
      );

      if (result.visibility) {
        const { counts, comparison, timings } = result.visibility;
        console.table(counts);
        console.table(comparison);
        console.table(
          Object.entries(timings).map(([test, values]) => {
            const ms = values.toSorted((a, b) => a - b);

            const median =
              (ms[Math.floor((rounds - 1) / 2)] + ms[Math.floor(rounds / 2)]) /
              2;

            return { test, medianMs: median.toFixed(2) };
          })
        );
      }

      results.push({ view, ...result });
      await writeFile(OUT, JSON.stringify(results, null, 2) + "\n");
    }
  }
);
