import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { column, fin, grey, hung, lamps, lobby, room } from "./aitkenParts";
import { block, parapet, sheet, sides } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Heke Rua, the new home of Archives New Zealand on the corner of Aitken and
// Mulgrave Streets (Warren and Mahoney with Tīhei, finished in 2025): three
// floors of glass on a tall bronze skin that lifts at its corners, over round
// columns at the street.
//
// The council's survey of 2022 has only a hole here, and the block that stood
// in for it was a plain box 4 m too far north. Where the walls stand was read
// off the 2025 aerial photo, and the roof off the lidar flown since. The skin's courses, the line it lifts along, the slots down it and
// the columns were measured off Thermosash's photos (2025); how it goes round
// the other sides is from Panamitsu's and Tom Ackroyd's photos on Commons
// (2025 and 2026).
//
// The skin's pattern was designed with mana whenua, and isn't copied: there's
// only its rhythm here, fins that step along from one course to the next. The
// three lines of red ones on Aitken Street are dark. The waiata on the side
// that faces Parliament is six plain lines, without its words. Guessed: the
// side on the driveway, the room at the street, and the bridge's far end.

const SW: Place = [-33.6, 20.6];
const SE: Place = [33.6, 24.1];
const NE: Place = [35.4, -9.2];
const NW: Place = [-31.9, -12.9];
const OUTLINE: readonly Place[] = [NW, NE, SE, SW];

const TOP = 34;
const DECK = 33.1;

/** The glass stands on the skin here, and the skin's courses go down from it. */
const COURSES = [22, 18.4, 14.7, 10.9, 7.2, 1];
const SOFFIT = 2.25;

/** The skin's foot at the corner by the library's steps, and on the driveway. */
const CORNER = 5.5;
const LOUVRES = 30;

/** The side by the library's steps has the most of these. */
const MIXED = [0x8c, 0x96, 0x85, 0x92, 0x88];
const EVEN = [0x8c, 0x91, 0x88, 0x8f, 0x8a];
const FIN = 0x626262;
const RED = 0x474747;
const BAND = 0x808080;
const UNDER = 0x606060;
const COLUMN = 0x8c8c8c;
const SLOT = 0x545454;
const COPING = 0x8c8c8c;
const WHITE = 0xc4c4c4;
const PLANT = 0x6c6c6c;
const SCREEN = 0x565656;
const DARK = 0x444444;

/** Three boards of the skin, which is what a fin stands every. */
const PANEL = 2.103;

/** Where the skin comes down to the doors on Aitken Street, along from the west. */
const DIP = PANEL * 21;

/** Where Mulgrave Street's side comes down lowest, along from the south. */
const FOLD = 22.1;

/** A line through [along, up]s. */
const through =
  (points: readonly Span[]) =>
  (u: number): number => {
    const last = points.length - 1;
    let i = 1;

    while (i < last && u > points[i][0]) i++;
    const [[a, y], [c, z]] = [points[i - 1], points[i]];

    return y + ((z - y) * Math.min(Math.max(u - a, 0), c - a)) / (c - a);
  };

interface Skin {
  /** Where it ends, by how far along. */
  foot: (u: number) => number;
  /** Along the wall, where its foot turns. */
  turns?: number[];
  span: Span;
  /** What part of it has fins, and which way they step. */
  fins: readonly Span[];
  step: 1 | -1;
  seed: number;
  tones?: readonly number[];
}

