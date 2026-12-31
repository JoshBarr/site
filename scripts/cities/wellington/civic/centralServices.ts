import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { DARK, panes } from "./kelburnScience";
import { rod } from "./majesticCentre";
import { around, bar, ends, patch, post } from "./officeFronts";
import { flat, type Place } from "./plan";
import type { Civic } from "./types";

// Central Services, the round building at the back of the science block that's
// also the Malaghan Institute: a ring of brick bays on a white foot, open to
// the north-west, with a brick drum and a white arched porch at one end of it
// and a box of plant in steel mesh over the car park at the other.
//
// The bays, the porch, the roof and the white annexe are measured off the
// council's textured model of 2022. The mesh box, its posts and what's under it
// are off Ballofstring's photo of 2014 on Wikimedia Commons, whose sign is left
// off here.
//
// Guessed: the court in the middle, which is only seen from above, the bays
// against the Laby Building, how far the bays' top windows are set back, and
// the flues' number.

const BRICK = 0x646464;
const PALE = 0xb8b8b8;
const PAINT = 0xacacac;
const ROOF = 0x969696;
const SEAM = 0x6c6c6c;
const MESH = 0x9c9c9c;
const STEEL = 0xa4a4a4;
const PANEL = 0x707070;
const SLATE = 0x464646;

/**
 * The ring's corners, each bay left to right as it's seen from outside, with
 * the ground there and what's in the bay.
 */
type Kind = "blank" | "small" | "square" | "tall" | "wide" | "garage" | "porch";

const RING: readonly (readonly [Place, number, Kind])[] = [
  [[-18.8, -7.7], 0, "blank"],
  [[-20.2, -3.4], -1, "blank"],
  [[-20.7, 2.9], -3, "blank"],
  [[-19.1, 8.9], -5.5, "small"],
  [[-16.8, 13.4], -7, "square"],
  [[-12.8, 17.5], -7.8, "small"],
  [[-8, 20.4], -7.8, "small"],
  [[-2.7, 21.9], -7.4, "small"],
  [[2.7, 22], -6.8, "tall"],
  [[8.3, 20.5], -5.8, "wide"],
  [[12.9, 17.9], -5, "wide"],
  [[16.9, 14.2], -4.4, "wide"],
  [[19.7, 9.2], -3.5, "garage"],
  [[21.5, 3.9], -2.6, "square"],
  [[21.7, -1.5], -2.2, "square"],
  [[20.1, -7.2], -1.2, "square"],
  [[17.5, -11.6], -0.2, "square"],
  [[14.45, -15.35], 0.6, "square"],
  [[10.5, -18.75], 1, "porch"],
  [[2.6, -20.4], 1, "blank"],
];

const HUB: Place = [0.4, 0.8];
const INNER = 7.4;

/** The court's wall, on the same lines out from the middle as the bays. */
const COURT = RING.map(([[x, z]], i): Place => {
  if (i === 0) return [-5.9, -2.1];

  if (i === RING.length - 1) return [3.3, -5.4];
  const [dx, dz] = [x - HUB[0], z - HUB[1]];
  const k = INNER / Math.hypot(dx, dz);

  return [HUB[0] + dx * k, HUB[1] + dz * k];
});

/** The return walls at the ring's north end. */
const NOOK: Place = [2.4, -14.7];
const ELBOW: Place = [5.7, -10.7];

const EAVES = 10.45;

/** How a wall's cut, and the glass set back in it. */
function cut(
  wall: Elevation,
  span: Span,
  heights: Span,
  v: number,
  tone: number,
  holes: Opening[],
  seed: number
) {
  wall.b.use(tone);
  wall.skin(span, heights, v, holes, v - 0.28);

  holes.forEach((hole, i) => {
    const wide = hole.u[1] - hole.u[0];
    const tall = hole.y[1] - hole.y[0];

    panes(wall, hole, v - 0.28, {
      frames: Math.max(1, Math.round(wide / 1.1) - 1),
      rails: tall > 1.2 ? [(hole.y[0] + hole.y[1]) / 2] : [],
      seed: seed * 7 + i,
    });
  });
}

