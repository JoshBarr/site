import { expect, it } from "vitest";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { readLamps } from "../../src/components/scene/traffic/StreetLights";

it("places a mapped lamp and an inferred straight post at their scaled ground heights", () => {
  const data = new ArrayBuffer(24);
  const view = new DataView(data);
  view.setInt32(0, -200, true);
  view.setInt32(4, 140, true);
  view.setInt16(8, 100, true);
  view.setUint8(10, 64);
  view.setUint8(11, 8);
  view.setUint8(23, 128 | 64 | 5);
  const { cells, heads } = readLamps(data);
  expect(cells.size).toBe(2);
  expect(heads[0]).toBeCloseTo(-20);
  expect(heads[1]).toBeCloseTo(10 * VERTICAL_SCALE + 8 - 0.16);
  expect(heads[2]).toBeCloseTo(14 + 1.85);
  expect(heads[3]).toBe(0);
  expect(heads[4]).toBeCloseTo(5 - 0.16);
  expect(heads[5]).toBe(0);
});

it("rejects truncated lamp tiles", () => {
  expect(() => readLamps(new ArrayBuffer(13))).toThrow(
    "Incomplete lamp record"
  );
});

it("packs interleaved lamp records into contiguous neighbourhoods", () => {
  const data = new ArrayBuffer(36);
  const view = new DataView(data);
  [1, 1500, 2].forEach((x, i) => {
    view.setInt32(i * 12, x * 10, true);
    view.setUint8(i * 12 + 11, 64 | 5);
  });
  const { cells, heads } = readLamps(data);
  expect(cells.size).toBe(2);
  expect([heads[0], heads[3], heads[6]]).toEqual([1, 2, 1500]);
});
