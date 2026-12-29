import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { patch, walls } from "./interislander";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Meridian building at Kumutoto (Studio Pacific, 2007), an early green
// office: a white-framed box of glass and louvres out over the water, joined
// by a link of balconies to a smaller block behind a screen of rough timbers.
//
// The council's 2022 model has the walls, the parapets and the glass rooms
// under tilted roofs on top. The city's own bake has the glass, read off that
// model's photos (WCC and AAM, 2022). The white frames, the louvres, the box
// that stands out over the harbour, the link and the props were measured off
// the same photos, and the timbers' look is from a photo on Wikimedia Commons
// taken across Customhouse Quay. Each timber's length and how far it stands
// out are made up, to match how uneven they look.

const WHITE = 0xc2c2c2;
const LOUVRE = 0xb4b4b4;
const DARK = 0x444444;
const BRICK = 0x585858;
const RAIL = 0x9c9c9c;

/** The middles of the timbers' greys: wet, weathered and pale. */
const TIMBERS = [0x5e5e5e, 0x6e6e6e, 0x808080];

const DOWN = -1.2;
const FOOT = 5.25;
const HEAD = 13.41;

/** The bigger block, round from its south-west corner. */
const MAIN: Place[] = [
  [-14.7, 17.52],
  [10.65, 29.13],
  [27.76, -16.12],
  [5.38, -26.47],
];

/** The front of the smaller one, round from the link. */
const SCREEN: Place[] = [
  [-11.6, 0.29],
  [-12.47, -3.15],
  [-15.02, -7.37],
  [-18.06, -9.99],
  [-22, -11.78],
  [-22.59, -11.29],
  [-31.15, 7.46],
  [-31.53, 8.46],
];

/** The same each time, and different for each: 0 to 1. */
const roll = (seed: number) => {
  const wave = Math.sin(seed * 12.9898) * 43758.5453;

  return wave - Math.floor(wave);
};

/** Top, foot and sides of a white frame round a wall's glass. */
function frame(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  { top = 0.8, foot = 0.95, side = 0.7 } = {}
) {
  wall.b.use(WHITE);
  wall.block([l, r], [high - top, high], v, 0);
  wall.block([l, r], [low, low + foot], v, 0);
  wall.block([l, l + side], [low + foot, high - top], v, 0, "upright");
  wall.block([r - side, r], [low + foot, high - top], v, 0, "upright");
}

function main(b: ModelBuilder) {
  const [quay, harbour, north] = walls(b, MAIN);
  const west = new Elevation(b, [4.57, -25.26], [-6.82, -0.3]);

  // Its white skin turns the corners a little prouder than the glass below.
  b.use(WHITE);
  quay.block([0, quay.length], [FOOT - 0.05, FOOT + 0.2], 0.16);
  quay.block([0, quay.length], [HEAD - 0.14, HEAD + 0.02], 0.12);

  frame(harbour, [0, harbour.length], [FOOT, HEAD], 0.3);
  frame(west, [0, west.length], [FOOT, 13.9], 0.3, { top: 0.72, side: 0.45 });
  frame(north, [0, north.length], [FOOT, HEAD], 0.55, {
    top: 0.6,
    foot: 0.7,
    side: 0.22,
  });

  // Louvres across the whole of the north end.
  b.use(DARK, 0x141414);
  patch(north, [0.2, north.length - 0.2], [FOOT + 0.7, HEAD - 0.6], 0.04);
  b.use(LOUVRE);

  const blades = 22;

  for (let i = 0; i < blades; i++) {
    const y = FOOT + 0.88 + (i * (HEAD - FOOT - 1.6)) / blades;

    north.moulding(
      [0.22, north.length - 0.22],
      [
        [0.2, y + 0.1],
        [0.5, y],
        [0.5, y + 0.05],
        [0.2, y + 0.16],
      ],
      false
    );
  }

  b.use(WHITE);

  for (let u = 3.08; u < north.length - 1; u += 3.08)
    north.block([u - 0.04, u + 0.04], [FOOT + 0.7, HEAD - 0.6], 0.52, 0.3);

  // The room that stands out over the harbour, in a frame of its own.
  const box = new Elevation(b, [13.04, 25.04], [17.99, 14.24]);

  frame(box, [0, box.length], [6.2, 12.33], 0.22, {
    top: 0.72,
    foot: 0.72,
    side: 0.9,
  });

  // Floors between the panes.
  b.use(DARK);
  patch(harbour, [16.2, harbour.length - 3], [9.05, 9.5], 0.05);
  patch(west, [0.45, west.length - 0.45], [10, 10.45], 0.05);
}

