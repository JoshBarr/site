import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  cleared,
  concreteBlock,
  drum,
  linkway,
  oblong,
  ROOF,
  yard,
} from "./highSchoolParts";
import { around, bar, patch } from "./officeFronts";
import type { Civic } from "./types";

// E block, for food and fabrics, as Wellington High School's own map of the
// campus has it: one of the low concrete blocks along Taranaki Street, two
// storeys to the north and one to the south, under a green roof with a lantern
// that lost its point. With it go the covered way that joins it to the arts
// centre and the science block, the stair drum there, and the small plant
// house by the footpath.
//
// Set out off the council's textured model of 2022, and the street's end of it
// off Alixun's photos of April 2025 on Panoramax.
//
// Guessed: how the windows go on the west and south, which trees hide.

const SITE = [1748553, 5426316.2, 28.7] as const;

const frame = yard(SITE);
const { at, block, deck, level, side } = frame;

function build(b: ModelBuilder) {
  concreteBlock(b, frame, {
    middle: [-34.95, -14.9],
    half: 9.75,
    eaves: 33.2,
    foot: 25.3,
    recess: 1.2,
    columns: [-8.2, 0, 8.2],
    storeys: [
      [30, 31.75],
      [27.3, 29.35],
    ],
    beams: [[29.3, 29.95]],
    finned: false,
    fascia: 31.7,
    base: 27,
    heads: 30.15,
    lantern: { half: 3.65, low: 36.85, high: 38.95 },
    seed: 3100,
  });

  // On the lantern: a louvre to the street, and two hoods over fans.
  const top = level(33.2) + 5.75;
  const wall = side(b, [-31.3, -18.55], [-38.6, -18.55]);
  b.use(0x4a4a4a);
  patch(wall, around(3.65, 0.75), [top - 1.75, top - 0.4], 0.04);
  b.use(0xb0b0b0);
  block(b, around(-37.2, 0.6), around(-15.2, 0.55), [top, top + 0.7]);
  block(b, around(-37.1, 0.35), around(-14, 0.35), [top, top + 0.5]);

  linkway(b, frame, {
    u: [-47.3, -45.1],
    v: [-15, 0.8],
    floor: 28.8,
    roof: 31.6,
    sides: [0, 2, 3],
    cover: 0x4c4c4c,
  });
  linkway(b, frame, {
    u: [-58.7, -47.3],
    v: [-12.05, -9.75],
    floor: 28.8,
    roof: 31.62,
    sides: [1, 3],
    cover: 0x4c4c4c,
  });
  drum(b, frame, {
    from: [-48.75, -12.05],
    way: [0, -1],
    long: 5.6,
    wide: 3.15,
    tops: [35, 31.6],
    foot: 28.4,
  });

  plantHouse(b);
}

/** Bare concrete blocks under a steep little roof with its top cut off. */
function plantHouse(b: ModelBuilder) {
  const [eaves, top] = [level(31.7), level(32.95)];
  const low = level(25.4) - 1;
  const inside: Vec = at(-40.9, -26, eaves - 9);
  const outer = oblong([-43, -38.75], [-27.3, -24.85]);
  const inner = oblong([-42.2, -39.55], [-26.6, -25.4]);

  outer.forEach(([p, q], k) => {
    const wall = side(b, p, q);
    b.use(0x868686);
    patch(wall, [0.1, wall.length - 0.1], [low, eaves], -0.12);
    b.use(0x727272);

    for (let y = eaves - 0.4; y > low; y -= 0.6)
      patch(wall, [0.1, wall.length - 0.1], [y, y + 0.03], -0.11);

    b.use(0x929292);
    bar(wall, [0, wall.length], [eaves - 0.24, eaves], 0, -0.14);
    b.use(ROOF);
    b.quad(
      inside,
      at(...p, eaves),
      at(...q, eaves),
      at(...inner[k][1], top),
      at(...inner[k][0], top)
    );
  });

  deck(b, [-42.2, -39.55], [-26.6, -25.4], top);
}

export const highSchoolWest: Civic = {
  id: "high-school-west",
  name: "Wellington High School, Food and Fabrics Block",
  osm: 221801362,
  site: [...SITE],
  instead: "building",
  joined: true,
  gone: [
    cleared(frame, [-46.4, -23.8], [-28.4, -3.8]),
    cleared(frame, [-51, -42.6], [-19, 2]),
    cleared(frame, [-59.4, -46], [-13.4, -8.4]),
  ],
  create: () => {
    const b = new ModelBuilder();
    build(b);

    return { solid: b.build() };
  },
};
