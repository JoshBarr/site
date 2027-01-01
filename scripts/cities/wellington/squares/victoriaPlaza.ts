import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { bin, drawn, kerb, planting, postLamp } from "./cubaParts";
import GROUND from "./cubaGround.json";

// The long plaza on Victoria Street's east side, between the Ghuznee Street end
// and Vivian Street, made when the street was widened in 2015: two rows of trees
// in honed pavers, with planting and seat walls between it and the footpath.
//
// The paving, trees, planting and lamps were traced off the council's aerial
// photo of 2025, and the levels are its lidar's. The seat walls, the timber let
// into them, and the steps with their rail are from Studio Pacific's photos,
// which show the south half. Guessed: where each wall starts and ends, since the
// trees cover them, and the one wall in the north half.

const ground = drawn(GROUND.victoriaPlaza);

const CONCRETE = 0x6a6a6a;
const TIMBER = 0xa2a2a2;

/** The lamps lean in over the plaza. */
const IN: Plan = [0.9, -0.5];

/** A seat wall going south, the plaza on its left, with timber along some. */
function seatWall(s: Shore, from: Plan, to: Plan, slats: [number, number]) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const count = Math.ceil(long / 3);

  // Level in lengths, each a little over the one before as the street climbs.
  const length = (i: number) => {
    const [p, q] = [i, i + 1].map((k) => between(from, to, k / count));
    const [a, b] = [ground(p), ground(q)];

    return { p, q, foot: Math.min(a, b), h: Math.max(a, b) };
  };

  for (let i = 0; i < count; i++) {
    const { p, q, foot, h } = length(i);
    s.use(CONCRETE).bar([p, q], [0, 0.6], [foot, h], [-0.3, 0.46]);
  }

  s.use(TIMBER);

  for (let d = slats[0]; d < slats[1]; d += 0.16) {
    const { h } = length(Math.min(Math.floor((d / long) * count), count - 1));
    const rest: [Plan, Plan] = [between(from, to, d / long), to];
    const [[a], [b]] = [beside(rest, -0.03), beside(rest, 0.63)];
    s.beam(s.at(a, h, 0.5), s.at(b, h, 0.5), 0.12, 0.07);
    s.beam(s.at(a, h, 0.5), s.at(a, h, 0.32), 0.05, 0.12);
  }
}

const BED: Plan[] = [
  [-508.6, -858.4],
  [-506.9, -859.1],
  [-510.4, -865.9],
  [-511.9, -865.2],
];

const LONG_BED: Plan[] = [
  [-515.9, -873.9],
  [-514.3, -874.6],
  [-519.2, -883.8],
  [-523, -890.8],
  [-525.6, -890.2],
];

const NORTH: Plan = [-503, -856];

const north: Monument = {
  id: "victoriaPlazaNorth",
  name: "Victoria Street's plaza, north",
  site: Shore.site(NORTH),
  create() {
    const s = new Shore(NORTH);
    s.use(CONCRETE);
    kerb(s, [...BED, BED[0]], ground, { tall: 0.1 });
    kerb(s, LONG_BED.slice(0, 2), ground, { tall: 0.1 });

    for (const [i, bed] of [BED, LONG_BED].entries())
      planting(s, bed, ground, {
        gap: 0.62,
        tall: 0.6,
        seed: 3 + i,
        bushes: 0.15,
      });

    seatWall(s, [-514.3, -874.7], [-518.9, -883.4], [2.2, 5.6]);
    postLamp(s, [-498.6, -850.4], ground([-498.6, -850.4]), IN, 6.5);
    postLamp(s, [-508, -871.3], ground([-508, -871.3]), IN, 6.5);
    bin(s, [-506.9, -856.6], ground, [0.86, -0.5]);

    return s.build();
  },
};

/** The step up to the footpath, and the landing over it. */
const STAIR: [ring: Plan[], up: number, tone: number][] = [
  [
    [
      [-531.1, -906.1],
      [-529.2, -902.1],
      [-530.2, -901.7],
      [-532.1, -905.7],
    ],
    0.14,
    CONCRETE,
  ],
  [
    [
      [-532.1, -905.7],
      [-530.2, -901.7],
      [-532.5, -901.9],
      [-533.9, -905.1],
    ],
    0.12,
    TIMBER,
  ],
];

const SOUTH: Plan = [-528, -902];

const south: Monument = {
  id: "victoriaPlazaSouth",
  name: "Victoria Street's plaza, south",
  site: Shore.site(SOUTH),
  create() {
    const s = new Shore(SOUTH);

    planting(
      s,
      [
        [-526.9, -891.6],
        [-525.6, -892.5],
        [-529.9, -902.2],
        [-532.6, -902.2],
      ],
      ground,
      { gap: 0.62, tall: 0.65, seed: 7, bushes: 0.2 }
    );
    planting(
      s,
      [
        [-535, -906.4],
        [-532.2, -907.2],
        [-536.6, -917.8],
        [-540.8, -922.4],
        [-542.3, -920.4],
      ],
      ground,
      { gap: 0.68, tall: 0.75, seed: 9, bushes: 0.35 }
    );

    seatWall(s, [-525, -892.3], [-529, -901.6], [1.6, 4.9]);
    seatWall(s, [-531.4, -906.6], [-535.9, -917.4], [5.2, 9.2]);

    // Up to the footpath: a wide concrete step, then a timber landing, with a
    // rail on the end of the wall beside them.
    for (const [ring, up, tone] of STAIR) {
      const foot = Math.min(...ring.map(ground)) - 0.3;
      const top = Math.max(...ring.map(ground));
      s.deck(ring, top, { foot, up, side: 0x8a8a8a }, tone);
    }

    const [a, b]: Plan[] = [
      [-531.9, -906.8],
      [-533, -906.3],
    ];

    const top = ground(a);
    s.use(0x343434);

    for (const p of [a, b]) s.beam(s.at(p, top, 0.3), s.at(p, top, 1.3), 0.05);

    s.beam(s.at(a, top, 1.3), s.at(b, top, 1.3), 0.06);
    postLamp(s, [-516.6, -889.3], ground([-516.6, -889.3]), IN, 6.5);
    postLamp(s, [-529.9, -918.4], ground([-529.9, -918.4]), IN, 6.5);

    return s.build();
  },
};

export const victoriaPlaza: Monument[] = [north, south];
