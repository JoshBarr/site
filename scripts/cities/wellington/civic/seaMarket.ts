import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { CLEAR, pane, room } from "./havanaBar";
import { fitted, seaWall, slimFish } from "./seaMarketFish";
import { PaneBuilder } from "./shapes";
import { papers, prop, rod, setting, shopWalls, tiled } from "./shopParts";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Wellington Sea Market, the fish shop at 220 Cuba Street: one storey, with
// a stepped parapet, a deep sign round the edge of its canopy, and tables in a
// timber box out on the road.
//
// The front's off the user's photo of it as it is now, repainted, and measured
// on that against the council's survey. The north side's off the same photo and
// one from the end of 2025, and the tables off the 2025 aerial photo. The wall
// over the car park is off the user's older photo: nothing later shows it, so
// it may have been painted over since. The works behind, which trades under the
// same name, are the council's block with a front drawn on it.
//
// Guessed: how the shop's laid out inside, the back, and the works' windows
// and doors, which are stretched to fit the council's taller gable.

const WALL = 0x88;
const NAVY = 0x46;
const CREAM = 0xd6;
const TIMBER = 0x50;
const TILES = 0x3e;
const CAP = 0x4e;
const PLANK = 0x72;

const paint = (k: number) => Math.round(k) * 0x010101;

const YAW = 22.8;
const FRONT = 8.75;
const [LEFT, RIGHT] = [-4.75, 4.87];
const BACK = -9.85;
const FAR = -17.7;
const FOOT = -0.7;

/** The walls' top, and the roof between them. */
const TOP = 4.2;
const ROOF = 4.02;

const SOFFIT = 3.3;
const SIGN: Span = [3.3, 4.08];

/** Round the canopy's edge, along and out, with one corner cut off. */
const EDGE: readonly Span[] = [
  [LEFT - 0.15, 0],
  [LEFT - 0.15, 2.35],
  [3.55, 2.6],
  [4.72, 1.65],
  [RIGHT + 0.03, 0],
];

/** The parapet's steps: from, to and how high. */
const STEPS: readonly (readonly [number, number, number])[] = [
  [LEFT, -3.66, 5.02],
  [-3.38, -0.48, 5.2],
  [-0.48, 1.56, 5.38],
  [1.56, 2.62, 5.56],
  [2.62, RIGHT, 5.38],
];

function parapet(e: Elevation) {
  const { b } = e;
  b.use(paint(NAVY));

  for (const [l, r, top] of STEPS) e.block([l, r], [SOFFIT, top], 0, -0.34);

  // One step's rounded off.
  const line: Span[] = [
    [-3.66, 5.02],
    [-3.62, 5.11],
    [-3.52, 5.17],
    [-3.38, 5.2],
  ];

  for (let i = 1; i < line.length; i++) {
    const [[l, y], [r, z]] = [line[i - 1], line[i]];

    for (const [v, side] of [
      [0, 1],
      [-0.34, -1],
    ])
      e.face(
        [
          [l, SOFFIT, v],
          [r, SOFFIT, v],
          [r, z, v],
          [l, y, v],
        ],
        [0, 0, side]
      );

    e.face(
      [
        [l, y, 0],
        [r, z, 0],
        [r, z, -0.34],
        [l, y, -0.34],
      ],
      [y - z, r - l, 0]
    );
  }

  // Plates with the stays that hold the canopy up.
  for (const u of [-4.5, -2.7, -0.42, 1.98, 4.42]) {
    b.use(0xb4b4b4);
    e.block([u - 0.14, u + 0.14], [4.62, 4.88], 0.02);
    b.use(0x9a9a9a);
    rod(e, [u, 4.75, 0.02], [u - 0.03, SIGN[1] + 0.05, 1.5], 0.045, 5);
  }
}

/** The canopy's sign from one of its corners to the next. */
const fascia = (e: Elevation, i: number) =>
  new Elevation(e.b, e.place(...EDGE[i]), e.place(...EDGE[i + 1]));

