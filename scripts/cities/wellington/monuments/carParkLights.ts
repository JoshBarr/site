import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Spot } from "./forms";
import type { Monument } from "./types";

// The six lattice masts with four arms each that light the car park on the
// roof of the old Thorndon brewery's block, off Thorndon Quay. The council's
// survey has them as solid columns over a metre thick.
//
// Where they stand, how tall they are and the way their arms go are from that
// survey, and that they're thin lattice is from its aerial photo of 2025. How
// wide the lattice is and what the lamps look like are guesses.
//
// The site is the deck of the car park. x is east and z is south.

const FOOT = 0x8a8a8a;
const STEEL = 0x5e5e5e;
const LAMP = 0xa8a8a8;
const LIGHT = 0xe0e0e0;

const [EAST, NORTH] = [1748950, 5429219];

/** Each mast, east and south of there, m. */
const MASTS = [
  [22.62, -7.91],
  [1.72, -9.14],
  [-21.59, -10.4],
  [0.74, 8.84],
  [21.66, 10.09],
  [-22.58, 7.6],
] as const;

/** Where their arms end, from the middle, m: every mast's go the same way. */
const ARMS = [
  [-3.45, 2.8],
  [-2.95, -3.35],
  [2.85, 3.3],
  [3.35, -2.9],
] as const;

const TOP = 5.9;

/** Half the lattice's width, at the foot and at the top, m. */
const WIDE = [0.32, 0.2] as const;

const BAYS = 6;

/** The council's columns go through its deck, so a footing covers the hole. */
const FOOTING = 0.72;

function mast(b: ModelBuilder, x: number, z: number) {
  const s = new Spot(b);

  /** A corner of the lattice, turned as its arms are. */
  const leg = (i: number, t: number): Vec => {
    const [dx, dz] = ARMS[[0, 1, 3, 2][i % 4]];
    const out = (WIDE[0] + (WIDE[1] - WIDE[0]) * t) * Math.SQRT2;
    const long = Math.hypot(dx, dz);

    return [x + (dx / long) * out, TOP * t, z + (dz / long) * out];
  };

  b.use(FOOT);
  b.loft(
    [-0.05, 0.12].map((y) =>
      [0, 1, 2, 3].map((i): Vec => {
        const [cx, , cz] = leg(i, 0);
        const k = (FOOTING * Math.SQRT2) / Math.hypot(cx - x, cz - z);

        return [x + (cx - x) * k, y, z + (cz - z) * k];
      })
    )
  );

  b.use(STEEL);

  for (let i = 0; i < 4; i++) {
    s.wire([leg(i, 0), leg(i, 1)], 0.05, 3);

    // One brace to a bay on each side, up to the left and then to the right.
    for (let k = 0; k < BAYS; k++)
      s.wire(
        [leg(i + (k % 2), k / BAYS), leg(i + ((k + 1) % 2), (k + 1) / BAYS)],
        0.025,
        3
      );
  }

  for (const [dx, dz] of ARMS) {
    const [ex, ez] = [x + dx, z + dz];
    b.use(STEEL);
    s.wire(
      [
        [x, TOP, z],
        [ex, TOP, ez],
      ],
      0.06
    );
    b.use(LAMP).box(
      [ex - 0.28, TOP - 0.04, ez - 0.28],
      [ex + 0.28, TOP + 0.12, ez + 0.28]
    );
    b.use(LAMP, LIGHT).quad(
      [ex, TOP, ez],
      [ex - 0.22, TOP - 0.05, ez - 0.22],
      [ex + 0.22, TOP - 0.05, ez - 0.22],
      [ex + 0.22, TOP - 0.05, ez + 0.22],
      [ex - 0.22, TOP - 0.05, ez + 0.22]
    );
  }
}

export const carParkLights: Monument = {
  id: "carParkLights",
  name: "Rooftop car park lights",
  site: [EAST, NORTH, 18.765],
  gone: MASTS.map(([x, z]) => ({
    outline: Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * 2 * Math.PI;

      return [x + Math.cos(angle) * 4.8, z + Math.sin(angle) * 4.8] as const;
    }),
    high: 6.5,
  })),
  create() {
    const b = new ModelBuilder();

    for (const [x, z] of MASTS) mast(b, x, z);

    return { solid: b.build() };
  },
};