function skin(
  wall: Elevation,
  { foot, turns = [], span: [l, r], fins, step, seed, tones = EVEN }: Skin
) {
  const { b } = wall;

  for (let k = 1; k < COURSES.length; k++) {
    const [low, high] = [COURSES[k], COURSES[k - 1]];
    const shift = (((step * k * PANEL) / 3) % PANEL) + PANEL;
    const edges = [l, r, ...turns];

    for (let u = l - PANEL + (shift % PANEL); u < r - 0.3; u += PANEL)
      if (u > l + 0.3) edges.push(u);
    edges.sort((p, q) => p - q);

    for (let i = 1; i < edges.length; i++) {
      const [p, q] = [edges[i - 1], edges[i]];
      const [s, t] = [p, q].map((u) => Math.min(high, Math.max(low, foot(u))));

      if (q - p < 0.01 || (high - s < 0.01 && high - t < 0.01)) continue;
      const tone = tones[Math.floor(roll(seed + k * 131 + i * 17) * 5)];
      b.use(tone * 0x010101);
      wall.face(
        [
          [p, s, 0],
          [q, t, 0],
          [q, high, 0],
          [p, high, 0],
        ],
        [0, 0, 1]
      );

      if (fins.some(([from, to]) => p > from && p < to) && !turns.includes(p)) {
        b.use(FIN);
        fin(wall, p, [s, high - 0.05]);
      }
    }

    // The joint under each course.
    b.use(FIN);

    const under = edges.filter((u) => foot(u) < low);

    if (low > 2 && under.length > 1)
      patch(
        wall,
        [Math.min(...under), Math.max(...under)],
        [low - 0.04, low + 0.04],
        0.02
      );
  }
}

/** A deep slot from the roof down, with a bronze frame. */
function slot(wall: Elevation, u: number, [low, high]: Span) {
  wall.b.use(SLOT);
  wall.block([u - 0.4, u + 0.4], [low, high], 0.24, 0);
  wall.b.use(DARK);
  patch(wall, [u - 0.06, u + 0.34], [low + 0.1, high - 0.3], 0.26);
}

const south = through([
  [0, 9.1],
  [DIP, 2.4],
  [67.3, 5.4],
]);

const east = through([
  [0, 5.4],
  [FOLD, 2.2],
]);

/** The three floors of glass, whose fins step too. */
function offices(
  wall: Elevation,
  glass: PaneBuilder,
  spans: readonly Span[],
  high = TOP - 0.4
) {
  const storeys = Math.round((high - COURSES[0]) / 3.85);

  spans.forEach(([l, r], i) => {
    const panes = Math.round((r - l) / 1.42);
    const wide = (r - l) / panes;

    hung(wall, glass, [l, r], [COURSES[0] + 0.12, high], storeys, {
      panes,
      room: 4,
      lit: 0.5,
      behind: 0x46,
      seed: wall.length + i * 7,
    });

    wall.b.use(FIN);

    for (let k = 0; k < storeys; k++) {
      const foot = COURSES[0] + 0.15 + (k * (high - COURSES[0])) / storeys;

      for (let p = 1 + ((k * 2 + i) % 3); p < panes; p += 3)
        fin(wall, l + p * wide, [foot, foot + (high - COURSES[0]) / storeys], {
          wide: 0.06,
          v: 0.2,
          back: 0.09,
        });
    }
  });

  wall.b.use(COPING);
  wall.block([0, wall.length], [TOP - 0.4, TOP], 0.12, -0.4);
  bar(wall, [0, wall.length], [COURSES[0] - 0.12, COURSES[0] + 0.12], 0.14);
}

/** The bronze band under the skin and the slope between them. */
function lifted(
  b: ModelBuilder,
  p: Place,
  q: Place,
  inner: readonly [Place, Place],
  foot: (t: number) => number,
  parts: number
) {
  const mixed = (s: Place, t: Place, k: number): Place => [
    s[0] + (t[0] - s[0]) * k,
    s[1] + (t[1] - s[1]) * k,
  ];

  for (let i = 0; i < parts; i++) {
    const [k, m] = [i / parts, (i + 1) / parts];
    const [s, t] = [mixed(p, q, k), mixed(p, q, m)];
    const [u, w] = [mixed(...inner, k), mixed(...inner, m)];
    const [y, z] = [foot(k), foot(m)];

    b.use(UNDER);
    b.quad(
      [s[0], 60, s[1]],
      [s[0], y, s[1]],
      [t[0], z, t[1]],
      [w[0], z, w[1]],
      [u[0], y, u[1]]
    );
    b.use(BAND);
    b.quad(
      [0, (y + SOFFIT) / 2, 5],
      [u[0], SOFFIT, u[1]],
      [w[0], SOFFIT, w[1]],
      [w[0], z, w[1]],
      [u[0], y, u[1]]
    );
  }
}

