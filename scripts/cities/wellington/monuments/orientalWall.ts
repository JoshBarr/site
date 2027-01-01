import { readFileSync } from "node:fs";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { leaningBlocks, ridge } from "./pointJerningham";
import {
  between,
  chance,
  DARK,
  nearest,
  PALE,
  parted,
  Shore,
  spaced,
  UNDER,
  WALL,
} from "./shore";
import type { Monument } from "./types";

// Oriental Parade's sea wall, from the playground at Freyberg Beach round to
// Point Jerningham, with the benches along it, the ways down to the sand and the
// rocks past the bay. The promenade it holds up is the streets' (parade.py), off
// the same plan.
//
// The plan's from LINZ's aerial photo of 2025, and the promenade's levels are
// its lidar's. That's too coarse for the wall, which is as high as a bench's
// seat in photos taken from beside it. So is the lower ledge on the beach's side
// by eye, and the benches' shape and the rocks'.

type Place = [e: number, n: number, level: number];

type Kind = "beach" | "cap" | "low" | "blocks";

interface Parade {
  wall: { kind: Kind; line: Place[] }[];
  benches: [e: number, n: number, level: number, turn: number][];
  /** From one place, m, to another. */
  rocks: [number, number, number, number, wide: number, high: number][];
  /** Ways through to the sand, and how far its outer wall reaches from there. */
  steps: [e: number, n: number, level: number, back: number, on: number][];
}

const parade: Parade = JSON.parse(
  readFileSync("scripts/cities/wellington/waterfront/parade.json", "utf8")
);

/** From the sea to the land across it, m, and how far over the promenade. */
const ACROSS = {
  beach: [-0.28, 0.12, 0.5],
  cap: [-0.42, 0.33, 0.5],
  low: [-0.28, 0.17, 0.5],
} as const;

/** The ledge along its foot above the sand, the same way. */
const LEDGE = [-0.72, -0.28, 0.24] as const;

/** Half the width of a way through to the sand, m, and how long its piers are. */
const WAY = 1;
const PIER = 0.9;

/** No length is longer than this, m, for the models' sake. */
const LONGEST = 84;

/** What's out from the wall can be this far from a length's middle, m. */
const REACH = 47;

const flat = ([e, n]: readonly number[]): Plan => [e, n];

/** The plan cut into lengths, each at one of its places. */
const lengths = parade.wall.flatMap(({ kind, line: places }) => {
  const far = places.reduce<number[]>((sum, [e, n], i) => {
    const [a, b] = places[Math.max(i - 1, 0)];

    return [...sum, (sum.at(-1) ?? 0) + Math.hypot(e - a, n - b)];
  }, []);

  const count = Math.ceil(far.at(-1)! / LONGEST);

  const cuts = Array.from({ length: count + 1 }, (_, k) =>
    k === count
      ? places.length - 1
      : far.findIndex((d) => d >= (far.at(-1)! * k) / count)
  );

  return cuts
    .slice(1)
    .map((to, k) => ({ kind, line: places.slice(cuts[k], to + 1) }));
});

const middleOf = (line: Place[]): Plan => {
  const [a, b] = [line[0], line.at(-1)!];

  return [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)];
};

/** Which length each of these is nearest, by where it is. */
function shared<T>(rows: readonly T[], at: (row: T) => Plan) {
  const own = lengths.map((): T[] => []);

  for (const row of rows) {
    const [e, n] = at(row);

    const off = lengths.map(({ line }) => {
      const [x, y] = middleOf(line);

      return Math.max(Math.abs(e - x), Math.abs(n - y));
    });

    const nearest = off.indexOf(Math.min(...off));

    if (off[nearest] < REACH) own[nearest].push(row);
  }

  return own;
}

const benches = shared(parade.benches, flat);
const rocks = shared(parade.rocks, ([, , e, n]) => [e, n]);
const steps = shared(parade.steps, flat);

/** Across a slat from front to back, m, its height, and how wide and deep. */
const SLATS = [
  [0.27, 0.41, 0.085, 0.035],
  [0.15, 0.4, 0.085, 0.035],
  [0.03, 0.385, 0.085, 0.035],
  [-0.09, 0.38, 0.085, 0.035],
  [-0.2, 0.47, 0.035, 0.085],
  [-0.26, 0.59, 0.035, 0.085],
  [-0.32, 0.71, 0.035, 0.085],
  [-0.38, 0.83, 0.035, 0.085],
] as const;

/** Its steel, each side: the front leg, the one that sweeps back, the back. */
const LEGS = [
  [
    [0.26, 0.38],
    [0.17, 0.2],
    [0.3, 0],
  ],
  [
    [0.02, 0.35],
    [-0.34, 0.22],
    [-0.55, 0],
  ],
  [
    [-0.13, 0.34],
    [-0.42, 0.87],
  ],
] as const;

