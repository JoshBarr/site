import { decodeSurvey as decodeTile } from "../../scripts/buildings/prepare";
import { MeshoptEncoder } from "meshoptimizer";
import { describe, expect, it } from "vitest";
import {
  mappedWall,
  wallBoxes,
  towerWall,
} from "../../scripts/buildings/openings.mjs";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";

const a = [10, 10, 8];
const b = [20, 10, 5];

const plane = {
  origin: [10, 9.5],
  right: [1, 0],
  boxes: [
    ["window", 1, 3, 4, 6],
    ["door", 5, 6, 1, 3],
    ["window", 1.1, 3, 4, 6], // Duplicate
    ["window", 8, 9, 4, 6], // Crosses the sloping roof
    ["window", 9, 11, 3, 4], // Straddles the corner
  ],
};

describe("WCC opening placement", () => {
  it("only accepts complete openings on the matching face", () => {
    expect(wallBoxes(a, b, 0, [plane]).map((p) => p.kind)).toEqual([
      "window",
      "door",
    ]);
    expect(wallBoxes(b, a, 0, [plane])).toEqual([]);
    expect(wallBoxes(a, b, 0, [{ ...plane, origin: [10, 7] }])).toEqual([]);
  });

  it("trims the head under a fascia without lowering the sill", () => {
    const [box] = wallBoxes(a, b, 0, [
      {
        ...plane,
        boxes: [["window", 1, 3, 5.8, 7.25]],
      },
    ]);

    expect(box.high).toBeCloseTo(7.02);
    expect(box.low).toBe(5.8);
  });

  interface Face {
    origin: number[];
    right: number[];
    width: number;
    top: number;
    height: number;
    across: number[] | null;
    down: number[] | null;
    kind: number | null;
  }

  const front: Face = {
    origin: [10, 10],
    right: [1, 0],
    width: 30,
    top: 104,
    height: 96,
    across: [2.5, 0.25],
    down: [3.2, 0.25],
    kind: 3,
  };

  function elevation(a: number[], b: number[], faces = [front]) {
    const tags = new Map();
    const out: number[] = [];
    const index: number[] = [];
    expect(towerWall(out, index, tags, a, b, 0, faces)).toBe(true);

    return { tags, out, index };
  }

  it("encodes a tower as a single measured face and keeps the lower podium clear", () => {
    const { out, index, tags } = elevation(
      [10, 10, 104],
      [40, 10, 104],
      [{ ...front, kind: 1, down: [3.2, 0] }]
    );

    expect(index).toHaveLength(12);
    expect(tags.get(0).kind).toBe(1);
    expect(tags.get(0).coord & 2047).toBe(8);
    expect(tags.get(1).coord & 2047).toBe(8 + 12 * 32);
    expect(tags.get(0).coord >> 11).toBe(30 * 32);
    expect(tags.get(2).coord >> 11).toBe(0);
    expect(tags.get(4)).toBe(1);
    expect(out[8]).toBe(8);
  });

  it("wraps a single elevation around sides and back at the same absolute floor heights", () => {
    const measured = elevation([10, 10, 104], [40, 10, 104]);
    const side = elevation([40, 10, 104], [40, 25, 104]);
    const back = elevation([40, 25, 104], [10, 25, 104]);

    for (const { tags, out } of [side, back]) {
      expect(tags.get(0)).toEqual(measured.tags.get(0));
      expect(tags.get(2)).toEqual(measured.tags.get(2));
      expect(out[8]).toBe(8);
      expect(tags.get(4)).toBe(1);
    }

    expect(side.tags.get(1).coord & 2047).toBe(8 + 6 * 32);
    expect(back.tags.get(1)).toEqual(measured.tags.get(1));
  });

  it("keeps a smaller measured side even with a larger donor", () => {
    const side = {
      ...front,
      kind: 1,
      origin: [40, 10],
      right: [0, 1],
      width: 15,
      across: [3, 0],
    };

    const { tags } = elevation([40, 10, 104], [40, 25, 104], [front, side]);
    expect(tags.get(1).kind).toBe(1);
    expect(tags.get(1).coord & 2047).toBe(5 * 32);
  });

  it("leaves a plain face without windows, however large, and never copies it", () => {
    const wing = {
      ...front,
      kind: null,
      across: null,
      down: null,
      origin: [40, 10],
      right: [0, 1],
      width: 200,
    };

    const { tags, out, index } = elevation(
      [40, 10, 104],
      [40, 25, 103],
      [front, wing]
    );

    expect([...tags.values()]).toEqual([1, 1, 1, 1]);
    expect(index).toHaveLength(6);
    expect([out[2], out[5], out[8], out[11]]).toEqual([104, 103, 0, 0]);

    const unseen = elevation([40, 25, 104], [10, 25, 104], [wing, front]);
    expect(unseen.tags.get(0).kind).toBe(front.kind);
  });

  it("favours the tower over a broader podium when filling an unseen side", () => {
    const podium = { ...front, width: 200, top: 24, height: 24, kind: 1 };

    const { tags } = elevation([40, 10, 104], [40, 25, 104], [podium, front]);
    expect(tags.get(1).kind).toBe(front.kind);
  });

  it("preserves the bay phase across short segments and long returns exceeding the UV range", () => {
    const first = elevation([40, 10, 104], [40, 10.5, 104]);
    const rest = elevation([40, 10.5, 104], [40, 200, 104]);
    expect(rest.index).toHaveLength(18);
    expect(first.tags.get(1).coord & 31).toBe(rest.tags.get(0).coord & 31);
    expect(rest.tags.get(1).coord & 31).toBe(rest.tags.get(4).coord & 31);
    expect(rest.tags.get(1).coord >> 11).toBe(first.tags.get(0).coord >> 11);
  });

  it("covers the wall once and preserves elevation, corners and identity through BLD3", async () => {
    const out: number[] = [];
    const triangles: number[] = [];
    const tags = new Map<number, number>();
    expect(mappedWall(out, triangles, tags, a, b, 0, [plane])).toBe(true);
    let area = 0;

    for (let t = 0; t < triangles.length; t += 3) {
      const [i, j, k] = triangles.slice(t, t + 3).map((x) => x * 3);

      const cross =
        (out[j] - out[i]) * (out[k + 2] - out[i + 2]) -
        (out[j + 2] - out[i + 2]) * (out[k] - out[i]);

      expect(cross).toBeGreaterThan(0);
      area += cross / 2;
    }

    expect(area).toBe(65);
    await MeshoptEncoder.ready;
    const vertices = new Uint16Array(tags.size * 6);

    for (const [i, tag] of tags) {
      const mode = tag === 1 ? 1 : tag >>> 16;
      vertices.set(
        [
          out[3 * i],
          out[3 * i + 1],
          out[3 * i + 2],
          mode === 1 ? 0 : tag & 65535,
          30 | (mode << 14),
          42,
        ],
        6 * i
      );
    }

    const v = MeshoptEncoder.encodeVertexBuffer(
      new Uint8Array(vertices.buffer),
      tags.size,
      12
    );

    const ix = MeshoptEncoder.encodeIndexBuffer(
      new Uint8Array(new Uint16Array(triangles).buffer),
      triangles.length,
      2
    );

    const offset = 32 + Math.ceil(v.length / 4) * 4;
    const bytes = new ArrayBuffer(offset + Math.ceil(ix.length / 4) * 4);
    new Uint32Array(bytes, 0, 8).set([
      0x33444c42,
      tags.size,
      triangles.length,
      2,
      v.length,
      ix.length,
      0,
      0,
    ]);
    new Uint8Array(bytes, 32).set(v);
    new Uint8Array(bytes, offset).set(ix);
    const range = { min: 0, range: 65535 };

    const { data, buildingCount } = await decodeTile(bytes, {
      minX: 0,
      minZ: 0,
      maxX: 65535,
      maxZ: 65535,
      encoding: { ground: range, rel: range },
    });

    expect(buildingCount).toBe(1);

    for (const [i, tag] of tags) {
      const row = data!.extra[i * 4 + 3] & 255;
      expect(row).toBe(tag === 1 ? 0 : tag >>> 16 === 2 ? 254 : 255);

      if (tag !== 1) expect(data!.extra[i * 4 + 2]).toBe(tag & 65535);
      expect(data!.position[i * 3 + 1]).toBeCloseTo(
        30 * VERTICAL_SCALE + out[i * 3 + 2]
      );
    }
  });
});
