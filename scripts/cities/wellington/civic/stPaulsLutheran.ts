import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  bar,
  barges,
  framed,
  type Gable,
  lancet,
  oblong,
  slopeAt,
  strip,
} from "./chapelParts";
import { single } from "./chapelWindows";
import { Elevation, head, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Paul's Lutheran Church, King Street, Mount Cook: a cream weatherboard
// gable with a pair of trefoil-headed windows under one pointed frame, an iron
// cross on its peak, a low front with a small gable over the pointed doorway,
// and a glazed porch between it and the hall next door.
//
// The front, the porch and the notice are off KartaView's street photos of
// March 2019, and their sizes off the same with the council's aerial photos of
// 2022. The hall with the church's name on it is another block of the
// council's, so it isn't here.
//
// Guessed: the arch over the doors, which a tree hides in the photos and only
// the aerial ones show, and the left window, which is a copy of the right one.

const CREAM = 0x919191;
const WHITE = 0xbcbcbc;
const SHADE = 0x8c8c8c;
const RED = 0x4e4e4e;
const DARK = 0x3a3a3a;
const EDGE = 0x787878;
const BLUE = 0x464646;
const POST = 0x707070;
const GLOW = 0x747474;

/** The big gable's wall, the low front's before it, and the glazed porch's. */
const HIGH: [Place, Place] = [
  [5.2, 4.2],
  [7.2, -5.4],
];

const FRONT: [Place, Place] = [
  [7.84, 4.89],
  [10.3, -4.59],
];

const LINK: [Place, Place] = [
  [7.92, 7.57],
  [8.56, 5.07],
];

const MAIN: Gable = {
  middle: 5.06,
  top: 9.36,
  pitch: 0.87,
  reach: 5,
  out: 0.3,
};

/** A window's head of three lobes, as its two convex halves, over its panes. */
function trefoil(e: Elevation, u: number, half: number, v: number) {
  const [sill, spring, rise] = [5.8, 7.25, 0.8];

  const outline = ([x, y]: Span): Vec => [u + x * half, spring + y * rise, v];

  e.b.use(DARK, GLOW);

  for (const part of [
    [
      [-0.55, 0.52],
      [-0.95, 0.32],
      [-1, 0],
      [1, 0],
      [0.95, 0.32],
      [0.55, 0.52],
    ],
    [
      [-0.55, 0.52],
      [0.55, 0.52],
      [0.55, 0.72],
      [0.3, 0.88],
      [0, 1],
      [-0.3, 0.88],
      [-0.55, 0.72],
    ],
  ] satisfies Span[][])
    e.face(part.map(outline), [0, 0, 1]);

  strip(e, [u - half, u + half], [sill, spring], v);

  // The red sash, and the white moulding round the lobes.
  e.b.use(RED);

  for (const y of [sill + 0.04, 6.62])
    e.block([u - half, u + half], [y - 0.04, y + 0.03], v + 0.03, v, "hung");

  for (const x of [u - half, u + half - 0.05])
    strip(e, [x, x + 0.05], [sill, spring], v + 0.02);

  e.b.use(WHITE);
  e.band(
    (
      [
        [-1, 0],
        [-0.95, 0.32],
        [-0.55, 0.52],
        [-0.55, 0.72],
        [-0.3, 0.88],
        [0, 1],
        [0.3, 0.88],
        [0.55, 0.72],
        [0.55, 0.52],
        [0.95, 0.32],
        [1, 0],
      ] satisfies Span[]
    ).map(([x, y]): Span => [u + x * half, spring + y * rise]),
    0.09,
    v + 0.06,
    v - 0.02
  );
}

/** The pair of windows, in one broad pointed frame with a louvre at its top. */
function pair(e: Elevation) {
  const { middle } = MAIN;
  const [l, r] = [middle - 1.22, middle + 1.22];

  const arch = head({
    u: [l, r],
    y: [5.8, 9],
    rise: 1.9,
    pointed: true,
  });

  e.b.use(CREAM);
  e.shape([[l, 5.7], [r, 5.7], ...arch.toReversed()], 0.05);
  e.b.use(WHITE);
  e.band(arch, -0.17, 0.12, 0.05);

  // The posts at its sides and between the windows, with their caps.
  for (const [u, half] of [
    [l + 0.13, 0.13],
    [r - 0.13, 0.13],
    [middle, 0.1],
  ]) {
    e.block([u - half, u + half], [5.8, 7.06], 0.13, 0.05, "upright");
    e.block([u - half - 0.04, u + half + 0.04], [7.06, 7.14], 0.17, 0.05);
  }

  for (const side of [-1, 1]) trefoil(e, middle + side * 0.53, 0.38, 0.07);

  e.b.use(RED);
  e.face(
    [
      [middle - 0.17, 7.92, 0.09],
      [middle, 7.14, 0.09],
      [middle + 0.17, 7.92, 0.09],
    ],
    [0, 0, 1]
  );
  e.b.use(SHADE);
  strip(e, [middle - 0.17, middle + 0.17], [7.95, 8.55], 0.08);
  e.b.use(WHITE);

  for (let y = 7.97; y < 8.52; y += 0.085)
    e.block([middle - 0.17, middle + 0.17], [y, y + 0.045], 0.12, 0.08, "hung");

  e.block([l - 0.08, r + 0.08], [5.68, 5.8], 0.2);
}

/** The cross on the peak: its arms end in knobs, with a ring about its middle. */
function finial(e: Elevation) {
  const { middle, top } = MAIN;
  const v = 0.28;
  const level = 10.05;
  const [p, q] = [e.place(0, 0), e.place(1, 0)];
  const way: Place = [q[0] - p[0], q[1] - p[1]];
  e.b.use(WHITE);
  bar(e.b, e.at([middle, top - 0.3, v]), e.at([middle, 10.36, v]), 0.035, way);
  bar(
    e.b,
    e.at([middle - 0.33, level, v]),
    e.at([middle + 0.33, level, v]),
    0.03,
    way
  );

  for (const [u, y] of [
    [middle, 10.38],
    [middle - 0.35, level],
    [middle + 0.35, level],
  ])
    e.disc(u, y, 0.075, v + 0.03, { sides: 6, back: v - 0.03 });

  const ring = Array.from({ length: 13 }, (_, i): Span => {
    const angle = -(i / 12) * Math.PI * 2;

    return [middle + Math.cos(angle) * 0.17, level + Math.sin(angle) * 0.17];
  });

  e.band(ring, 0.03, v + 0.02, v - 0.02);
}

function gable(b: ModelBuilder) {
  const e = new Elevation(b, ...HIGH);
  barges(e, MAIN, { wide: 0.24, paint: WHITE, edge: EDGE, back: 0 });
  pair(e);
  finial(e);
}

/** The low front: its doorway under a small gable, and a window each side. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...FRONT);
  const middle = 4.88;

  const small: Gable = {
    middle,
    top: 5.8,
    pitch: 0.65,
    reach: 2.5,
    out: 0.46,
  };

  b.use(CREAM);
  e.face(
    [
      [middle - 2.4, 4.16, 0.03],
      [middle + 2.4, 4.16, 0.03],
      [middle, small.top - 0.05, 0.03],
    ],
    [0, 0, 1]
  );
  barges(e, small, { wide: 0.16, paint: WHITE, edge: EDGE, back: 0.03 });

  b.use(WHITE);
  e.block([-0.05, 9.84], [4.02, 4.14], 0.09);

  for (const u of [0.02, 9.65])
    e.block([u, u + 0.12], [-0.7, 4.02], 0.05, 0, "upright");

  // The doorway: red doors, a white rail, and the pointed light over it.
  const door = lancet(middle, 1.56, [2.95, 4], 0.85);
  framed(e, glass, door, {
    paint: WHITE,
    wide: 0.16,
    out: 0.09,
    sill: 0,
    across: 2,
    glow: 0x74,
  });

  const [l, r] = door.u;
  b.use(DARK);
  strip(e, [l, r], [-0.02, 2.5], 0.03);
  b.use(RED);

  for (const [from, to] of [
    [l, l + 0.13],
    [middle - 0.14, middle + 0.14],
    [r - 0.13, r],
  ])
    e.block([from, to], [-0.02, 2.5], 0.07, 0.03, "upright");

  e.block([l, r], [2.38, 2.5], 0.07, 0.03, "hung");
  b.use(WHITE);
  e.block([l, r], [2.5, 2.95], 0.08);

  for (const [from, to] of [
    [l - 0.16, l],
    [r, r + 0.16],
  ])
    e.block([from, to], [-0.1, 3.15], 0.09, 0, "upright");

  // The step up to it.
  b.use(SHADE);
  e.block([l - 0.3, r + 0.3], [-0.9, -0.02], 0.7);

  for (const u of [middle * 2 - 8.05, 8.05]) {
    const hole = lancet(u, 0.8, [0.5, 3], 0.62);
    single(e, glass, hole, { v: 0.05 });
    b.use(WHITE);
    e.surround(hole, 0.15, 0.08);
    e.block([u - 0.55, u + 0.55], [0.4, 0.5], 0.11);
    b.use(RED);

    for (const y of [0.54, 1.52, 2.32])
      e.block(
        [hole.u[0], hole.u[1]],
        [y - 0.035, y + 0.035],
        0.1,
        0.05,
        "hung"
      );

    for (const x of [hole.u[0], hole.u[1] - 0.05])
      strip(e, [x, x + 0.05], [0.5, 2.35], 0.085);
  }

  notice(b);
}

/** The blue board on two posts before the church, with its name. */
function notice(b: ModelBuilder) {
  const e = new Elevation(b, ...FRONT);
  const [l, r, v] = [0.92, 1.98, 0.95];
  const middle = (l + r) / 2;
  b.use(POST);

  for (const u of [l - 0.1, r])
    e.block([u, u + 0.1], [-1, 2.5], v + 0.05, v - 0.05);

  b.use(BLUE);
  e.shape(
    [
      [l, 0.85],
      [r, 0.85],
      [r, 2.45],
      [middle, 2.95],
      [l, 2.45],
    ],
    v + 0.03,
    v - 0.03
  );
  b.use(WHITE, 0x101010);

  const ring = Array.from({ length: 13 }, (_, i): Span => {
    const angle = -(i / 12) * Math.PI * 2;

    return [middle + Math.cos(angle) * 0.17, 2.5 + Math.sin(angle) * 0.17];
  });

  e.band(ring, 0.025, v + 0.036, v + 0.03);

  for (const [text, y, size] of [
    ["Welcome to", 2.13, 0.075],
    ["St Paul's", 1.95, 0.11],
    ["Lutheran Church", 1.79, 0.095],
    ["Wellington", 1.63, 0.1],
  ] as const)
    e.letters(text, [middle, y, v + 0.035], size, {
      flat: true,
      depth: 0.004,
      weight: 0.14,
    });

  for (const y of [1.45, 1.37, 1.22, 1.14, 0.95])
    strip(e, [middle - 0.28, middle + 0.28], [y, y + 0.035], v + 0.034);
}

/** The glazed porch between the church and the hall, under a white gable. */
function link(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...LINK);

  const roof: Gable = {
    middle: 1.15,
    top: 3.55,
    pitch: 1.05,
    reach: 1.3,
    out: 0.75,
  };

  const { middle, top, reach, out } = roof;
  const low = slopeAt(roof, middle + reach);

  // Its two slopes, white all over, back to the wall.
  for (const side of [-1, 1]) {
    const u = middle + side * reach;

    for (const [down, way] of [
      [0, 1],
      [0.14, -1],
    ]) {
      b.use(way > 0 ? WHITE : SHADE);
      e.face(
        [
          [middle, top - down, out],
          [u, low - down, out],
          [u, low - down, -0.6],
          [middle, top - down, -0.6],
        ],
        [side * way, way, 0]
      );
    }

    b.use(WHITE);
    e.face(
      [
        [u, low, out],
        [u, low - 0.14, out],
        [u, low - 0.14, -0.6],
        [u, low, -0.6],
      ],
      [side, 0, 0]
    );
  }

  barges(e, roof, { wide: 0.2, paint: WHITE, edge: EDGE, back: out - 0.06 });

  // The glass across it, in dark red frames.
  const door = oblong([0.12, 2.2], [-0.35, 2.05]);
  e.glaze(glass, door, { v: 0.1, across: 1, lit: 1, glow: 0x90 });
  b.use(DARK, 0x303030);
  e.face(
    [
      [0.12, 2.05, 0.05],
      [2.2, 2.05, 0.05],
      [2.2, slopeAt(roof, 2.2) - 0.14, 0.05],
      [middle, top - 0.14, 0.05],
      [0.12, slopeAt(roof, 0.12) - 0.14, 0.05],
    ],
    [0, 0, 1]
  );
  b.use(RED);

  for (const u of [0.12, 0.6, 1.25, 1.9, 2.2])
    e.block([u - 0.045, u + 0.045], [-0.5, 2.05], 0.16, 0.05, "upright");

  e.block([0.08, 2.24], [1.99, 2.12], 0.17, 0.05);
  strip(e, [0.56, 0.64], [2.12, slopeAt(roof, 0.56) - 0.14], 0.07);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  gable(b);
  front(b, glass);
  link(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const stPaulsLutheran: Civic = {
  id: "stPaulsLutheran",
  name: "St Paul’s Lutheran Church",
  osm: 257571162,
  site: [1748853.8, 5426033.8, 10.8],
  create,
};