function canopy(e: Elevation) {
  const { b } = e;
  b.use(0xa2a2a2, 0x2c2c2c);
  e.face(
    EDGE.map(([u, v]) => [u, SOFFIT, v] as const),
    [0, -1, 0]
  );
  b.use(0x5a5a5a);
  e.face(
    EDGE.map(([u, v]) => [u, SIGN[1] - 0.06, v] as const),
    [0, 1, 0]
  );

  // The joins between its sheets.
  b.use(0x8a8a8a, 0x242424);

  for (const u of [-3.4, -1.7, 0, 1.7, 3.3])
    e.face(
      [
        [u, SOFFIT - 0.006, 0],
        [u + 0.03, SOFFIT - 0.006, 0],
        [u + 0.03, SOFFIT - 0.006, 2.4],
        [u, SOFFIT - 0.006, 2.4],
      ],
      [0, -1, 0]
    );

  for (let i = 0; i < EDGE.length - 1; i++) {
    const side = fascia(e, i);
    b.use(paint(NAVY));
    strip(side, [0, side.length], SIGN, 0);
    b.use(paint(NAVY - 0x0c));
    strip(side, [0, side.length], [SIGN[0] + 0.05, SIGN[0] + 0.065], 0.004);
    b.use(paint(CAP));
    side.block([0, side.length], [SIGN[1] - 0.01, SIGN[1] + 0.08], 0.035, -0.1);
  }

  const [, front, corner, end] = [0, 1, 2, 3].map((i) => fascia(e, i));
  const [y, v] = [3.48, 0.008];

  slimFish(front, [1.26, 3.7], 1.44, v, { fish: CREAM, sea: NAVY - 6 });
  b.use(paint(CREAM));
  fitted(front, "WELLINGTON", [2.42, 5.12], y, v, 0.23);
  fitted(front, "SEAMARKET", [5.36, 7.86], y, v, 0.23);

  // On the cut corner the name runs on round to the next side.
  slimFish(corner, [1.1, 3.9], 0.72, v, { fish: CREAM, sea: NAVY - 6 });
  b.use(paint(CREAM));
  fitted(corner, "WELLINGTON SEA", [0.24, corner.length - 0.02], 3.6, v, 0.2);
  fitted(end, "MARKET", [0.03, 0.62], 3.6, v, 0.2);
  fitted(corner, "FAMILY OWNED SINCE 1947", [0.8, 1.46], 3.48, v, 0.14);

  // Round lamps under it.
  for (const [u, out] of [
    [-4.2, 1.15],
    [-2.05, 1.15],
    [1.4, 1.2],
    [3.9, 1.2],
  ]) {
    b.sides = 10;
    b.use(0x4a4a4a);
    b.cylinder(e.at([u, SOFFIT, out]), e.at([u, SOFFIT - 0.04, out]), 0.15);
    b.use(0x808080, 0xffffff);
    b.cylinder(
      e.at([u, SOFFIT - 0.04, out]),
      e.at([u, SOFFIT - 0.075, out]),
      0.13
    );
    b.sides = 8;
  }
}

const DOOR: Opening = { u: [0.02, 0.92], y: [0.08, 2.32] };
const RECESS: Opening = { u: [-0.15, 1.17], y: [0.04, 3.12] };

/** Tall lights side by side in heavy timber, each from a place to another. */
function lights(
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  spans: readonly Span[]
) {
  const { b } = e;
  const y: Span = [1.5, 2.98];
  const holes: Opening[] = spans.map((u) => ({ u, y }));
  b.use(paint(TIMBER));
  e.skin([l, r], [1.42, 3.12], 0.05, holes, -0.08);
  e.block([l - 0.02, r + 0.02], [1.34, 1.43], 0.11);
  e.block([l, r], [3.04, 3.13], 0.075);
  b.use(paint(TIMBER + 0x12));

  for (const { u } of holes) {
    pane(e, glass, { u, y }, -0.03, CLEAR);

    // Each is hung in a sash of its own.
    for (const [from, to] of [
      [u[0], u[0] + 0.035],
      [u[1] - 0.035, u[1]],
    ])
      strip(e, [from, to], y, -0.02);

    strip(e, u, [y[0], y[0] + 0.05], -0.02);
    strip(e, u, [y[1] - 0.04, y[1]], -0.02);
  }

  tiled(e, [l, r], [-0.1, 1.34], 0.02, {
    paint: paint(TILES),
    joint: paint(TILES + 0x20),
    size: [0.3, 0.12],
  });

  // They're glazed by hand: a few catch the light.
  for (let i = 0; i < 22; i++) {
    const u = l + 0.05 + (r - l - 0.4) * roll(i * 7 + l * 100);
    const row = Math.floor(roll(i * 13 + r * 100) * 11);
    b.use(paint(TILES + 0x0c + 0x26 * roll(i * 31)));
    strip(
      e,
      [u, u + 0.12 + 0.14 * roll(i * 3)],
      [row * 0.12 + 0.02, row * 0.12 + 0.07],
      0.03
    );
  }
}

