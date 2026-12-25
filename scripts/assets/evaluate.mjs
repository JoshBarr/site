// npm run evaluate:lod -- wetland kaitaki rav4
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, realpath } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { build } from "vite";
import { createJiti } from "jiti";
import { copyReference, matchReference } from "./lodReference.mjs";
import { grade, tolerances } from "./lodGrade.mjs";
import { checkPage } from "../shots/browser.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    list: { type: "boolean" },
    author: { type: "boolean" },
    against: { type: "string" },
    frame: { type: "string" },
    candidate: { type: "string" },
    webgl: { type: "boolean" },
    overhead: { type: "boolean" },
    out: { type: "string" },
    dpr: { type: "string", default: "2" },
    height: { type: "string", default: "800" },
    sizes: { type: "string" },
    edge: { type: "string" },
    peak: { type: "string" },
    coverage: { type: "string" },
    colour: { type: "string" },
    emission: { type: "string" },
    pair: { type: "string" },
  },
});

const dpr = Number(values.dpr),
  height = Number(values.height);

const limits = {};

for (const [metric, value] of Object.entries({
  edge95: values.edge,
  edgeMax: values.peak,
  coverage: values.coverage,
  colour: values.colour,
  emission: values.emission,
})) {
  if (value === undefined) continue;
  const n = Number(value);
  assert.ok(
    value.trim() && Number.isFinite(n) && n >= 0,
    "Invalid limit for " + metric
  );

  if (!metric.startsWith("edge"))
    assert.ok(n <= 1, "Expected a fraction for " + metric);
  limits[metric] = n;
}

const sizes = values.sizes?.split(",").map(Number);

assert.ok(
  [1, 2].includes(dpr) &&
    Number.isInteger(height) &&
    height >= 128 &&
    height <= 2048
);

assert.ok(
  (sizes ?? []).every((v) => Number.isFinite(v) && v > 0),
  "Expected positive sizes"
);

const frame = values.frame === undefined ? undefined : Number(values.frame);
const { author, candidate, against } = values;
const paired = frame !== undefined || candidate !== undefined;

assert.ok(!(paired || against) || author, "Use npm run author:lod for a trial");

assert.ok(candidate === undefined || candidate, "Expected a candidate level");

assert.ok(
  frame === undefined || (Number.isInteger(frame) && frame > 0),
  "Expected a positive frame size"
);

const ids = positionals.length
  ? [...new Set(positionals)]
  : author
    ? ["wetland"]
    : ["wetland", "rav4", "kaitaki", "kanuka", "a320"];

const backend = (values.webgl ? "webgl" : "webgpu") + "-" + dpr + "x";

const out =
  values.out ??
  (author
    ? join(".cache/lod/author", backend, ids.join("+"))
    : join(".cache/lod", backend));

const root = await realpath("public");

const previous = against
  ? JSON.parse(await readFile(join(against, "report.json"), "utf8"))
  : undefined;

const [bundle] = await build({
  configFile: false,
  logLevel: "error",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    "process.env.NEXT_PUBLIC_TREES_URL": JSON.stringify("/trees"),
    "process.env.NEXT_PUBLIC_TERRAIN_URL": JSON.stringify("/terrain-baked"),
    "process.env.NEXT_PUBLIC_ROADS_URL": JSON.stringify("/roads"),
  },
  build: {
    lib: { entry: "scripts/assets/lodProbe.tsx", formats: ["es"] },
    rolldownOptions: { output: { codeSplitting: false } },
    write: false,
    minify: false,
  },
});

