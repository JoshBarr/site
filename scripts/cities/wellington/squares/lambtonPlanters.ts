import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import {
  beside,
  between,
  chance,
  clip,
  Shore,
  spaced,
} from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  clumps,
  groundOf,
  hedge,
  laid,
  over,
  SOIL,
  within,
} from "./lambtonParts";

// The planted islands down the middle of Lambton Quay, from Midland Park to
// Whitmore Street: a kerb, earth up to the top of it, and what grows there. By
// Midland Park that's clipped hedge, under the planes it's ivy, and in the open
// it's low plants in rows.
//
// They fill the gaps the drawn road leaves for them, which is where the
// council's survey has the islands, and what's in each is off its aerial photo
// of 2025 and street photos of April 2025 on Panoramax. The trees are the
// survey's own. Guessed: the plants, past how tall they are and how close.

const ground = groundOf("lambtonPlanters");

/** The road goes by on both sides, one a little higher. */
const road = over(ground, 0, 1.1);

/** How far the earth's over the road beside it, as drawn: the streets draw a
 * plain top for an island, and this is just over that. */
const TOP = 0.21;

interface Island {
  ring: Plan[];
  /** The ends of it that are all ivy. What's between them is in rows. */
  ivy?: ((p: Plan) => number)[];
  hedges?: [Plan, Plan][];
  /** No rows south of here. */
  bare?: number;
}

/** A line from one corner round to where it began, with more on the way. */
const round = (ring: Plan[], gap: number) =>
  ring.flatMap((p, i) =>
    spaced([p, ring[(i + 1) % ring.length]], gap).slice(0, -1)
  );

/** It, `far` m in. They're long and thin, so that's towards its own middle. */
function inside(ring: Plan[], far: number): Plan[] {
  const area = ring.reduce((sum, [a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length];

    return sum + a * d - b * c;
  }, 0);

  const line = [ring.at(-1)!, ...ring, ring[0]];

  return beside(line, area > 0 ? -far : far).slice(1, -1);
}

/** Ivy, in low heaps that run into each other. */
function leaves(s: Shore, ring: Plan[], h: (p: Plan) => number, seed: number) {
  const any = chance(seed);
  const [es, ns] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const gap = 0.9;

  for (let n = Math.min(...ns); n < Math.max(...ns); n += gap)
    for (let e = Math.min(...es); e < Math.max(...es); e += gap) {
      const p: Plan = [e + any() * gap, n + any() * gap];
      const [turn, size, shade] = [any() * 6, 0.8 + 0.4 * any(), any()];

      if (!within(ring, p)) continue;
      s.use((0x36 + Math.floor(shade * 0x14)) * 0x10101);

      const heap = (r: number, up: number) =>
        Array.from({ length: 6 }, (_, i) => {
          const angle = turn + (i / 6) * Math.PI * 2;
          const own = r * size * (0.8 + 0.4 * any());

          return s.at(
            [p[0] + Math.cos(angle) * own, p[1] + Math.sin(angle) * own],
            h(p),
            up * size
          );
        });

      s.b.loft([heap(0.72, -0.06), heap(0.42, 0.27)]);
    }
}

function island(
  s: Shore,
  { ring, ivy = [], hedges = [], bare }: Island,
  seed: number
) {
  const edge = round(ring, 2.5);
  const closed = [...edge, edge[0]];
  const out = inside(edge, -0.14);

  s.use(0x8a8a8a);

  // One length at a time, or it would close on itself at a slant.
  for (let i = 0; i < edge.length; i++) {
    const [p, q] = [closed[i], closed[i + 1]];
    const [a, b] = [out[i], out[(i + 1) % edge.length]];
    const h = (k: Plan) => road(k);
    s.deck([a, b, q, p], h, { up: TOP + 0.03 });
    const under = s.at(between(p, q, 0.5), h(p) - 1);

    for (const [c, d, back] of [
      [a, b, under],
      [p, q, s.at(between(a, b, 0.5), h(p) - 1)],
    ] as const)
      s.b.quad(
        back,
        s.at(c, h(c), -0.25),
        s.at(d, h(d), -0.25),
        s.at(d, h(d), TOP + 0.03),
        s.at(c, h(c), TOP + 0.03)
      );
  }

  const top = (p: Plan) => road(p) + TOP / 1.15;
  laid(s, ring, top, SOIL);

  const bed = inside(ring, 0.3);

  const rows = [...ivy, ...(bare ? [(p: Plan) => bare - p[1]] : [])].reduce(
    (rest, part) => clip(rest, (p) => -part(p)),
    bed
  );

  if (rows.length > 2) clumps(s, rows, top, { seed, gap: 0.68, tall: 0.3 });

  ivy.forEach((part, i) => leaves(s, clip(bed, part), top, seed + 50 + i));

  for (const [a, b] of hedges) hedge(s, [a, b], top, 1.5, 0.55);
}

