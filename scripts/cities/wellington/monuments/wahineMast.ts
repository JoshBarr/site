import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { finished, Spot } from "./forms";
import type { Monument } from "./types";

// The foremast of the Wahine, the ferry lost in the storm of April 1968, on
// its concrete planter in Frank Kitts Park.
//
// The planter's plan, the mast's foot and the yard are from the council's
// aerial photo of 2025, and how high it all stands from its lidar. The mast,
// its lookout and its stays are from a photo on Wikimedia Commons (2021).
//
// How far it rakes is read off that one photo, which isn't square to it, and
// how deep the planter is inside is a guess. The slats beside it are left out.
//
// x is east and z is south.

const CONCRETE = 0x5c5c5c;
const RIM = 0x686868;
const DECK = 0x7c7c7c;
const OCHRE = 0x7e7e7e;
const DARK = 0x4a4a4a;
const WIRE = 0x5a5a5a;

/** The planter's corners, and the top of its rim, m. */
const CORNERS: readonly (readonly [number, number])[] = [
  [-0.83, -5.5],
  [3, -4.1],
  [3.4, 0.27],
  [0.1, 2.77],
  [-3.6, 1.1],
  [-3.9, -1.06],
];

const TOP = 1.7;

/** The planter's outline drawn in by `inset` toward its middle, as a share. */
const outline = (y: number, inset: number): Vec[] =>
  CORNERS.map(([x, z]) => [x + (-0.3 - x) * inset, y, z + (-1.4 - z) * inset]);

function planter(s: Spot) {
  s.use(CONCRETE).loft([outline(-1.4, 0.02), outline(TOP - 0.34, 0.02)], {
    caps: false,
  });
  s.use(RIM).loft(
    [outline(TOP - 0.34, -0.03), outline(TOP - 0.1, -0.03), outline(TOP, 0.0)],
    { caps: false }
  );

  // Its underside, its top and the inside of the wall, a strip at a time.
  const strips = [
    [outline(TOP - 0.34, 0.02), outline(TOP - 0.34, -0.03), [0, 9, 0]],
    [outline(TOP, 0), outline(TOP, 0.12), [0, -9, 0]],
  ] as const;

  for (const [from, to, inside] of strips)
    from.forEach((p, i) => {
      const next = (i + 1) % from.length;
      s.b.quad(
        [...inside],
        s.at(p),
        s.at(from[next]),
        s.at(to[next]),
        s.at(to[i])
      );
    });

  const [high, low] = [outline(TOP, 0.12), outline(TOP - 0.55, 0.12)];

  high.forEach((p, i) => {
    const next = (i + 1) % high.length;
    const [x, y, z] = p;

    s.b.quad(
      s.at([x * 2 + 0.3, y, z * 2 + 1.4]),
      s.at(p),
      s.at(high[next]),
      s.at(low[next]),
      s.at(low[i])
    );
  });
  s.use(DECK);
  s.b.polygon(
    s.at([0, 0, 0]),
    low.map((p) => s.at(p))
  );
}

/** The mast's line: how far back it is, `y` over the site. */
const FOOT = TOP - 0.55;
const back = (y: number) => 0.45 - (y - FOOT) * 0.21;

/** The lookout's floor. */
const NEST = 7.9;

function mast(s: Spot) {
  const z = -0.5;

  const at = (y: number, wide: number, deep: number, sides = 12) =>
    Array.from({ length: sides }, (_, i): Vec => {
      const angle = (i / sides) * Math.PI * 2;

      return [back(y) + Math.cos(angle) * deep, y, z + Math.sin(angle) * wide];
    });

  s.use(OCHRE).loft([
    at(FOOT, 0.38, 0.6),
    at(NEST - 0.5, 0.27, 0.42),
    at(NEST - 0.12, 0.34, 0.5),
  ]);

  // The lookout, round, with a rail on five posts.
  const middle = back(NEST) + 0.05;

  const ring = (y: number, r: number, sides = 14): Vec[] =>
    Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2;

      return [middle + Math.cos(angle) * r * 1.1, y, z + Math.sin(angle) * r];
    });

  s.loft([ring(NEST - 0.22, 0.45), ring(NEST - 0.12, 0.66), ring(NEST, 0.66)]);
  s.use(DARK);

  for (const y of [NEST + 0.34, NEST + 0.66]) {
    const rail = ring(y, 0.66);
    rail.forEach((p, i) => s.bar(p, rail[(i + 1) % rail.length], 0.022, 4));
  }

  ring(NEST, 0.66, 7).forEach(([x, y, w]) =>
    s.bar([x, y, w], [x, y + 0.66, w], 0.02, 4)
  );

  // The topmast, its ladder, and the yard behind the lookout.
  const tip = 10.95;
  s.use(OCHRE);
  s.limb(
    [
      [back(NEST), NEST - 0.1, z, 0.13],
      [back(tip), tip, z, 0.075],
    ],
    { sides: 8, round: false }
  );
  s.ball([back(tip), tip + 0.06, z], [0.12, 0.09, 0.12], 8, 4);
  s.use(DARK);

  for (let y = NEST + 0.3; y < tip - 0.9; y += 0.3)
    s.bar(
      [back(y) + 0.13, y, z - 0.14],
      [back(y) + 0.13, y, z + 0.14],
      0.014,
      4
    );
  s.bar(
    [back(NEST) - 0.45, NEST + 0.5, z - 1.5],
    [back(NEST) - 0.45, NEST + 0.5, z + 1.5],
    0.04,
    6
  );
  s.bar(
    [back(NEST) - 0.45, NEST + 0.5, z],
    [back(NEST), NEST + 0.5, z],
    0.035,
    4
  );

  s.use(WIRE);

  for (const side of [-1, 1]) {
    s.bar([back(tip), tip - 0.1, z], [-2.6, FOOT, z + side * 1.1], 0.014, 4);
    s.bar(
      [back(NEST) - 0.45, NEST + 0.5, z + side * 1.4],
      [-2.2, FOOT, z + side * 1.4],
      0.012,
      4
    );
  }
}

export const wahineMast: Monument = {
  id: "wahineMast",
  name: "Wahine memorial mast",
  site: [1748985, 5427826, 3],
  clear: 4,
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b);
    planter(s);
    mast(s);

    return finished(b);
  },
};