/** Balconies one over another, between the two blocks. */
function link(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-6.82, -0.3], [-11.6, 0.29]);
  const { length } = wall;

  // The glass doors onto each of them: the bake has no wall here to hang any on.
  for (const y of [
    [0.45, 3.5],
    [4.15, 6.95],
    [7.6, 10.4],
    [11.05, 13.1],
  ] satisfies Span[]) {
    const hole = { u: [0.3, length - 0.3] satisfies Span, y };

    wall.glaze(glass, hole, { across: 1.05, lit: 0.7 });
    b.use(WHITE);
    wall.row(hole.u, y, 0.13, (length - 0.68) / 4, 0.08);
  }

  for (const y of [0.4, 4.1, 7.55, 11]) {
    b.use(WHITE);
    wall.block([0, length], [y - 0.36, y], 0.7);
    b.use(RAIL);
    wall.block([0.1, length - 0.1], [y + 0.14, y + 1.1], 0.62, 0.56);
    b.use(DARK);

    for (let k = 0; k < 5; k++)
      patch(
        wall,
        [0.2, length - 0.2],
        [y + 0.24 + k * 0.17, y + 0.3 + k * 0.17],
        0.625
      );

    b.use(WHITE);

    for (const u of [0.1, length / 2 - 0.05, length - 0.2])
      wall.block([u, u + 0.1], [y, y + 1.14], 0.66, 0.54);
  }

  b.use(WHITE);
  wall.block([0, length], [13.2, 13.92], 0.72);

  // Two white props lean from the ground to the corner of the timber block.
  for (const off of [0, 0.75])
    b.cylinder(
      [-15.2 + off * 0.8, -0.2, -9.6 + off * 0.5],
      [-10.9 + off * 0.5, 10.6, -0.95],
      0.11
    );
}

/** The timber screen: short planks on edge, in stacks, no two alike. */
function screen(b: ModelBuilder) {
  let stack = 0;

  SCREEN.slice(1).forEach((end, i) => {
    const wall = new Elevation(b, SCREEN[i], end);
    const { length } = wall;
    const front = length > 15;

    // Dark walls behind it, round the glass of the three floors.
    b.use(DARK);

    for (const y of front
      ? [
          [DOWN, 3.9],
          [6.1, 7.3],
          [10.1, 11.1],
          [13.4, 15],
        ]
      : [[DOWN, 15]])
      patch(wall, [0, length], [y[0], y[1]], 0.04);

    const stacks = Math.max(1, Math.round(length / 2.05));

    for (let k = 0; k < stacks; k++, stack++) {
      const [l, r] = [(length * k) / stacks, (length * (k + 1)) / stacks];
      const shift = roll(stack * 3 + 1) * 0.3;
      const lean = roll(stack * 7 + 2) * 0.16;

      for (let row = 0; row < 18; row++) {
        const seed = stack * 31 + row * 5;
        const y = 0.75 + shift + row * 0.785 + (roll(seed) - 0.5) * 0.12;
        const tall = 0.32 + roll(seed + 1) * 0.16;
        const out = 0.3 + lean + roll(seed + 2) * 0.24;

        if (y + tall > 15.05) continue;

        b.use(TIMBERS[Math.floor(roll(seed + 3) * 2.999)]);
        wall.block(
          [l + 0.03, r - 0.03 + roll(seed + 4) * 0.14],
          [y, y + tall],
          out,
          out - 0.2
        );
      }

      b.use(DARK);
      wall.block([l, l + 0.07], [0.4, 14.8], 0.28, 0.12, "upright");
    }
  });

  // Dark brick closes the end by the old wharf gates.
  const end = new Elevation(b, [-30.57, 9.61], [-16.54, 15.77]);

  b.use(BRICK);
  patch(end, [0, end.length], [DOWN, 15], 0.04);
  end.block([0, end.length], [14.8, 15.02], 0.1, -0.2);
  b.use(DARK);

  for (const y of [3.9, 7.3, 11.1])
    patch(end, [0, end.length], [y, y + 0.05], 0.045);
}

export const meridianBuilding: Civic = {
  id: "meridianBuilding",
  name: "Meridian Building",
  osm: 250856273,
  site: [1748976.6, 5428282.5, 1.8],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    main(b);
    link(b, glass);
    screen(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
