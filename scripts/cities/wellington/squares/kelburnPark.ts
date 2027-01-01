import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Place } from "../civic/plan";
import type { Monument } from "../monuments/types";

// Kelburn Park's fountain: the jets of the Centennial Exhibition at Rongotai in
// 1940, set going again here in 1955. An eight-sided pool up on a terrace with a
// walk round it, and a tier in the middle that the jets come out of.
//
// Its plan is off LINZ's aerial photo of 2025 and its heights off the 1 m lidar.
// Guessed: how thick its walls are, the rail on the side over the gully, and the
// depth of the water. The jets aren't drawn: it was still in the photo, and
// there's no telling when it plays.

/** The corners are this far round from east, and an eighth of a turn apart. */
const FIRST = (-12.6 * Math.PI) / 180;

const WALK = 0xa2a2a2;
const WALL = 0xc8c8c8;
const POOL = 0xbebebe;
const SHADE = 0x8c8c8c;

const around = (radius: number): Place[] =>
  Array.from({ length: 8 }, (_, k) => {
    const turn = FIRST + (k * Math.PI) / 4;

    return [Math.cos(turn) * radius, Math.sin(turn) * radius];
  });

/** A wall all the way round, `high` to `low`, seen from outside or within. */
function side(
  b: ModelBuilder,
  radius: number,
  [low, high]: [number, number],
  within = false
) {
  const ring = around(radius);

  ring.forEach(([x, z], k) => {
    const [u, w] = ring[(k + 1) % 8];

    const from: Vec = within
      ? [(x + u) * 2, (low + high) / 2, (z + w) * 2]
      : [0, (low + high) / 2, 0];

    b.quad(from, [x, low, z], [u, low, w], [u, high, w], [x, high, z]);
  });
}

/** What's level between two rings, or inside one. */
function level(b: ModelBuilder, outer: number, inner: number, y: number) {
  const [far, near] = [around(outer), around(inner)];

  far.forEach(([x, z], k) => {
    const next = (k + 1) % 8;
    const [u, w] = far[next];
    const [p, r] = near[k];
    const [s, t] = near[next];

    b.quad([x, y - 1, z], [x, y, z], [u, y, w], [s, y, t], [p, y, r]);
  });
}

function create() {
  const b = new ModelBuilder();
  b.use(SHADE);
  side(b, 11.9, [-1.6, 0.86]);
  b.use(WALK);
  level(b, 11.9, 10.3, 0.86);

  // The pool's wall, its coping, and the water, which is as pale as its paint.
  b.use(WALL);
  side(b, 10.3, [0.86, 1.3]);
  level(b, 10.3, 9.95, 1.3);
  side(b, 9.95, [1, 1.3], true);
  b.use(POOL);
  level(b, 9.95, 3.1, 1);

  // The tier in the middle, and the basin in that.
  b.use(SHADE);
  side(b, 3.1, [1, 1.9]);
  b.use(WALK);
  level(b, 3.1, 2.3, 1.9);
  b.use(WALL);
  side(b, 2.3, [1.9, 2.6]);
  level(b, 2.3, 1.95, 2.6);
  side(b, 1.95, [2.35, 2.6], true);
  b.use(POOL);
  level(b, 1.95, 0, 2.35);

  // A rail over the gully, round the side away from the park.
  b.use(0x6a6a6a);
  const rail = around(11.8);

  for (const k of [7, 0, 1]) {
    const [[x, z], [u, w]] = [rail[k], rail[(k + 1) % 8]];

    for (const y of [1.4, 1.9]) b.cylinder([x, y, z], [u, y, w], 0.03);

    for (let i = 0; i <= 4; i++) {
      const [p, r] = [x + ((u - x) * i) / 4, z + ((w - z) * i) / 4];
      b.cylinder([p, 0.86, r], [p, 1.9, r], 0.03);
    }
  }

  return { solid: b.build() };
}

export const kelburnPark: Monument[] = [
  {
    id: "kelburn-park-fountain",
    name: "Kelburn Park Fountain",
    site: [1748312.5, 5427969.1, 80.1],
    clear: 13,
    // The council has it as a building.
    gone: [{ outline: around(13), high: 6, dark: true }],
    create,
  },
];
