import { describe, expect, it } from "vitest";
import { openRoof, withWalls } from "../../scripts/buildings/open_roof.mjs";

const BOTTOM = -2;

/** A slab 8 m square, 20 cm thick, on `legs`: plans of walls, foot at 0. */
function model(legs: [number, number][][]) {
  const corners = [
    [0, 0],
    [8, 0],
    [8, 8],
    [0, 8],
  ];

  const positions = [3, 2.8].flatMap((z) =>
    corners.flatMap(([x, y]) => [x, y, z])
  );

  const source = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6];

  // Its edge, or the model would be open there, as it is at the ground.
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    source.push(i, i + 4, j + 4, i, j + 4, j);
  }

  // Closed at the top, where they join it, and open at the ground.
  for (const plan of legs) {
    const v = positions.length / 3;

    for (const z of [2.8, 0]) for (const at of plan) positions.push(...at, z);
    source.push(v, v + 1, v + 2, v, v + 2, v + 3);

    for (let i = 0; i < 4; i++) {
      const a = v + i;
      const b = v + ((i + 1) % 4);
      source.push(a, a + 4, b + 4, a, b + 4, b);
    }
  }

  return {
    id: 1,
    centre: [4, 4],
    positions,
    source: Uint32Array.from(source),
    // The whole roof taken for a verandah's slab, away from a street.
    awnings: { detail: source.slice(0, 36), street: false },
  };
}

const box = (x: number, y: number, size: number): [number, number][] => [
  [x, y],
  [x + size, y],
  [x + size, y + size],
  [x, y + size],
];

/** What the slab alone comes out as: the roof, and nothing under it. */
const slabOf = ({ positions, awnings }: ReturnType<typeof model>) => ({
  positions,
  triangles: awnings.detail,
});

describe("roofs with nothing under them", () => {
  it("gives a house taken for a slab its own walls back", () => {
    const house = model([box(0.5, 0.5, 7)]);
    const slab = slabOf(house);
    expect(openRoof(slab, BOTTOM).open).toBeGreaterThan(20);

    const { mesh, restored, walled } = withWalls(house, slab, null, BOTTOM);
    expect(restored).toBe("shell");
    expect(walled).toBe(true);
    const { open, foot } = openRoof(mesh, BOTTOM);
    expect(open).toBe(0);
    expect(foot).toBeCloseTo(28, 1);
  });

  it("leaves a carport open, on the posts it's modelled with", () => {
    const carport = model(
      [
        [0, 0],
        [7.8, 0],
        [7.8, 7.8],
        [0, 7.8],
      ].map(([x, y]) => box(x, y, 0.2))
    );

    const { mesh, restored, walled } = withWalls(
      carport,
      slabOf(carport),
      null,
      BOTTOM
    );

    expect(restored).toBe("shell");
    expect(walled).toBe(false);
    const { open, foot } = openRoof(mesh, BOTTOM);
    expect(open).toBeGreaterThan(20);
    expect(foot).toBeCloseTo(3.2, 1);
  });

  it("doesn't take a gap between two walls for a missing one", () => {
    const house = model([]);

    const walls = {
      positions: [...house.positions],
      triangles: [0, 1, 2, 0, 2, 3],
    };

    // All round, but for 0.8 m in the middle of one side.
    for (const [a, b] of [
      [
        [0, 0],
        [3.5, 0],
      ],
      [
        [4.3, 0],
        [8, 0],
      ],
      [
        [8, 0],
        [8, 8],
      ],
      [
        [8, 8],
        [0, 8],
      ],
      [
        [0, 8],
        [0, 0],
      ],
    ]) {
      const v = walls.positions.length / 3;
      walls.positions.push(...a, 3, ...b, 3, ...a, BOTTOM, ...b, BOTTOM);
      walls.triangles.push(v, v + 2, v + 3, v, v + 3, v + 1);
    }

    expect(openRoof(walls, BOTTOM, 0).open).toBeGreaterThan(20);
    expect(openRoof(walls, BOTTOM).open).toBe(0);
  });
});