function bay(wall: Elevation, foot: number, kind: Kind, seed: number) {
  const { b, length } = wall;
  const span: Span = [0.5, length - 0.5];
  const middle = length / 2;

  // The windows under the eaves are set back behind a white sill.
  panes(wall, { u: span, y: [7.7, EAVES] }, -0.7, {
    frames: 4,
    seed,
    lit: 0.2,
  });

  b.use(PALE);

  wall.moulding(
    span,
    [
      [-0.05, 7.15],
      [0.16, 7.15],
      [0.16, 7.7],
      [-0.7, 7.75],
    ],
    false
  );

  const brick: Opening[] =
    kind === "square"
      ? [{ u: around(middle, 1.1), y: [4, 6.2] }]
      : kind === "small"
        ? [{ u: around(middle, 1.05), y: [4.1, 5.05] }]
        : kind === "wide"
          ? [{ u: [0.75, length - 0.75], y: [3.05, 5.1] }]
          : kind === "tall"
            ? [{ u: [0.75, length - 0.75], y: [3.05, 6.1] }]
            : [];

  cut(wall, span, [2.9, 7.2], 0, BRICK, brick, seed + 40);

  const white: Opening[] =
    kind === "small" || kind === "wide" || kind === "tall"
      ? [{ u: [0.95, length - 0.95], y: [0, 1.75] }]
      : [];

  cut(wall, [0, length], [foot, 2.15], 0.06, PAINT, white, seed + 80);
  b.use(PALE);
  bar(wall, [0, length], [2.1, 2.92], 0.2);

  if (kind === "garage") {
    b.use(PANEL);
    patch(wall, [0.35, length - 0.9], [foot, 1.6], 0.1);
  }

  // Arched doors at the bottom of the hill.
  if (foot < -6.5) {
    b.use(SLATE);

    wall.face(
      [
        [middle - 1.6, foot, 0.09],
        [middle + 1.6, foot, 0.09],
        [middle + 1.6, -2.7, 0.09],
        [middle + 0.95, -2.25, 0.09],
        [middle - 0.95, -2.25, 0.09],
        [middle - 1.6, -2.7, 0.09],
      ],
      [0, 0, 1]
    );
  }
}

/** The brick pier over a corner of the ring, with its white foot and cap. */
function pier(wall: Elevation, foot: number) {
  const { b } = wall;

  for (const [half, [low, high], v, tone] of [
    [0.62, [foot, 2.95], 0.34, PALE],
    [0.55, [2.95, 9.55], 0.26, BRICK],
    [0.75, [9.55, 10.6], 0.62, PALE],
  ] as const) {
    b.use(tone);
    wall.block(
      [-half, half],
      [low, high],
      v,
      -0.7,
      tone === BRICK ? "upright" : "all"
    );
  }
}

function porch(wall: Elevation) {
  const { b } = wall;

  b.use(BRICK);
  patch(wall, [0, 1.6], [1, EAVES], 0.02);
  patch(wall, [6.35, wall.length], [1, EAVES], 0.02);

  // Out of the dark, under a lamp.
  b.use(0x3a3a3a, 0x303030);
  patch(wall, [1.6, 6.35], [3.4, 7.2], -1.6);
  b.use(PANEL);

  for (const [u, side] of [
    [1.6, 1],
    [6.35, -1],
  ])
    wall.face(
      [
        [u, 3.4, 0],
        [u, 3.4, -1.6],
        [u, 7.2, -1.6],
        [u, 7.2, 0],
      ],
      [side, 0, 0]
    );

  b.use(PALE);

  wall.skin(
    [1.6, 6.35],
    [4.85, 7.75],
    0.22,
    [{ u: [2.6, 5.4], y: [4.85, 6.55], rise: 1.4 }],
    -0.15
  );

  bar(wall, [1.6, 6.35], [7.55, 7.9], 0.36, -0.7);

  for (const u of [2.15, 5.85]) {
    post(wall, [u, 0.05], [3.1, 4.9], 0.16);
    wall.block(around(u, 0.4), [2.1, 3.15], 0.5, -0.2);
  }

  panes(wall, { u: [1.6, 6.35], y: [7.9, EAVES] }, -0.7, {
    frames: 3,
    seed: 5,
  });

  // The steps up to it.
  const STEPS = 6;

  for (let i = 0; i < STEPS; i++) {
    const [y, v] = [3.45 - i * 0.38, -0.2 + i * 0.36];
    b.use(i % 2 ? 0x707070 : 0x7a7a7a);

    wall.moulding(
      [1.7, 6.25],
      [
        [v, y - 0.4],
        [v, y],
        [v - 0.4, y],
      ],
      false
    );
  }

  b.use(PALE);
  wall.block([0.7, 1.7], [1, 3.1], 1.5);
  wall.block([6.25, 7.2], [1, 3.1], 1.5);
}

