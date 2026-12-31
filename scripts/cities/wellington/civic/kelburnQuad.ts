import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { CAMPUS } from "./kelburnScience";
import { rod } from "./majesticCentre";
import { patch } from "./officeFronts";

// What the buildings round the old Quad at Kelburn share: walls, roofs and
// plant set out along the hill, as CAMPUS has it.

const { at, block, deck } = CAMPUS;

/** The same walls all round, by the way each faces, left to right. */
export function sides(
  b: ModelBuilder,
  [south, north]: Span,
  [west, east]: Span
) {
  const { side } = CAMPUS;

  return {
    north: side(b, [north, east], [north, west]),
    east: side(b, [south, east], [north, east]),
    south: side(b, [south, west], [south, east]),
    west: side(b, [north, west], [south, west]),
  };
}

/** Flat strips up a wall at even steps: seams, joints or frames. */
export function seams(
  wall: Elevation,
  [l, r]: Span,
  y: Span,
  v: number,
  every: number,
  wide = 0.06
) {
  const n = Math.max(1, Math.round((r - l) / every));

  for (let i = 0; i <= n; i++) {
    const u = l + ((r - l - wide) * i) / n;
    patch(wall, [u, u + wide], y, v);
  }
}

/** A flat rim round the top of a wall, `thick` m wide, with its inside face. */
export function rim(
  b: ModelBuilder,
  [south, north]: Span,
  [west, east]: Span,
  { top, floor, thick = 0.3 }: { top: number; floor: number; thick?: number }
) {
  const outer: Span[] = [
    [south, west],
    [south, east],
    [north, east],
    [north, west],
  ];

  const inner: Span[] = [
    [south + thick, west + thick],
    [south + thick, east - thick],
    [north - thick, east - thick],
    [north - thick, west + thick],
  ];

  const middle = at((south + north) / 2, (west + east) / 2, top);

  outer.forEach((p, i) => {
    const j = (i + 1) % 4;
    const [q, s, t] = [outer[j], inner[j], inner[i]];
    sheet(b, [at(...p, top), at(...q, top), at(...s, top), at(...t, top)]);

    // It looks in over the roof.
    const [m, n] = [at(...t, top), at(...s, top)];

    b.quad(
      [m[0] + n[0] - middle[0], (top + floor) / 2, m[2] + n[2] - middle[2]],
      m,
      n,
      at(...s, floor),
      at(...t, floor)
    );
  });
}

/** A cooling unit with rows of fans on top. */
export function chiller(
  b: ModelBuilder,
  u: Span,
  v: Span,
  [low, high]: Span,
  [along, over]: readonly [number, number]
) {
  b.use(0x9a9a9a);
  block(b, u, v, [low, high]);
  b.use(0x3c3c3c);

  const step = [(u[1] - u[0]) / along, (v[1] - v[0]) / over];
  const radius = Math.min(...step) * 0.4;

  for (let i = 0; i < along; i++)
    for (let j = 0; j < over; j++) {
      const middle = [u[0] + step[0] * (i + 0.5), v[0] + step[1] * (j + 0.5)];

      sheet(
        b,
        Array.from({ length: 6 }, (_, k): Vec => {
          const angle = (k * Math.PI) / 3;

          return at(
            middle[0] + Math.cos(angle) * radius,
            middle[1] + Math.sin(angle) * radius,
            high + 0.02
          );
        })
      );
    }
}

/** Something plain on a roof, with a lid of its own grey. */
export function box(
  b: ModelBuilder,
  u: Span,
  v: Span,
  [low, high]: Span,
  walls: number,
  lid: number
) {
  b.use(walls);
  block(b, u, v, [low, high]);
  b.use(lid);
  deck(b, u, v, high + 0.03);
}

/** A rail on posts from place to place, of `lines` bars. */
export function rail(
  b: ModelBuilder,
  line: readonly Vec[],
  { tall = 1.05, every = 3, lines = 2 } = {}
) {
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    const posts = Math.max(
      1,
      Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / every)
    );

    for (let k = 1; k <= lines; k++) {
      const up = (tall * k) / lines;
      rod(b, [p[0], p[1] + up, p[2]], [q[0], q[1] + up, q[2]], 0.03);
    }

    for (let k = i === 1 ? 0 : 1; k <= posts; k++) {
      const [x, y, z] = p.map((n, axis) => n + ((q[axis] - n) * k) / posts);
      rod(b, [x, y, z], [x, y + tall, z], 0.03);
    }
  }
}
