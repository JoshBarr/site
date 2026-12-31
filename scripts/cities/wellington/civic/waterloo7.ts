import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sheet } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import { clad, panes, proud, RAIL, rooms } from "./officeGlass";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// 7 Waterloo Quay: a slab of offices on a long podium, from the 1970s, given
// new fronts between 2019 and 2023. The council's block has the shape of it
// but was surveyed with the scaffolding up.
//
// Its fronts are as they stand in Alixun's street photos of 2025, from the
// south: white ledges on brackets over every row of windows, and dark bands
// edged in white round the podium. The heights of the floors, and how far
// apart the columns are, come from the council's photos of 2022, where the
// frame shows through the works.
//
// Nobody's photo shows the back, by the car park, since: it's taken to be the
// same as the front, with plainer brackets. The columns there, which of the
// podium's bays are blank, the shops at the street, and what's lit, are
// guesses.

const FOOT = -1.8;
const CANOPY = 2.8;
const DECK = 27.1;
const TOP = 57.3;

/** The tower's ledges: the highest, how many, and how far apart. */
const LEDGE = 56.25;
const LEDGES = 8;
const STOREY = 3.55;
const REACH = 1.05;

/** The podium's dark bands, from the top one down. */
const BANDS: readonly Span[] = [
  [24.6, 27.1],
  [19.6, 22.3],
  [14.6, 17.4],
  [9.6, 12.4],
];

const WHITE = 0xaeaeae;
const SHADED = 0x828282;
const DARK = 0x464646;
const PANEL = 0x424242;
const DEEP = 0x3a3a3a;

/** One long side of the tower, its windows under ledges on brackets. */
function tower(
  wall: Elevation,
  glass: PaneBuilder,
  posts: readonly number[],
  {
    seed,
    blank = [0, 0],
    deep = true,
  }: { seed: number; blank?: Span; deep?: boolean }
) {
  const { b, length } = wall;

  for (let i = 0; i < LEDGES; i++) {
    const y = LEDGE - STOREY * i;
    const low = Math.max(y - STOREY, DECK);

    rooms(wall, [0, length], [low, y], { seed: seed + i, wide: 4.9 });

    if (blank[1]) {
      b.use(PANEL);
      patch(wall, blank, [low, y], 0.07);
    }

    b.use(SHADED);
    patch(wall, [0, length], [y - 1, y - 0.12], 0.09);
    b.use(WHITE);
    wall.moulding(
      [-0.1, length + 0.1],
      [
        [0, y - 0.14],
        [REACH, y - 0.14],
        [REACH, y],
        [0, y],
      ]
    );

    const brackets = Math.round(length / 1.63);

    for (let k = 0; k <= brackets; k++) {
      const u = (length * k) / brackets;

      if (deep)
        wall.block(
          [u - 0.06, u + 0.06],
          [y - 0.78, y - 0.13],
          REACH - 0.1,
          0.09,
          "upright"
        );
      else patch(wall, [u - 0.06, u + 0.06], [y - 0.78, y - 0.13], REACH - 0.1);
    }
  }

  panes(wall, glass, [0, length], [DECK, LEDGE], {
    pane: 2.42,
    rise: STOREY,
    v: 0.05,
  });

  b.use(WHITE);

  for (const u of posts)
    wall.block([u - 0.35, u + 0.35], [DECK, TOP], 0.3, 0, "upright");

  patch(wall, [0, length], [LEDGE, TOP], 0.1);
}

/** Bands and ribbons of windows round the podium, some bays of them blank. */
function podium(
  wall: Elevation,
  glass: PaneBuilder,
  seed: number,
  foot = 6.7,
  bays = Math.round(wall.length / 5.6)
) {
  const { b, length } = wall;
  const wide = length / bays;

  BANDS.forEach(([low, high], i) => {
    const under = i + 1 < BANDS.length ? BANDS[i + 1][1] : foot;

    b.use(DARK);
    bar(wall, [-0.3, length + 0.3], [low + 0.3, high - 0.35], 0.3);
    b.use(WHITE);
    bar(wall, [-0.36, length + 0.36], [high - 0.35, high], 0.38);
    bar(wall, [-0.36, length + 0.36], [low, low + 0.3], 0.38);

    rooms(wall, [0, length], [under, low], { seed: seed + i, wide: wide });
    panes(wall, glass, [0, length], [under, low], { pane: wide / 4 });

    for (let k = 0; k <= bays; k++) {
      const u = Math.min(Math.max(k * wide, 0.25), length - 0.25);
      b.use(WHITE);
      patch(wall, [u - 0.25, u + 0.25], [under, low], 0.12);

      if (k < bays && roll(seed * 7 + i * 31 + k * 5) < 0.22) {
        b.use(PANEL);
        patch(wall, [u + 0.25, u + wide - 0.25], [under, low], 0.1);
      }
    }
  });
}

