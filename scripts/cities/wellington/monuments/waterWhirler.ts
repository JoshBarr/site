import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { DARK, Shore, STEEL, UNDER } from "./shore";
import type { Monument } from "./types";

// The Water Whirler, Len Lye's fountain off the promenade at Frank Kitts Park:
// a flexible steel wand on the end of a concrete deck over the sea. Steps go
// down through the sea wall to a walkway, which runs into a slot in the deck,
// between caged machinery. The deck itself is too high to walk out on.
//
// Its plan is from the council's aerial photo of 2025, its levels from its
// lidar, and the rest from two of the user's photos. The wand is measured
// against someone standing by it. It's drawn at rest, leaning as it is there:
// it only whirls for a few minutes at a time. Guessed: how thick the deck is,
// and its piers.

/** Where the walkway leaves the promenade, in the middle, and which way. */
const START: Plan = [-13.85, -75.6];
const [EAST, NORTH] = [0.918, -0.397];

/** Out along the walkway and to its right, in metres. */
const place = (out: number, right: number): Plan => [
  START[0] + EAST * out + NORTH * right,
  START[1] + NORTH * out - EAST * right,
];

const box = (
  [out, right]: Plan,
  [further, across]: Plan
): [Plan, Plan, Plan, Plan] => [
  place(out, right),
  place(further, right),
  place(further, across),
  place(out, across),
];

/** Heights up from the sea, m. */
const PROMENADE = 2.02;
const WALKWAY = 0.72;
const DECK = 1.82;

/** Half as wide as the way down. */
const HALF = 1.82;

/** The deck: where it starts and ends, its sides, and the slot in it. */
const [NEAR, FAR] = [7.95, 23.1];
const [LEFT, RIGHT] = [-2.74, 3];
const SLOT = [-0.8, 0.86] as const;
const SLOT_END = 15.4;

/** How thick its edge is, m: less than what's under it. */
const EDGE = 0.16;

const WAND: Plan = [18.1, 0.12];
const TALL = 8.6;