/** A round thing standing up: its side, and a lid. */
function drum(
  b: ModelBuilder,
  [x, z]: Place,
  radius: number,
  [low, high]: Span,
  sides: number
) {
  const ring = Array.from({ length: sides }, (_, i): Place => {
    const angle = (i / sides) * Math.PI * 2;

    return [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius];
  });

  b.loft(
    [low, high].map((y) => ring.map(([p, q]): Vec => [p, y, q])),
    { caps: false }
  );

  flat(b, ring, high);
}

function roof(b: ModelBuilder) {
  RING.slice(1).forEach(([q], i) => {
    const [p] = RING[i];
    const [s, t] = [COURT[i + 1], COURT[i]];
    const last = i === RING.length - 2;

    const height = ([x, z]: Place) =>
      EAVES + (Math.hypot(x - HUB[0], z - HUB[1]) < INNER + 1 ? 0.12 : 0);

    b.use(i % 2 ? ROOF : 0x9a9a9a);

    if (last) {
      flat(b, [p, q, NOOK, ELBOW], EAVES);
      flat(b, [p, ELBOW, s, t], EAVES);

      return;
    }

    flat(b, [p, q, s, t], (x, z) => height([x, z]));

    // The seam between this slope and the next, and its small roof lights.
    const mix = (k: number, across: number): Place => [
      p[0] + (t[0] - p[0]) * k + (q[0] - p[0]) * across * (1 - k * 0.62),
      p[1] + (t[1] - p[1]) * k + (q[1] - p[1]) * across * (1 - k * 0.62),
    ];

    b.use(SEAM);
    flat(b, [mix(0, 0), mix(0, 0.03), mix(1, 0.06), mix(1, 0)], EAVES + 0.15);
    b.use(DARK);

    for (const [k, across] of [
      [0.24 + (i % 3) * 0.05, 0.62],
      [0.66 - (i % 2) * 0.08, 0.4],
    ])
      flat(
        b,
        [
          mix(k, across),
          mix(k, across + 0.11),
          mix(k + 0.045, across + 0.11),
          mix(k + 0.045, across),
        ],
        EAVES + 0.17
      );
  });
}

/** The court: dark glass between white posts, and a floor to it. */
function court(b: ModelBuilder) {
  COURT.slice(1).forEach((p, i) => {
    const wall = new Elevation(b, p, COURT[i]);

    if (wall.length < 0.4) return;

    for (const [k, y] of [
      [0, [0.2, 3]],
      [1, [3.5, 6.4]],
      [2, [6.9, 9.8]],
    ] as const)
      panes(wall, { u: [0, wall.length], y }, 0, {
        frames: 1,
        lit: 0.45,
        seed: 300 + i * 3 + k,
      });

    b.use(PANEL);
    bar(wall, [0, wall.length], [3, 3.5], 0.12);
    bar(wall, [0, wall.length], [6.4, 6.9], 0.12);
    b.use(PALE);
    bar(wall, [-0.1, wall.length + 0.1], [9.8, 10.65], 0.3);
    wall.block([-0.12, 0.12], [0, 9.8], 0.2, 0, "upright");
  });

  b.use(0x747474);

  // In thirds, as one shape of it wouldn't be convex.
  flat(b, COURT.slice(0, 9), 1.7);
  flat(b, [COURT[0], ...COURT.slice(8)], 1.7);
}