function shopfront(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const left: Opening = { u: [-4.4, -0.6], y: [-0.1, 3.12] };
  const right: Opening = { u: [1.17, 4.4], y: [-0.1, 3.12] };

  b.use(paint(WALL));
  e.skin(
    [LEFT, RIGHT],
    [FOOT, SOFFIT],
    0.04,
    [left, { ...RECESS, y: [-0.1, 3.12] }, right],
    -0.02
  );
  lights(e, glass, left.u, [
    [-4.2, -3.8],
    [-3.7, -3.24],
    [-3.13, -2.68],
    [-2.32, -1.88],
    [-1.77, -1.27],
    [-1.16, -0.7],
  ]);
  lights(e, glass, right.u, [
    [1.36, 1.98],
    [2.08, 2.74],
    [2.85, 3.5],
    [3.61, 4.26],
  ]);
  inside(e);

  // The door stands back between the two, under a fanlight on a stay.
  const v = -0.42;
  const [l, r] = RECESS.u;
  b.use(paint(WALL - 0x10));
  e.face(
    [
      [l, -0.1, 0],
      [l, -0.1, v],
      [l, 3.12, v],
      [l, 3.12, 0],
    ],
    [1, 0, 0]
  );
  b.use(paint(TIMBER - 6));
  e.face(
    [
      [r, -0.1, 0],
      [r, -0.1, v],
      [r, 3.12, v],
      [r, 3.12, 0],
    ],
    [-1, 0, 0]
  );
  e.face(
    [
      [l, 3.12, 0],
      [r, 3.12, 0],
      [r, 3.12, v],
      [l, 3.12, v],
    ],
    [0, -1, 0]
  );
  b.use(0x585858);
  e.face(
    [
      [l, 0.06, 0.04],
      [r, 0.06, 0.04],
      [r, 0.06, v],
      [l, 0.06, v],
    ],
    [0, 1, 0]
  );
  strip(e, [l, r], [-0.1, 0.06], 0.04);

  const light: Opening = { u: [0.18, 0.76], y: [1.12, 2.12] };
  const fan: Opening = { u: [0.08, 0.86], y: [2.5, 2.98] };
  b.use(paint(TIMBER));
  e.skin(RECESS.u, [0.06, 3.12], v, [DOOR, fan], v - 0.06);
  pane(e, glass, fan, v - 0.04, CLEAR);
  b.use(0x3c3c3c);
  e.face(
    [
      [fan.u[0], 2.96, v],
      [fan.u[1], 2.96, v],
      [fan.u[1], 2.62, v + 0.22],
      [fan.u[0], 2.62, v + 0.22],
    ],
    [0, 1, 1]
  );
  b.use(0x929292);
  e.skin(DOOR.u, DOOR.y, v + 0.03, [light], v - 0.02);
  pane(e, glass, light, v, CLEAR);
  b.use(0x7c7c7c);

  for (let i = 1; i < 9; i++) {
    const u = DOOR.u[0] + i * 0.1;
    strip(e, [u, u + 0.012], [0.12, 1.02], v + 0.034);
  }

  b.use(paint(CREAM));
  fitted(e, "220", [0.38, 0.56], 2.19, v + 0.034);
  papers(e, [0.32, 0.66], [1.22, 1.66], v + 0.012, 1, 3, 0.4);
  b.use(0xb0b0b0);
  e.block([0.82, 0.86], [1.06, 1.2], v + 0.09, v + 0.03);
  papers(e, [3.64, 3.9], [1.62, 2.2], -0.015, 1, 11, 0.3);
}

