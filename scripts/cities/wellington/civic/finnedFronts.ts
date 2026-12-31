import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import type { Elevation, Opening, Span } from "./elevation";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, type Look, type PaneBuilder, straight } from "./shapes";
import { pick, roll } from "./weathered";

// What the two new private hospitals in Newtown share (southernCrossSurgical.ts
// and wakefieldHospital.ts): long walls of dark glass behind upright metal
// fins, with rooms and blinds behind some of it.

export const CLEAR: Look = { tone: 0.035, day: 0.62, night: 0.16, mesh: 0 };

/** Glass with a floor's edge or a wall behind it. */
export const BLANK: Look = { tone: 0.04, day: 0.97, night: 0.97, mesh: 0 };

export const grey = (k: number) => Math.round(k) * 0x010101;

/** One band of a glass wall: rooms you can half see into, or blank panes. */
export interface Row {
  y: Span;
  blank?: boolean;
}

/**
 * Rows of glass, `panes` across. The rooms behind them are `room` panes wide;
 * `lit` is the share with their lights on, and `blinds` with a blind down.
 */
export function glazed(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  rows: readonly Row[],
  {
    panes,
    v = 0,
    seed = 1,
    lit = 0.35,
    blinds = 0.2,
    room = 3,
  }: {
    panes: number;
    v?: number;
    seed?: number;
    lit?: number;
    blinds?: number;
    room?: number;
  }
) {
  const { b } = wall;
  const wide = (r - l) / panes;
  const stations = straight(wall.place(l, v), wall.place(r, v), panes);

  rows.forEach(({ y: [low, high], blank = false }, floor) => {
    if (blank) {
      b.use(0x343434);
      patch(wall, [l, r], [low, high], v - 0.05);
    } else
      for (let i = 0; i < panes; i += room) {
        const chance = roll(seed * 977 + floor * 131 + i * 17 + 3);
        const shade = roll(seed * 977 + floor * 131 + i * 17 + 7);
        const to = Math.min(i + room, panes);

        b.use(
          grey(0x34 + 0x20 * shade),
          chance < lit ? grey(0x58 + 0x40 * shade) : 0x0a0a0a
        );
        patch(wall, [l + i * wide, l + to * wide], [low, high], v - 0.09);

        // What stands on the floor is darker than the wall behind it.
        if (chance < lit && high - low > 1.8) {
          b.use(0x3a3a3a, 0x282828);
          patch(
            wall,
            [l + (i + 0.2) * wide, l + (to - 0.3) * wide],
            [low, low + 0.75 + 0.5 * shade],
            v - 0.075
          );
        }
      }

    for (let i = 0; i < panes; i++) {
      glass.bay(stations[i], stations[i + 1], {
        bay: i,
        off: 0,
        foot: [low, low],
        head: [high, high],
        lookAt: blank ? BLANK : CLEAR,
      });

      const chance = roll(seed * 541 + floor * 97 + i * 29 + 11);

      if (blank || chance > blinds) continue;

      const drop = 0.35 + 0.65 * roll(seed * 541 + floor * 97 + i * 29 + 13);

      b.use(0xa8a8a8, 0x2c2c2c);
      patch(
        wall,
        [l + i * wide + 0.04, l + (i + 1) * wide - 0.04],
        [high - (high - low) * drop, high],
        v - 0.05
      );
    }
  });
}

/** Flat fins that stand square to a wall, from `back` to `out` m off it. */
export function fins(
  wall: Elevation,
  places: readonly number[],
  [low, high]: Span,
  { wide = 0.07, out = 0.3, back = 0 } = {}
) {
  for (const u of places) {
    const [l, r] = [u - wide / 2, u + wide / 2];

    patch(wall, [l, r], [low, high], out);

    for (const [at, side] of [
      [l, -1],
      [r, 1],
    ])
      wall.face(
        [
          [at, low, back],
          [at, low, out],
          [at, high, out],
          [at, high, back],
        ],
        [side, 0, 0]
      );
  }
}

/** `count` places at even steps between two, both of them left out. */
export const evenly = ([l, r]: Span, count: number) =>
  Array.from(
    { length: count },
    (_, i) => l + ((r - l) * (i + 1)) / (count + 1)
  );

/** Windows let into a wall, `v` m out: a dark frame, panes, and a room behind. */
export function windows(
  wall: Elevation,
  glass: PaneBuilder,
  holes: readonly Opening[],
  {
    v = 0,
    across = 1,
    lit = 0.35,
    seed = 1,
    frame = 0x3c3c3c,
  }: {
    v?: number;
    across?: number;
    lit?: number;
    seed?: number;
    frame?: number;
  } = {}
) {
  holes.forEach((hole, i) => {
    const { u, y } = hole;

    wall.b.use(frame);
    wall.block([u[0], u[1]], [y[0], y[0] + 0.06], v + 0.05, v);
    wall.glaze(glass, hole, {
      v,
      across,
      lit,
      seed: seed * 31 + i * 7,
      look: CLEAR,
      behind: roll(seed * 71 + i * 5) < 0.3 ? 0x90 : 0x3a,
      glow: 0x90,
    });
  });
}

/** Long bricks or stones here and there, darker or paler than the rest. */
export function oddOnes(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  {
    holes = [],
    v,
    tones,
    seed = 1,
    course = 0.1,
    long = 0.4,
    each = 1.9,
  }: {
    holes?: readonly Opening[];
    v: number;
    tones: readonly number[];
    seed?: number;
    /** How tall one is, how long, and how many there are to a square metre. */
    course?: number;
    long?: number;
    each?: number;
  }
) {
  const count = Math.round((r - l) * (high - low) * each);

  for (let i = 0; i < count; i++) {
    const key = seed * 1009 + i * 13;
    const wide = long * (0.6 + 0.8 * roll(key + 3));
    const u = l + (r - l - wide) * roll(key + 1);

    const y =
      low + course * Math.floor(((high - low) / course - 1) * roll(key + 5));

    const cut = holes.some(
      (hole) =>
        u + wide > hole.u[0] &&
        u < hole.u[1] &&
        y + course > hole.y[0] &&
        y < hole.y[1]
    );

    if (cut) continue;

    wall.b.use(pick(tones, roll(key + 7)));
    patch(wall, [u, u + wide], [y, y + course * 0.9], v);
  }
}

/** A handrail along a line of places: a top bar, one under it, and posts. */
export function rail(
  b: ModelBuilder,
  line: readonly Place[],
  y: number,
  { tall = 1, every = 2, bars = 2 } = {}
) {
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const steps = Math.max(1, Math.round(length / every));

    for (let bar = 0; bar < bars; bar++) {
      const top = y + tall * (1 - bar / bars);
      board(b, p, q, [top - 0.05, top], 0.05);
    }

    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const x = p[0] + (q[0] - p[0]) * t;
      const z = p[1] + (q[1] - p[1]) * t;

      board(b, [x - 0.025, z], [x + 0.025, z], [y, y + tall], 0.05);
    }
  }
}

/** A round fan in the top of a cooling unit, seen from above. */
export function fan(b: ModelBuilder, [x, y, z]: Vec, radius: number) {
  b.polygon(
    [x, y - 9, z],
    Array.from({ length: 8 }, (_, i): Vec => {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;

      return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
    })
  );
}
