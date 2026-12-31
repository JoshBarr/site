import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { column, fin, grey, hung, lamps, lobby } from "./aitkenParts";
import { block, parapet, sheet, sides } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The old Archives building in Mulgrave Street, put up as the Government
// Printing Office: a long concrete block with a strip of windows to each floor,
// a top floor set back under a deep roof band, and a glass front room in a
// concrete frame that looks up Aitken Street.
//
// Its plan and heights are off the council's survey, the windows, pipes and
// signs on every side off the council's aerial photos of 2022, and the front
// room and top floor off L Maule's photos (2021). It was still there in the
// aerial photo of 2025 and one from the street in 2026.
//
// Its web address and the pictures on its roof are left off. Guessed: the
// front room's inside. The pattern on the wing by Thorndon Quay is only its
// rhythm, dark bands that step from side to side.

const NW: Place = [-13.8, -35.3];
const NE: Place = [18.5, -33.7];
const SE: Place = [13.6, 50.5];
const SW: Place = [-18.6, 48.7];
const OUTLINE: readonly Place[] = [NW, NE, SE, SW];

/** The top floor, in from the walls under it. */
const TOP_FLOOR: readonly Place[] = [
  [-12.5, -34],
  [17.1, -32.4],
  [12.3, 49.2],
  [-17.3, 47.5],
];

const FOOT = -5.2;
const WALL = 19.2;
const SOFFIT = 22.1;
const TOP = 23.1;

/** The front room by the street. */
const ROOM: readonly Place[] = [
  [-20.5, -21.3],
  [-14.4, -21],
  [-15.7, 2.2],
  [-21.7, 1.9],
];

const ROOM_TOP = 14.6;

/** The wing down on the Thorndon Quay side. */
const WING: readonly Place[] = [
  [17.4, -14.4],
  [38.3, -13.3],
  [22.3, 27.4],
  [14.9, 26.7],
];

const WING_TOP = 9.3;

const PALE = 0x929292;
const DARK = 0x5e5e5e;
const PIPE = 0x7c7c7c;
const BAND = 0x6a6a6a;
const FRAME = 0xaaaaaa;
const LETTER = 0xc4c4c4;
const ROOF = 0xc0c0c0;
const RIBBED = 0x727272;

/** Windows, from one height to another, in a wall of this grey up to the next. */
interface Strip {
  windows: Span;
  /** Down to the strip below, or the ground. */
  from: number;
  tone: number;
}

const PITCH = 2.5;

const STRIPS: readonly Strip[] = [
  { windows: [16.3, 17.4], from: 14.5, tone: PALE },
  { windows: [11, 12.1], from: 9.4, tone: DARK },
  { windows: [5.2, 6.4], from: 3.4, tone: PALE },
];

/** A long side: a wall in bands, with windows between piers in each. */
function long(
  b: ModelBuilder,
  glass: PaneBuilder,
  wall: Elevation,
  pipes: readonly number[],
  seed: number
) {
  const { length } = wall;
  const count = Math.round((length - 1.8) / PITCH);
  const [l, r] = [1.05, 1.05 + count * PITCH];
  let top = WALL;

  STRIPS.forEach(({ windows: [low, high], from, tone }, k) => {
    b.use(tone);
    bar(wall, [0, length], [high, top], 0, -0.3);
    bar(wall, [0, length], [from, low], 0, -0.3);
    patch(wall, [0, l + 0.2], [low, high], 0);
    patch(wall, [r - 0.2, length], [low, high], 0);

    for (let i = 1; i < count; i++)
      fin(wall, l + i * PITCH, [low, high], { wide: 0.5, v: 0, back: -0.3 });

    hung(wall, glass, [l, r], [low, high], 1, {
      v: -0.18,
      panes: count,
      room: 2,
      lit: 0.18,
      behind: 0x38,
      seed: seed + k * 7,
    });
    b.use(PIPE);
    bar(wall, [l + 0.1, r - 0.1], [low - 0.08, low], 0.1, -0.05);
    top = from;
  });

  b.use(DARK);
  patch(wall, [0, length], [FOOT, top], 0);

  // Rainwater pipes from the roof to the ground, that stand out from it all.
  b.use(PIPE);

  for (const u of pipes) {
    fin(wall, u, [FOOT, SOFFIT], { wide: 0.18, v: 0.34, back: 0 });
    wall.block([u - 0.28, u + 0.28], [21.75, 22.2], 0.5, 0);
  }

  // A pale gutter under the walk round the top floor.
  b.use(FRAME);
  bar(wall, [1.6, length], [18.72, 18.9], 0.16);
}