/** The shop: the fish on ice, the menus over the kitchen, and a few tables. */
function inside(e: Elevation) {
  const { b } = e;
  const floor = 0.1;
  room(e, [LEFT + 0.12, RIGHT - 0.12], [floor, 3.24], [-6, -0.44], {
    wall: 0x8c8c8c,
    glow: 0xa8,
  });

  const [l, r] = [-0.7, 2.7];
  b.use(0xb8b8b8, 0x969696);
  e.block([l, r], [floor + 0.12, 0.72], -2.5, -3.5);
  b.use(paint(NAVY), 0x202020);
  strip(e, [1.2, r], [floor + 0.2, 0.7], -2.494);
  b.use(0xd2d2d2, 0xc0c0c0);
  e.face(
    [
      [l, 0.74, -2.5],
      [r, 0.74, -2.5],
      [r, 1.12, -3.5],
      [l, 1.12, -3.5],
    ],
    [0, 1, 0.4]
  );

  for (let i = 0; i < 9; i++)
    for (let k = 0; k < 2; k++) {
      const u = l + 0.06 + i * 0.37;
      const v = -2.6 - k * 0.44;
      const y = 0.79 + k * 0.167;
      const tone = 0x74 + Math.round(0x58 * roll(i * 5 + k * 17));
      b.use(paint(tone), paint(tone * 0.8));
      e.face(
        [
          [u, y, v],
          [u + 0.33, y, v],
          [u + 0.31, y + 0.15, v - 0.38],
          [u + 0.02, y + 0.15, v - 0.38],
        ],
        [0, 1, 0.4]
      );
    }

  // The till's counter, and the fridge by the wall.
  b.use(0x5c5c5c, 0x404040);
  e.block([2.9, 4], [floor, 1.12], -2.7, -3.3);
  b.use(0x484848, 0x343434);
  e.block([4.1, 4.7], [floor, 2.1], -1.5, -2.2);
  b.use(0x808080, 0xd0d0d0);
  strip(e, [4.14, 4.66], [0.3, 1.7], -1.49);

  for (let k = 0; k < 4; k++)
    papers(
      e,
      [4.16, 4.64],
      [0.36 + k * 0.34, 0.6 + k * 0.34],
      -1.485,
      6,
      k * 13,
      0.8
    );

  papers(e, [-4.4, -1.5], [1.3, 2.2], -5.98, 3, 21, 0.7);

  // Menus in chalk over the kitchen's hatch.
  b.use(0x5a5a5a, 0x585858);
  strip(e, [-0.6, 3.6], [1, 1.9], -5.98);

  for (const [from, to] of [
    [-0.8, 0.8],
    [0.9, 2.5],
    [2.6, 3.9],
  ]) {
    b.use(0x3a3a3a, 0x2c2c2c);
    e.block([from, to], [2, 2.9], -5.6, -5.7);
    b.use(0x9a9a9a, 0x9a9a9a);

    for (let k = 0; k < 6; k++)
      for (const side of [0.06, 0.55]) {
        const u = from + (to - from) * side;
        const long = (to - from) * (0.2 + 0.17 * roll(k * 7 + from * 10));
        strip(e, [u, u + long], [2.1 + k * 0.12, 2.135 + k * 0.12], -5.59);
      }
  }

  for (const [u, v] of [
    [-3.6, -1.3],
    [-1.9, -1.3],
    [-3.6, -3.4],
  ])
    setting(e, [u, v], floor, { top: 0x8c, chair: 0x46 });

  b.use(0x808080, 0xffffff);

  for (const u of [-3.2, -0.2, 2.6])
    e.block([u, u + 1.2], [3.12, 3.18], -1.9, -2);
}

/** The side to the works' drive: pipes, a barred window and the gate. */
function northSide(e: Elevation) {
  const { b } = e;
  const long = -BACK;
  b.use(paint(WALL));
  strip(e, [-0.04, long], [FOOT, TOP], 0);

  // A beam along the top, and a pier at the far end.
  e.block([0.35, long - 0.3], [3.24, 4.02], 0.07);
  e.block([long - 0.3, long], [FOOT, 4.02], 0.12);
  b.use(paint(CAP - 8));
  e.block([0.35, long + 0.05], [4.02, TOP + 0.04], 0.16);

  b.use(0x5a5a5a);
  e.block([3.02, 4.62], [1.8, 2.86], 0.03);
  b.use(0x2e2e2e, 0x101010);
  strip(e, [3.1, 4.54], [1.88, 2.78], 0.034);
  b.use(0x6e6e6e);

  for (let i = 0; i < 12; i++) {
    const u = 3.1 + i * 0.12;
    strip(e, [u, u + 0.018], [1.88, 2.78], 0.04);
  }

  for (let k = 1; k < 7; k++)
    strip(e, [3.1, 4.54], [1.88 + k * 0.13, 1.895 + k * 0.13], 0.04);

  // The canopy's gutter runs into a box on the corner, and down.
  b.use(0x484848);
  e.block([-0.12, 0.28], [3.62, 4.1], 0.26, 0.01);
  rod(e, [0.08, 3.62, 0.14], [0.08, 3.3, 0.1], 0.06, 6);
  rod(e, [0.08, 3.3, 0.1], [0.08, 0.3, 0.1], 0.05, 6);
  b.use(0xc4c4c4);
  rod(e, [0.08, 0.32, 0.1], [0.08, -0.05, 0.1], 0.065, 6);
  b.use(paint(WALL + 8));
  rod(e, [2.36, 2.95, 0.1], [2.36, 0.12, 0.1], 0.075, 6);
  rod(e, [0.3, 3.12, 0.05], [long - 0.3, 3.12, 0.05], 0.025, 4);
  b.use(paint(WALL + 0x18));
  e.block([0.5, 0.78], [3.3, 3.7], 0.24, 0.07);

  // The gate's folded back along the wall: bars round a wire mesh.
  const [near, far] = [5.3, 8.5];
  const v = 0.32;
  b.use(0x9c9c9c);

  for (const u of [near, far]) rod(e, [u, FOOT, v], [u, 3, v], 0.045, 5);

  for (const y of [0.42, 2.48]) rod(e, [near, y, v], [far, y, v], 0.028, 4);

  rod(e, [near, 2.48, v], [far, 0.42, v], 0.024, 4);
  rod(e, [near + 1.6, 1.45, v], [near, 0.42, v], 0.024, 4);
  b.use(0x868686);

  for (const y of [2.68, 2.84]) rod(e, [near, y, v], [far, y, v], 0.009, 3);

  for (let i = 0; i < 26; i++)
    for (const side of [-1, 1]) {
      // Across the whole leaf at a slant, cut off at its foot and its top.
      const u = near - 2.06 + i * 0.205;
      const [p, q] = [Math.max(u, near), Math.min(u + 2.06, far)];

      if (q - p < 0.1) continue;

      const y = (x: number) => (side > 0 ? 0.42 + x - u : 2.48 - x + u);
      const w = 0.008;

      const points: Vec[] = [
        [p, y(p) - w, v],
        [q, y(q) - w, v],
        [q, y(q) + w, v],
        [p, y(p) + w, v],
      ];

      e.face(points, [0, 0, 1]);
    }
}

