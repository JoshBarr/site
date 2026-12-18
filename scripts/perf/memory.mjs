// EXTRA=memory OUT=.cache/perf/memory node scripts/perf/flyover.mjs
// node scripts/perf/memory.mjs .cache/perf/memory
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const families = ["terrain", "buildings", "trees"];
const mib = (bytes) => +(bytes / 2 ** 20).toFixed(2);

function report(folder) {
  const samples = JSON.parse(readFileSync(join(folder, "memory.json"), "utf8"));
  const last = samples.at(-1);
  assert.ok(last, "Expected at least one memory snapshot");

  for (const row of samples) {
    if (row.budget) {
      assert.equal(
        row.budget.retained,
        row.total.retained,
        "Live budget disagrees with cache inspection at " + row.name
      );
      assert.equal(
        row.budget.over,
        Math.max(0, row.total.retained + row.total.decoded - row.budget.limit)
      );
    }

    for (const key of ["retained", "gpu", "decoded"])
      assert.equal(
        row.total[key],
        families.reduce((sum, name) => sum + row[name][key], 0)
      );

    for (const name of families) {
      const layer = row[name];
      assert.ok(layer.tiles > 0, "Missing " + name + " tiles at " + row.name);
      assert.ok(layer.decoded >= 0 && layer.decoded <= layer.peakDecoded);
      assert.ok(layer.peakDecoded <= row.total.peakDecoded);

      for (const { capacity, reserved, payload } of Object.values(layer.pools))
        assert.ok(0 <= payload && payload <= reserved && reserved <= capacity);
    }
  }

  console.log(folder, "· MiB · GPU columns show logical sizes");
  console.table(
    samples.map(({ lap, name, terrain, buildings, trees, total, budget }) => ({
      ...(lap !== undefined && { lap }),
      name,
      terrain: mib(terrain.retained),
      buildings: mib(buildings.retained),
      trees: mib(trees.retained),
      retained: mib(total.retained),
      gpu: mib(total.gpu),
      decoded: mib(total.decoded),
      "peak queued": mib(total.peakDecoded),
      "max scratch/job": mib(total.largestScratch),
      ...(budget && {
        limit: mib(budget.limit),
        over: mib(budget.over),
        "frames paused": budget.pressureFrames,
        "released city": mib(budget.released.buildings),
        "released trees": mib(budget.released.trees),
      }),
    }))
  );

  console.log(
    "Final snapshot and largest transient measurements across all intervals"
  );
  console.table(
    families.map((name) => {
      const layer = last[name];
      const peak = (key) => mib(Math.max(...samples.map((s) => s[name][key])));

      return {
        name,
        tiles: layer.tiles,
        pool: mib(layer.capacity),
        occupied: mib(layer.reserved),
        payload: mib(layer.payload),
        standalone: mib(layer.standalone),
        pages: mib(layer.pages),
        reusable: mib(layer.spare),
        auxiliary: mib(layer.auxiliary),
        retained: mib(layer.retained),
        gpu: mib(layer.gpu),
        "peak queued": peak("peakDecoded"),
        "max scratch/job": peak("largestScratch"),
      };
    })
  );
  console.table(
    families.flatMap((name) =>
      Object.entries(last[name].pools).map(
        ([pool, { capacity, reserved, payload }]) => ({
          name,
          pool,
          capacity: mib(capacity),
          payload: mib(payload),
          padding: mib(reserved - payload),
          free: mib(capacity - reserved),
        })
      )
    )
  );
}

assert.ok(process.argv[2], "Pass a capture directory made with EXTRA=memory");

for (const folder of process.argv.slice(2)) report(folder);
