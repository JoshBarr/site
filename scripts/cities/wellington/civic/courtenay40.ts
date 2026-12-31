import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { clearOf, edged, flank, SUNK } from "./courtenayParts";
import { course, moved, shops } from "./cubaParts";
import type { Elevation, Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// 40 Courtenay Place, on the corner of Allen Street: four floors of offices
// and shops from the 1960s, with metal fins all the way up both fronts, and
// between them a dark panel and a window by turns.
//
// It's off Alixun's street photos (Panoramax, 2025), with its heights and its
// Allen Street front off the council's textured survey of 2022. The council's
// block, its roof and its verandah's slab are behind it. The boards on the
// verandah are left plain.
//
// Guessed: the shops, which are in the shade, and the posts' places.

const FIN = 0x828282;
const PANEL = 0x585858;
const FRAME = 0x3e3e3e;
const PALE = 0xa8a8a8;
const BOARD = 0x444444;

const FLOORS: readonly Span[] = [
  [5.12, 6.87],
  [8.37, 10.12],
  [11.62, 13.37],
];

const FOOT = 4.38;
const TOP = 15.78;
const HEAD = 16.26;

const WALLS: readonly Place[] = [
  [-11.5, 9.05],
  [6.22, 13.46],
  [14.68, -5.32],
];

/** The verandah's edge, round the corner. */
const EDGE: readonly Place[] = [
  [-12.5, 12.1],
  [3.8, 16.15],
  [5.9, 15.9],
  [8.4, 14.3],
  [9.4, 12.9],
  [17.1, -3.6],
];

/**
 * One front: fins at even steps from `from` to `to`, and on each floor between
 * them a window of seven lights over a panel.
 */
function front(
  wall: Elevation,
  glass: PaneBuilder,
  [from, to]: Span,
  bays: number,
  seed: number
) {
  const { b, length } = wall;
  const every = (to - from) / bays;

  // The panels, set a little out from the glass.
  b.use(PANEL);
  const levels = [FOOT, ...FLOORS.flat(), TOP];

  for (let i = 0; i < levels.length; i += 2)
    bar(wall, [0, length], [levels[i], levels[i + 1]], -0.04, SUNK - 0.06);

  for (const [k, [sill, top]] of FLOORS.entries())
    for (let i = 0; i < bays; i++) {
      const [l, r] = [from + every * i, from + every * (i + 1)];
      const tall = top - sill;
      const near = SUNK + 0.03;

      wall.glaze(
        glass,
        { u: [l, r], y: [sill, top] },
        {
          v: SUNK,
          across: 1,
          // A room's three bays wide, and lit all at once.
          seed: seed + k * 41 + Math.floor((i + k) / 3) * 7,
          lit: 0.35,
          glow: 0x74,
        }
      );
      b.use(FRAME);

      const [low, high] = [sill + tall * 0.25, sill + tall * 0.75];

      for (const y of [sill + 0.035, low, high, top - 0.035])
        patch(wall, [l, r], around(y, 0.035), near);

      const middle = (l + r) / 2;

      patch(wall, around(middle, 0.035), [sill, low], near);
      patch(wall, around(middle, 0.035), [high, top], near);

      for (const side of [-1, 1])
        patch(
          wall,
          around(middle + side * every * 0.27, 0.04),
          [low, high],
          near
        );
    }

  b.use(FIN);

  for (let i = 0; i <= bays; i++)
    wall.block(
      around(from + every * i, 0.16),
      [FOOT - 0.05, TOP + 0.02],
      0.22,
      SUNK,
      "upright"
    );

  // A dark line down each fin's face, where its two halves meet.
  b.use(0x5e5e5e);

  for (let i = 0; i <= bays; i++)
    patch(wall, around(from + every * i, 0.02), [FOOT, TOP], 0.226);

  // What's left at the wall's two ends.
  b.use(PANEL);

  for (const u of [
    [0, from],
    [to, length],
  ] satisfies Span[])
    patch(wall, u, [FOOT, TOP], -0.03);
}

function street(
  wall: Elevation,
  glass: PaneBuilder,
  fronts: number,
  ground: number,
  seed: number
) {
  const { b, length } = wall;
  const every = length / fronts;

  shops(
    wall,
    glass,
    Array.from({ length: fronts }, (_, i) => {
      const [l, r] = [every * i + 0.2, every * (i + 1) - 0.2];
      const door: Span = i % 2 ? [l + 0.15, l + 1.25] : [r - 1.25, r - 0.15];

      return { span: [l, r], door, over: 3, seed: seed + i * 13 } as const;
    }),
    {
      foot: () => ground,
      top: 3.55,
      tone: 0x505050,
      frame: FRAME,
      riser: 0.25,
      transom: 0.8,
    }
  );
  b.use(0x808080, 0xffffff);

  for (let i = 0; i < fronts; i++)
    wall.block(around(every * (i + 0.5), 0.3), [3.9, 3.95], 1.5, 1.36);

  b.use(0x7a7a7a);

  for (let i = 0; i <= fronts; i++) {
    const u = 0.4 + ((length - 0.8) * i) / fronts;
    wire(b, wall.at([u, ground - 0.4, 2.35]), wall.at([u, 4, 2.35]), 0.055);
  }
}

/** What's on the verandah: its edge, its rooflights and some machines. */
function verandah(b: ModelBuilder, south: Elevation, east: Elevation) {
  edged(b, EDGE, [3.9, 4.46], BOARD);

  // Two thin lines along the edge.
  b.use(PALE);

  for (const y of [4.02, 4.32])
    course(
      b,
      EDGE,
      [
        [0.075, y],
        [0.075, y + 0.035],
      ],
      { caps: false }
    );

  b.use(0x464646);

  for (const [wall, bays] of [
    [south, 9],
    [east, 11],
  ] as const) {
    const every = (wall.length - 0.6) / bays;

    for (let i = 0; i < bays; i++) {
      const [l, r] = [0.45 + every * i, 0.15 + every * (i + 1)];
      flat(
        b,
        [
          wall.place(l, 0.9),
          wall.place(r, 0.9),
          wall.place(r, 2.1),
          wall.place(l, 2.1),
        ],
        4.43,
        true
      );
    }
  }

  for (const [wall, u, tone] of [
    [south, 12.6, 0x8c8c8c],
    [south, 14.9, 0x747474],
    [east, 5.2, 0x8c8c8c],
    [east, 13.4, 0x747474],
  ] as const) {
    b.use(tone);
    wall.block([u, u + 0.95], [4.42, 5.05], 0.75, 0.3);
    b.use(0x505050);
    wall.disc(u + 0.36, 4.74, 0.24, 0.756, { sides: 10 });
  }
}

export const courtenay40: Civic = {
  id: "courtenay-40",
  name: "40 Courtenay Place",
  osm: 293131751,
  site: [1749197.6, 5427138, 2.6],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    // Both from the one line, so that they meet at the corner.
    const [west, corner, north] = moved(WALLS, 0.25);
    const south = clearOf(b, west, corner, 0);
    const east = clearOf(b, corner, north, 0);

    front(south, glass, [0.16, south.length - 0.3], 10, 3);
    front(east, glass, [0.3, east.length - 0.55], 11, 9);
    street(south, glass, 5, 0.1, 40);
    street(east, glass, 5, 0.1, 90);
    verandah(b, south, east);

    b.use(PALE);
    course(
      b,
      [west, corner, north],
      [
        [-0.3, TOP],
        [0.26, TOP],
        [0.26, HEAD],
        [-0.45, HEAD],
      ]
    );

    b.use(PALE);
    flank(south, 0, -1, [-0.4, HEAD], 0);
    flank(east, east.length, 1, [-0.4, HEAD], 0);

    // Two boards hung on the verandah's edge.
    const edge = clearOf(b, EDGE[0], EDGE[1], 0.08);

    for (const [u, tone] of [
      [[2.6, 6.4], 0x565656],
      [[7.2, 11], 0xa4a4a4],
    ] satisfies [Span, number][]) {
      b.use(tone);
      edge.block(u, [3.72, 4.5], 0.08);
    }

    return { solid: b.build(), glass: glass.build() };
  },
};
