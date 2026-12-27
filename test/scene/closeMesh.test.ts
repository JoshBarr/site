import { describe, expect, it } from "vitest";
import {
  TRIM,
  TRIM_END,
  closedShell,
  shellMesh,
} from "../../scripts/buildings/shell.mjs";
import { closeMesh } from "../../scripts/buildings/close_mesh.mjs";
import houses from "./fixtures/houses.json";

type Mesh = { positions: ArrayLike<number>; triangles: ArrayLike<number> };

/** Round a building, and down on it, degrees. */
const VIEWS = [
  ...[20, 80, 140, 200, 260, 320].map((turn) => [turn, 18]),
  ...[50, 170, 290].map((turn) => [turn, 42]),
];

const PIXELS = 96;

/** Walls back to back: culling shows the one that faces out, m. */
const TIE = 0.05;

/** The most of any one view that shows the inside of a wall, m². */
function gaps({ positions: p, triangles: t }: Mesh, ground: number) {
  const low = [Infinity, Infinity, Infinity];
  const high = low.map((v) => -v);

  for (let i = 0; i < t.length; i++)
    for (let k = 0; k < 3; k++) {
      low[k] = Math.min(low[k], p[3 * t[i] + k]);
      high[k] = Math.max(high[k], p[3 * t[i] + k]);
    }

  const middle = low.map((v, k) => (v + high[k]) / 2);
  const scale = (PIXELS * 0.98) / Math.hypot(...high.map((v, k) => v - low[k]));
  let worst = 0;

  for (const [turn, down] of VIEWS) {
    const [a, e] = [turn, down].map((d) => (d * Math.PI) / 180);
    const right = [Math.cos(a), Math.sin(a), 0];

    const ahead = [
      -Math.sin(a) * Math.cos(e),
      Math.cos(a) * Math.cos(e),
      -Math.sin(e),
    ];

    const up = [
      right[1] * ahead[2],
      -right[0] * ahead[2],
      right[0] * ahead[1] - right[1] * ahead[0],
    ];

    const depth = new Float32Array(PIXELS * PIXELS).fill(Infinity);
    const inside = new Uint8Array(PIXELS * PIXELS);

    const seen = (v: number) => {
      const d = [0, 1, 2].map((k) => p[3 * v + k] - middle[k]);

      const along = (axis: number[]) =>
        d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2];

      return [
        PIXELS / 2 + scale * along(right),
        PIXELS / 2 - scale * along(up),
        along(ahead),
        p[3 * v + 2],
      ];
    };

    for (let i = 0; i < t.length; i += 3) {
      const [A, B, C] = [seen(t[i]), seen(t[i + 1]), seen(t[i + 2])];

      const area =
        (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);

      if (Math.abs(area) < 1e-6) continue;

      const range = (k: number) => [
        Math.max(0, Math.ceil(Math.min(A[k], B[k], C[k]) - 0.5)),
        Math.min(PIXELS - 1, Math.floor(Math.max(A[k], B[k], C[k]) - 0.5)),
      ];

      const [x0, x1] = range(0);
      const [y0, y1] = range(1);

      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const [dx, dy] = [x + 0.5 - C[0], y + 0.5 - C[1]];
          const l = ((B[1] - C[1]) * dx + (C[0] - B[0]) * dy) / area;
          const m = ((C[1] - A[1]) * dx + (A[0] - C[0]) * dy) / area;
          const n = 1 - l - m;

          if (l < 0 || m < 0 || n < 0) continue;
          const back = area > 0;
          const z = l * A[2] + m * B[2] + n * C[2] + (back ? TIE : 0);

          if (z >= depth[y * PIXELS + x]) continue;

          // The terrain's in the way of what's below it.
          if (l * A[3] + m * B[3] + n * C[3] < ground) continue;
          depth[y * PIXELS + x] = z;
          inside[y * PIXELS + x] = back ? 1 : 0;
        }
    }

    worst = Math.max(worst, inside.reduce((s, v) => s + v, 0) / scale ** 2);
  }

  return worst;
}

