import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import {
  DECK,
  WALK,
  WALK_ENDS,
  walkLevel,
  walkRing,
  walkSides,
} from "../waterfront/freyberg";
import { VERTICAL_SCALE } from "../../../../src/components/scene/terrain/scale";
import { DARK, Shore, TIMBER, UNDER } from "./shore";
import type { Monument } from "./types";

// Freyberg Beach's walkway: a concrete ramp down from Oriental Parade, then
// boards past the kiosk and between the sand and the car park, and on out over
// the harbour on piles. The boards themselves are painted on it
// (../waterfront/paving.ts). Where it goes and what stands on it are off LINZ's
// aerial photo of 2025 and its lidar, and their shapes off the user's photos.
// What holds it up is by eye.

const BOARDS = 0x888888;
const BAULK = 0x9a9a9a;
const CONCRETE = 0x8a8a8a;
const RAIL = 0xb8b8b8;

/** How far over its level the deck is, to clear the ground beside it, m. */
const PROUD = 0.02;

/** The baulks to sit on along the harbour's side: from and to, m along. */
const SEATS: [number, number][] = [
  [1.8, 5.9],
  [6.2, 10.2],
  [11.5, 15.5],
  [15.8, 19.9],
  [21, 25.2],
  [25.5, 29.7],
  [30.7, 34.9],
  [35.3, 39.3],
  [40.3, 44.4],
  [44.8, 48.9],
  [50, 54.3],
];

/** The tall piles that stand out past the edge there. */
const PILES = [1.3, 10.8, 20.6, 30.1, 39.7, 49.3];

const PILE_FOOT = UNDER - 1.8;

/** The way the walkway goes. */
const ALONG: Plan = [0.4633, -0.8862];

const middleOf = (u: number) => WALK(u, 3.8);

/** A squared timber lying on the deck along it, with its corners off. */
function baulk(
  s: Shore,
  [from, to]: readonly [number, number],
  v: (u: number) => number,
  wide: number,
  tall: number
) {
  const [w, bevel] = [wide / 2, wide * 0.16];
  s.use(BAULK).sweep(
    [WALK(from, v(from)), WALK(to, v(to))],
    [
      [-w, DECK, 0],
      [-w, DECK, tall - bevel],
      [-w + bevel, DECK, tall],
      [w - bevel, DECK, tall],
      [w, DECK, tall - bevel],
      [w, DECK, 0],
    ]
  );
}

const wharf: Monument = {
  id: "freybergWharf",
  name: "Freyberg Beach's wharf",
  site: Shore.site(middleOf(28)),
  create() {
    const s = new Shore(middleOf(28));
    const { shore } = WALK_ENDS;
    const ring = walkRing(0, shore);
    s.deck(ring, DECK, { foot: DECK - 0.36, side: DARK, up: PROUD }, BOARDS);
    s.use(0x3a3a3a).soffit(ring, DECK, 0.36);

    const west = (u: number) => walkSides(u)[0];
    const east = (u: number) => walkSides(u)[1];

    for (const seat of SEATS) baulk(s, seat, (u) => west(u) + 0.62, 0.44, 0.42);
    baulk(s, [0, shore - 1.4], (u) => west(u) + 0.12, 0.24, 0.2);

    for (let u = 0.9; u < 21; u += 4.2)
      baulk(s, [u, Math.min(u + 4, 21.2)], (k) => east(k) - 0.2, 0.32, 0.24);

    // Beams along under it, and piles in threes with one across them.
    for (const v of [1, 3.4, 5.8])
      s.use(0x4a4a4a).bar(
        [WALK(0.4, v), WALK(shore - 2, v)],
        [-0.16, 0.16],
        [DECK - 0.72, DECK - 0.34]
      );

    for (let u = 1.3; u < 52; u += 4.8) {
      const [l, r] = walkSides(u, 0.35);
      s.use(0x454545).bar(
        [WALK(u, l), WALK(u, r)],
        [-0.17, 0.17],
        [DECK - 1, DECK - 0.7]
      );
      s.b.sides = 6;

      for (const v of [l + 0.2, 3.4, r - 0.2]) {
        const p = WALK(u, v);
        s.use(0x505050).b.cylinder(
          s.at(p, PILE_FOOT),
          s.at(p, DECK - 0.95),
          0.19
        );
      }

      s.b.sides = 8;
    }

    for (const u of PILES) {
      // Just over the deck.
      const long = (DECK - PILE_FOOT) * VERTICAL_SCALE + 0.12;
      const p = WALK(u, west(u) - 0.3);
      s.use(TIMBER).post(p, PILE_FOOT, long, 0.42, ALONG);
    }

    return s.build();
  },
};