/** One that faces the sea, with its slats grey from the weather. */
function bench(s: Shore, line: Place[], [e, n, h, turn]: readonly number[]) {
  const angle = (turn * Math.PI) / 180;
  const way: Plan = [Math.cos(angle), Math.sin(angle)];
  const [at] = nearest(line, [e, n]);
  const i = Math.min(Math.floor(at), line.length - 2);
  const wall = between(flat(line[i]), flat(line[i + 1]), at - i);
  const face = way[0] * (wall[1] - n) - way[1] * (wall[0] - e) > 0 ? 1 : -1;

  const place = (along: number, out: number, up: number) =>
    s.at(
      [
        e + way[0] * along - way[1] * out * face,
        n + way[1] * along + way[0] * out * face,
      ],
      h,
      up + 0.02
    );

  s.use(0x8a8a8a);

  for (const [out, up, wide, deep] of SLATS)
    s.beam(place(-0.92, out, up), place(0.92, out, up), wide, deep);

  s.use(DARK);

  for (const along of [-0.6, 0.6])
    for (const leg of LEGS)
      for (const [k, [out, up]] of leg.slice(1).entries())
        s.beam(
          place(along, leg[k][0], leg[k][1]),
          place(along, out, up),
          0.045,
          0.02
        );
}

/**
 * A way down to the sand: a landing behind a gap in the wall, and a flight
 * along the wall each way from it, in behind a wall of their own.
 */
function down(s: Shore, line: Place[], own: readonly number[]) {
  const [e, n, h, back, on] = own;
  const [i] = nearest(line, [e, n]);
  const [a, b] = [line[Math.floor(i)], line[Math.floor(i) + 1]];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const way: Plan = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];

  // The sea's on the left.
  const at = (along: number, out: number): Plan => [
    e + way[0] * along - way[1] * out,
    n + way[1] * along + way[0] * out,
  ];

  const ring = (from: number, to: number, near: number, far: number) => [
    at(from, near),
    at(to, near),
    at(to, far),
    at(from, far),
  ];

  const [near, far] = [0.28, 2.35];
  s.deck(ring(-1.2, 1.9, -0.12, far), h, { foot: UNDER, up: 0.025 }, 0x9c9c9c);

  // As deep as it goes: the sand's over the last of them.
  for (const [top, foot] of [
    [-1.2, -4.7],
    [1.9, 5.4],
  ])
    s.steps(
      [at(foot, near), at(foot, far)],
      [at(top, near), at(top, far)],
      [h - 1.45, h - 0.13],
      10,
      { foot: UNDER },
      0xa2a2a2
    );

  s.use(0x999999).bar(
    [at(back, far), at(on, far)],
    [-0.25, 0],
    [UNDER, h],
    [0, 0.5]
  );

  // The wall's ends are thicker there, and higher.
  for (const side of [-1, 1])
    s.use(WALL).bar(
      [at(side * WAY, 0), at(side * (WAY + PIER), 0)],
      side < 0 ? [-0.14, 0.5] : [-0.5, 0.14],
      [UNDER, h],
      [0, 0.72]
    );
}

export const orientalWall = lengths.map(({ kind, line }, i): Monument => {
  const middle = middleOf(line);

  return {
    id: "orientalWall" + (i + 1),
    name: "Oriental Parade's sea wall",
    site: Shore.site(middle),
    create() {
      const s = new Shore(middle);
      const any = chance(40 + i);

      /** Its level by where it is, which is on it or near. */
      const level = (p: Plan) =>
        line.reduce(
          (best, [e, n, h]) => {
            const off = Math.hypot(e - p[0], n - p[1]);

            return off < best[0] ? [off, h] : best;
          },
          [Infinity, 0]
        )[1];

      if (kind === "blocks")
        leaningBlocks(s, spaced(line.map(flat), 1.02), level, any);
      else {
        const [out, back, up] = ACROSS[kind];

        const runs = steps[i].reduce(
          (all, own) =>
            all.flatMap((run) =>
              nearest(run, own)[1] < 1 ? parted(run, own, [WAY, WAY]) : [run]
            ),
          [line]
        );

        for (const run of runs.filter((own) => own.length > 1)) {
          const path = run.map(flat);
          const top = (k: number) => run[k][2];

          if (kind === "beach") {
            const [edge, wall, high] = LEDGE;
            s.use(0x9a9a9a).bar(path, [edge, wall], [UNDER, top], [0, high]);
            s.use(WALL).bar(path, [out, back], [UNDER, top], [0, up]);
            continue;
          }

          s.use(WALL).bar(
            path,
            [out + 0.1, back],
            [UNDER, top],
            [0, up - 0.14]
          );
          // Its coping, out a little over the rocks.
          s.use(kind === "low" ? 0x9c9c9c : PALE).bar(
            path,
            [out, back],
            [top, top],
            [up - 0.14, up]
          );
        }
      }

      for (const own of benches[i]) bench(s, line, own);

      for (const own of steps[i]) down(s, line, own);

      for (const [e, n, x, y, wide, high] of rocks[i]) {
        ridge(s, [e, n], [x, y], wide, high, any);

        // What's broken off beside it.
        for (let k = 0; k < 5; k++) {
          const [a, b] = between([e, n], [x, y], 0.1 + 0.7 * any());
          const at: Plan = [a + 5 * (any() - 0.5), b + 5 * (any() - 0.5)];
          s.boulder(at, 0.35 * any() - 0.1, 0.8 + 1.1 * any(), any);
        }
      }

      return s.build();
    },
  };
});
