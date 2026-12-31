import { expect, it } from "vitest";
import { controlGeometry } from "../../src/components/scene/traffic/controls";
import { createRoadChunks } from "../../src/components/scene/traffic/geometry";
import { Roads } from "../../src/components/scene/traffic/roads";
import { Asphalt } from "../../src/components/scene/traffic/surface";
import { TileIndex } from "../../src/components/scene/terrain/manifest";

/** How far to each side and how high its shapes over the paint go, m. */
function standing(control: number[]) {
  const geometry = controlGeometry([control], new Asphalt());
  const position = geometry.getAttribute("position");
  const x: number[] = [];
  const z: number[] = [];

  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 1) continue;
    x.push(position.getX(i));
    z.push(position.getZ(i));
  }

  return { x, z, count: position.count };
}

// A give-way line 6 m wide across a lane, its traffic heading along z.
const LINE = [0, 0, 0, 0, 6, 0, 0];

it("stands a sign past the left end of its line unless it was moved to a kerb", () => {
  const usual = standing(LINE);
  expect(Math.min(...usual.x)).toBeGreaterThan(3);
  expect(Math.max(...usual.z.map(Math.abs))).toBeLessThan(0.5);
  const moved = standing([...LINE, -5.5, -2]);
  expect(Math.min(...moved.x)).toBeCloseTo(Math.min(...usual.x) + 5.5 - 3.46);
  expect(Math.max(...moved.z)).toBeLessThan(-1.5);
  expect(moved.count).toBe(usual.count);
});

it("paints the line but stands no sign where there's no kerb for it", () => {
  const { x, count } = standing([...LINE, 0, 0]);
  expect(x).toHaveLength(0);
  expect(count).toBeGreaterThan(0);
});

const ORIGIN: [number, number] = [1740000, 5430000];

const index = new TileIndex({
  crs: "EPSG:2193",
  origin: ORIGIN,
  rootSize: 1,
  tileCells: 1,
  apron: 0,
  encoding: { offset: 0, scale: 1 },
  levels: [{ level: 0, resolution: 1, range: [0, 1, 0, 1], tiles: [] }],
});

/** Two lanes running east on the ground, a point each 20 m. */
const highway = new Roads(
  {
    flags: { tunnel: 1, bridge: 2, twoWay: 4 },
    junction: { joins: 1, leaves: 2 },
    links: [],
    legs: [],
    carriageways: {
      EAST: {
        road: "SH1",
        points: Array.from({ length: 6 }, (_, i) => [
          ORIGIN[0] + 100 + i * 20,
          ORIGIN[1],
          2,
        ]).flat(),
        spans: [[0, 2, 2, 0, 50]],
        junctions: [],
        links: [],
        legs: [],
      },
    },
  },
  index
);

/** Each triangle of the road's surface or its sides: its middle and its marks. */
function triangles(beside?: Parameters<typeof createRoadChunks>[2]) {
  return createRoadChunks(highway, undefined, beside).flatMap(({ build }) => {
    const { ground } = build();
    const position = ground!.getAttribute("position");
    const mark = ground!.getAttribute("mark");
    const corners = position.count / 3;

    return Array.from({ length: corners }, (_, k) => {
      const at = [0, 1, 2].map((j) => 3 * k + j);

      const mean = (of: (i: number) => number) =>
        (of(at[0]) + of(at[1]) + of(at[2])) / 3;

      return {
        x: mean((i) => position.getX(i)),
        z: mean((i) => position.getZ(i)),
        across: at.map((i) => mark.getX(i)),
      };
    });
  });
}

it("leaves a highway's edge line out across a side street, and only there", () => {
  const plain = triangles();
  expect(triangles({})).toEqual(plain);

  // The third length's left side, its middle half.
  const open = triangles({ EAST: [[[2, 0.25, 0.75, 2]], []] });

  const at = (list: typeof plain, from: number, to: number) =>
    list.filter(({ x, z }) => x > from && x < to && z < 0);

  const lines = (list: typeof plain) =>
    list.filter(({ across }) => Math.min(...across) < 0.1).length;

  const left = Math.min(...plain.map(({ x }) => x));
  expect(open.length).toBeGreaterThan(plain.length);
  expect(lines(at(plain, 140, 160))).toBeGreaterThan(0);
  expect(lines(at(open, 145.1, 154.9))).toBe(0);
  expect(lines(at(open, 160, 200))).toBe(lines(at(plain, 160, 200)));
  expect(left).toBeGreaterThan(99);
});
