import assert from "node:assert/strict";
import { copyFile, realpath } from "node:fs/promises";
import { join, sep } from "node:path";

// Sample the edited source at the saved sizes even when its cut moved.
export function matchReference(report, options) {
  const { id, webgl, height, dpr, pair, sizes } = options;

  assert.equal(
    report.backend,
    webgl ? "WebGL" : "WebGPU",
    "Reference backend differs"
  );
  assert.equal(report.dpr, dpr, "Reference DPR differs");
  assert.equal(report.height, height, "Reference lens height differs");
  const model = report.models.find((m) => m.id === id);
  assert.ok(model, "No saved model for " + id);

  const matches = model.results.filter(
    (c) => !pair || c.fine + "-" + c.coarse === pair
  );

  assert.equal(
    matches.length,
    1,
    "Select one saved transition for " + id + " with --pair"
  );
  const [cut] = matches;
  const pixels = cut.samples.map((s) => s.pixels);
  assert.ok(
    pixels.length && pixels.every((p) => Number.isFinite(p) && p > 0),
    "Invalid saved sizes"
  );

  if (sizes)
    assert.deepEqual(
      [...new Set(sizes)].sort((a, b) => a - b),
      pixels,
      "Reference sizes differ"
    );

  return {
    cut,
    views: model.views,
    skies: model.skies,
    sizes: pixels,
    pair: cut.fine + "-" + cut.coarse,
  };
}

// Carry the reference pictures into the new review so it can move as a unit.
export async function copyReference(saved, model, from, out) {
  assert.deepEqual(saved.views, model.views, "Reference camera angles differ");
  assert.deepEqual(saved.skies, model.skies, "Reference skies differ");

  const samples = model.results[0].samples;
  const root = await realpath(join(from, "images"));

  assert.equal(saved.cut.samples.length, samples.length);

  for (const [i, prior] of saved.cut.samples.entries()) {
    const current = samples[i];
    assert.equal(prior.pixels, current.pixels);
    assert.equal(prior.cases.length, current.cases.length);

    for (const [j, row] of prior.cases.entries()) {
      assert.equal(row.view, current.cases[j].view);
      assert.equal(row.sky, current.cases[j].sky);

      for (const field of ["strip", "night"]) {
        if (!row[field]) continue;
        assert.match(row[field], /^images\/[a-z0-9.+-]+\.png$/i);
        const src = await realpath(join(from, row[field]));
        assert.ok(src.startsWith(root + sep), "Reference image outside review");

        const path =
          "images/" + [model.id, "saved", i, j, field].join("-") + ".png";

        await copyFile(src, join(out, path));
        row[field] = path;
      }
    }
  }

  return saved.cut;
}