await checkPage({ width: 800, height: 800 }, async (page, base, webgl) => {
  // Serve the checkout's own assets. No dev server or external asset host.
  const url = base + "/lod-probe";
  const script = base + "/lod-probe.js";
  let staged = new Map();
  const served = new Set();

  await page.route("**/*", async (route) => {
    const href = route.request().url();

    if (href === script)
      return route.fulfill({
        contentType: "text/javascript",
        body: bundle.output[0].code,
      });

    if (href === url)
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Asset evaluation</title>",
      });
    const { origin, pathname } = new URL(href);

    if (origin !== base || !/^\/(trees|ships|basis|aircraft)\//.test(pathname))
      return route.abort();

    if (
      author &&
      (pathname.endsWith(".bin") ||
        /\/(understorey|shrubs|gardens)\//.test(pathname))
    ) {
      const body = staged.get(pathname);

      // Never fall through to an old copy in public on a path mismatch.
      if (!body) return route.fulfill({ status: 404 });
      served.add(pathname);

      return route.fulfill({ body, contentType: "application/octet-stream" });
    }

    const path = await realpath(resolve(root, "." + pathname)).catch(
      () => null
    );

    if (!path?.startsWith(root + sep)) return route.fulfill({ status: 404 });

    return route.fulfill({ path });
  });
  page.on("pageerror", (error) => console.error(error.stack?.slice(0, 450)));
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(msg.text().slice(0, 300));
  });
  await page.goto(url);
  await page.evaluate(async (url) => {
    window.fixture = await import(url);
  }, script);
  const catalogue = await page.evaluate((h) => window.fixture.list(h), height);

  if (values.list) {
    for (const { id, name, cuts, recipe, frames } of catalogue)
      console.log(
        id,
        name,
        cuts
          .map((c) => c.fine + "-" + c.coarse + " " + c.start.toFixed(2))
          .join(", "),
        recipe ? "· " + recipe + " frames " + frames.join("/") : ""
      );

    return;
  }

  const jobs = [];

  const plan = async (options) => ({
    options,
    selection: await page.evaluate((o) => window.fixture.plan(o), options),
  });

  for (const id of ids) {
    const options = {
      id,
      webgl,
      overhead: values.overhead,
      dpr,
      height,
      sizes,
      pair: values.pair,
      frame,
      candidate,
    };

    const saved = previous && matchReference(previous, options);

    if (saved) {
      options.pair = saved.pair;
      options.sizes = saved.sizes;
    }

    const trial = await plan(options);
    let reference;

    if (paired && !saved) {
      assert.equal(
        trial.selection.cuts.length,
        1,
        "Select one transition with --pair"
      );
      const [cut] = trial.selection.cuts;
      reference = await plan({
        ...options,
        frame: undefined,
        candidate: undefined,
        sizes: cut.steps,
        pair: values.pair ?? cut.fine + "-" + cut.coarse,
      });
    }

    jobs.push({ trial, reference, saved });
  }

  const outsidePublic = (path) =>
    assert.ok(
      path !== root && !path.startsWith(root + sep),
      "Keep authoring output outside public"
    );

  if (author) outsidePublic(resolve(out));
  await mkdir(out, { recursive: true });
  const destination = await realpath(out);

  if (author) outsidePublic(destination);

  if (against)
    assert.notEqual(
      destination,
      await realpath(against),
      "Choose a different --out for the new review"
    );

  // Mesh-only trials never need the rasterisers or their node dependencies.
  let draft;

  const report = {
    backend: webgl ? "WebGL" : "WebGPU",
    height,
    dpr,
    budget: { ...tolerances, ...limits },
    savedReference: !!previous,
    models: [],
  };

  await mkdir(join(out, "images"), { recursive: true });

  const px = (n) => (n == null ? "none" : Number(n.toFixed(2)) + " px");

  async function capture({ options, selection }, role) {
    const { id } = options;

    served.clear();

    if (author && selection.frames.length && !draft) {
      const { drafts } = await createJiti(import.meta.url).import(
        "./drafts.ts"
      );

      draft = drafts(out);
    }

    if (draft) staged = await draft.prepare(selection);

    const model = await page.evaluate(
      (o) => window.fixture.evaluate(o),
      options
    );

    for (const path of staged.keys())
      assert.ok(served.has(path), "Unused draft " + path);
    model.results = model.results.map((cut) => grade(cut, report.budget));
    model.recipe = selection.recipe;

    for (const result of model.results) {
      console.log(
        id,
        role,
        result.label,
        result.largest == null
          ? "· no passing range"
          : "· passes through " + px(result.largest),
        result.firstFailure == null
          ? "· all sizes pass"
          : "· first flag " + px(result.firstFailure)
      );

      for (const sample of result.samples) {
        for (const row of sample.cases) {
          for (const key of ["strip", "night"]) {
            if (!row[key]) continue;

            const path =
              "images/" +
              [
                id,
                ...(role === "current" ? [] : [role]),
                result.fine,
                result.coarse,
                sample.pixels,
                row.view,
                row.sky,
                key,
              ].join("-") +
              ".png";

            await writeFile(
              join(out, path),
              Buffer.from(row[key].split(",")[1], "base64")
            );
            row[key] = path;
          }
        }
      }
    }

    return model;
  }

  for (const { trial, reference, saved } of jobs) {
    const before = reference && (await capture(reference, "reference"));
    const model = await capture(trial, author ? "draft" : "current");

    if (before) model.reference = before.results[0];

    if (saved)
      model.reference = grade(
        await copyReference(saved, model, against, out),
        report.budget
      );
    report.models.push(model);
  }

  if (author) report.drafts = draft?.manifest() ?? [];

  const template = await readFile(
    new URL("./lodReview.html", import.meta.url),
    "utf8"
  );

  const grading = await readFile(
    new URL("./lodGrade.mjs", import.meta.url),
    "utf8"
  );

  const html = template
    .replace("/*GRADE*/", () => grading)
    .replace("/*REPORT*/", () =>
      JSON.stringify(report).replaceAll("<", "\\u003c")
    );

  await writeFile(
    join(out, "report.json"),
    JSON.stringify(report, null, 2) + "\n"
  );
  await writeFile(join(out, "review.html"), html);
  console.log(join(out, "review.html"));
});