/** An end wall, blank but for two windows on the stairs. */
function end(b: ModelBuilder, wall: Elevation, at: number) {
  b.use(PALE);
  patch(wall, [0, wall.length], [14.5, WALL], 0);
  b.use(0x868686);
  patch(wall, [0, wall.length], [FOOT, 14.5], 0);
  b.use(0x787878);

  for (let u = 3.2; u < wall.length; u += 3.2)
    patch(wall, [u - 0.02, u + 0.02], [FOOT, WALL], 0.01);

  for (const y of [4, 9.3, 14.5])
    patch(wall, [0, wall.length], [y - 0.02, y + 0.02], 0.012);

  for (const low of [10.7, 15.9]) {
    b.use(0x363636, 0x242424);
    patch(wall, [at - 1.2, at + 1.2], [low, low + 1.6], 0.02);
    b.use(FRAME);
    wall.block([at - 1.3, at + 1.3], [low - 0.35, low - 0.15], 0.2);

    for (const u of [-1.2, 0, 1.2])
      patch(wall, [at + u - 0.05, at + u + 0.05], [low, low + 1.6], 0.04);
  }
}

/** Glass set back behind a rail, and the roof's deep edge over it. */
function topFloor(b: ModelBuilder, glass: PaneBuilder) {
  b.use(0x747474);
  sheet(b, OUTLINE, WALL, "up");
  b.use(BAND);
  sides(b, OUTLINE, [SOFFIT, TOP]);
  b.use(0x5a5a5a);
  sheet(b, OUTLINE, SOFFIT, "down");

  for (const [from, to, blank] of [
    [0, 3, []],
    [
      3,
      2,
      [
        [6.6, 12.4],
        [18, 24],
      ],
    ],
    [2, 1, []],
    [
      1,
      0,
      [
        [5.4, 12],
        [19, 25],
      ],
    ],
  ] satisfies [number, number, Span[]][]) {
    const wall = new Elevation(b, TOP_FLOOR[from], TOP_FLOOR[to]);
    const edge = new Elevation(b, OUTLINE[from], OUTLINE[to]);
    const { length } = wall;
    const panes = Math.round(length / 1.25);

    hung(wall, glass, [0, length], [WALL, SOFFIT], 1, {
      v: 0.05,
      panes,
      room: 4,
      wall: 0.42,
      lit: 0.34,
      seed: 41 + from,
    });
    b.use(FRAME);
    bar(wall, [0, length], [20.42, 20.52], 0.1);
    b.use(PALE);

    for (const span of blank) patch(wall, span, [WALL, SOFFIT], 0.08);

    // Dark posts at every other window, and a rail round the walk.
    b.use(BAND);
    const posts = Math.round(length / 5);

    for (let i = 0; i <= posts; i++)
      fin(wall, (length * i) / posts, [WALL, SOFFIT], { wide: 0.2, v: 0.3 });

    b.use(0x7a7a7a);
    edge.block([0, edge.length], [19.95, 20.02], 0.06, 0);
    edge.block([0, edge.length], [19.6, 19.66], 0.06, 0);
    b.use(BAND);
    edge.block([0, edge.length], [19.2, 19.42], 0.14, -0.1);

    for (let u = 1; u < edge.length; u += 5)
      fin(edge, u, [19.4, 20], { wide: 0.06, v: 0.05 });
  }
}