const spot = ([x, z]: Place, y: number): Vec => [x, y, z];

/** Where the street's drawn, by how far east. */
const pavement = (x: number) => -1 - x * 0.021;

/** The hollow under the corner by the library's steps, round one fat column. */
function hollow(b: ModelBuilder, fold: Place, deep: Place, far: Place) {
  const side = new Elevation(b, SE, NE);
  const back = new Elevation(b, NE, NW);
  const end = side.place(FOLD, 0);

  b.use(BAND);
  b.quad(
    spot(side.place(FOLD - 4, -1), 4),
    spot(end, SOFFIT),
    spot(fold, SOFFIT),
    spot(fold, CORNER),
    spot(end, CORNER)
  );

  for (const [p, q] of [
    [fold, deep],
    [deep, far],
  ])
    b.quad(
      [10, 4, 10],
      spot(p, SOFFIT),
      spot(q, SOFFIT),
      spot(q, CORNER),
      spot(p, CORNER)
    );

  b.use(UNDER);
  sheet(b, [end, NE, back.place(13, 0), far, deep, fold], CORNER, "down");

  // A low wall goes across in front, by way of the column's collar.
  const post = side.place(28.6, -4);
  const line = [fold, side.place(23.6, -4), post, back.place(12, -3.2), far];
  b.use(BAND);

  for (let i = 1; i < line.length; i++)
    board(b, line[i - 1], line[i], [2.1, 3.6], 0.3);
  b.use(UNDER);
  sheet(b, [...line, deep], 2.12, "down");
  b.use(COLUMN);
  column(b, post, [-3, CORNER], 1, 14);
  column(b, post, [2.05, 3.9], 1.28, 14);
}