const monument = (
  id: string,
  name: string,
  middle: Plan,
  islands: Island[],
  seed: number
): Monument => ({
  id,
  name,
  site: Shore.site(middle),
  create() {
    const s = new Shore(middle);
    islands.forEach((own, i) => island(s, own, seed + i));

    return s.build();
  },
});

/** The long one, under the planes round the bend. */
const BEND: Plan[] = [
  [-272.5, 505],
  [-271.5, 505],
  [-270.5, 505.5],
  [-270.5, 509.5],
  [-272, 517.7],
  [-276.5, 562.2],
  [-276.5, 571.8],
  [-275, 586.8],
  [-272.5, 597.3],
  [-268, 609.4],
  [-258, 626.4],
  [-252, 633],
  [-252, 635],
  [-253.5, 635],
  [-258.5, 632],
  [-262.5, 627.5],
  [-267.5, 617.6],
  [-273.5, 606],
  [-278.5, 590.5],
  [-280.5, 567],
  [-279.5, 554],
  [-273, 507.5],
];

export const lambtonPlanters: Monument[] = [
  monument(
    "lambtonIslandsSouth",
    "Lambton Quay's islands by Midland Park",
    [-274, 394],
    [
      {
        ring: [
          [-286.5, 361.5],
          [-285.5, 361.5],
          [-283.5, 363.5],
          [-281, 368],
          [-275, 384],
          [-274, 387],
          [-274, 389],
          [-275.5, 389],
          [-276.5, 387.5],
          [-278.5, 381.2],
          [-286.5, 363],
        ],
        hedges: [
          [
            [-284.6, 363.9],
            [-283.3, 366.7],
          ],
          [
            [-282, 369.9],
            [-278.9, 377.9],
          ],
          [
            [-278.3, 379.9],
            [-277.4, 382],
          ],
        ],
        bare: 382.6,
      },
      {
        ring: [
          [-274, 392.5],
          [-272, 392.5],
          [-268, 404],
          [-270, 403.5],
          [-271, 402],
          [-273, 394.7],
        ],
      },
      {
        ring: [
          [-267, 411.5],
          [-264.5, 413.5],
          [-263, 422],
          [-263.5, 427.5],
          [-265.5, 427],
          [-265.5, 420.2],
        ],
      },
    ],
    101
  ),
  monument(
    "lambtonIslandsMiddle",
    "Lambton Quay's islands by Johnston Street",
    [-268, 467],
    [
      {
        ring: [
          [-265.5, 435],
          [-264, 434.5],
          [-263.5, 440.5],
          [-267.5, 477.5],
          [-269.5, 477],
          [-266, 437],
        ],
      },
      {
        ring: [
          [-271, 491.5],
          [-270, 491],
          [-269, 492.5],
          [-269.5, 500.5],
          [-272, 500],
        ],
      },
    ],
    111
  ),
  monument(
    "lambtonIslandsPlanes",
    "Lambton Quay's island under the planes",
    [-275, 540],
    [{ ring: clip(BEND, ([, n]) => 572 - n), ivy: [([, n]) => n - 531] }],
    121
  ),
  monument(
    "lambtonIslandsBend",
    "Lambton Quay's island round the bend",
    [-267, 603],
    [
      {
        ring: clip(BEND, ([, n]) => n - 572),
        ivy: [([, n]) => 602 - n, ([, n]) => n - 616],
      },
    ],
    131
  ),
  monument(
    "lambtonIslandsNorth",
    "Lambton Quay's island by Stout Street",
    [-218, 662],
    [
      {
        ring: [
          [-241, 645],
          [-239, 645],
          [-229.9, 652],
          [-221.5, 657],
          [-220.4, 658.5],
          [-196.5, 674],
          [-196, 679],
          [-235.5, 652.5],
          [-240, 648],
        ],
        ivy: [([e]) => -227 - e, ([e]) => e + 216],
      },
    ],
    141
  ),
];
