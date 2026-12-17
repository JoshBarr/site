// node scripts/shots/lens.mjs [--webgl]
import assert from "node:assert/strict";
import { checkProbe } from "./probe.mjs";

// The fraction of a circular aperture to the right of a vertical edge.
// Compare the rendered row to this independent geometric reference.
function step(x, radius) {
  const t = Math.max(-1, Math.min(1, x / radius));

  return 255 * (0.5 + (Math.asin(t) + t * Math.sqrt(1 - t * t)) / Math.PI);
}

function errors(row, radius) {
  const worst = (start, end, reference) => {
    let error = 0;

    for (let i = start; i < end; i++) {
      error = Math.max(error, Math.abs(row[i] - reference(i + 0.5)));
    }

    return Math.round(error);
  };

  return {
    edge: worst(16, 48, (x) => step(x - 32, radius)),
    post: worst(68, 80, (x) => (x > 73 && x < 75 ? 0 : 255)),
    wire: worst(
      162,
      184,
      (x) => 255 - step(x - 174, radius) + step(x - 176, radius)
    ),
    constant: worst(218, 236, () => 100),
  };
}

await checkProbe(
  "scripts/shots/lensProbe.mjs",
  ({ previous, signed, off, full }) => {
    console.log("Previous", errors(previous.open, 8));

    for (const { open, normal, stopped, height } of [...signed, full]) {
      const error = errors(open, height * 0.008);
      console.log(height, error, [open[31], normal[31], stopped[31]]);
      assert.ok(error.edge <= 16);
      assert.ok(error.post <= 2);
      assert.ok(error.wire <= 14);
      assert.ok(error.constant <= 1);
      // The lamp spreads on its own layer and stops inside the foreground disc.
      assert.ok(open[139] > 20);
      assert.ok(open[113] <= 2);
      assert.ok(open[125] < previous.open[125]);
      assert.ok(open[31] > normal[31] && normal[31] > stopped[31]);
      assert.ok(stopped[31] < 5 && stopped[32] > 250);
      assert.ok(stopped[174] < 5 && stopped[176] > 250);
    }

    assert.deepEqual(off.open, off.stopped);
    assert.equal(off.open[174], 0);
    assert.equal(off.open[176], 255);
  }
);