/** The wall over the car park, painted from end to end. */
function southSide(e: Elevation) {
  const { b } = e;
  lamplit(e, 0x8a);
  strip(e, [BACK, 0.04], [FOOT, TOP], 0);
  strip(e, [FAR, BACK], [FOOT, 4.4], 0);

  // Its joints, and rough plaster along its foot.
  lamplit(e, 0x7c);

  for (let k = 0; k < 6; k++)
    strip(e, [FAR, 0], [0.92 + k * 0.53, 0.932 + k * 0.53], 0.006);

  for (let i = 0; i < 26; i++) {
    const u = FAR + 0.4 + i * 0.68;
    const k = i % 6;
    strip(e, [u, u + 0.012], [0.92 + k * 0.53, 1.45 + k * 0.53], 0.006);
  }

  const edge = (i: number): Span => [
    BACK + i * 0.47,
    0.72 + 0.12 * roll(i * 19),
  ];

  for (let i = 0; i < 21; i++) {
    const [[p, y], [q, z]] = [edge(i), edge(i + 1)];
    lamplit(e, 0x7e + Math.round(0x18 * roll(i * 5)));
    e.face(
      [
        [p, FOOT, 0.02],
        [q, FOOT, 0.02],
        [q, z, 0.02],
        [p, y, 0.02],
      ],
      [0, 0, 1]
    );
  }

  // The flashing along its top laps over it.
  lamplit(e, 0x94);
  e.block([BACK, -0.16], [3.7, TOP + 0.03], 0.028);
  lamplit(e, 0x80);

  for (const u of [-8.6, -5.9, -3.2, -2.44, -0.6])
    strip(e, [u, u + 0.015], [3.7, TOP], 0.031);

  // Its end's a pier, taller than the rest.
  lamplit(e, 0x8a);
  e.block([-0.34, 0.04], [FOOT, 5.02], 0.012, 0);

  seaWall(e);

  // Two lamps reach out over it on arms.
  for (const from of [-8.33, -4.48]) {
    b.use(0x8a8a8a);

    for (const u of [from + 0.4, from + 1.55])
      rod(e, [u, TOP, -0.1], [u, TOP + 0.12, 0.9], 0.02, 4);

    b.use(0xa8a8a8);
    e.block([from, from + 1.97], [TOP + 0.1, TOP + 0.2], 1.02, 0.86);
    b.use(0x808080, 0xe0e0e0);
    e.face(
      [
        [from + 0.05, TOP + 0.095, 0.89],
        [from + 1.92, TOP + 0.095, 0.89],
        [from + 1.92, TOP + 0.095, 0.99],
        [from + 0.05, TOP + 0.095, 0.99],
      ],
      [0, -1, 0]
    );
  }
}

/** Paint on the wall that the lamps shine on, so some of it shows at night. */
const lamplit = (e: Elevation, tone: number) =>
  e.b.use(paint(tone), paint(tone * 0.24));

