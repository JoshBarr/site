import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The two memorials in the middle of Johnsonville: the gate piers of Memorial
// Park at the corner of Frankmoore Avenue and Moorefield Road, and the low
// white one on the oval lawn in the garden across the tennis courts.
//
// Where they are and how big across is off the council's aerial photo of 2025,
// and how high they are is by their shadows in it. No open photo of either
// turned up, so their mouldings are guesses, and there's no writing on them.

const WHITE = 0xc4c4c4;
const STONE = 0xa4a4a4;
const GRANITE = 0x6e6e6e;

/** Somewhere `along` and `across` from a place, turned with what's there. */
const turned =
  ([e, n]: Plan, degrees: number) =>
  (along: number, across: number): Plan => {
    const turn = (degrees * Math.PI) / 180;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];

    return [e + along * c - across * s, n + along * s + across * c];
  };

const square = (
  spot: (along: number, across: number) => Plan,
  [west, south, east, north]: readonly [number, number, number, number]
): Plan[] => [
  spot(west, south),
  spot(east, south),
  spot(east, north),
  spot(west, north),
];

const PIERS: [at: Plan, ground: number][] = [
  [[2199.1, 7025.3], 147.06],
  [[2202.3, 7027.4], 147.2],
];

const BETWEEN: Plan = [2200.7, 7026.35];

const gates: Monument = {
  id: "johnsonvilleMemorialGates",
  name: "Johnsonville Memorial Park's gates",
  site: Shore.site(BETWEEN),
  create() {
    const s = new Shore(BETWEEN);

    for (const [at, ground] of PIERS) {
      const spot = turned(at, 33);

      const block = (half: number, low: number, high: number, tone: number) => {
        const ring = square(spot, [-half, -half, half, half]);
        s.use(tone);
        s.b.loft([low, high].map((up) => ring.map((p) => s.at(p, ground, up))));
      };

      block(0.52, -0.2, 0.24, STONE);
      block(0.42, 0.24, 2.05, WHITE);
      block(0.5, 2.05, 2.2, STONE);
      block(0.44, 2.2, 2.34, WHITE);

      // Its top comes to a low point.
      const eaves = square(spot, [-0.44, -0.44, 0.44, 0.44]);
      const [x, y, z] = s.at(at, ground, 2.34);

      eaves.forEach((p, i) =>
        s.b.triangle(
          [x, y - 1, z],
          s.at(p, ground, 2.34),
          s.at(eaves[(i + 1) % 4], ground, 2.34),
          [x, y + 0.2, z]
        )
      );
    }

    return s.build();
  },
};

const LAWN: Plan = [2186.7, 6937.7];
const LAWN_GROUND = 148.24;

const garden: Monument = {
  id: "johnsonvilleGardenMemorial",
  name: "the memorial in the garden on Wanaka Street",
  site: Shore.site(LAWN),
  create() {
    const s = new Shore(LAWN);
    const spot = turned(LAWN, -18);

    const slab = (
      box: readonly [number, number, number, number],
      up: number,
      tone: number
    ) =>
      s.deck(
        square(spot, box),
        LAWN_GROUND,
        { foot: LAWN_GROUND - 0.15, up },
        tone
      );

    slab([-1.05, -0.98, 1.05, 0.98], 0.14, STONE);

    // Dark stone lies between three white ribs, with a kerb along its back.
    for (const [west, east] of [
      [-0.72, -0.26],
      [-0.1, 0.5],
    ])
      slab([west, -0.8, east, 0.72], 0.42, GRANITE);

    for (const [west, east] of [
      [-0.95, -0.72],
      [-0.26, -0.1],
      [0.5, 0.95],
    ])
      slab([west, -0.86, east, 0.72], 0.52, WHITE);
    slab([-0.95, 0.72, 0.95, 0.92], 0.6, WHITE);

    return s.build();
  },
};

export const johnsonvilleModels: Monument[] = [gates, garden];
