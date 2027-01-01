import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { edging, ground, inside, round, places } from "./stationParts";

// The pouwhenua on Thorndon Quay, given in 1996 in memory of those of
// Wellington's iwi who were in the Māori Battalion: one weathered post on a
// patch of lawn, with brick round that and low planting on two sides.
//
// Where it is and the shapes of the beds are off the council's aerial photo of
// 2025, and the post from the two photos of it on Wikimedia Commons. Its height
// is guessed from how thick it looks beside its plaque, at about 6.3 m. Its carving isn't ours to copy, so
// where it's carved there are only plain bands.

const POST: Plan = [189.05, 1010.75];

const LAWN = places(
  [185.55, 1011.2],
  [188.25, 1014.1],
  [189.8, 1013.6],
  [190.5, 1012.2],
  [190.55, 1010.7],
  [189.8, 1009.5],
  [188.3, 1009.1],
  [187, 1009.6]
);

const BEDS: Plan[][] = [
  places(
    [190.4, 1014.5],
    [193.7, 1012],
    [191.8, 1009.6],
    [191, 1009.6],
    [191.6, 1011.3],
    [190.7, 1013.5]
  ),
  places(
    [186.6, 1008.3],
    [189.3, 1006.1],
    [191, 1008.6],
    [190.2, 1009],
    [188.5, 1008.1]
  ),
];

const BLADES = 9;

/** A plant with long leaves that arch over, each seen from both sides. */
function clump(s: Shore, p: Plan, any: () => number) {
  const h = ground(p);

  for (let i = 0; i < BLADES; i++) {
    const turn = ((i + any()) / BLADES) * Math.PI * 2;
    const [x, y] = [Math.cos(turn), Math.sin(turn)];
    const long = 0.75 + any() * 0.45;

    const at = (out: number, side: number, up: number) =>
      s.at([p[0] + x * out - y * side, p[1] + y * out + x * side], h, up);

    const foot = [at(0.02, -0.03, -0.1), at(0.02, 0.03, -0.1)];
    const bend = [at(0.17 * long, -0.04, 0.34), at(0.17 * long, 0.04, 0.34)];
    const tip = at(0.55 * long, 0, (0.35 + any() * 0.35) * long);
    s.use((0x3a + Math.floor(any() * 0x14)) * 0x10101);

    for (const behind of [at(-3, 0, -3), at(3, 0, 5)]) {
      s.b.quad(behind, foot[0], foot[1], bend[1], bend[0]);
      s.b.triangle(behind, bend[0], bend[1], tip);
    }
  }
}

export const pouwhenua: Monument = {
  id: "thorndonPouwhenua",
  name: "the pouwhenua on Thorndon Quay",
  site: Shore.site(POST),
  create() {
    const s = new Shore(POST);
    const h = ground(POST);

    const ring = (r: number, up: number): Vec[] =>
      round(POST, r, 10).map((q) => s.at(q, h, up));

    // Up the post: [height, radius], in and out where it's carved.
    s.use(0x767676).b.loft(
      [
        [-0.3, 0.23],
        [1.3, 0.22],
        [1.35, 0.26],
        [2.1, 0.28],
        [2.75, 0.25],
        [2.8, 0.21],
        [4.45, 0.2],
      ].map(([up, r]) => ring(r, up))
    );
    s.use(0x6a6a6a);

    for (const [foot, top, r] of [
      [4.45, 4.8, 0.23],
      [4.85, 5.2, 0.22],
      [5.25, 5.55, 0.2],
      [5.62, 6.05, 0.17],
    ])
      s.b.loft([
        ring(r * 0.8, foot),
        ring(r, foot + 0.06),
        ring(r, top - 0.06),
        ring(r * 0.8, top + 0.02),
      ]);

    s.b.loft([ring(0.13, 6.05), ring(0.02, 6.35)]);

    edging(s.use(0x868686), [...LAWN, LAWN[0]], {
      wide: [-0.08, 0.08],
      tall: 0.05,
    });

    const any = chance(1996);

    for (const bed of BEDS) {
      edging(s.use(0x868686), [...bed, bed[0]], {
        wide: [-0.06, 0.06],
        tall: 0.08,
      });

      for (let x = 185; x < 195; x += 0.55)
        for (let y = 1005.5; y < 1016; y += 0.55) {
          const p: Plan = [x + any() * 0.3, y + any() * 0.3];

          if (inside(bed, p)) clump(s, p, any);
        }
    }

    return s.build();
  },
};

export const pipiteaQuay: Monument[] = [pouwhenua];
