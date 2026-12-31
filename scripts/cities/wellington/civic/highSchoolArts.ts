import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { cleared, concreteBlock, yard } from "./highSchoolParts";
import { around, patch } from "./officeFronts";
import type { Civic } from "./types";

// The arts centre of Wellington High School, on the corner where Taranaki
// Street meets Wallace Street: one storey under a wide green roof, with a deep
// concrete edge all round and a lantern that lets the light in from the south
// and the east.
//
// Set out off the council's textured model of 2022, and Ballofstring's photo of
// 2017 on Wikimedia Commons, taken from the bank behind it.
//
// Guessed: the windows to the street, behind trees.

const SITE = [1748543, 5426286, 28.7] as const;

const frame = yard(SITE);
const { level, side } = frame;

const MIDDLE = [-72.5, -10.8] as const;

function build(b: ModelBuilder) {
  concreteBlock(b, frame, {
    middle: MIDDLE,
    half: 13.85,
    eaves: 32.95,
    foot: 28.4,
    recess: 1.2,
    columns: [-12.3, -4.25, 4.25, 12.3],
    storeys: [[29.5, 31.95]],
    beams: [],
    finned: false,
    fascia: 31.9,
    base: 29.2,
    heads: 31.92,
    lantern: { half: 4.6, low: 38.3, high: 41.05 },
    seed: 4100,
  });

  // The lantern's windows: three rows of seven, in pale frames.
  const eaves = level(32.95);
  const [low, high] = [eaves + 5.75, eaves + 7.85];
  const [u, v] = MIDDLE;

  for (const wall of [
    side(b, [u - 4.6, v - 4.6], [u - 4.6, v + 4.6]),
    side(b, [u - 4.6, v + 4.6], [u + 4.6, v + 4.6]),
  ]) {
    b.use(0x343434, 0x242424);
    patch(wall, [0.35, 8.85], [low, high], 0.04);
    b.use(0x969696);

    for (let i = 0; i <= 7; i++)
      patch(wall, around(0.35 + (i * 8.5) / 7, 0.07), [low, high], 0.06);

    for (let i = 0; i <= 3; i++)
      patch(
        wall,
        [0.28, 8.92],
        around(low + ((high - low) * i) / 3, 0.06),
        0.07
      );
  }
}

export const highSchoolArts: Civic = {
  id: "high-school-arts",
  name: "Wellington High School, Arts Centre",
  osm: 221801383,
  site: [...SITE],
  instead: "building",
  joined: true,
  gone: [cleared(frame, [-87.8, -57.2], [-26, 3.6])],
  create: () => {
    const b = new ModelBuilder();
    build(b);

    return { solid: b.build() };
  },
};