/** Iron from one line across the building to another. */
function sheet(
  e: Elevation,
  [l, r]: Span,
  [back, high]: Span,
  [front, low]: Span,
  tone: number
) {
  const { b } = e;

  const quad = (from: number, to: number, lift: number) =>
    e.face(
      [
        [from, high + lift, back],
        [to, high + lift, back],
        [to, low + lift, front],
        [from, low + lift, front],
      ],
      [0, 1, 0]
    );

  b.use(paint(tone));
  quad(l, r, 0);
  b.use(paint(tone - 0x0c));
  const n = Math.round((r - l) / 0.4);

  for (let i = 1; i < n; i++) {
    const u = l + ((r - l) * i) / n;
    quad(u, u + 0.05, 0.015);
  }
}

function behind(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  sheet(e, [LEFT, RIGHT], [-7.05, ROOF], [-0.34, ROOF - 0.1], 0x5e);
  sheet(e, [LEFT, RIGHT], [BACK, 3.2], [-7.05, 3.5], 0x56);
  b.use(0x747474);
  e.face(
    [
      [LEFT, 3.5, -7.05],
      [RIGHT, 3.5, -7.05],
      [RIGHT, ROOF, -7.05],
      [LEFT, ROOF, -7.05],
    ],
    [0, 0, -1]
  );
  e.block([LEFT, RIGHT], [ROOF - 0.04, ROOF + 0.05], -6.95, -7.1);

  // The insides of the walls round it, over the roofs.
  b.use(0x7a7a7a);

  for (const [u, side] of [
    [LEFT, 1],
    [RIGHT, -1],
  ])
    e.face(
      [
        [u + side * 0.2, 3, BACK],
        [u + side * 0.2, 3, -0.34],
        [u + side * 0.2, TOP, -0.34],
        [u + side * 0.2, TOP, BACK],
      ],
      [side, 0, 0]
    );

  for (const [p, q] of [
    [LEFT, LEFT + 0.2],
    [RIGHT - 0.2, RIGHT],
  ])
    e.face(
      [
        [p, TOP, BACK],
        [q, TOP, BACK],
        [q, TOP, -0.34],
        [p, TOP, -0.34],
      ],
      [0, 1, 0]
    );

  // Two skylights and a vent.
  for (const u of [-2.28, 2.28]) {
    b.use(0x9a9a9a);
    e.block([u - 0.75, u + 0.75], [ROOF - 0.1, ROOF + 0.12], -3.6, -4.4);
    b.use(0x4a4a4a, 0x565656);
    e.face(
      [
        [u - 0.68, ROOF + 0.125, -4.33],
        [u + 0.68, ROOF + 0.125, -4.33],
        [u + 0.68, ROOF + 0.125, -3.67],
        [u - 0.68, ROOF + 0.125, -3.67],
      ],
      [0, 1, 0]
    );
  }

  b.use(0xa6a6a6);
  e.block([2.9, 3.5], [ROOF - 0.05, ROOF + 0.3], -6, -6.6);

  const main = shopWalls(b, YAW, {
    left: LEFT,
    right: RIGHT,
    front: FRONT,
    back: BACK,
  }).back;

  b.use(paint(WALL - 0x0a));
  strip(main, [-RIGHT, -LEFT], [FOOT, TOP], 0);
  main.b.use(0x4a4a4a);
  main.block([-3.9, -2.9], [0.9, 2.9], 0.03);

  // The store at the back, under a roof of its own.
  const store = shopWalls(b, YAW, {
    left: LEFT,
    right: -0.95,
    front: FRONT,
    back: FAR,
  });

  b.use(0x848484);
  strip(store.right, [-BACK, -FAR], [FOOT, 4.3], 0);
  strip(store.back, [0.95, -LEFT], [FOOT, 4.4], 0);
  b.use(0x5a5a5a);
  store.right.block([-BACK + 2.4, -BACK + 5], [0.6, 3.5], 0.03);
  b.use(0x6c6c6c);

  for (let k = 1; k < 14; k++)
    strip(
      store.right,
      [-BACK + 2.45, -BACK + 4.95],
      [0.6 + k * 0.2, 0.62 + k * 0.2],
      0.034
    );

  pane(store.back, glass, { u: [2.2, 3.3], y: [2.4, 3.2] }, 0.02, CLEAR);
  sheet(e, [LEFT - 0.1, -0.85], [FAR - 0.15, 4.42], [BACK, 4.52], 0x9a);
  b.use(0x7e7e7e);
  e.block([LEFT - 0.1, -0.85], [4.28, 4.42], FAR - 0.1, FAR - 0.16);
  store.right.block([-BACK, -FAR + 0.15], [4.3, 4.44], 0.1);
  store.left.block([FAR - 0.15, BACK], [4.32, 4.44], 0.08);
}

