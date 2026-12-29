import { describe, expect, it } from "vitest";
import { layoutBuilding } from "../../scripts/buildings/window_layout.mjs";
import { wallPairs } from "../../scripts/buildings/window_study.mjs";
import {
  FLUSH,
  RECESS,
  windowMesh,
} from "../../scripts/buildings/window_mesh.mjs";
import { wallBoxes } from "../../scripts/buildings/openings.mjs";

const wall = {
  a: [1700000, 5400000, 13.3],
  b: [1700009, 5400000, 13.3],
  bottom: 8,
  grade: [10, 10],
};

const sample = {
  walls: [wall],
  ground: 10,
  top: 14,
  seed: 123,
  character: 9,
  street: [1700004, 5399987],
};

describe("offline window study", () => {
  it("keeps the higher of coincident walls", () => {
    const taller = {
      ...wall,
      a: [1700000, 5400000, 13.5],
      b: [1700009, 5400000, 13.5],
    };

    const result = layoutBuilding({ ...sample, walls: [wall, taller] });
    expect(result.hidden).toEqual([0]);
    expect(result.planes.map((p) => p.wall)).toEqual([1]);
  });
  it("rejects a proposed street entrance behind another wing", () => {
    const wing = {
      ...wall,
      a: [1700009, 5399995, 13.3],
      b: [1700000, 5399995, 13.3],
    };

    const result = layoutBuilding({ ...sample, walls: [wall, wing] });

    for (const p of result.planes)
      for (const [kind] of p.boxes) expect(kind).toBe("window");
  });
  it("uses wide shop glazing and a high transom beneath a canopy", () => {
    const { planes } = layoutBuilding({
      ...sample,
      walls: [{ ...wall, shopfront: true }],
    });

    const [[, l, r]] = planes[0].boxes;
    expect(r - l).toBeGreaterThan(2.4);
    expect(planes[0].details[0].rail).toBe(0.78);
  });
  it("reads upright wall pairs in street order and skips blank faces", () => {
    const mesh = {
      positions: [0, 0, 4, 6, 0, 4, 0, 0, 0, 6, 0, 0],
      triangles: [0, 3, 1, 0, 2, 3],
      tags: new Map(),
    };

    expect(wallPairs(mesh)).toEqual([
      {
        a: [0, 0, 4],
        b: [6, 0, 4],
        bottom: 0,
        faces: [0, 3],
        corners: [0, 1, 2, 3],
      },
    ]);
    mesh.tags.set(0, 1);
    expect(wallPairs(mesh)).toHaveLength(0);
  });
  it("bakes one street entrance and two sashes in source metres", () => {
    const { planes } = layoutBuilding(sample);
    const [p] = planes;
    expect(p.origin).toEqual(wall.a.slice(0, 2));
    expect(p.right).toEqual([1, 0]);
    expect(p.boxes).toEqual([
      ["window", 0.9, 2.1, 10.748, 12.89],
      ["door", 4.02, 4.98, 10.04, 12.2],
      ["window", 6.9, 8.1, 10.748, 12.89],
    ]);
    expect(layoutBuilding(sample).planes).toEqual(planes);
    expect(wallBoxes(wall.a, wall.b, wall.bottom, planes)).toHaveLength(3);
  });
  it("allows measured openings to displace estimates and retains the remaining bays", () => {
    const actual = {
      origin: wall.a.slice(0, 2),
      right: [1, 0],
      boxes: [["door", 1, 2, 10.07, 12.14]],
    };

    const [p] = layoutBuilding(sample, [actual]).planes;
    expect(p.boxes[0]).toEqual(actual.boxes[0]);
    expect(p.details[0].source).toBe("measured");
    expect(p.boxes.map(([k]: [string]) => k)).toEqual([
      "door",
      "window",
      "window",
    ]);
  });
  it("avoids low roofs, buried windows and short parapets", () => {
    for (const w of [
      { ...wall, bottom: 12 },
      { ...wall, grade: [12, 12] },
      { ...wall, a: [1700000, 5400000, 11], b: [1700009, 5400000, 11] },
    ]) {
      expect(layoutBuilding({ ...sample, walls: [w] }).planes).toEqual([]);
    }
  });
  it("cuts the exact projected area out of a sloped wall and sets the glass back", () => {
    const w = { ...wall, b: [1700009, 5400000, 14.7] };
    const [p] = layoutBuilding({ ...sample, walls: [w] }).planes;
    const flat = windowMesh(w, p, false);
    const near = windowMesh(w, p, true);
    expect(flat).toHaveLength(6);
    expect(
      near.some(([, , z, type]: number[]) => type === 1 && z === -RECESS)
    ).toBe(true);
    let remaining = 0;

    for (let i = 0; i < near.length; i += 3) {
      const [a, b, c] = near.slice(i, i + 3);

      if (a[3] === 0)
        remaining +=
          ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) * 0.5;
    }

    for (const [, l, r, s, h] of p.boxes) remaining += (r - l) * (h - s);
    expect(remaining).toBeCloseTo(9 * (14 - 8), 6);
  });
  it("keeps the glass in front of the wall behind a panel", () => {
    const [p] = layoutBuilding(sample).planes;
    const near = windowMesh(wall, p, true, true, { recess: FLUSH });
    const deepest = Math.min(...near.map(([, , z]: number[]) => z));
    expect(deepest).toBe(-FLUSH);
  });
});