function frontRoom(b: ModelBuilder, glass: PaneBuilder) {
  const [ne, , , se] = ROOM;
  const [backNorth, backSouth] = [ROOM[1], ROOM[2]];
  const front = new Elevation(b, ne, se);
  const { length } = front;
  const [doors, right] = [4.65, length - 0.8];
  const [sill, head] = [8.8, 13.75];

  // The frame: a beam and two piers of rough concrete, round the glass.
  b.use(FRAME);
  front.block([0, length], [head, ROOM_TOP], 0.55, -0.6);
  front.block([0, 0.5], [FOOT, head], 0.55, -0.6, "upright");
  front.block([right, length], [FOOT, head], 0.55, -0.6, "upright");
  b.use(DARK);
  patch(front, [doors - 0.25, right], [FOOT, sill], 0.02);
  b.use(0x747474);
  front.block([doors - 0.2, doors], [FOOT, head], 0.1, -0.2, "upright");
  front.block([0.5, doors - 0.2], [11.1, 11.5], 0.25, -0.2);

  lobby(front, glass, [doors, right], [sill, head], {
    pane: 2.2,
    rise: 1.95,
    v: -0.05,
  });
  lobby(front, glass, [0.5, doors - 0.2], [11.5, head], { pane: 2, v: -0.05 });
  lobby(front, glass, [0.5, doors - 0.2], [6.9, 11.1], { pane: 1, v: -0.05 });
  b.use(0x6c6c6c);

  for (const y of [9.95, 11.9])
    patch(front, [doors, right], [y - 0.05, y + 0.05], 0);

  // Inside, a floor, a back wall that's lit, and tall hangings at the glass.
  const inner = new Elevation(b, backNorth, backSouth);
  b.use(0x5c5c5c, grey(0.2));
  sheet(b, ROOM, 7.1, "up");
  b.use(0x8a8a8a, grey(0.34));
  patch(inner, [0, inner.length], [7.1, 14], 0.3);
  b.use(0x9a9a9a, grey(0.4));
  sheet(b, ROOM, 14, "down");
  lamps(b, [-18.3, -18], [-19.2, -0.6], 14, 2.4, 0.2);

  for (const [u, wide, tone] of [
    [5.7, 1.6, 0x9e9e9e],
    [9.2, 1.2, 0x5a5a5a],
    [15.2, 1, 0xa8a8a8],
    [18.6, 2, 0x848484],
  ]) {
    b.use(tone, 0x2c2c2c);
    patch(front, [u, u + wide], [9.9, 13.2], -1.1);
  }

  // Its sides, and a dark roof with three domes of light in it.
  b.use(FRAME);

  for (const [p, q] of [
    [backNorth, ne],
    [se, backSouth],
  ]) {
    const side = new Elevation(b, p, q);
    patch(side, [0, side.length], [FOOT, ROOM_TOP], 0);
  }

  b.use(0x5c5c5c);
  sheet(b, ROOM, 14.2, "up");
  parapet(b, ROOM, 14.2, ROOM_TOP, 0.35);

  for (const at of [
    [-18.2, -15.7],
    [-18.4, -12.1],
    [-18.6, -8.4],
  ] satisfies Place[]) {
    b.use(0xb0b0b0, 0x303030);
    column(b, at, [14.2, 14.6], 0.6, 8);
    sheet(
      b,
      Array.from({ length: 8 }, (_, i): Place => {
        const angle = ((i + 0.5) / 8) * Math.PI * 2;

        return [at[0] + Math.cos(angle) * 0.6, at[1] + Math.sin(angle) * 0.6];
      }),
      14.6,
      "up"
    );
  }
}

/** The low wing: a dark foot, and pale panels with dark bands up them. */
function wing(b: ModelBuilder) {
  const [nw, ne, se, sw] = WING;
  const east = new Elevation(b, se, ne);
  const panel = 2.4;

  b.use(DARK);
  patch(east, [0, east.length], [FOOT, panel], 0);
  b.use(0x4e4e4e);

  for (const u of [3, 30]) patch(east, [u, u + 5], [-3.4, 0.4], 0.02);

  b.use(0xa2a2a2);
  east.block([0, east.length], [panel, WING_TOP], 0.14);
  b.use(0x5a5a5a);
  const bands = 13;

  // Its edges run straight up, then slant across to another place, twice.
  const levels = [0, 0.24, 0.38, 0.62, 0.76, 1];

  for (let i = 0; i < bands; i++) {
    const middle = ((i + 0.5) * east.length) / bands;

    const point = (k: number, side: -1 | 1): [number, number, number] => {
      const step = Math.floor(k / 2);
      const half = 0.3 + 0.85 * roll(i * 17 + step * 5);

      return [
        middle + (roll(i * 23 + step * 11 + 3) - 0.5) * 1.3 + side * half,
        panel + (WING_TOP - panel) * levels[k],
        0.16,
      ];
    };

    for (let k = 1; k < levels.length; k++)
      east.face(
        [point(k - 1, -1), point(k - 1, 1), point(k, 1), point(k, -1)],
        [0, 0, 1]
      );
  }

  const north = new Elevation(b, ne, nw);
  b.use(PALE);
  patch(north, [0, north.length], [FOOT, WING_TOP], 0);
  b.use(0x363636, 0x181818);

  for (let u = 1; u < north.length - 2; u += 2.5)
    patch(north, [u, u + 1.9], [5.4, 6.4], 0.02);

  const south = new Elevation(b, sw, se);
  b.use(DARK);
  patch(south, [0, south.length], [FOOT, WING_TOP], 0);

  // Its roof is laid in long strips, a few of them darker.
  b.use(0x9c9c9c);
  sheet(b, WING, WING_TOP - 0.35, "up");
  parapet(b, WING, WING_TOP - 0.35, WING_TOP, 0.4);
  b.use(0x868686);

  for (let i = 0; i < 9; i++) {
    const x = 18.4 + i * 1.75;
    const reach = 25 - i * 4.4;
    b.quad(
      [x, 0, 0],
      [x, WING_TOP - 0.33, -13.2],
      [x + 0.5, WING_TOP - 0.33, -13.2],
      [x + 0.5 - (reach + 13.2) * 0.05, WING_TOP - 0.33, reach],
      [x - (reach + 13.2) * 0.05, WING_TOP - 0.33, reach]
    );
  }
}