export const waterWhirler: Monument = {
  id: "waterWhirler",
  name: "Water Whirler",
  site: Shore.site([-2, -80]),
  create() {
    const s = new Shore([-2, -80]);
    const { b } = s;

    // The gap in the sea wall, and the steps down.
    s.deck(box([-1.4, -2], [1.15, 2.1]), PROMENADE, { foot: UNDER }, 0x808080);
    s.steps(
      [place(4.75, HALF), place(4.75, -HALF)],
      [place(1.15, HALF), place(1.15, -HALF)],
      [WALKWAY, PROMENADE],
      7,
      { foot: WALKWAY - 0.5, nose: 0xc4c4c4 },
      0x7a7a7a
    );

    // The walkway, on into the slot. It's paved as far as the deck.
    s.deck(box([4.75, -HALF], [NEAR, HALF]), WALKWAY, { foot: 0.35 }, 0x858585);

    for (let out = 5.4; out < NEAR; out += 0.65)
      s.deck(
        box([out, -HALF], [out + 0.03, HALF]),
        WALKWAY,
        { up: 0.005 },
        DARK
      );

    s.deck(
      box([NEAR, SLOT[0]], [SLOT_END, SLOT[1]]),
      WALKWAY,
      { foot: 0.35 },
      DARK
    );

    for (let out = NEAR + 0.3; out < SLOT_END; out += 0.3)
      s.deck(
        box([out, SLOT[0]], [out + 0.05, SLOT[1]]),
        WALKWAY,
        { up: 0.008 },
        0x8a8a8a
      );

    // The deck round the slot, in five lengths, with a dark joint between each.
    const joints = [NEAR, 10.4, 12.9, SLOT_END, 19.2, FAR];

    const slab = (a: Plan, c: Plan) => {
      const ring = box(a, c);
      s.use(0x8c8c8c);
      b.slab(
        ring.map((p) => s.at(p, DECK)),
        [0, -EDGE, 0]
      );
    };

    joints.slice(1).forEach((end, i) => {
      const start = joints[i] + (i ? 0.02 : 0);

      if (end <= SLOT_END) {
        slab([start, LEFT], [end, SLOT[0]]);
        slab([start, SLOT[1]], [end, RIGHT]);
      } else slab([start, LEFT], [end, RIGHT]);
    });
    s.deck(
      box([NEAR + 0.1, LEFT + 0.1], [FAR - 0.1, SLOT[0] - 0.02]),
      DECK,
      { up: -EDGE / 2 },
      0x2c2c2c
    );
    s.deck(
      box([NEAR + 0.1, SLOT[1] + 0.02], [FAR - 0.1, RIGHT - 0.1]),
      DECK,
      { up: -EDGE / 2 },
      0x2c2c2c
    );

    // The caged machinery either side of the slot, and the room at its end.
    for (const [inner, outer] of [
      [SLOT[0], LEFT + 0.75],
      [SLOT[1], RIGHT - 0.75],
    ]) {
      const way = Math.sign(outer - inner);
      s.use(0x343434);
      b.slab(
        box([NEAR + 0.5, inner + way * 0.08], [FAR - 3.4, outer]).map((p) =>
          s.at(p, DECK, -EDGE)
        ),
        [0, -1.05, 0]
      );
      s.use(0xa0a0a0);

      // Mesh along the slot, and across the end you see first.
      for (const up of [0.12, 0.38, 0.64, 0.9])
        s.beam(
          s.at(place(NEAR + 0.45, inner + way * 0.03), WALKWAY, up),
          s.at(place(SLOT_END, inner + way * 0.03), WALKWAY, up),
          0.025
        );

      for (let out = NEAR + 0.45; out < SLOT_END; out += 0.5)
        s.beam(
          s.at(place(out, inner + way * 0.03), WALKWAY),
          s.at(place(out, inner + way * 0.03), DECK, -EDGE),
          0.03
        );

      for (let k = 0; k <= 8; k++) {
        const across = inner + ((outer - inner) * k) / 8;
        s.beam(
          s.at(place(NEAR + 0.46, across), WALKWAY),
          s.at(place(NEAR + 0.46, across), DECK, -EDGE),
          0.025
        );
      }

      for (const up of [0.15, 0.45, 0.75, 1.02])
        s.beam(
          s.at(place(NEAR + 0.46, inner), WALKWAY, up),
          s.at(place(NEAR + 0.46, outer), WALKWAY, up),
          0.025
        );
    }

    s.use(0x262626);
    b.slab(
      box([SLOT_END - 0.05, SLOT[0]], [SLOT_END + 0.3, SLOT[1]]).map((p) =>
        s.at(p, DECK, -EDGE)
      ),
      [0, -1.1, 0]
    );

    // Piers, down into the sea.
    for (const [from, to] of [
      [9, 9.9],
      [14, 14.9],
      [19.8, 20.9],
    ])
      for (const [side, other] of [
        [LEFT + 0.75, LEFT + 1.7],
        [RIGHT - 1.7, RIGHT - 0.75],
      ]) {
        const ring = box([from, side], [to, other]);
        s.use(0x7e7e7e);
        b.loft([
          ring.map((p) => s.at(p, UNDER - 0.8)),
          ring.map((p) => s.at(p, DECK, -EDGE)),
        ]);
      }

    // Balustrades: upright slats, their tops down the slope of the steps and
    // then on under the deck.
    for (const side of [-1, 1]) {
      const line = side * (HALF - 0.04);

      const foot = (out: number) =>
        out < 1.15
          ? PROMENADE
          : out > 4.75
            ? WALKWAY
            : PROMENADE + ((WALKWAY - PROMENADE) * (out - 1.15)) / 3.6;

      const top = (out: number, up: number) =>
        s.at(place(out, line), foot(out), up);

      const ends = [-0.5, 1.15, 4.75, NEAR + 0.2];
      s.use(0x9c9c9c);

      for (let i = 1; i < ends.length; i++)
        for (const [up, thick] of [
          [1.1, 0.07],
          [0.1, 0.05],
        ])
          s.beam(top(ends[i - 1], up), top(ends[i], up), 0.05, thick);

      for (let out = -0.45; out < NEAR + 0.2; out += 0.15)
        s.beam(top(out, 0.05), top(out, 1.1), 0.014, 0.07);

      // The rail to hold, inside.
      const hold = (out: number): Vec =>
        s.at(place(out, line - side * 0.13), foot(out), 0.9);

      s.use(0xc0c0c0);

      for (let i = 1; i < 3; i++)
        s.beam(hold(ends[i - 1] + 0.6), hold(ends[i]), 0.045);
    }

    // The studs round the wand, the ring, and the dome that it stands in.
    const [out, right] = WAND;
    b.sides = 16;

    const ground = (dx: number, dy: number, up: number) =>
      s.at(place(out + dx, right + dy), DECK, up);

    const disc = (r: number, up: number, hex: number) => {
      s.use(hex);
      b.cylinder(ground(0, 0, 0.001), ground(0, 0, up), r);
    };

    disc(1.24, 0.012, 0x3a3a3a);
    disc(1.17, 0.02, 0x868686);
    disc(0.62, 0.05, 0x262626);
    disc(0.34, 0.11, 0x303030);
    b.sides = 10;
    s.use(0xbababa);

    for (let i = 0; i < 9; i++) {
      const angle = ((i + 0.5) / 9) * Math.PI * 2;
      const [x, y] = [Math.cos(angle) * 1.72, Math.sin(angle) * 1.72];
      b.cylinder(ground(x, y, 0), ground(x, y, 0.13), 0.17);
    }

    // The wand, bending a little under its own weight.
    b.sides = 6;
    s.use(0xd2d2d2);

    const along = (t: number) =>
      ground(0.12 * t, 0.62 * t + 0.28 * t * t, 0.1 + TALL * t);

    const bends = [0, 0.3, 0.6, 1];

    for (let i = 1; i < bends.length; i++)
      b.cylinder(along(bends[i - 1]), along(bends[i]), 0.055);
    b.sides = 8;
    s.use(STEEL).beam(along(0), along(0.03), 0.17);

    return s.build();
  },
};
