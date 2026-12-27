import { describe, expect, it } from "vitest";
import { hung } from "../../scripts/buildings/fronts/place.mjs";
import { markRoofPlanes } from "../../src/components/scene/buildings/roofPlanes";
import { ROOF_NORMAL } from "../../src/components/scene/buildings/seed";

const STRIDE = 4;

/** What a corner says its plane faces, or null where it has heights. */
function facing(extra: Uint16Array, v: number) {
  const [x, , z] = extra.subarray(v * STRIDE);

  return z < ROOF_NORMAL.from
    ? null
    : [
        (x / 65535) * 2 - 1,
        ((z - ROOF_NORMAL.from) / ROOF_NORMAL.steps) * 2 - 1,
      ];
}

describe("a roof's planes", () => {
  it("face one way over both their triangles", () => {
    // A slope 4 m by 3 m up, one corner 2 cm out as a survey's can be.
    const position = new Float32Array([
      0, 0, 0, 4, 0.02, 0, 4, 3, -4, 0, 3, -4,
    ]);

    const extra = new Uint16Array(4 * STRIDE);
    markRoofPlanes(position, extra, [0, 1, 2, 0, 2, 3], STRIDE);

    for (let v = 0; v < 4; v++) {
      const at = facing(extra, v);
      expect(at?.[0]).toBeCloseTo(0, 1);
      expect(at?.[1]).toBeCloseTo(0.6, 1);
      expect(at).toEqual(facing(extra, 0));
    }
  });

  it("leave a wall its heights", () => {
    const position = new Float32Array([0, 0, 0, 4, 0, 0, 4, 3, 0, 0, 3, 0]);
    const extra = new Uint16Array(4 * STRIDE).fill(1234);
    markRoofPlanes(position, extra, [0, 1, 2, 0, 2, 3], STRIDE);
    expect([...extra]).toEqual(Array.from(extra, () => 1234));
  });
});

describe("what a photo saw on a wall", () => {
  const window = { kind: "w", left: 2, right: 3, sill: 1, head: 2 };

  const reading = {
    a: [0, 0],
    b: [8, 0],
    low: 0,
    high: 3,
    items: [window],
  };

  const wall = (z: number, from = 0, to = 8) => ({
    corners: [z, from, to],
    a: [from, z],
    b: [to, z],
    low: 0,
    roof: () => 3,
  });

  it("stays put when the wall moves in under an eave", () => {
    const { found } = hung([reading], [wall(0.45, 0.45, 7.55)]);
    expect(found).toHaveLength(1);
    expect(found[0].items[0].left).toBeCloseTo(1.55);
  });

  it("goes on the nearest wall, once", () => {
    const { found, hung: count } = hung([reading], [wall(0.6), wall(0.1)]);
    const items = found.flatMap((f) => f.items.map(() => f.corners[0]));
    expect(items).toEqual([0.1]);
    expect(count).toBe(1);
  });

  it("isn't put on another wall, or one that faces the other way", () => {
    const back = { ...wall(0), a: [8, 0], b: [0, 0] };
    expect(hung([reading], [wall(2), back]).found).toHaveLength(0);
  });
});
