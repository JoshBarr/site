import { describe, expect, it } from "vitest";
import {
  SHRUB_RANGES,
  shrubAttributes,
} from "../../src/components/scene/trees/geometry";

/** A shrub vertex stores its direction from the lobe centre and the lobe number. */
function faces({ lobe, index }: ReturnType<typeof shrubAttributes>) {
  const a = lobe.array;
  const ix = index.array;
  const found: { normal: number[]; centre: number[] }[] = [];

  for (let f = 0; f < ix.length; f += 3) {
    const p = [ix[f], ix[f + 1], ix[f + 2]].map((v) =>
      [0, 1, 2, 3].map((c) => a[v * 4 + c])
    );

    const e1 = [0, 1, 2].map((c) => p[1][c] - p[0][c]);
    const e2 = [0, 1, 2].map((c) => p[2][c] - p[0][c]);

    found.push({
      normal: [
        e1[1] * e2[2] - e1[2] * e2[1],
        e1[2] * e2[0] - e1[0] * e2[2],
        e1[0] * e2[1] - e1[1] * e2[0],
      ],
      centre: [0, 1, 2].map((c) => (p[0][c] + p[1][c] + p[2][c]) / 3),
    });
  }

  return found;
}

describe("shrub geometry", () => {
  const attributes = shrubAttributes();

  it("faces outward, so back faces can be culled", () => {
    for (const { normal, centre } of faces(attributes)) {
      const facing = normal.reduce((sum, n, i) => sum + n * centre[i], 0);
      expect(facing).toBeGreaterThan(0);
    }
  });

  it("draws each shrub shape from its own part of the index", () => {
    const [near, far] = SHRUB_RANGES;
    expect(near.start).toBe(0);
    expect(far.start).toBe(near.count);
    expect(far.start + far.count).toBe(attributes.index.count);
    expect(far.count).toBeLessThan(near.count);
  });
});