const path: Monument = {
  id: "freybergPath",
  name: "Freyberg Beach's walkway",
  site: Shore.site(middleOf(96)),
  clear: 6,
  create() {
    const s = new Shore(middleOf(96));
    const { shore, boards, street } = WALK_ENDS;
    s.deck(
      walkRing(shore, boards),
      DECK,
      { foot: 0.7, side: 0x6a6a6a, up: PROUD },
      BOARDS
    );

    const height = ([e, n]: Plan) => {
      const [a, b] = WALK(0, 0);
      const [c, d] = WALK(1, 0);

      return walkLevel((e - a) * (c - a) + (n - b) * (d - b));
    };

    s.deck(
      walkRing(boards, street),
      height,
      { foot: 0.7, side: 0x868686, up: PROUD },
      CONCRETE
    );

    const line = (from: number, to: number, side: 0 | 1, off: number) =>
      Array.from({ length: 7 }, (_, i) => {
        const u = from + ((to - from) * i) / 6;

        return WALK(u, walkSides(u)[side] + off);
      });

    // Its walls: over the garden to one side, and the playground to the other.
    const [left, right] = [
      line(boards, street - 0.4, 0, 0.16),
      line(114, street - 0.8, 1, -0.16),
    ];

    for (const own of [left, right])
      s.use(CONCRETE).bar(
        own,
        [-0.2, 0.2],
        [0.7, (i) => height(own[i])],
        [0, 0.24]
      );
    s.use(RAIL).railing(right, (i) => height(right[i]), {
      gap: 2,
      tall: 1.1,
      rails: [1.1],
    });

    // The two handrails up the middle, on one row of posts.
    const middle = line(boards + 0.3, street - 0.3, 0, 3.3);

    for (const [i, p] of middle.entries()) {
      if (!i) continue;
      const q = middle[i - 1];

      for (const t of [0, 0.5]) {
        const at: Plan = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        s.use(RAIL).post(at, height(at), 0.9, 0.06);
        s.beam(
          s.at([at[0] - 0.17, at[1] - 0.09], height(at), 0.9),
          s.at([at[0] + 0.17, at[1] + 0.09], height(at), 0.9),
          0.04
        );
      }
    }

    for (const off of [3.12, 3.48]) {
      const own = line(boards + 0.1, street - 0.1, 0, off);

      for (let i = 1; i < own.length; i++)
        s.use(RAIL).beam(
          s.at(own[i - 1], height(own[i - 1]), 0.94),
          s.at(own[i], height(own[i]), 0.94),
          0.05
        );
    }

    // The kerb between the boards and the yard, which is lower, and its posts.
    s.use(CONCRETE).bar(
      line(76, boards, 0, 0),
      [-0.18, 0.18],
      [0.8, DECK],
      [0, 0.16]
    );

    for (const u of [78.2, 88, 97.5, 107.3])
      s.use(0xa8a8a8).post(
        WALK(u, walkSides(u)[0] - 0.25),
        0.9,
        1.75,
        0.38,
        ALONG
      );

    // A path of concrete slabs along it as far as that.
    s.deck(
      [WALK(76, -1.1), WALK(88.3, -1.1), WALK(88.3, 0.9), WALK(76, 0.9)],
      DECK,
      { foot: 1, side: 0x7c7c7c },
      CONCRETE
    );

    return s.build();
  },
};

export const freybergWharf = [wharf, path];
