import { describe, expect, it } from "vitest";
import { decodeStreet, withCaps } from "../../scripts/traffic/surveyGeometry";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";

/** A packet of `rows` (8 channels a vertex) and triangles, as pack.py writes it. */
function packet(rows: number[][], index: number[], magic = 0x33434357) {
  const json = new TextEncoder().encode(JSON.stringify({ roads: [] }));
  const n = rows.length;
  const meta = 16 + n * 16 + index.length * 2;
  const buffer = new ArrayBuffer(meta + json.length);
  new Uint32Array(buffer, 0, 4).set([magic, n, index.length, json.length]);
  const channels = new Uint16Array(buffer, 16, n * 8);

  for (let c = 0; c < 8; c++)
    for (let i = 0; i < n; i++)
      channels[c * n + i] = rows[i][c] - (i ? rows[i - 1][c] : 0);

  const triangles = new Uint16Array(buffer, 16 + n * 16, index.length);

  for (let i = 0; i < index.length; i++)
    triangles[i] = index[i] - (i ? index[i - 1] : 0);
  new Uint8Array(buffer, meta).set(json);

  return buffer;
}

// Lanes in thousandths, m along in hundredths, and 8000 a line bit.
const rows = [
  [0, 0, 1500, -120, 500, 0, 200, 3000 + 3 * 8000],
  [500, 0, 1600, 0, 0, 1500, 200, 3000 + 3 * 8000],
  [500, 500, 1600, 40, 1000, -250, 1200, 2500 + 4 * 8000],
  [0, 500, 1500, 0, 0, 0, 0, 0],
];

const square = [0, 2, 1, 0, 3, 2];

describe("the council's seal", () => {
  it("reads back each vertex's place and its road's lanes", () => {
    const { geo } = decodeStreet(packet(rows, square), "2_-1");
    const position = geo.getAttribute("position");
    const lane = geo.getAttribute("lane");
    expect(position.getX(1)).toBeCloseTo(2048 + 10);
    expect(position.getY(1)).toBeCloseTo(6 * VERTICAL_SCALE);
    expect(position.getZ(2)).toBeCloseTo(-1024 + 10);
    expect([...geo.index!.array]).toEqual(square);

    const lines = (i: number) => [
      lane.getX(i),
      lane.getY(i),
      lane.getZ(i),
      lane.getW(i),
    ];

    expect(lines(1)).toEqual([1.5, 2, 3, 3]);
    expect(lines(2)).toEqual([-0.25, 12, 2.5, 4]);
    expect(lines(3)).toEqual([0, 0, 0, 0]);
  });

  it("turns down a packet of another make", () => {
    expect(() => decodeStreet(packet(rows, square, 0x32434357), "0_0")).toThrow(
      "0_0"
    );
  });

  it("carries the islands in the same mesh, with no lines on them", () => {
    const { geo } = decodeStreet(packet(rows, square), "0_0");

    const all = withCaps(geo, {
      vertices: [
        [1000, 7000, 1000, 300, 0, 1],
        [3000, 7000, 1000, 300, 0, 1],
        [1000, 7000, 3000, 300, 0, 1],
      ].flat(),
      near: [0, 2, 1],
    });

    expect(all.getAttribute("position").count).toBe(7);
    expect([...all.index!.array]).toEqual([...square, 4, 6, 5]);
    expect(all.getAttribute("position").getY(4)).toBe(7);
    expect(all.getAttribute("finish").getX(4)).toBeCloseTo(0.3);
    expect(all.getAttribute("lane").getZ(1)).toBe(3);
    expect(all.getAttribute("lane").getZ(5)).toBe(0);
    expect(all.getAttribute("normal").getY(4)).toBeCloseTo(1);
  });
});
