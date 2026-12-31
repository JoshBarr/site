import type { Elevation } from "./elevation";

// The tiled roofs that two of Courtenay Place's buildings have on the street.

const TILE = 0x686868;
const LAP = 0x545454;

export type Spot = readonly [along: number, up: number, out: number];

const mixed = (p: Spot, q: Spot, t: number): Spot => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
  p[2] + (q[2] - p[2]) * t,
];

/** Rows of concrete tiles up a slope, from its foot's two ends to its head's. */
export function tiles(
  wall: Elevation,
  [left, right]: readonly [Spot, Spot],
  [far, near]: readonly [Spot, Spot],
  rows: number
) {
  const [p, q] = [
    left.map((n, k) => right[k] - n),
    left.map((n, k) => far[k] - n),
  ];

  const cross = [
    p[1] * q[2] - p[2] * q[1],
    p[2] * q[0] - p[0] * q[2],
    p[0] * q[1] - p[1] * q[0],
  ];

  const length = Math.hypot(...cross) * (cross[1] < 0 ? -1 : 1);
  const [x, y, z] = cross.map((n) => n / length);
  const way: Spot = [x, y, z];

  const lifted = (spot: Spot, by: number): Spot => [
    spot[0] + x * by,
    spot[1] + y * by,
    spot[2] + z * by,
  ];

  for (let i = 0; i < rows; i++) {
    const [low, high] = [i / rows, (i + 1) / rows];
    const [a, b] = [mixed(left, far, low), mixed(right, near, low)];
    const [c, d] = [mixed(right, near, high), mixed(left, far, high)];

    wall.b.use(TILE);
    wall.face(
      [lifted(a, 0.08), lifted(b, 0.08), lifted(c, 0.03), lifted(d, 0.03)],
      way
    );
    wall.b.use(LAP);
    wall.face(
      [a, b, lifted(b, 0.08), lifted(a, 0.08)],
      [left[0] - far[0], left[1] - far[1], left[2] - far[2]]
    );
  }
}
