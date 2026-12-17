// node scripts/shots/glow.mjs [--webgl]
import assert from "node:assert/strict";
import { checkProbe } from "./probe.mjs";

await checkProbe("scripts/shots/glowProbe.mjs", ({ reference, candidate }) => {
  console.log({ reference, candidate });
  assert.equal(candidate.below.energy, 0);
  assert.equal(candidate.dawn.energy, 0);
  assert.ok(reference.flat.peak > 0);
  assert.ok(Math.abs(candidate.flat.peak - reference.flat.peak) <= 1);

  for (const source of ["centre", "shifted"]) {
    const old = reference[source];
    const current = candidate[source];
    assert.ok(old.energy > 0);
    assert.ok(Math.abs(current.energy / old.energy - 1) < 0.1);
    assert.ok(Math.abs(current.peak / old.peak - 1) < 0.15);
    assert.ok(Math.abs(current.width / old.width - 1) < 0.15);
  }
});