/** What's under the skin: a bronze band, round columns, and a lit room. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  const wide = new Elevation(b, SW, SE);
  const side = new Elevation(b, SE, NE);
  const back = new Elevation(b, NE, NW);
  const west = new Elevation(b, NW, SW);
  const dip = wide.place(DIP, 0);

  // The band's own line, from 0.5 m in at the west to 2.4 m in at the east.
  const turn = wide.place(0.45, -0.45);
  const middle = wide.place(DIP, -1.8);
  const corner = wide.place(64.9, -2.4);
  const fold = side.place(FOLD, -2.4);
  lifted(b, SW, dip, [turn, middle], (t) => south(t * DIP), 6);
  lifted(b, dip, SE, [middle, corner], (t) => south(DIP + t * 23.1), 4);
  lifted(b, SE, side.place(FOLD, 0), [corner, fold], (t) => east(t * FOLD), 4);

  // A strip of light runs under the skin's edge, either side of the doors.
  b.use(0x808080, 0xc8c8c8);

  for (const [u, w] of [
    [DIP - 24, DIP],
    [DIP, 67],
  ])
    wide.face(
      [
        [u, south(u) - 0.02, -0.12],
        [w, south(w) - 0.02, -0.12],
        [w, south(w) - 0.02, -0.26],
        [u, south(u) - 0.02, -0.26],
      ],
      [0, -1, 0]
    );

  const deep = side.place(25, -9.5);
  const far = back.place(13, -1);
  hollow(b, fold, deep, far);

  // The ceiling at the street, with its lamps.
  const rear = back.place(66.9, -1);
  b.use(UNDER);
  sheet(b, [turn, middle, corner, fold, deep, far, rear], SOFFIT, "down");
  lamps(b, wide.place(4, -2.8), wide.place(62, -3.3), SOFFIT, 3.75, 0.14);
  lamps(b, side.place(4, -3.2), side.place(21, -3.2), SOFFIT, 3.75, 0.14);

  // The driveway's side: a strip of windows and louvres in a bronze wall.
  b.use(BAND);
  const drive = new Elevation(b, far, rear);
  patch(drive, [0, drive.length], [-4.5, CORNER], 0);
  b.use(UNDER);
  sheet(b, [back.place(13, 0), NW, rear, far], CORNER, "down");
  b.use(SCREEN);
  patch(drive, [20, 52], [2.6, 4.7], 0.03);
  hung(drive, glass, [1, 19.6], [2.6, 4.7], 1, { panes: 16, room: 5 });

  // Glass on two sides, and a plain wall with doors by the library.
  const start = wide.place(6, -3.8);
  const stop = wide.place(61.5, -4.6);
  const bend = side.place(20, -5);
  const parts = 6;

  for (let i = 0; i < parts; i++) {
    const [p, q] = [i / parts, (i + 1) / parts].map((k): Place => [
      start[0] + (stop[0] - start[0]) * k,
      start[1] + (stop[1] - start[1]) * k,
    ]);

    const pane = new Elevation(b, p, q);
    const foot = pavement(p[0]) + 0.45;
    lobby(pane, glass, [0, pane.length], [foot, SOFFIT], { pane: 1.6 });
    b.use(DARK);
    patch(pane, [0, pane.length], [-4, foot], 0);
  }

  for (const [p, q] of [
    [stop, bend],
    [bend, deep],
  ]) {
    const pane = new Elevation(b, p, q);
    lobby(pane, glass, [0, pane.length], [-1.1, SOFFIT], { pane: 1.6 });
    b.use(DARK);
    patch(pane, [0, pane.length], [-4, -1.1], 0);
  }

  room(
    b,
    [start, stop, bend, deep, wide.place(6, -16)],
    [
      wide.place(8, -11),
      wide.place(48, -11),
      wide.place(48, -20),
      wide.place(8, -20),
    ],
    [-1.12, SOFFIT - 0.02],
    0.7
  );
  lamps(b, wide.place(9, -6), wide.place(58, -7), SOFFIT - 0.05, 3, 0.3);
  lamps(b, wide.place(50, -12), side.place(22, -10), SOFFIT - 0.05, 3, 0.3);

  b.use(0x6c6c6c);
  const plain = new Elevation(b, west.place(1, -3.4), start);
  patch(plain, [0, plain.length], [-4, SOFFIT], 0);
  b.use(DARK);

  for (const u of [13.4, 15.6, 21.4])
    patch(plain, [u, u + 1.6], [-0.5, 1.7], 0.03);

  // The doors on Aitken Street go round, in a drum of glass.
  const doors = wide.place(DIP + 0.4, -3.7);
  b.use(COLUMN);
  column(b, doors, [1.9, SOFFIT], 1.55, 12);
  b.use(0x5c5c5c, grey(0.2));
  column(b, doors, [-1.5, 1.9], 1.35, 12);

  b.use(COLUMN);

  for (let i = 0; i < 9; i++)
    column(b, wide.place(3.4 + i * 7.5, -1.75 - i * 0.12), [-4, SOFFIT], 0.78);

  for (const u of [8.4, 15.4, 21.6])
    column(b, side.place(u, -2.6), [-4, SOFFIT], 0.78);

  for (const u of [3, 10, 17, 24.4])
    column(b, west.place(u, -1.9), [-4, SOFFIT], 0.78);
}

/** The side that faces Parliament, with the waiata on it. */
function westward(b: ModelBuilder, wall: Elevation) {
  const low = new Elevation(
    b,
    wall.place(12.4, -0.45),
    wall.place(33.1, -0.45)
  );

  b.use(BAND);
  patch(low, [0, low.length], [SOFFIT, 9.1], 0);
  b.use(UNDER);
  b.quad(
    spot(wall.place(20, 0), 20),
    spot(wall.place(12.4, 0), 9.1),
    spot(wall.place(33.55, 0), 9.1),
    spot(low.place(low.length, 0), 9.1),
    spot(low.place(0, 0), 9.1)
  );
  b.use(FIN);
  patch(low, [0, low.length], [3.4, 3.44], 0.02);

  // Each line's words, from its last back to its first.
  b.use(0x8a8a8a);

  for (const [i, long] of [10.6, 14, 10.4, 9.6, 10.8, 14.6].entries()) {
    const y = 8.3 - i * 0.66;
    let u = low.length - 1.2;

    for (let word = 0; u > low.length - long; word++) {
      const next = Math.max(
        u - 0.7 - 1.5 * roll(i * 41 + word * 13 + 3),
        low.length - 1.2 - long
      );

      patch(low, [next, u], [y, y + 0.2], 0.03);
      u = next - 0.35;
    }
  }
}

