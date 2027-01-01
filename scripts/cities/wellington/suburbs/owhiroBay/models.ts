import {
  ModelBuilder,
  type Vec,
} from "../../../../../src/components/scene/models/builder";
import {
  type Plan,
  WATERFRONT_ORIGIN,
} from "../../../../../src/components/scene/port/wharfPlan";
import type { Monument } from "../../monuments/types";

// The old wooden boat on the field at Ōwhiro Bay School, there to be climbed
// on. Its outline is off the council's aerial photo of 2025, and how high its
// sides are off its shadow there. What's under its gunwale is a guess.

const WHITE = 0xc4c4c4;
const SIDE = 0xa8a8a8;
const DECK = 0x9a9a9a;
const SEAT = 0x7e7e7e;
const DARK = 0x3a3a3a;

const BOAT: Plan = [-1682.4, -5789.6];

/** Round the gunwale from the bow, in metres east and north of BOAT. */
const RAIL: Plan[] = [
  [-3.3, 2],
  [-2.9, 2.25],
  [-1.8, 2.45],
  [-0.95, 2.3],
  [0.25, 1.6],
  [1.45, 0.75],
  [2.4, 0],
  [3.35, -0.8],
  [2.45, -2.25],
  [1.2, -1.85],
  [0, -1.35],
  [-1.2, -0.75],
  [-2.3, -0.1],
  [-2.95, 0.7],
  [-3.3, 1.45],
];

const MIDDLE: Plan = [-0.1, 0.2];
const HIGH = 1;
const FLOOR = 0.5;

/** The same outline drawn in to `k` of its size, `y` up. */
const ring = (k: number, y: number): Vec[] =>
  RAIL.map(([e, n]) => [
    MIDDLE[0] + (e - MIDDLE[0]) * k,
    y,
    -(MIDDLE[1] + (n - MIDDLE[1]) * k),
  ]);

const boat: Monument = {
  id: "owhiroBaySchoolBoat",
  name: "the boat on Ōwhiro Bay School's field",
  site: [WATERFRONT_ORIGIN[0] + BOAT[0], WATERFRONT_ORIGIN[1] + BOAT[1], 19.05],
  create() {
    const b = new ModelBuilder();
    const inside: Vec = [MIDDLE[0], 0.4, -MIDDLE[1]];
    const over: Vec = [MIDDLE[0], 9, -MIDDLE[1]];
    const under: Vec = [MIDDLE[0], -9, -MIDDLE[1]];

    const keel = ring(0.62, -0.05);
    const bilge = ring(0.84, 0.35);
    const rail = ring(1, HIGH);
    const lip = ring(0.92, HIGH);
    const floor = ring(0.85, FLOOR);

    RAIL.forEach((_, i) => {
      const j = (i + 1) % RAIL.length;
      b.use(DARK).quad(inside, keel[i], keel[j], bilge[j], bilge[i]);
      b.use(SIDE).quad(inside, bilge[i], bilge[j], rail[j], rail[i]);
      b.use(WHITE).quad(under, rail[i], rail[j], lip[j], lip[i]);

      // The sides seen from on board, which face in.
      const out: Vec = [rail[i][0] * 3, 0.7, rail[i][2] * 3];
      b.use(SIDE).quad(out, lip[i], lip[j], floor[j], floor[i]);
      b.use(DECK).triangle(
        under,
        [inside[0], FLOOR, inside[2]],
        floor[i],
        floor[j]
      );
    });

    // The deck over the bow, the beam behind it and the box for the wheel.
    const bow = [0, 1, 2, 3, 4, 10, 11, 12, 13, 14].map((i): Vec => {
      const [x, , z] = ring(0.93, 0)[i];

      return [x, 0.86, z];
    });

    b.use(WHITE).polygon(under, bow);
    b.use(SEAT).quad(over, bow[4], bow[5], floor[10], floor[4]);
    b.use(WHITE).cylinder([0.35, 1.18, -1.75], [-1.15, 1.18, 0.65], 0.09);
    b.use(DARK).cylinder([1.6, 1, 0.35], [1.6, 1.08, 0.35], 0.32);
    b.use(SEAT).cylinder([1.6, FLOOR, 0.35], [1.6, 1, 0.35], 0.06);
    b.use(WHITE).box([0.2, FLOOR, -0.55], [0.95, 1.05, 0.15]);

    return { solid: b.build() };
  },
};

export const owhiroBayModels: Monument[] = [boat];
