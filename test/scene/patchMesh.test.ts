import { describe, expect, it } from "vitest";
import {
  newCorners,
  perimeterOf,
  readCorners,
  SIDE,
  simplify,
} from "../../src/components/scene/terrain/patchMesh";

const ROW = SIDE + 1;
const CORNERS = ROW * ROW;

/** Corners a `height` gives, with its slopes, m apart. */
function cornersOf(height: (x: number, z: number) => number, spacing = 8) {
  const corners = newCorners();
  const d = 0.01;

  for (let j = 0; j < ROW; j++)
    for (let i = 0; i < ROW; i++) {
      const [x, z] = [i * spacing, j * spacing];
      const k = j * ROW + i;
      corners.height[k] = height(x, z);
      corners.east[k] = (height(x + d, z) - height(x - d, z)) / (2 * d);
      corners.south[k] = (height(x, z + d) - height(x, z - d)) / (2 * d);
    }

  return corners;
}

const out = new Uint16Array((SIDE * SIDE + 4 * SIDE) * 6);

/** The surface's triangles, and the skirt's. */
function made(
  corners: ReturnType<typeof newCorners>,
  metres: number,
  lean: number
) {
  const n = simplify(corners, metres, lean, out);

  const all = Array.from({ length: n / 3 }, (_, i) =>
    Array.from(out.subarray(i * 3, i * 3 + 3))
  );

  return {
    ground: all.filter((t) => t.every((v) => v < CORNERS)),
    skirt: all.filter((t) => t.some((v) => v >= CORNERS)),
  };
}

const at = (v: number) => [v % ROW, Math.floor(v / ROW)];

const turn = ([a, b, c]: number[]) => {
  const [[ax, az], [bx, bz], [cx, cz]] = [at(a), at(b), at(c)];

  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
};

const hills = (x: number, z: number) =>
  12 * Math.sin(x / 31) * Math.cos(z / 47) + x / 9;

describe("a patch's own triangles", () => {
  it("cover it once, all facing up, whatever's left out", () => {
    for (const metres of [0.01, 0.5, 3, 100]) {
      const { ground } = made(cornersOf(hills), metres, 9);
      let area = 0;

      for (const triangle of ground) {
        // As the whole grid's: (a, a + row, a + 1).
        expect(turn(triangle)).toBeLessThan(0);
        area -= turn(triangle) / 2;
      }

      expect(area).toBe(SIDE * SIDE);
    }
  });

  it("meet corner to corner, with nothing open between", () => {
    const { ground } = made(cornersOf(hills), 0.5, 9);

    const edges = new Set(
      ground.flatMap(([a, b, c]) => [`${a},${b}`, `${b},${c}`, `${c},${a}`])
    );

    for (const edge of edges) {
      const [a, b] = edge.split(",").map(Number);
      const [[ax, az], [bx, bz]] = [at(a), at(b)];

      const rim =
        (ax === bx && ax % SIDE === 0) || (az === bz && az % SIDE === 0);

      if (!rim) expect(edges.has(`${b},${a}`)).toBe(true);
    }
  });

  it("keep every corner near where it was", () => {
    const corners = cornersOf(hills);

    for (const metres of [0.2, 1]) {
      const { ground } = made(corners, metres, 9);
      expect(ground.length).toBeLessThan(SIDE * SIDE * 2);

      for (const triangle of ground) {
        const [[ax, az], [bx, bz], [cx, cz]] = triangle.map(at);
        const whole = turn(triangle);

        for (let k = 0; k < CORNERS; k++) {
          const [x, z] = at(k);
          const u = ((bx - x) * (cz - z) - (bz - z) * (cx - x)) / whole;
          const v = ((cx - x) * (az - z) - (cz - z) * (ax - x)) / whole;
          const w = 1 - u - v;

          if (u < 0 || v < 0 || w < 0) continue;
          const [a, b, c] = triangle.map((t) => corners.height[t]);
          const drawn = u * a + v * b + w * c;
          // Each halving's checked against the last, so it adds up a little.
          expect(Math.abs(drawn - corners.height[k])).toBeLessThan(metres * 2);
        }
      }
    }
  });

  it("are two on the flat, and the whole grid where the slope says so", () => {
    const flat = made(
      cornersOf((x) => x / 4),
      0.1,
      0.1
    );

    expect(flat.ground.length).toBe(2);
    expect(flat.skirt.length).toBe(8);

    const rough = made(cornersOf(hills), 100, 0.0001);
    expect(rough.ground.length).toBe(SIDE * SIDE * 2);
    expect(rough.skirt.length).toBe(SIDE * 8);
  });

  it("hang the skirt from the corners that are left", () => {
    const { ground, skirt } = made(cornersOf(hills), 0.5, 9);
    const left = new Set(ground.flat());
    const around = perimeterOf(SIDE);

    for (const v of skirt.flat())
      expect(left.has(v < CORNERS ? v : around[v - CORNERS])).toBe(true);
  });
});

it("reads corners as the ground's drawn, within its samples only", () => {
  const samples = 259;
  const data = new Uint8Array(samples * samples * 2 * 2);

  // 2 m up a sample east and 1 m down one south, in the second layer.
  for (let j = 0; j < samples; j++)
    for (let i = 0; i < samples; i++) {
      const code = 40000 + 64 * i - 32 * j;
      const k = (samples * samples + j * samples + i) * 2;
      data[k] = code >> 8;
      data[k + 1] = code & 255;
    }

  const corners = newCorners();

  const node = {
    originX: 0,
    originZ: 0,
    size: 512,
    level: 8,
    slot: 1,
    u0: 0.5,
    v0: 0.25,
    uvScale: 0.25,
  };

  expect(readCorners(data, samples, 1, 32, node, 4, corners)).toBe(true);
  // 128 + 1 samples along and 64 + 1 down, at a vertical scale of 1.15.
  expect(corners.height[0]).toBeCloseTo((1250 + 2 * 129 - 65) * 1.15, 1);
  expect(corners.height[ROW + 1]).toBeCloseTo((1250 + 2 * 131 - 67) * 1.15, 1);
  expect(corners.east[40]).toBeCloseTo((2 / 4) * 1.15, 4);
  expect(corners.south[40]).toBeCloseTo((-1 / 4) * 1.15, 4);

  expect(
    readCorners(data, samples, 1, 32, { ...node, uvScale: 1 / 16 }, 4, corners)
  ).toBe(false);
});
