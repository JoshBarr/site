import { describe, it, expect } from "vitest";
import { auditRoof } from "../../scripts/buildings/roof_projection.mjs";
import {
  recoveryFor,
  sourceShell,
} from "../../scripts/buildings/roof_recovery.mjs";
import { wallPairs } from "../../scripts/buildings/window_study.mjs";

// Outer four corners and a one metre opening centred on the plane.
const square = [0, 1, 2, 0, 2, 3];

const frame = [
  0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7,
];

const plane = (lo = 1.5, hi = 2.5) => [
  [0, 0],
  [4, 0],
  [4, 4],
  [0, 4],
  [lo, lo],
  [hi, lo],
  [hi, hi],
  [lo, hi],
];

const roof = (index: number[], lo = 1.5, hi = 2.5) => ({
  positions: plane(lo, hi).flatMap(([x, y]) => [x, y, 4]),
  index,
});

describe("reviewed L7 geometry", () => {
  it("scopes each exception to the source building and keeps decks separate", () => {
    const b = { id: 9568323, centre: [1753184.57, 5440207.28], source: square };
    expect(recoveryFor(b)).toBe("shell");
    expect(recoveryFor({ ...b, centre: [1748000, 5428000] })).toBeUndefined();
    expect(recoveryFor({ ...b, source: null })).toBeUndefined();
    expect(recoveryFor({ ...b, deckAt: () => 8 })).toBeUndefined();
    expect(
      recoveryFor({ ...b, id: 30605399, centre: [1747174, 5428274] })
    ).toBe("roof");
  });

  it("keeps the roof winding and turns a sloping ground strip into window panels", () => {
    const positions = [
      0, 0, 4, 4, 0, 4, 4, 4, 4, 0, 4, 4, 0, 0, 0, 4, 0, 0.4, 4, 4, 1, 0, 4,
      0.4, 2, 0, 0.1,
    ];

    const source = [
      ...square,
      0,
      4,
      8,
      0,
      8,
      1,
      1,
      8,
      5,
      1,
      5,
      6,
      1,
      6,
      2,
      2,
      6,
      7,
      2,
      7,
      3,
      3,
      7,
      4,
      3,
      4,
      0,
    ];

    const mesh = sourceShell({ positions, source, awnings: undefined }, -2);
    expect(
      auditRoof(
        { positions, index: source },
        { positions: mesh.positions, index: mesh.triangles }
      )
    ).toEqual([]);
    const walls = wallPairs(mesh);
    expect(walls).toHaveLength(4);
    expect(walls.every((w) => w.bottom === -2)).toBe(true);
    expect(mesh.triangles).toHaveLength(30);
  });
});

describe("source coverage of finished roofs", () => {
  it("finds an enclosed missing cap and aims at its original surface", () => {
    const hits = auditRoof(roof(square), roof(frame));
    expect(hits).toHaveLength(1);
    expect(hits[0].kind).toBe("void");
    // The 20 cm samples can land exactly on either rim of the hole.
    // Between four and five interior samples per axis should survive.
    expect(hits[0].area).toBeGreaterThanOrEqual(0.64);
    expect(hits[0].area).toBeLessThanOrEqual(1);
    const [x, y, z] = hits[0].target;
    expect(Math.hypot(x - 2, y - 2)).toBeLessThan(0.2);
    expect(z).toBeCloseTo(4);
  });
  it("leaves courtyards, silhouette changes and tiny cracks alone", () => {
    expect(auditRoof(roof(frame), roof(frame))).toEqual([]);
    expect(auditRoof(roof(square), roof([0, 1, 2]))).toEqual([]);
    expect(auditRoof(roof(square), roof(frame, 1.9, 2.1))).toEqual([]);
  });
  it("detects a missing panel when the far wall is visible only from behind", () => {
    const positions = [4, 0].flatMap((x) =>
      plane().flatMap(([y, z]) => [x, y, z + 2])
    );

    const far = square.map((i) => i + 8).reverse();
    const source = { positions, index: [...square, ...far] };
    const hits = auditRoof(source, { positions, index: [...frame, ...far] });
    expect(hits.some((h) => h.kind === "backface" && h.eye[0] > 0.95)).toBe(
      true
    );
    expect(auditRoof(source, source)).toEqual([]);
  });
});
