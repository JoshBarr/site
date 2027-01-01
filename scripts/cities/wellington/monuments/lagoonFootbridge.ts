import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, DARK, PALE, Shore, STEEL, TIMBER, UNDER } from "./shore";
import type { Monument } from "./types";

// The footbridge over the mouth of Whairepo Lagoon. Two timber decks run side
// by side: one level with the wharves on the harbour's side, and one that rises
// over the boats on the lagoon's. Both hang from a pair of steel masts on a pier
// in the middle, tipped with timber, whose stays go down to the decks' edges
// and to a concrete anchor on the island.
//
// The line, the widths, the struts' ends and the anchor are from the council's
// aerial photo of 2025. The decks' levels are its lidar's, and so are the masts'
// height and how far they lean. The trusses, the pier and which stay goes where
// are from the user's photo off the island. What the stays on the harbour's side
// come down to is a guess: the photo has a joint in them, but not their ends.

const MIDDLE: Plan = [30, -268];
const START: Plan = [9.55, -245.95];
const [EAST, NORTH] = [0.6635, -0.7481];

/** Along it from the park, and out to the lagoon's side of its middle, m. */
const place = (along: number, across: number): Plan => [
  START[0] + EAST * along + NORTH * across,
  START[1] + NORTH * along - EAST * across,
];

/** [along, m, the deck on the harbour's side, the lagoon's]. */
const LEVELS = [
  [6.7, 2.9, 2.95],
  [12, 2.96, 3.29],
  [17, 2.98, 3.52],
  [22, 3, 3.78],
  [27, 3.03, 3.93],
  [32, 3.04, 3.98],
  [37, 3.05, 3.9],
  [42, 3.06, 3.72],
  [47, 3.07, 3.52],
  [52, 3.08, 3.3],
  [57, 3.08, 3.12],
];

/** How far out their edges are, and the gap in between, m. */
const OUTER = -4.3;
const INNER = 3.65;
const GAP = 0.14;

/** The trusses at their sides, over and under the decks, m. */
const RAIL = 1.15;
const KEEL = 0.5;

/** The pier, the masts' feet either side of it, and how far they lean. */
const PIER = 31.85;
const FEET = 0.55;
const LEAN = 0.2;
const MAST = 14;
const TIP = 1.7;

/** The ends of the struts up from the pier, along from it and across. */
const STRUTS = [
  [-6.8, -5.7],
  [6.8, -5.7],
  [-6.8, 4.5],
  [6.8, 4.5],
];

const ANCHOR: Plan = [16, -282.2];

const levelAt = (along: number, side: 1 | 2) => {
  const i = Math.min(
    Math.max(
      LEVELS.findIndex(([at]) => at >= along),
      1
    ),
    LEVELS.length - 1
  );

  const [a, b] = [LEVELS[i - 1], LEVELS[i]];

  return a[side] + ((b[side] - a[side]) * (along - a[0])) / (b[0] - a[0]);
};

/** Some of the way from one place in the model to another. */
const partWay = ([x, y, z]: Vec, [a, b, c]: Vec, t: number): Vec => [
  x + (a - x) * t,
  y + (b - y) * t,
  z + (c - z) * t,
];

