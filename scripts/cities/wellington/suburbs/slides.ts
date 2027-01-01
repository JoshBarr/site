import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, spaced } from "../monuments/shore";
import type { Slide } from "./plans";

// The slides that run down a bank, or further than one off a playground's tower
// does (../street/park.ts): along their own line on the photo, on the ground
// that's drawn under it. How high they stand over it is a guess.

const BRIGHT = 0xc2c2c2;
const DARK = 0x2e2e2e;
const STEEL = 0x3c3c3c;
const TIMBER = 0x767676;

/** Over the ground, m: its top, its foot, and the least anywhere between. */
const TOP = 0.35;
const FOOT = 0.25;
const CLEAR = 0.1;

/** It falls this much in a metre, all told, or its top's up on a deck that makes
 * it; and nowhere less than that little. */
const FALL = 0.42;
const LEAST = 0.2;

/** Its last stretch is level, m. */
const LEVEL = 0.7;

/** How far apart its sections are, and the posts under it, m. */
const STEP = 0.7;
const POSTS = 2.4;

const WIDE = 0.55;
const SIDES = 0.18;
const TUBE = 0.42;

/** The deck it starts from, m a side. */
const DECK = 1.1;

/** Its corners rounded off, and its ends where they were. */
function rounded(path: Plan[]): Plan[] {
  if (path.length < 3) return path;

  const cut = path
    .slice(1)
    .flatMap((p, i): Plan[] => [
      between(path[i], p, 0.25),
      between(path[i], p, 0.75),
    ]);

  return [path[0], ...cut.slice(1, -1), path.at(-1)!];
}

/** How high its bed is along it: as the bank goes, but downhill all the way. */
export function slideBed(along: number[], ground: number[]): number[] {
  const last = along.length - 1;
  const long = Math.max(along[last] - LEVEL, 0.1);
  const foot = ground[last] + FOOT;
  const top = Math.max(ground[0] + TOP, foot + FALL * long);
  const share = along.map((at) => Math.min(at / long, 1));

  // What it's over the ground at each end goes evenly from one to the other.
  let bed = ground.map((h, i) =>
    share[i] === 1
      ? foot
      : h + (top - ground[0]) * (1 - share[i]) + FOOT * share[i]
  );

  // It's made in lengths that are nearly straight, and not to every bump.
  for (let pass = 0; pass < 3; pass++)
    bed = bed.map((h, i) =>
      i && share[i] < 1 ? (bed[i - 1] + h * 2 + bed[i + 1]) / 4 : h
    );

  for (let i = last - 1; i >= 0; i--) {
    const least = share[i] < 1 ? LEAST * (along[i + 1] - along[i]) : 0;
    bed[i] = Math.max(bed[i], ground[i] + CLEAR, bed[i + 1] + least);
  }

  return bed;
}

/** `height` is the ground's, as it's drawn. */
export async function bankSlide(
  b: ModelBuilder,
  { path: line, tube, wide = WIDE, tone }: Slide,
  height: (place: Plan) => Promise<number>
) {
  const turns = rounded(rounded(line));

  const path = turns.flatMap((p, i) =>
    i ? spaced([turns[i - 1], p], STEP).slice(1) : [p]
  );

  const far = (i: number) =>
    Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);

  const along = [0];

  for (let i = 1; i < path.length; i++) along.push(along[i - 1] + far(i));
  const ground = await Promise.all(path.map(height));
  const bed = slideBed(along, ground);
  const paint = tone ? Number.parseInt(tone.slice(1), 16) : BRIGHT;
  const at = ([e, n]: Plan, y: number): Vec => [e, y, -n];

  // A tube's open for the last of it, where there's a tray to stop on.
  const mouth = tube
    ? along.findLastIndex((own) => own < along.at(-1)! - LEVEL)
    : 0;

  if (tube) {
    const round = Array.from({ length: 8 }, (_, k) => {
      const turn = ((k + 0.5) * Math.PI) / 4;

      return {
        line: beside(path, Math.cos(turn) * TUBE),
        up: TUBE * (1 + Math.sin(turn)) - 0.03,
      };
    });

    const rings = path
      .slice(0, mouth + 1)
      .map((_, i) => round.map(({ line, up }) => at(line[i], bed[i] + up)));

    b.use(paint).loft(rings, { caps: false });
    b.use(DARK);

    for (const [end, next] of [
      [0, 1],
      [mouth, mouth - 1],
    ])
      b.polygon(at(path[next], bed[next] + TUBE), rings[end]);
  }

  const edges = [-wide / 2, wide / 2].map((across) => beside(path, across));
  b.use(paint);

  for (let i = mouth + 1; i < path.length; i++) {
    const [a, c, d, f] = [
      at(edges[0][i - 1], bed[i - 1]),
      at(edges[1][i - 1], bed[i - 1]),
      at(edges[1][i], bed[i]),
      at(edges[0][i], bed[i]),
    ];

    const middle = at(path[i], bed[i]);

    // It's seen from over it, and from under it.
    for (const up of [-5, 5])
      b.quad([middle[0], middle[1] + up, middle[2]], a, c, d, f);

    for (const [p, q] of [
      [a, f],
      [c, d],
    ]) {
      const over = ([x, y, z]: Vec): Vec => [x, y + SIDES, z];
      const out = (t: number) => middle.map((v, k) => v + (p[k] - v) * t);

      for (const t of [0, 9]) {
        const [x, , z] = out(t);
        b.quad([x, p[1], z], p, q, over(q), over(p));
      }
    }
  }

  // What holds it up, where it's off the ground.
  b.use(STEEL);
  b.sides = 5;
  let since = 0;

  for (let i = 1; i < path.length - 1; i++) {
    since += far(i);

    if (since < POSTS || bed[i] - ground[i] < 0.45) continue;
    since = 0;
    b.cylinder(at(path[i], ground[i] - 0.1), at(path[i], bed[i] - 0.02), 0.05);
  }

  // The deck behind its top, and a ladder up to it if it's high.
  const back = (out: number): Plan => between(path[0], path[1], -out / far(1));

  const across = (out: number, side: number) =>
    beside([back(out), path[0]], side)[0];

  const deck = bed[0] - 0.02;
  const half = DECK / 2;

  const corners = [
    [0, -half],
    [0, half],
    [DECK, half],
    [DECK, -half],
  ].map(([out, side]) => across(out || 1e-3, side));

  const plank = (ring: Plan[], low: number, high: number) =>
    b.loft([low, high].map((y) => ring.map((p) => at(p, y))));

  b.use(TIMBER);
  plank(corners, deck - 0.1, deck);
  b.use(STEEL);

  const feet = await Promise.all(corners.map(height));

  for (const [i, p] of corners.entries())
    b.cylinder(
      at(p, Math.min(feet[i] - 0.1, deck - 0.1)),
      at(p, deck + 0.8),
      0.04
    );

  for (const [p, q] of [
    [corners[0], corners[3]],
    [corners[1], corners[2]],
  ])
    for (const up of [0.42, 0.8])
      b.cylinder(at(p, deck + up), at(q, deck + up), 0.025);

  const behind = await height(back(DECK + 0.5));
  const rungs = Math.floor((deck - behind) / 0.3);
  b.use(TIMBER);

  for (let i = 1; i < rungs; i++) {
    const out = DECK + 0.5 * (1 - i / rungs);

    plank(
      [
        across(out + 0.12, -0.3),
        across(out + 0.12, 0.3),
        across(out, 0.3),
        across(out, -0.3),
      ],
      behind + i * 0.3 - 0.04,
      behind + i * 0.3
    );
  }
}
