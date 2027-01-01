import { beside, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  close,
  ground,
  hedge,
  plans,
  scattered,
  shrub,
} from "./parliamentParts";

// The forecourt of Wellington Cathedral of St Paul: brick from Hill Street to
// the steps, the steps themselves, and the gardens either side with their clipped
// hedges (the one on Molesworth Street is the Ron Jarden Memorial Garden).
//
// Where it all is is OpenStreetMap's, checked against the council's aerial photo
// of 2025; the steps, the low brick walls and the planting are off a photo on
// Wikimedia Commons ("Wellington Cathedral of St Paul"); levels are the lidar's.
// The cathedral's own model (../civic/cathedral.ts) has the landing and its six
// steps, a little steeper than they are, so the rest here carry on from those at
// the same pace and the foot is 0.9 m further south than it should be. The
// terrain's grid is too coarse for the forecourt's east side: its bank starts
// inside the edge, so the bricks stop 1.4 m short of the hedge there.
//
// Guessed: the glazed porch by the north door, which is only seen from above
// (lidar has it 2.4 m high), and the railing's make.

const BRICK = 0x5e5e5e;
const CAP = 0x686868;

/** Where the cathedral's own steps stop. */
const HEAD = plans([-145.3, 995.38], [-136.2, 994.95]);
const FOOT = plans([-145.47, 991.95], [-136.3, 991.5]);
const LOW = 15.24;
const HIGH = 16.35;

const steps: Monument = {
  id: "cathedralSteps",
  name: "The cathedral's steps",
  site: Shore.site([-140, 990]),
  create() {
    const s = new Shore([-140, 990]);
    s.steps(
      [FOOT[0], FOOT[1]],
      [HEAD[0], HEAD[1]],
      [LOW, HIGH],
      8,
      { foot: 14.9, nose: 0x747474 },
      BRICK
    );

    // Brick walls that go down with them, out past the ends of the landing.
    for (const [side, top] of [
      [plans([-145.8, 991.2], [-145.55, 995.3], [-146.35, 997.5]), 17.15],
      [plans([-135.95, 990.8], [-135.9, 995], [-133.6, 997]), 17.15],
    ] as const) {
      const line = close(side, 1.2);

      const h = (i: number) => {
        const t = Math.min(Math.max((line[i][1] - 991.5) / 5.8, 0), 1);

        return LOW + (top - LOW) * t;
      };

      s.use(BRICK).bar(line, [-0.2, 0.2], [14.6, h], [0, 0.4]);
      s.use(CAP).bar(line, [-0.24, 0.24], [h, h], [0.4, 0.47]);
    }

    // The low ones at the street, and beside the lawn.
    for (const path of [
      plans([-148.2, 981.9], [-146.3, 981.8], [-146.2, 983.6]),
      plans([-133.3, 980.9], [-135.1, 981], [-135.2, 983]),
      plans([-135.3, 984], [-135.7, 990.8]),
    ]) {
      const line = close(path, 1.5);
      const h = (i: number) => ground(line[i]);
      s.use(BRICK).bar(line, [-0.15, 0.15], [h, h], [-0.4, 0.42]);
      s.use(CAP).bar(line, [-0.19, 0.19], [h, h], [0.42, 0.49]);
    }

    return s.build();
  },
};

const HEDGES = [
  plans([-134.2, 981.5], [-120.9, 980.9], [-119.4, 981.2], [-118.4, 982.2]),
  plans([-118.2, 982.8], [-117.4, 999]),
  plans([-134.6, 984], [-134.2, 993.4]),
  plans([-131.4, 999.4], [-118.2, 998.8]),
  plans([-156.4, 983.2], [-147.2, 982.6]),
  plans([-146.5, 983.4], [-146, 995]),
];

const gardens: Monument = {
  id: "cathedralGardens",
  name: "The cathedral's gardens",
  site: Shore.site([-136, 995]),
  create() {
    const s = new Shore([-136, 995]);

    for (const [i, path] of HEDGES.entries()) {
      hedge(s, path, i === 2 || i === 5 ? 0.7 : 1, 0.95, 531 + i);

      if (i % 4 > 1) continue;
      // A kerb along the back of the footpath.
      const line = close(beside(path, i === 4 ? 0.62 : -0.62), 2);
      const h = (k: number) => ground(line[k]);
      s.use(0x7c7c7c).bar(line, [-0.1, 0.1], [h, h], [-0.3, 0.16]);
    }

    const any = chance(541);

    // Round bushes in the bed, smaller ones in front.
    for (const p of scattered(
      plans([-133.4, 995], [-118.6, 994.6], [-118.3, 998], [-133.4, 998.4]),
      1.7,
      any
    ))
      shrub(s, p, p[1] < 995.8 ? 0.6 : 0.9 + 0.5 * any(), any, 0x4e4e4e);

    for (const p of scattered(
      plans(
        [-159.2, 984],
        [-157.2, 984],
        [-156.2, 996.8],
        [-147.2, 996],
        [-147.4, 1000.4],
        [-158.3, 1001]
      ),
      1.9,
      any
    ))
      shrub(s, p, 0.8 + 0.8 * any(), any, 0x444444);

    return s.build();
  },
};

const northDoor: Monument = {
  id: "cathedralNorthDoor",
  name: "The cathedral's side paths",
  site: Shore.site([-124, 1008]),
  create() {
    const s = new Shore([-124, 1008]);

    const rail = close(
      plans([-131.6, 1003.7], [-123.7, 1003.4], [-117.1, 1003.2]),
      2
    );

    s.use(0x484848).railing(rail, (i) => ground(rail[i]), {
      gap: 2.5,
      tall: 0.95,
      rails: [0.5, 0.95],
      thick: 0.045,
    });

    // The porch: four posts and a glazed roof.
    const ring = plans(
      [-126.9, 1010.9],
      [-122.4, 1010.7],
      [-122.2, 1014.5],
      [-126.7, 1014.7]
    );

    const top = 18.3;
    s.use(0x707070);

    for (const p of ring) s.beam(s.at(p, ground(p), -0.2), s.at(p, top), 0.14);
    const loop = [...ring, ring[0]];
    s.bar(loop, [-0.08, 0.08], [top, top], [-0.2, 0.02]);
    s.deck(ring, top, { up: 0.03 }, 0x828282).soffit(ring, top, 0.02);
    s.use(0x666666);

    for (let i = 1; i < 5; i++) {
      const at = (e: number, n: number) => s.at([e, n], top, 0.05);
      s.beam(
        at(-126.9 + i * 0.9, 1010.9 - i * 0.04),
        at(-126.7 + i * 0.9, 1014.7 - i * 0.04),
        0.07
      );
    }

    return s.build();
  },
};

export const cathedralForecourt: Monument[] = [steps, gardens, northDoor];