/** The fence to the car park, and what stands about on the footpath. */
function footpath(e: Elevation) {
  const { b } = e;
  const end = LEFT - 3.6;
  b.use(paint(WALL + 4));

  for (let i = 0; i < 25; i++) {
    const u = end + 0.02 + i * 0.144;

    for (const [v, side] of [
      [-0.04, 1],
      [-0.07, -1],
    ])
      e.face(
        [
          [u, -0.2, v],
          [u + 0.118, -0.2, v],
          [u + 0.118, 1.66, v],
          [u, 1.66, v],
        ],
        [0, 0, side]
      );
  }

  for (const y of [0.35, 1.4]) e.block([end, LEFT], [y, y + 0.1], -0.07, -0.12);

  prop(e, [end, -0.08], [FOOT, 1.74], 0.06);
  prop(e, [LEFT - 1.8, -0.12], [FOOT, 1.66], 0.05);
  b.use(paint(WALL + 0x24));
  e.block([end - 0.08, LEFT], [1.66, 1.74], 0, -0.15);

  // A cabinet for the power, painted like the wall, and a stand of newspapers.
  b.use(paint(WALL));
  e.block([3.2, 3.76], [-0.3, 1.2], 0.36, 0.04);
  b.use(paint(WALL - 0x14));
  strip(e, [3.2, 3.76], [0.2, 0.215], 0.364);
  const [l, r] = [2.5, 2.92];
  b.use(0xb8b8b8);

  for (const u of [l, r]) {
    rod(e, [u, 0, 0.5], [u, 1.02, 0.24], 0.012, 3);
    rod(e, [u, 0, 0.14], [u, 1.02, 0.24], 0.012, 3);
  }

  for (const y of [0.3, 0.62]) rod(e, [l, y, 0.38], [r, y, 0.38], 0.012, 3);

  e.block([l - 0.02, r + 0.02], [1.02, 1.3], 0.26, 0.24);
  b.use(0x8a8a8a);
  e.block([l + 0.05, r - 0.05], [0.46, 0.84], 0.36, 0.26);
}

/** The timber box out on the road, with tables inside it. */
function parklet(e: Elevation) {
  const { b } = e;
  const [l, r] = [-7.6, 2];
  const [inner, outer] = [2.62, 4.55];
  const deck = 0.1;
  const [low, high] = [-0.55, 0.8];
  const wide = 0.36;

  b.use(0x747474);
  e.face(
    [
      [l, deck, inner],
      [r, deck, inner],
      [r, deck, outer],
      [l, deck, outer],
    ],
    [0, 1, 0]
  );
  b.use(0x5e5e5e);
  strip(e, [l, r], [low, deck], inner);

  for (let i = 1; i < 14; i++) {
    const v = inner + i * 0.14;
    e.face(
      [
        [l, deck + 0.004, v],
        [r, deck + 0.004, v],
        [r, deck + 0.004, v + 0.012],
        [l, deck + 0.004, v + 0.012],
      ],
      [0, 1, 0]
    );
  }

  /** A length of its side: thick boards, one on another, under a wide top. */
  const side = ([p, q]: Span, [back, front]: Span) => {
    b.use(paint(PLANK));
    e.block([p, q], [low, high - 0.06], front, back);
    e.face(
      [
        [p, low, back],
        [q, low, back],
        [q, high, back],
        [p, high, back],
      ],
      [0, 0, -1]
    );
    b.use(paint(PLANK + 0x1a));
    e.block(
      [p - 0.02, q + 0.02],
      [high - 0.06, high],
      front + 0.02,
      back - 0.02
    );
  };

  side([l, r], [outer - wide, outer]);
  side([l, l + wide], [inner + 0.15, outer - wide]);
  side([r - wide, r], [inner + 0.15, outer - wide]);
  b.use(0x3c3c3c);

  for (let k = 1; k < 5; k++) {
    const y = high - 0.06 - k * 0.24;
    strip(e, [l, r], [y, y + 0.012], outer + 0.004);

    for (const [u, way] of [
      [l - 0.004, -1],
      [r + 0.004, 1],
    ])
      e.face(
        [
          [u, y, inner + 0.15],
          [u, y, outer],
          [u, y + 0.012, outer],
          [u, y + 0.012, inner + 0.15],
        ],
        [way, 0, 0]
      );
  }

  // Each board's a shade of its own, and the corners have strips that shine.
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 3; i++) {
      const y = high - 0.05 - (k + 1) * 0.24;
      const from = l + ((r - l) * (i + 0.12 * roll(k * 3 + i))) / 3;
      b.use(paint(PLANK - 0x0c + 0x1c * roll(k * 11 + i * 5)));
      strip(
        e,
        [from, from + (r - l) / 3 - 0.45],
        [y + 0.012, y + 0.226],
        outer + 0.002
      );
    }

  b.use(0xc0c0c0);

  for (const u of [l + 0.08, r - 0.18])
    strip(e, [u, u + 0.09], [low, high - 0.08], outer + 0.008);

  for (const u of [-6.2, -3.2, -0.4])
    setting(e, [u, 3.35], deck, { top: 0x6e, chair: 0x40, glow: 0 });
}