/** The plant over the car park, behind its mesh. */
function plant(b: ModelBuilder) {
  const [west, foot, east, corner]: Place[] = [
    [-17.9, -12.9],
    [-20, -8.2],
    [-4.4, -1.2],
    [-2.3, -5.9],
  ];

  const front = new Elevation(b, corner, west);
  const [low, high] = [5.3, 13.9];

  const sides = [
    front,
    new Elevation(b, west, foot),
    new Elevation(b, east, corner),
  ];

  for (const wall of sides) {
    b.use(MESH);
    patch(wall, [0, wall.length], [low, high], 0);
    b.use(0xb0b0b0);

    for (let i = 1; i < 8; i++)
      patch(
        wall,
        [0, wall.length],
        around(low + ((high - low) * i) / 8, 0.06),
        0.02
      );

    b.use(0x8a8a8a);
    const parts = Math.round(wall.length / 1.55);

    for (let i = 1; i < parts; i++)
      patch(wall, around((wall.length * i) / parts, 0.03), [low, high], 0.03);
  }

  // Its back, over the ring's roof, is plain panels with ducts down them.
  const back = new Elevation(b, foot, east);
  b.use(0x585858);
  patch(back, [0, back.length], [low, high], 0);
  b.use(STEEL);

  for (const u of [3.8, 7.1, 11.8, 12.6, 13.4, 14.2])
    back.block(around(u, 0.18), [10.6, 13.6], 0.4, 0, "upright");

  b.use(PANEL);
  flat(b, [west, foot, east, corner], low, false);
  b.use(SLATE);
  flat(b, [west, foot, east, corner], high - 0.7);
  b.use(PALE);

  for (const wall of [...sides, back]) {
    bar(wall, [0, wall.length], [high - 0.25, high + 0.1], 0.06, -0.3);
    patch(wall, [0, 0.1], [low, high], 0.04);
  }

  // What stands on it: screens, and a frame full of flues.
  front.block([0.6, 5.2], [high - 0.7, high + 0.7], -0.7, -3.6);
  front.block([6.6, 8.4], [high - 0.7, high + 0.5], -1.2, -3.2);
  const spot = (u: number, v: number, y: number): Vec => front.at([u, y, v]);

  for (const u of [4.2, 7])
    for (const v of [-1.6, -3.6]) {
      rod(b, spot(u, v, high - 0.7), spot(u, v, 17.9), 0.07);
    }

  for (const y of [15.6, 17.8]) {
    rod(b, spot(4.2, -1.6, y), spot(7, -1.6, y), 0.07);
    rod(b, spot(4.2, -3.6, y), spot(7, -3.6, y), 0.07);
  }

  rod(b, spot(4.2, -1.6, 15.6), spot(7, -1.6, 17.8), 0.05);
  b.sides = 7;
  b.use(STEEL);

  for (const [u, v, top] of [
    [4.7, -2.1, 18.5],
    [5.5, -2.3, 18.2],
    [6.4, -2.1, 18.6],
    [5, -3.1, 18.3],
    [6.1, -3.1, 18],
  ])
    b.cylinder(spot(u, v, high - 0.7), spot(u, v, top), 0.27);

  b.sides = 8;

  // Under it, a wall of panels with its loading doors, and the posts.
  const under = back.length;
  const wall = new Elevation(b, east, foot);
  b.use(PAINT);
  patch(wall, [0, under], [1.5, low], 0.3);
  ends(wall, [0, under], [1.5, low], 0.3);
  b.use(PANEL);
  patch(wall, [5.6, 7.9], [1.5, 4.5], 0.34);
  b.use(DARK);
  patch(wall, [6.72, 6.78], [1.5, 4.5], 0.36);
  panes(wall, { u: [2.6, 5.4], y: [4.2, 5.2] }, 0.34, { frames: 2, seed: 71 });
  panes(wall, { u: [8.2, 11], y: [4.2, 5.2] }, 0.34, { frames: 2, seed: 72 });

  for (const u of [0.35, 8.6, front.length - 0.35]) {
    b.use(STEEL);
    front.block(around(u, 0.17), [1.2, low], -0.1, -0.44, "upright");
    front.block(around(u, 0.17), [low - 0.3, low], -0.1, -4.8, "hung");
  }

  b.use(0xd0d0d0, 0xa0a0a0);

  for (const u of [4.5, 12.6])
    front.face(
      [
        [u - 0.6, low - 0.03, -2.4],
        [u + 0.6, low - 0.03, -2.4],
        [u + 0.6, low - 0.03, -2.7],
        [u - 0.6, low - 0.03, -2.7],
      ],
      [0, -1, 0]
    );
}

