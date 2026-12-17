// node scripts/shots/renderers.mjs [--webgl]
// Bundle a browser-only probe in memory. No fixture route in the application.
import assert from "node:assert/strict";
import { checkProbe } from "./probe.mjs";

await checkProbe("scripts/shots/rendererProbe.mjs", (result) => {
  const { first, second, repeat, survivor, low, overcast, relit } = result;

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