/** The works at the end of the drive: a front to go on the council's block. */
function works(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const face = new Elevation(
    b,
    e.place(-4, -18.38 - FRONT),
    e.place(12.1, -17.76 - FRONT)
  );

  const long = face.length;
  const peak: Span = [8, 11.3];
  const eaves = 9.75;
  const v = 0.08;

  b.use(0xc6c6c6);
  face.shape([[0, 5.9], [long, 5.9], [long, eaves], peak, [0, eaves]], v);
  b.use(0x505050);
  face.band([[0, eaves], peak, [long, eaves]], 0.12, v + 0.1, 0);

  // Its name's on both sides of the same fish, over a long row of windows.
  b.use(paint(NAVY - 4));
  fitted(face, "WELLINGTON", [2.1, 6.1], 9.35, v + 0.01, 0.17);
  fitted(face, "SEAMARKET", [8.5, 12.5], 9.35, v + 0.01, 0.17);
  slimFish(face, [7.3, 9.6], 1.9, v + 0.01, { fish: NAVY - 4, sea: 0xc0 });

  for (const [l, r, open] of [
    [1.1, 5.9, true],
    [6.5, 11.5, true],
    [12, 15.7, false],
  ] as const) {
    if (open) {
      b.use(0x4a4a4a, 0x202020);
      strip(face, [l, r], [7.35, 8.95], v + 0.006);
      pane(face, glass, { u: [l, r], y: [7.35, 8.95] }, v + 0.02, CLEAR);
    } else {
      b.use(0xb4b4b4);
      strip(face, [l, r], [7.35, 8.95], v + 0.006);
    }

    b.use(open ? 0xd2d2d2 : 0x9c9c9c);
    const n = Math.round((r - l) / 0.8);

    for (let i = 0; i <= n; i++) {
      const u = l + ((r - l) * i) / n;
      strip(face, [u - 0.03, u + 0.03], [7.35, 8.95], v + 0.026);
    }

    for (const y of [7.35, 8.15, 8.92])
      strip(face, [l, r], [y, y + 0.05], v + 0.026);

    // Bricks under them.
    b.use(0x727272);
    strip(face, [l, r], [6.4, 7.2], v + 0.006);
    b.use(0x8a8a8a);

    for (let k = 1; k < 8; k++)
      strip(face, [l, r], [6.4 + k * 0.1, 6.412 + k * 0.1], v + 0.01);
  }

  // Under the canopy: a shutter, and the dark door to the cold store.
  b.use(0xbababa);
  strip(face, [7.3, long], [FOOT, 5.5], v);
  b.use(0x5c5c5c);
  strip(face, [7.9, 11.8], [FOOT, 4.7], v + 0.01);
  b.use(0x6e6e6e);

  for (let k = 0; k < 22; k++)
    strip(face, [7.9, 11.8], [0.3 + k * 0.2, 0.36 + k * 0.2], v + 0.014);

  b.use(paint(NAVY - 8));
  strip(face, [12.4, 15.6], [FOOT, 4.8], v + 0.01);
}

export const seaMarket: Civic = {
  id: "sea-market",
  name: "Wellington Sea Market",
  osm: 252076934,
  site: [1748551.2, 5426915.1, 15.3],
  instead: "building",

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const { front, left, right } = shopWalls(b, YAW, {
      left: LEFT,
      right: RIGHT,
      front: FRONT,
      back: BACK,
    });

    parapet(front);
    canopy(front);
    shopfront(front, glass);
    southSide(left);
    northSide(right);
    behind(b, front, glass);
    footpath(front);
    parklet(front);
    works(front, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