/** The white annexe behind the Laby Building. */
function annexe(b: ModelBuilder) {
  const corners: Place[] = [
    [-20.4, 1.4],
    [-24.1, -0.2],
    [-27.1, 6.5],
    [-19.4, 9.95],
  ];

  const [north, west, south] = corners
    .slice(1)
    .map((p, i) => new Elevation(b, corners[i], p));

  b.use(PAINT);
  patch(north, [0, north.length], [-1, 7.2], 0);
  patch(west, [0, west.length], [-3.5, 7.2], 0);

  cut(
    south,
    [0, south.length],
    [-4.6, 7.2],
    0,
    PAINT,
    [
      { u: [2, 6.3], y: [4.2, 6.25] },
      { u: [2, 6.3], y: [0.1, 1.95] },
    ],
    500
  );

  b.use(PANEL);
  south.block([2.6, 6.1], [-4.6, -0.05], 1.4);
  b.use(ROOF);
  flat(b, corners, 7.1);
  b.use(PALE);

  for (const wall of [north, west, south])
    bar(wall, [0, wall.length], [7, 7.3], 0.08, -0.25);
}

export const centralServices: Civic = {
  id: "central-services",
  name: "Central Services Building",
  osm: 116816414,
  site: [1748070.4, 5427425.8, 102.1],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();

    RING.slice(1).forEach(([q, ground], i) => {
      const [p, start, kind] = RING[i];
      const wall = new Elevation(b, p, q);
      const foot = Math.min(start, ground) - 0.4;

      if (kind === "porch") porch(wall);
      else bay(wall, foot, kind, 11 + i * 3);

      b.use(PALE);
      bar(wall, [0, wall.length], [9.95, EAVES + 0.15], 0.36, -0.7);
      pier(wall, start - 0.6);
    });

    b.use(BRICK);
    drum(b, [0.8, -17.2], 3, [1, 10.4], 32);
    b.use(PALE);
    drum(b, [0.8, -17.2], 3.08, [1, 2.85], 32);
    drum(b, [0.8, -17.2], 3.12, [10.2, 10.6], 32);
    b.use(0x868686);
    drum(b, [0.8, -17.2], 2.8, [10.55, 10.66], 32);
    b.use(PALE);
    drum(b, [0.8, -17.2], 0.7, [10.6, 10.74], 12);

    // Where the ring stops, with the way through to the court.
    const nook = new Elevation(b, NOOK, ELBOW);
    const gate = new Elevation(b, ELBOW, [3.3, -5.4]);

    b.use(BRICK);
    patch(nook, [-0.5, nook.length], [1, EAVES], 0);

    gate.skin(
      [0, gate.length],
      [1, EAVES],
      0,
      [{ u: [1.3, 4.5], y: [1, 6.2], rise: 1.6 }],
      -0.6
    );

    b.use(0x3a3a3a, 0x181818);
    patch(gate, [1.3, 4.5], [1, 6.2], -0.6);
    b.use(PALE);
    bar(nook, [-0.5, nook.length], [9.95, EAVES + 0.15], 0.2, -0.3);
    bar(gate, [0, gate.length], [9.95, EAVES + 0.15], 0.2, -0.3);

    roof(b);
    court(b);
    plant(b);
    annexe(b);

    // The low way in between the plant and the ring.
    const hall = new Elevation(b, [3.9, -5.9], [-1.4, -7.9]);

    panes(hall, { u: [0, hall.length], y: [1.6, 5.2] }, 0, {
      frames: 4,
      rails: [4.1],
      lit: 1,
      glow: 0x5c,
      seed: 90,
    });

    b.use(PALE);
    bar(hall, [-0.1, hall.length + 0.1], [5.2, 6.1], 0.25);

    b.use(SLATE);
    flat(
      b,
      [
        [3.9, -5.9],
        [-1.4, -7.9],
        [-3.8, -2.3],
        [1.2, -0.1],
      ],
      6
    );

    // On the roof: a dark hatch, and the cooling plant inside its white rim.
    b.use(DARK);

    b.loft(
      [10.4, 11.7].map((y): Vec[] => [
        [-0.3, y, 10],
        [2.7, y, 10],
        [3.4, y, 13.5],
        [-1, y, 13.5],
      ])
    );

    const cooler = new Elevation(b, [-8.7, 7.4], [-6.4, 9.6]);
    b.use(PALE);
    cooler.block([0, cooler.length], [10.4, 11.5], 0, -3.1);
    b.use(PANEL);
    cooler.block([0.25, cooler.length - 0.25], [11.4, 11.52], -0.25, -2.85);
    b.use(PALE);
    cooler.block([0.7, 2.5], [11.5, 12.3], -0.8, -2.3);

    return { solid: b.build() };
  },
};