/** Machines in ribbed boxes with no lids, standing on a white roof. */
function roof(b: ModelBuilder) {
  const deck = TOP - 0.15;
  b.use(ROOF);
  sheet(b, OUTLINE, deck, "up");
  parapet(b, OUTLINE, deck, TOP, 0.3);

  const high = 28.2;

  const boxes: Place[][] = [
    [
      [-3.4, -23.7],
      [6.7, -23.2],
      [6.2, -15.2],
      [-3.8, -15.7],
    ],
    [
      [-4, -11.5],
      [6, -11],
      [5.4, -0.3],
      [-4.6, -0.9],
    ],
    [
      [-6, 27.8],
      [3.9, 28.3],
      [3.3, 38.7],
      [-6.6, 38.1],
    ],
  ];

  for (const outline of boxes) {
    b.use(RIBBED);
    sides(b, outline, [deck, high]);
    sides(b, outline, [25.6, high], true);
    b.use(0x8c8c8c);
    sheet(b, outline, 25.6, "up");
    b.use(0xa6a6a6);
    outline.forEach((p, i) =>
      board(b, p, outline[(i + 1) % 4], [high - 0.12, high + 0.06], 0.3)
    );
    const [nw, ne, se, sw] = outline;

    const mix = (p: Place, q: Place, t: number): Place => [
      p[0] + (q[0] - p[0]) * t,
      p[1] + (q[1] - p[1]) * t,
    ];

    // A lid over part of each.
    b.use(0x9a9a9a);
    block(b, [nw, ne, mix(ne, se, 0.3), mix(nw, sw, 0.3)], [high - 0.4, high]);
  }

  // Louvres across the gap between the two at the north end.
  const [a, c] = boxes;

  for (const [p, q] of [
    [a[3], c[0]],
    [c[1], a[2]],
  ]) {
    const wall = new Elevation(b, p, q);
    b.use(0x8e8e8e);
    wall.row([0, wall.length], [deck, high - 0.2], 0, 0.34, 0.16);
    b.use(0x4a4a4a);
    patch(wall, [0, wall.length], [deck, high - 0.4], -0.2);
  }

  // Boards that carry pictures, left plain.
  for (const [p, q] of [
    [c[0], c[3]],
    [boxes[2][3], boxes[2][2]],
    [boxes[2][2], boxes[2][1]],
  ]) {
    const wall = new Elevation(b, p, q);
    b.use(0x505050);
    wall.block([1.2, wall.length - 1.4], [24.4, 27.7], 0.12);
  }

  b.use(0xb8b8b8);
  column(b, [-0.4, -9], [27, 31], 0.35, 8);

  // Clusters of aerials at the edges, on short posts.
  b.use(0x8a8a8a);

  for (const [x, z] of [
    [-13.6, -8.4],
    [14.6, -7.4],
    [11.4, 47.6],
  ] satisfies Place[])
    for (const [dx, dz] of [
      [-1, -0.8],
      [0.9, -0.9],
      [0, 0.9],
    ])
      column(b, [x + dx, z + dz], [deck, 25.4], 0.12, 5);
}

export const archives: Civic = {
  id: "archives",
  name: "Archives New Zealand",
  osm: 100913556,
  site: [1749093.2, 5428952.8, 3.9],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const west = new Elevation(b, NW, SW);
    const south = new Elevation(b, SW, SE);
    const east = new Elevation(b, SE, NE);
    const north = new Elevation(b, NE, NW);

    long(b, glass, west, [10, 21.4, 35, 48.7, 62.7, 74], 3);
    long(b, glass, east, [0.5, 14.8, 33, 51.3, 69.5], 5);
    end(b, south, 16.2);
    end(b, north, 16);
    topFloor(b, glass);
    frontRoom(b, glass);
    wing(b);
    roof(b);

    b.use(LETTER, 0x1c1c1c);
    west.letters("ARCHIVES", [5.4, 12.45, 0.08], 1.05, { depth: 0.08 });
    south.letters("ARCHIVES", [3.7, 17.9, 0.05], 0.66, {
      flat: true,
      depth: 0.03,
    });

    return { solid: b.build(), glass: glass.build() };
  },
};