/** The bridge to the library, dark over a strip of glass. */
function bridge(b: ModelBuilder, glass: PaneBuilder) {
  const [l, r, near, away] = [-44.4, -32.2, -3.7, -9.3];

  for (const [p, q] of [
    [
      [l, near - 0.6],
      [r, near],
    ],
    [
      [r, away],
      [l, away - 0.6],
    ],
  ] satisfies [Place, Place][]) {
    const wall = new Elevation(b, p, q);
    b.use(0x4c4c4c);
    patch(wall, [0, wall.length], [8, 14.7], 0);
    hung(wall, glass, [0, wall.length], [4.9, 8], 1, { panes: 8, lit: 1 });
    b.use(SLOT);
    patch(wall, [0, wall.length], [4.2, 4.9], 0);
  }

  const outline: readonly Place[] = [
    [l, away - 0.6],
    [r, away],
    [r, near],
    [l, near - 0.6],
  ];

  b.use(WHITE);
  sheet(b, outline, 14.6, "up");
  b.use(UNDER);
  sheet(b, outline, 4.2, "down");
}

/** The leaves over the footpath on Aitken Street, each on a post of its own. */
function shelters(b: ModelBuilder) {
  for (let i = 0; i < 7; i++) {
    const x = -23.7 + i * 3.12;
    const z = 22.3 + i * 0.16;
    const y = pavement(x);

    const ring = (half: number, deep: number, up: number): Vec[] => [
      [x - half, up, z + 2.75 - deep],
      [x + half, up, z + 2.75 - deep],
      [x + half, up, z + 2.75 + deep],
      [x - half, up, z + 2.75 + deep],
    ];

    b.use(0x747474);
    b.loft([ring(0.3, 0.42, y - 1), ring(0.17, 0.3, y + 3.1)], { caps: false });
    b.use(0x5e5e5e);

    // Two halves that lift from the middle, broad in front and narrow behind.
    for (const k of [-1, 1])
      b.slab(
        [
          [x, y + 3, z],
          [x + k * 0.8, y + 3.35, z + 0.1],
          [x + k * 1.45, y + 3.6, z + 2.4],
          [x + k * 1.1, y + 3.45, z + 4],
          [x, y + 3.1, z + 4.4],
        ],
        [0, 0.09, 0]
      );
  }
}

/** A white roof with plant sunk in one corner, behind louvres. */
function roof(b: ModelBuilder) {
  const well: readonly Place[] = [
    [-31.5, -12.5],
    [-14, -11.6],
    [-14.6, -0.3],
    [-32.1, -1.2],
  ];

  b.use(WHITE);
  sheet(b, [NE, SE, SW, well[3], well[2], well[1]], DECK, "up");
  b.use(0x7a7a7a);
  sheet(b, well, 30.2, "up");
  b.use(PLANT);
  sides(b, well, [30.2, DECK + 0.4], true);
  parapet(b, OUTLINE, DECK, TOP, 0.5);

  for (const [x, z, long, deep] of [
    [-26, -9.8, 4, 1.9],
    [-20, -9.4, 3.2, 1.9],
    [-29.4, -5.6, 2.2, 5],
    [-24.6, -4, 2.8, 2.4],
    [-18.5, -3.4, 4.8, 2.2],
  ]) {
    b.use(WHITE);
    b.box(
      [x - long / 2, 30.2, z - deep / 2],
      [x + long / 2, 32.2, z + deep / 2]
    );
    b.use(DARK);

    for (let u = 0.6; u < long; u += 1.1)
      b.quad(
        [x, 0, z],
        [x - long / 2 + u - 0.36, 32.23, z - deep * 0.32],
        [x - long / 2 + u + 0.36, 32.23, z - deep * 0.32],
        [x - long / 2 + u + 0.36, 32.23, z + deep * 0.32],
        [x - long / 2 + u - 0.36, 32.23, z + deep * 0.32]
      );
  }

  const house: readonly Place[] = [
    [-28.7, -0.1],
    [-6.2, 1.1],
    [-6.7, 10.5],
    [-29.2, 9.3],
  ];

  b.use(PLANT);
  sides(b, house, [DECK, 35.9]);
  b.use(WHITE);
  sheet(b, house, 35.9, "up");
  block(
    b,
    [
      [-22, 1.6],
      [-7.6, 2.4],
      [-7.9, 7.6],
      [-22.3, 6.8],
    ],
    [35.9, 36.8]
  );
}

