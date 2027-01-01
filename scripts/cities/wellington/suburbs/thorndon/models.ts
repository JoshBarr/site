import type { Vec } from "../../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { between, Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The round memorial fountain at the south end of Queens Park, the big round
// water tank by Thorndon School's field, and the deck of Stellin Memorial Park's
// lookout, which stands out level from the hill.
//
// Where they are and how big across is off the council's aerial photo of 2025,
// and the tank's height is by its shadow. The fountain's shape is a guess: the
// photo has a round basin, a ring inside it and something dark standing in the
// middle. There's no writing on it. So is how the deck's held
// up, and that its barrier is boards.

/** A ring round a place, this far up from `h`. */
const ringOf =
  (s: Shore, [e, n]: Plan, h: number, sides: number) =>
  (radius: number, up: number): Vec[] =>
    Array.from({ length: sides }, (_, i) => {
      const turn = (-i / sides) * Math.PI * 2;

      return s.at(
        [e + Math.cos(turn) * radius, n - Math.sin(turn) * radius],
        h,
        up
      );
    });

const FOUNTAIN: Plan = [-255.7, 1618.2];
const TANK: Plan = [87.25, 1333.8];

/** The ground there, m over the sea. */
const FOUNTAIN_GROUND = 30.04;
const TANK_GROUND = 16.31;

const fountain: Monument = {
  id: "thorndonFountain",
  name: "the memorial fountain in Queens Park",
  site: Shore.site(FOUNTAIN),
  create() {
    const s = new Shore(FOUNTAIN);
    const ring = ringOf(s, FOUNTAIN, FOUNTAIN_GROUND, 16);

    // The basin's wall, and down inside it to the water.
    s.use(0x8a8a8a);
    s.b.loft(
      [ring(1.2, -0.25), ring(1.2, 0.42), ring(0.98, 0.42), ring(0.96, 0.24)],
      { caps: false }
    );
    s.use(0x2e2e2e);
    s.b.polygon(s.at(FOUNTAIN, FOUNTAIN_GROUND, -1), ring(0.97, 0.25));

    s.use(0x6e6e6e);
    s.b.loft([
      ring(0.3, 0.1),
      ring(0.24, 0.5),
      ring(0.13, 0.62),
      ring(0.12, 1.05),
      ring(0.46, 1.24),
      ring(0.48, 1.3),
      ring(0.1, 1.24),
      ring(0.08, 1.55),
      ring(0.03, 1.66),
    ]);

    return s.build();
  },
};

const tank: Monument = {
  id: "thorndonTank",
  name: "the water tank by Thorndon School",
  site: Shore.site(TANK),
  create() {
    const s = new Shore(TANK);
    const ring = ringOf(s, TANK, TANK_GROUND, 20);
    s.use(0x5e5e5e);
    s.b.loft([
      ring(1.8, -0.3),
      ring(1.8, 2),
      ring(1.66, 2.16),
      ring(0.9, 2.4),
      ring(0.24, 2.5),
    ]);
    s.use(0x4a4a4a);
    s.b.loft([ring(0.24, 2.44), ring(0.24, 2.58)]);

    return s.build();
  },
};

const DECK: Plan = [-1147.2, 1209.5];
const DECK_TOP = 265.64;

/** Round the deck's outside, from its west end to its east. */
const BARRIER: Plan[] = [
  [-1151.6, 1212.7],
  [-1151.5, 1210],
  [-1150.9, 1208.1],
  [-1149.6, 1206.4],
  [-1147.8, 1205.5],
  [-1145.8, 1205.6],
  [-1144.1, 1206.7],
  [-1142.9, 1208.5],
  [-1142.5, 1210.4],
];

const lookout: Monument = {
  id: "thorndonLookout",
  name: "the lookout in Stellin Memorial Park",
  site: Shore.site(DECK),
  create() {
    const s = new Shore(DECK);

    s.deck(
      [...BARRIER, [-1142.8, 1211.8], [-1143.6, 1212.7]],
      DECK_TOP,
      { foot: DECK_TOP - 0.3, side: 0x5c5c5c },
      0x6a6a6a
    );
    s.use(0x4e4e4e);

    for (const p of BARRIER.slice(1))
      s.post(between(p, DECK, 0.05), 263.2, 2.5, 0.2);

    const top = [DECK_TOP, DECK_TOP] as const;
    s.use(0xa8a8a8).bar(BARRIER, [-0.04, 0.04], top, [0.12, 1]);
    s.use(0x6e6e6e).bar(BARRIER, [-0.1, 0.1], top, [1, 1.06]);

    return s.build();
  },
};

export const thorndonModels: Monument[] = [fountain, tank, lookout];