/** Dark stone over a line of shops. */
function street(wall: Elevation, glass: PaneBuilder, seed: number) {
  const { b, length } = wall;
  b.use(DEEP);
  patch(wall, [0, length], [CANOPY + 0.6, 6.7], 0.04);
  panes(wall, glass, [0, length], [CANOPY + 0.9, 6.2], { pane: 1.9 });
  rooms(wall, [0, length], [FOOT, CANOPY + 0.6], {
    seed,
    lit: 0.6,
    tone: 0x40,
    wide: 5.6,
  });
  panes(wall, glass, [0, length], [-1.2, CANOPY], { pane: 1.4, rise: 2.6 });
  b.use(SHADED);

  for (let u = 0.4; u < length; u += 5.6)
    patch(wall, [u - 0.3, u + 0.3], [FOOT, CANOPY + 0.6], 0.12);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const quay = proud(b, [-15.62, 44.25], [29.4, -16.75]);
  const back = proud(b, [11.15, -26], [-31.85, 32.5]);
  const end = proud(b, [-32.35, 33.62], [-16.55, 45.42]);

  tower(quay, glass, [0.4, 8, 17.7, 27.4, 37.1, 46.8, 56.5, 66.2, 75.4], {
    seed: 11,
  });
  tower(back, glass, [0.4, 8, 17.7, 27.4, 37.1, 46.8, 56.5, 66.2, 72.1], {
    seed: 23,
    deep: false,
  });
  tower(end, glass, [0.35, 9.7, end.length - 0.35], {
    seed: 37,
    blank: [0.7, 9.4],
  });

  // The top floor's set back behind its posts, under a glass balustrade.
  b.use(DEEP, 0x0c0c0c);
  patch(quay, [18, quay.length], [LEDGE - STOREY, LEDGE - 0.14], 0.2);
  panes(quay, glass, [17.9, quay.length], [TOP, TOP + 1.3], {
    pane: 1.6,
    look: RAIL,
    v: 0.05,
  });
  panes(back, glass, [0, 53], [TOP, TOP + 1.3], {
    pane: 1.6,
    look: RAIL,
    v: 0.05,
  });

  // Lifts and stairs behind plain walls at the station's end.
  b.use(SHADED);
  clad(
    b,
    [
      [29.9, -16.3],
      [35.05, -23.2],
      [18, -36.05],
      [10.7, -26.4],
    ],
    [DECK, 54],
    0.2
  );

  // Plant on the roof, over a dark band.
  b.use(PANEL);
  clad(
    b,
    [
      [29.3, -16.8],
      [34.1, -23.5],
      [18, -35.25],
      [11.2, -26],
    ],
    [54, TOP],
    0.1
  );

  for (const corners of [
    [
      [-32.35, 33.6],
      [-16.5, 45.45],
      [-5, 29.7],
      [-20.8, 18.2],
      [-32.35, 33.6],
    ],
    [
      [22.6, -8.1],
      [34, -23.6],
      [20.6, -33.35],
      [18.1, -33.5],
      [6.9, -19.4],
      [22.6, -8.1],
    ],
  ] as const)
    clad(b, corners, [TOP, 60.3], 0.08);

  const front = proud(b, [-7.45, 50.98], [42.14, -17.2]);
  const south = proud(b, [-40.55, 27.72], [-7.75, 51.68]);
  const rear = proud(b, [9.66, -41.36], [-40.5, 27.42]);
  const north = proud(b, [42.3, -17.36], [34.8, -22.86]);

  podium(front, glass, 41);
  podium(south, glass, 53);
  podium(rear, glass, 67);
  podium(north, glass, 71);
  street(front, glass, 83);
  street(south, glass, 89);

  // The parapet's dark too, and stands back from the bands.
  b.use(DARK);

  for (const [p, q] of [
    [
      [-8.08, 49.92],
      [40.82, -16.98],
    ],
    [
      [-39.02, 27.32],
      [-8.08, 49.92],
    ],
    [
      [10.08, -39.72],
      [-39.02, 27.32],
    ],
  ] as const) {
    const parapet = new Elevation(b, p, q);
    patch(parapet, [0, parapet.length], [DECK, 28.7], 0.04);
  }

  // Cars go in under the back of it.
  b.use(0x6e6e6e, 0x101010);
  sheet(
    b,
    [
      [9.66, -41.36],
      [17.8, -35.5],
      [-32.3, 33.5],
      [-40.5, 27.42],
    ],
    6.68,
    "down"
  );
  b.use(SHADED);

  for (let u = 1; u < rear.length; u += 9.7)
    rear.block([u - 0.4, u + 0.4], [FOOT, 6.7], -0.4, -1.2, "upright");

  return { solid: b.build(), glass: glass.build() };
}

export const waterloo7: Civic = {
  id: "waterloo-7",
  name: "7 Waterloo Quay",
  osm: 1153423938,
  site: [1749012.4, 5428547.5, 2.1],
  create,
};