function skins(b: ModelBuilder, glass: PaneBuilder) {
  const walls = {
    south: new Elevation(b, SW, SE),
    east: new Elevation(b, SE, NE),
    north: new Elevation(b, NE, NW),
    west: new Elevation(b, NW, SW),
  };

  const { length } = walls.north;

  skin(walls.south, {
    foot: south,
    turns: [DIP],
    span: [0, walls.south.length],
    fins: [[0, 57]],
    step: 1,
    seed: 11,
  });

  skin(walls.east, {
    foot: east,
    span: [0, FOLD],
    fins: [[1, FOLD]],
    step: 1,
    seed: 211,
  });

  skin(walls.east, {
    foot: () => CORNER,
    span: [FOLD, walls.east.length],
    fins: [],
    step: 1,
    seed: 307,
  });

  skin(walls.north, {
    foot: () => CORNER,
    span: [0, length],
    fins: [[27, length]],
    step: -1,
    seed: 401,
    tones: MIXED,
  });

  // North of the slot the west side comes down to the street.
  skin(walls.west, {
    foot: () => SOFFIT,
    span: [0, 12.4],
    fins: [[0, 12]],
    step: -1,
    seed: 503,
  });

  skin(walls.west, {
    foot: () => 9.1,
    span: [12.4, walls.west.length],
    fins: [[13, 26]],
    step: -1,
    seed: 601,
  });

  westward(b, walls.west);

  offices(walls.south, glass, [
    [0, 19.6],
    [20.4, 45.1],
    [45.9, walls.south.length],
  ]);
  offices(walls.east, glass, [[0, walls.east.length]]);
  offices(walls.north, glass, [
    [0, 21.3],
    [22.1, 48.8],
  ]);
  offices(walls.west, glass, [[12.8, walls.west.length]]);

  // Round the plant the top floor's louvres, over two of glass.
  offices(walls.north, glass, [[49.6, length]], LOUVRES);
  offices(walls.west, glass, [[0, 12]], LOUVRES);

  for (const [wall, l, r] of [
    [walls.north, 49.6, length],
    [walls.west, 0, 12],
  ] satisfies [Elevation, number, number][]) {
    b.use(SCREEN);
    patch(wall, [l, r], [LOUVRES, TOP - 0.3], 0.05);
    b.use(PLANT);

    for (let u = l + 1; u < r; u += 1.42)
      patch(wall, [u, u + 0.12], [LOUVRES, TOP - 0.3], 0.08);
  }

  slot(walls.south, 20, [6.1, TOP + 0.2]);
  slot(walls.south, 45.5, [2.7, TOP + 0.2]);
  slot(walls.north, 21.7, [CORNER, TOP + 0.2]);
  slot(walls.north, 49.2, [CORNER, TOP + 0.2]);
  slot(walls.west, 12.4, [SOFFIT, TOP + 0.2]);

  // Three red fins that climb to the right, a step to each course.
  b.use(RED);

  for (let k = 0; k < 5; k++)
    for (const u of [46.5, 48.2, 49.9]) {
      const [high, low] = [COURSES[4 - k], COURSES[5 - k]];
      const at = u + k * 0.75;

      fin(walls.south, at, [Math.max(low, south(at)), high], {
        wide: 0.15,
        v: 0.27,
      });
    }
}

export const hekeRua: Civic = {
  id: "heke-rua",
  name: "Heke Rua Archives",
  osm: 1226636318,
  site: [1749023.8, 5428997.6, 11.9],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    skins(b, glass);
    street(b, glass);
    bridge(b, glass);
    shelters(b);
    roof(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