export const lagoonFootbridge: Monument = {
  id: "lagoonFootbridge",
  name: "The footbridge over Whairepo Lagoon",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const { b } = s;

    const at = (along: number, across: number, side: 1 | 2, up = 0) =>
      s.at(place(along, across), levelAt(along, side), up);

    const last = LEVELS.length - 1;

    for (const [side, from, to] of [
      [1, OUTER, -GAP],
      [2, GAP, INNER],
    ] as const) {
      for (let i = 1; i <= last; i++) {
        const [a, c] = [LEVELS[i - 1][0], LEVELS[i][0]];

        // The boards, laid across, a metre of them to a tone.
        for (let k = 0; k < 5; k++) {
          const [p, q] = [a + ((c - a) * k) / 5, a + ((c - a) * (k + 1)) / 5];
          s.use([0x7b7b7b, 0x737373, 0x808080][(i * 5 + k) % 3]);
          b.slab(
            [
              at(p, from, side),
              at(p, to, side),
              at(q, to, side),
              at(q, from, side),
            ],
            [0, -0.1, 0]
          );
        }

        // The steel under them.
        s.use(STEEL);

        for (const across of [from + 0.12, to - 0.12])
          s.beam(
            at(a, across, side, -0.1 - KEEL / 2),
            at(c, across, side, -0.1 - KEEL / 2),
            0.16,
            KEEL
          );
        s.beam(at(a, from, side, -0.24), at(a, to, side, -0.24), 0.14, 0.26);
      }

      // The truss outside each, with mesh behind it.
      const edge = side === 1 ? from : to;
      const out = Math.sign(edge);
      const bays = 24;
      const [first, end] = [LEVELS[0][0], LEVELS[last][0]];
      const along = (k: number) => first + ((end - first) * k) / bays;

      for (let k = 0; k < bays; k++) {
        const [p, q] = [along(k), along(k + 1)];
        const [low, high] = [-0.05, RAIL];
        s.use(0x9e9e9e);
        b.slab(
          [
            at(p, edge - out * 0.07, side, low),
            at(q, edge - out * 0.07, side, low),
            at(q, edge - out * 0.07, side, high),
            at(p, edge - out * 0.07, side, high),
          ],
          [out * NORTH * -0.02, 0, out * EAST * -0.02]
        );
        s.use(STEEL);
        s.beam(at(p, edge, side, high), at(q, edge, side, high), 0.13, 0.12);
        s.beam(at(p, edge, side, low), at(q, edge, side, low), 0.13, 0.12);
        s.beam(at(p, edge, side, low), at(p, edge, side, high), 0.1);
        // They all lean up toward the middle.
        const mid = k < bays / 2;
        s.beam(
          at(mid ? p : q, edge, side, low),
          at(mid ? q : p, edge, side, high),
          0.09
        );
      }

      s.beam(at(end, edge, side, -0.05), at(end, edge, side, RAIL), 0.1);
    }

    // The rail between them, along the upper deck.
    for (let i = 1; i <= last; i++) {
      const [a, c] = [LEVELS[i - 1][0], LEVELS[i][0]];

      for (const up of [0.55, 1.1])
        s.use(STEEL).beam(at(a, 0.2, 2, up), at(c, 0.2, 2, up), 0.06);

      for (const p of [a, (a + c) / 2])
        s.beam(at(p, 0.2, 2), at(p, 0.2, 2, 1.1), 0.06);
      s.use(0x8a8a8a);
      b.slab(
        [at(a, 0, 1), at(c, 0, 1), at(c, 0, 2, 0.05), at(a, 0, 2, 0.05)],
        [0.05 * NORTH, 0, 0.05 * EAST]
      );
    }

    // The pale strips where it meets the land.
    for (const along of [LEVELS[0][0], LEVELS[last][0]])
      s.deck(
        [
          place(along - 0.3, OUTER),
          place(along + 0.3, OUTER),
          place(along + 0.3, INNER),
          place(along - 0.3, INNER),
        ],
        levelAt(along, 2),
        { up: 0.02, foot: 2.5 },
        PALE
      );

    // The pier: a round foot in the water, and steelwork up from it.
    const pier = (along: number, across: number, h: number, up = 0) =>
      s.at(place(PIER + along, across), h, up);

    b.sides = 14;
    s.use(0x4e4e4e);
    b.cylinder(pier(0, 0, UNDER - 1.5), pier(0, 0, 0.95), 1.35);
    b.sides = 10;
    s.use(STEEL);
    b.cylinder(pier(0, 0, 0.9), pier(0, 0, 1.5), 1.05);

    for (const along of [-FEET, FEET])
      b.cylinder(pier(along, 0, 1.2), pier(along, 0, 2.9), 0.3);
    s.beam(pier(0, -3.6, 2.55), pier(0, 3.3, 2.75), 0.35, 0.45);

    for (const [along, across] of STRUTS) {
      const side = across < 0 ? 1 : 2;
      const from = pier(Math.sign(along) * 0.5, Math.sign(across) * 0.5, 1.25);
      const to = at(PIER + along, across, side, 0.75);
      const neck = 0.93;

      const near = partWay(from, to, neck);

      s.use(STEEL);
      b.cylinder(from, near, 0.14);
      s.use(0x8a8a8a);
      s.beam(near, to, 0.13);
      // The arm in to the deck's edge.
      s.use(STEEL).beam(
        partWay(from, to, 0.8),
        at(PIER + along * 0.8, side === 1 ? OUTER : INNER, side, -0.3),
        0.1
      );
    }

    // The masts. Each leans away from the other.
    const mast = (way: number, t: number) =>
      s.at(place(PIER + way * (FEET + LEAN * MAST * t), 0), 3.1, MAST * t);

    for (const way of [-1, 1]) {
      const top = 1 - TIP / MAST;
      b.sides = 10;
      s.use(0x484848);
      b.cylinder(mast(way, -0.02), mast(way, top), 0.17);
      b.cylinder(mast(way, top - 0.055), mast(way, top + 0.002), 0.23);
      // A turned timber point.
      s.use(0xa8a8a8);

      const ring = (t: number, r: number) =>
        Array.from({ length: 8 }, (_, i): Vec => {
          const [x, y, z] = mast(way, top + (1 - top) * t);
          const angle = (i / 8) * Math.PI * 2;

          return [x + Math.cos(angle) * r, y, z + Math.sin(angle) * r];
        });

      b.loft([ring(0, 0.16), ring(0.3, 0.17), ring(0.75, 0.1), ring(1, 0.03)]);
    }

    b.sides = 8;
    s.use(0x484848);
    b.cylinder(mast(-1, 0.68), mast(1, 0.63), 0.09);

    // The stays, off the masts' necks.
    const neck = 1 - TIP / MAST - 0.03;
    const ground = s.at(ANCHOR, 1.75, 0.35);
    const joint = s.at(place(PIER, OUTER - 0.4), 3.05, 3.4);
    s.use(0x4a4a4a);

    for (const way of [-1, 1]) {
      s.cable(mast(way, neck), ground, 0.035);
      s.cable(mast(way, neck), joint, 0.03);
      s.cable(joint, at(PIER + way * 5.4, OUTER, 1, RAIL), 0.025);
      s.cable(
        mast(way, neck),
        way < 0 ? at(9.5, INNER, 2, RAIL) : at(54.5, INNER, 2, RAIL),
        0.03
      );
    }

    s.beam(joint, [joint[0], joint[1] + 0.35, joint[2]], 0.12);

    // What it's anchored to.
    b.sides = 10;
    s.use(0x8a8a8a);
    b.cylinder(s.at(ANCHOR, 1), s.at(ANCHOR, 1.75, 0.2), 0.5);
    s.use(STEEL);
    b.cylinder(s.at(ANCHOR, 1.75, 0.15), s.at(ANCHOR, 1.75, 0.4), 0.24);
    b.sides = 8;

    // The boards of the corner it starts from.
    const corner: Plan[] = [
      [6.4, -235.3],
      [15.7, -234],
      [17.1, -248.8],
      [10.7, -253.1],
      [-7.4, -255.5],
      [-8, -250.6],
      [6.2, -249],
    ];

    s.deck(corner, 2.85, { foot: 2.5 }, TIMBER);
    s.use(DARK);

    for (let k = 1; k < 24; k++) {
      const t = k / 24;

      const [p, q] = [
        between([6.4, -235.3], [6.2, -249], t),
        between([15.7, -234], [17.1, -248.8], t),
      ];

      s.beam(s.at(p, 2.85), s.at(q, 2.85), 0.03, 0.012);
    }

    // Round lamps where the bridge comes down.
    for (const [e, n, h] of [
      [12.9, -242.6, 2.8],
      [14.5, -244.4, 2.8],
      [8.3, -250.7, 2.85],
      [49, -289.3, 2.9],
      [37.2, -293, 2.8],
    ]) {
      s.use(STEEL);
      b.cylinder(s.at([e, n], h), s.at([e, n], h, 4.2), 0.06);
      s.globe(s.at([e, n], h, 4.4), 0.24);
    }

    return s.build();
  },
};