describe("a house's close mesh", () => {
  it.each(houses)("has no gaps: $id", (house) => {
    const ground = house.ground + 0.3;
    const mesh = shellMesh(house, house.bottom, { attic: true });
    expect(mesh).not.toHaveProperty("raw");
    expect(gaps(mesh, ground)).toBeLessThan(0.1);
  });

  it("would have been caught with a piece of roof missing", () => {
    const [house] = houses;
    const { p, t } = closedShell(house, house.bottom);
    const ground = house.ground + 0.3;
    expect(gaps({ positions: p, triangles: t }, ground)).toBeLessThan(0.1);

    /** Twice what a triangle covers seen from above. */
    const size = (i: number) => {
      const [a, b, c] = [0, 1, 2].map((k) => 3 * t[i + k]);

      return (
        (p[b] - p[a]) * (p[c + 1] - p[a + 1]) -
        (p[b + 1] - p[a + 1]) * (p[c] - p[a])
      );
    };

    let most = 0;

    for (let i = 0; i < t.length; i += 3) if (size(i) > size(most)) most = i;
    const holed = [...t.slice(0, most), ...t.slice(most + 3)];
    expect(gaps({ positions: p, triangles: holed }, ground)).toBeGreaterThan(1);
  });

  it.each(houses)(
    "has a board under the roof's edge all round: $id",
    (house) => {
      const mesh = shellMesh(house, house.bottom);

      if ("raw" in mesh && mesh.raw) throw Error("left as the council has it");
      expect(mesh).toHaveProperty("depth", 0.45);
      const { positions: p, triangles: t, tags } = mesh;
      let boards = 0;

      for (let i = 0; i < t.length; i += 3) {
        const corners = [t[i], t[i + 1], t[i + 2]];

        if (!corners.every((v) => [TRIM, TRIM_END].includes(tags.get(v))))
          continue;
        const heights = corners.map((v) => p[3 * v + 2]);
        boards += Math.max(...heights) > Math.min(...heights) + 0.1 ? 1 : 0;
      }

      expect(boards).toBeGreaterThan(8);
    }
  );
});

describe("a house made of boxes that overlap", () => {
  /** Flat boxes 3 m high, `[x0, y0, x1, y1]`. */
  const house = (...boxes: number[][]) => ({
    positions: boxes
      .flatMap(([x0, y0, x1, y1]) => [
        [x0, y0, 3],
        [x1, y0, 3],
        [x1, y1, 3],
        [x0, y1, 3],
      ])
      .flat(),
    roof: boxes.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((v) => v + 4 * i)),
    base: 0,
    top: 3,
    area: 80,
  });

  /** Its walls' area, m². */
  const walls = ({ positions: p, triangles: t }: Mesh) => {
    let area = 0;

    for (let i = 0; i < t.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => 3 * t[i + k]);
      const [ux, uy, uz] = [0, 1, 2].map((k) => p[b + k] - p[a + k]);
      const [vx, vy, vz] = [0, 1, 2].map((k) => p[c + k] - p[a + k]);

      if (Math.abs(ux * vy - uy * vx) < 1e-3)
        area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz) / 2;
    }

    return area;
  };

  it.each([
    ["an L", [0, 0, 10, 6], [0, 0, 6, 10], 40],
    ["a cross", [0, 2, 10, 6], [3, 0, 7, 10], 40],
    ["a wall a hand's width behind another", [0, 0, 10, 6], [2, 0.1, 8, 9], 38],
  ])("has only the walls round the outside: %s", (_, a, b, round) => {
    const mesh = closeMesh(house(a, b), 0, []);
    expect(walls(mesh)).toBeGreaterThan(round * 3 - 0.1);
    // They run a little way into each other where they meet.
    expect(walls(mesh)).toBeLessThan(round * 3 + 2.5);
    expect(gaps(mesh, 0.1)).toBeLessThan(0.1);
  });
});
