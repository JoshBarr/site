import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import { barges, boards, type Gable, gableWall, slopeAt } from "./chapelParts";
import { sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, ends, patch, rim, sheet } from "./officeFronts";
import { CLEAR, pane } from "./havanaBar";
import { PaneBuilder } from "./shapes";
import { iron, prop, rod } from "./shopParts";
import { plainDoor } from "./riddifordSouth";
import { shade } from "./upperCubaParts";
import type { Civic } from "./types";

// The Newtown Community Centre, on the corner of Rintoul and Colombo Streets:
// a timber hall that William Gray Young drew for the Church of Christ in 1913.
// A square tower stands at the corner, with deep eaves on paired brackets, and
// its tall round-headed windows sit in broad dark frames.
//
// The council's block is behind it, roofs, dormers and all. Rintoul Street's
// side and the tower are off Alixun's photos of April 2025 on Panoramax, since
// the centre opened again in 2023. Colombo Street's side is off Heritage New
// Zealand's photos of 2021 and before, and its aerial photo of 2025.
//
// Guessed: how far the glazed porch and its ramp stand out, whether they're the
// same since 2023, and the door in the tower's south side, behind a palm. The
// two sides away from the streets are the council's own walls, left plain.

const CREAM = 0x929292;
const LINE = 0x6a6a6a;
const EDGE = 0x9c9c9c;
const TRIM = 0x5c5c5c;
const WHITE = 0xc4c4c4;
const BRACKET = 0x424242;
const BASE = 0x464646;
const PANEL = 0x4e4e4e;
const IRON = 0x707070;

const plan = axes(14.2);

/** Where the base stops and the boards start. */
const SKIRT = -0.35;

type Skip = readonly Opening[];

/** Lapped boards on a stretch of wall, a dark base under them. */
function lapped(wall: Elevation, along: Span, y: Span, skip: Skip = []) {
  const { b } = wall;
  b.use(CREAM);
  wall.skin(along, [Math.max(y[0], SKIRT), y[1]], 0, []);
  boards(wall, y, () => along, { paint: LINE, every: 0.21, skip });

  if (y[0] >= SKIRT) return;

  b.use(BASE);
  wall.skin(along, [y[0], SKIRT], 0.01, []);
  b.use(EDGE);
  wall.block(along, [SKIRT - 0.04, SKIRT + 0.05], 0.05, 0);
}

/** The small bars of a sash: panes across and up, and a fan in its round head. */
function bars(wall: Elevation, hole: Opening, [across, up]: Span, v: number) {
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const half = (r - l) / 2;
  const middle = l + half;
  const spring = high - (hole.rise ?? 0);
  const inner = hole.rise ? half / 3 : 0;
  wall.b.use(WHITE);

  for (let i = 1; i < across; i++)
    patch(wall, around(l + ((r - l) * i) / across, 0.016), [low, spring], v);

  for (let i = 1; i < up; i++)
    patch(wall, [l, r], around(low + ((spring - low) * i) / up, 0.016), v);

  if (!inner) return;
  patch(wall, [l, r], around(spring, 0.02), v);

  const arc = head({
    u: around(middle, half * 0.55),
    y: [spring, spring + half * 0.55],
    rise: half * 0.55,
  });

  rim(wall, arc, 0.032, v);

  for (const degrees of [30, 60, 90, 120, 150]) {
    const angle = (degrees * Math.PI) / 180;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    const [near, far] = [half * 0.55, half * 0.98];
    const wide = 0.015;

    sheet(
      wall,
      [
        [middle + x * near + y * wide, spring + y * near - x * wide],
        [middle + x * far + y * wide, spring + y * far - x * wide],
        [middle + x * far - y * wide, spring + y * far + x * wide],
        [middle + x * near - y * wide, spring + y * near + x * wide],
      ],
      v
    );
  }
}

interface Window {
  hole: Opening;
  /** Its small panes, across and up as far as its round head. */
  panes: Span;
  /** How far down its frame comes as a panel, and how wide it is. */
  apron?: number;
  wide?: number;
  /** Lights side by side. */
  lights?: number;
  seed: number;
}

/** What a window covers of the boards. */
const covered = ({ hole, apron = 0.4, wide = 0.24 }: Window): Opening => ({
  u: [hole.u[0] - wide, hole.u[1] + wide],
  y: [hole.y[0] - apron, hole.y[1] + 0.24],
});

/** White sashes in a broad dark frame, with a small ledge over it. */
function windowIn(wall: Elevation, glass: PaneBuilder, window: Window) {
  const { b } = wall;
  const { hole, panes, lights = 1, seed } = window;
  const { u, y } = covered(window);
  sashes(wall, glass, hole, {
    v: 0.06,
    paint: WHITE,
    meet: hole.rise ? 0.46 : 0,
    frame: 0.06,
    lit: 0.6,
    glow: 0x6c,
    seed,
  });
  bars(wall, hole, panes, 0.094);

  for (let i = 1; i < lights; i++)
    patch(
      wall,
      around(hole.u[0] + ((hole.u[1] - hole.u[0]) * i) / lights, 0.05),
      hole.y,
      0.098
    );
  b.use(TRIM);
  wall.skin(u, y, 0.12, [hole], 0.05);
  ends(wall, u, y, 0.12, 0);
  wall.block([u[0] - 0.05, u[1] + 0.05], [y[1], y[1] + 0.08], 0.2);
  wall.block(
    [hole.u[0] - 0.08, hole.u[1] + 0.08],
    [hole.y[0] - 0.08, hole.y[0]],
    0.17,
    0.05
  );
}

/** Two brackets side by side, out under the eaves. */
function pairs(
  wall: Elevation,
  along: readonly number[],
  y: Span,
  out: number
) {
  wall.b.use(BRACKET);

  for (const u of along)
    for (const way of [-1, 1]) wall.block(around(u + way * 0.15, 0.06), y, out);
}

/** The tall windows, and the half-round one next to them. */
const tall = (u: number, seed: number): Window => ({
  hole: { u: around(u, 0.78), y: [1.1, 4.72], rise: 0.78 },
  panes: [4, 6],
  apron: 0.56,
  seed,
});

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const [south, north, west, east] = [6.68, 10.12, 8.61, 12.18];
  const top = 8.78;

  const faces = [
    {
      wall: plan.side(b, [north, 0], [north, -1]),
      along: [-east, -west],
      foot: -2.2,
      low: { half: 0.72, y: [1.35, 2.35], lights: 2, panes: [6, 3] },
    },
    {
      wall: plan.side(b, [0, east], [1, east]),
      along: [south, north],
      foot: -2.2,
      low: { half: 0.42, y: [1.3, 2.55], lights: 1, panes: [3, 4] },
    },
    {
      wall: plan.side(b, [south, 0], [south, 1]),
      along: [west, east],
      foot: -1.8,
    },
    {
      wall: plan.side(b, [0, west], [-1, west]),
      along: [-north, -south],
      foot: 5.6,
    },
  ] satisfies {
    wall: Elevation;
    along: Span;
    foot: number;
    low?: { half: number; y: Span; lights: number; panes: Span };
  }[];

  for (const [i, { wall, along, foot, low }] of faces.entries()) {
    const middle = (along[0] + along[1]) / 2;

    const windows: Window[] = [
      {
        hole: { u: around(middle, 0.5), y: [5.95, 8.12], rise: 0.5 },
        panes: [3, 4],
        apron: 0.42,
        seed: 40 + i,
      },
    ];

    if (low)
      windows.push({
        hole: { u: around(middle, low.half), y: low.y },
        panes: low.panes,
        lights: low.lights,
        apron: 0.5,
        seed: 50 + i,
      });

    lapped(wall, along, [foot, top], windows.map(covered));

    for (const window of windows) windowIn(wall, glass, window);
    b.use(EDGE);

    for (const u of [along[0] + 0.05, along[1] - 0.05])
      wall.block(around(u, 0.06), [Math.max(foot, SKIRT), top], 0.035);
    wall.block(along, [8.58, 8.74], 0.05);
    pairs(wall, [middle - 1.25, middle + 1.25], [8.56, 8.76], 0.55);

    // Its gutter, round the edge of the block's own eaves.
    b.use(WHITE);
    wall.block([along[0] - 0.66, along[1] + 0.66], [8.84, 9.05], 0.66, 0.56);
  }

  b.use(0x8c8c8c);
  b.cylinder(plan.at(8.4, 10.38, 9.9), plan.at(8.4, 10.38, 11.8), 0.03);
}

/** Rintoul Street's side, from the porch at its south end to the tower. */
function rintoulStreet(b: ModelBuilder, glass: PaneBuilder) {
  const wall = plan.side(b, [0, 9.45], [1, 9.45]);
  const windows = [-1.75, 1.7, 5.1].map((u, i) => tall(u, 60 + i * 3));
  lapped(wall, [-8.15, 6.72], [-2, 5.42], windows.map(covered));
  lapped(wall, [10.1, 11.17], [-2, 5.42]);

  for (const window of windows) windowIn(wall, glass, window);
  pairs(wall, [-7.2, -5.3, -3.45, 0, 3.4, 6.1], [5.12, 5.3], 0.42);
  b.use(WHITE);
  wall.block([-8.15, 6.7], [5.22, 5.42], 0.52, 0.42);

  // The downpipe at the porch's corner.
  wall.block(around(-3.12, 0.05), [-1, 5.2], 0.12, 0, "upright");
}

/** The gabled porch at the south end. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const front = plan.side(b, [0, 12.59], [1, 12.59]);
  const [l, r]: Span = [-7.79, -3.25];

  const gable: Gable = {
    middle: -5.52,
    top: 4.98,
    pitch: 0.7,
    reach: 2.68,
    out: 0.4,
  };

  const window: Window = {
    hole: { u: around(gable.middle, 0.5), y: [1.3, 2.5] },
    panes: [4, 4],
    apron: 0.62,
    lights: 2,
    seed: 71,
  };

  const side = plan.side(b, [r, 0], [r, -1]);
  lapped(front, [l, r], [-1.8, 3.4], [covered(window)]);
  lapped(side, [-12.59, -9.45], [-1.8, 3.4]);
  b.use(CREAM);
  gableWall(front, gable, [l, r], 3.38, 0);
  boards(
    front,
    [3.4, gable.top - 0.2],
    (y) => around(gable.middle, Math.max((gable.top - y) / gable.pitch, 0.1)),
    { paint: LINE, every: 0.21 }
  );
  windowIn(front, glass, window);
  barges(front, gable, { wide: 0.2, paint: BRACKET, edge: WHITE });
  b.use(BRACKET);

  for (const u of [gable.middle - 1.65, gable.middle + 1.65])
    front.block(
      around(u, 0.12),
      [slopeAt(gable, u) - 0.42, slopeAt(gable, u) - 0.22],
      0.38
    );

  // Its gutters come round onto the front a little way.
  b.use(WHITE);
  front.block([l - 0.45, l + 0.45], [3.06, 3.2], 0.46, 0);
  front.block([r - 0.45, r + 0.45], [3.06, 3.2], 0.46, 0);
  side.block([-13.02, -9.5], [3.06, 3.2], 0.45, 0.36);
  b.use(EDGE);

  for (const u of [l + 0.05, r - 0.05])
    front.block(around(u, 0.06), [SKIRT, 3.1], 0.035);
  b.use(0x484848);

  for (const u of [gable.middle - 1.05, gable.middle + 1.05])
    front.block(around(u, 0.05), [2.05, 2.35], 0.16);
}

/** Colombo Street's side: the gabled hall, then a lower wall and a wing. */
function colomboStreet(b: ModelBuilder, glass: PaneBuilder) {
  const hall = plan.side(b, [11.16, 0], [11.16, -1]);

  const gable: Gable = {
    middle: -3.755,
    top: 8.46,
    pitch: 0.53,
    reach: 6.12,
    out: 0.33,
  };

  // Three round-headed lights over three square ones, all in one dark frame.
  const frame: Opening = { u: around(gable.middle, 2.32), y: [0.95, 5.14] };

  const lights = [-1.45, 0, 1.45].flatMap((off): Opening[] => {
    const u = around(gable.middle + off, 0.58);

    return [
      { u, y: [1.45, 2.8] },
      { u, y: [3.1, 4.86], rise: 0.58 },
    ];
  });

  lapped(hall, [-9.45, 1.87], [-2, 5.42], [frame]);
  b.use(CREAM);
  gableWall(hall, gable, [-9.42, 1.87], 5.4, 0);
  const vent: Opening = { u: around(gable.middle, 0.3), y: [6.5, 7.25] };
  boards(
    hall,
    [5.42, gable.top - 0.25],
    (y) => around(gable.middle, Math.max((gable.top - y) / gable.pitch, 0.1)),
    { paint: LINE, every: 0.21, skip: [vent] }
  );

  for (const [i, hole] of lights.entries()) {
    sashes(hall, glass, hole, {
      v: 0.06,
      paint: WHITE,
      meet: 0,
      frame: 0.06,
      lit: 1,
      glow: 0x70,
      seed: 80 + (i >> 1),
    });
    bars(hall, hole, hole.rise ? [3, 3] : [2, 2], 0.094);
  }

  b.use(TRIM);
  hall.skin(frame.u, frame.y, 0.12, lights, 0.05);
  ends(hall, frame.u, frame.y, 0.12, 0);
  hall.block([frame.u[0] - 0.08, frame.u[1] + 0.08], [5.14, 5.24], 0.24);
  hall.block([frame.u[0] - 0.06, frame.u[1] + 0.06], [1.32, 1.42], 0.2);

  for (const off of [-2.1, -0.72, 0.72, 2.1])
    hall.block(around(gable.middle + off, 0.08), [1.08, 1.32], 0.18);

  hall.surround(vent, 0.09, 0.08);
  b.use(shade(TRIM, 0.8));
  patch(hall, vent.u, vent.y, 0.02);
  b.use(shade(TRIM, 1.3));
  hall.row([vent.u[0], vent.u[1]], [6.5, 7.25], 0.03, 0.1, 0.03);
  barges(hall, gable, { wide: 0.24, paint: BRACKET, edge: WHITE });

  // Beams' ends in pairs under the gable's boards.
  for (const off of [-4.7, -2.6, 2.6, 4.7]) {
    const y = slopeAt(gable, gable.middle + off) - 0.32;
    pairs(hall, [gable.middle + off], [y - 0.2, y], 0.32);
  }

  // A plain board low on the wall, too small to read.
  b.use(0x747474);
  hall.block([-8.2, -5.9], [-0.05, 0.4], 0.06);

  const low = plan.side(b, [10.83, 0], [10.83, -1]);

  const windows: Window[] = [
    tall(3.62, 90),
    tall(6.4, 93),
    {
      hole: { u: around(9.28, 0.86), y: [3.36, 4.72], rise: 0.86 },
      panes: [2, 1],
      apron: 0.5,
      lights: 2,
      seed: 96,
    },
  ];

  lapped(low, [1.86, 11.12], [-1.8, 5.26], windows.map(covered));

  for (const window of windows) windowIn(low, glass, window);
  b.use(EDGE);
  low.block(around(1.93, 0.07), [SKIRT, 5.2], 0.36);
  low.block(around(11.06, 0.06), [SKIRT, 5.2], 0.035);
  pairs(low, [2.35, 5, 7.85, 10.7], [4.98, 5.14], 0.36);
  b.use(WHITE);
  low.block([1.95, 11.4], [5.02, 5.2], 0.46, 0.38);

  // The way in, inside the glazed porch.
  plainDoor(low, { u: [8.75, 9.8], y: [0.05, 2.25] }, 0.05, TRIM, 1.2);

  const wing = plan.side(b, [10.55, 0], [10.55, -1]);

  const small: Window = {
    hole: { u: around(12.45, 0.62), y: [1.1, 2.4] },
    panes: [4, 3],
    lights: 2,
    seed: 99,
  };

  lapped(wing, [11.12, 14.13], [-1.4, 3.8], [covered(small)]);
  windowIn(wing, glass, small);
  b.use(EDGE);
  wing.block(around(14.07, 0.06), [SKIRT, 3.7], 0.035);
}

/** The ramp up from the corner, and the glazed porch at the top of it. */
function ramp(b: ModelBuilder, glass: PaneBuilder) {
  const wall = plan.side(b, [10.83, 0], [10.83, -1]);
  const out = 1.34;
  const [bottom, turn, end] = [-2.6, 8.2, 12.95];
  const floor = 0.05;
  const start = -0.95;

  const at = (u: number) =>
    u > turn
      ? floor
      : start + ((floor - start) * (u - bottom)) / (turn - bottom);

  for (const [l, r] of [
    [bottom, turn],
    [turn, end],
  ]) {
    b.use(0x7c7c7c);
    wall.face(
      [
        [l, at(l), 0.3],
        [r, at(r), 0.3],
        [r, at(r), out],
        [l, at(l), out],
      ],
      [0, 1, 0]
    );
    b.use(0x6c6c6c);
    wall.face(
      [
        [l, -2, out],
        [r, -2, out],
        [r, at(r), out],
        [l, at(l), out],
      ],
      [0, 0, 1]
    );

    // Dark panels along the edge.
    for (const [v, way] of [
      [out + 0.02, 1],
      [out - 0.04, -1],
    ]) {
      b.use(PANEL);
      wall.face(
        [
          [l, at(l) + 0.08, v],
          [r, at(r) + 0.08, v],
          [r, at(r) + 1.18, v],
          [l, at(l) + 1.18, v],
        ],
        [0, 0, way]
      );
    }

    b.use(shade(PANEL, 1.25));
    wall.face(
      [
        [l, at(l) + 1.19, out - 0.05],
        [r, at(r) + 1.19, out - 0.05],
        [r, at(r) + 1.19, out + 0.05],
        [l, at(l) + 1.19, out + 0.05],
      ],
      [0, 1, 0]
    );
  }

  b.use(shade(PANEL, 1.2));

  for (let u = bottom; u < turn - 0.3; u += 1.2)
    wall.block(around(u, 0.05), [at(u), at(u) + 1.3], out + 0.07, out - 0.06);

  // The porch's glass, on top of the panels: eight sheets between white bars.
  const panes = 8;
  const sill = floor + 1.2;
  const top = 3.34;
  const front = new Elevation(b, wall.place(turn, out), wall.place(end, out));
  const side = new Elevation(b, wall.place(end, out), wall.place(end, 0));

  for (const [face, count] of [
    [front, panes],
    [side, 2],
  ] as const) {
    const stations = Array.from(
      { length: count + 1 },
      (_, i) => (face.length * i) / count
    );

    for (let i = 1; i <= count; i++) {
      const [p, q] = [stations[i - 1], stations[i]];
      pane(face, glass, { u: [p, q], y: [sill, top] }, 0, CLEAR);
    }

    b.use(PANEL);

    for (const u of stations)
      face.block(around(u, 0.04), [-0.3, top], 0.05, -0.05);
    b.use(WHITE);
    face.block([-0.04, face.length + 0.04], [top, top + 0.12], 0.07, -0.07);
    face.block([0, face.length], [sill - 0.04, sill + 0.03], 0.055, 0);
  }

  // The wing's iron carries on down over the west half of it.
  iron(
    wall,
    [10.05, 14.5],
    [
      [0, 3.94],
      [out + 0.25, 3.5],
    ],
    { paint: IRON, rib: shade(IRON, 0.88), under: 0x606060, every: 0.24 }
  );
  b.use(WHITE);
  wall.block([10.05, 14.5], [3.4, 3.54], out + 0.33, out + 0.23);
}

/** Steps up to the door in the tower's south side, and the timber planters. */
function forecourt(b: ModelBuilder) {
  const wall = plan.side(b, [6.68, 0], [6.68, 1]);
  plainDoor(wall, { u: [10.35, 11.45], y: [0, 2.15] }, 0.06, TRIM, 1.1);
  b.use(TRIM);
  wall.surround({ u: [10.35, 11.45], y: [0, 2.15] }, 0.16, 0.1);

  const [near, far] = [10.15, 11.75];
  b.use(0x6e6e6e);
  wall.block([near, far], [-2, 0], 1.1, 0);

  for (let i = 0; i < 5; i++)
    wall.block(
      [near, far],
      [-2, -0.18 - i * 0.18],
      1.1 + (i + 1) * 0.3,
      1.1 + i * 0.3
    );
  b.use(WHITE);

  for (const u of [near, far]) {
    for (const lift of [0.4, 0.68, 0.96])
      rod(wall, [u, lift - 0.02, 1.05], [u, lift - 0.92, 2.6], 0.03);

    for (const [v, y] of [
      [0.1, 0],
      [1.05, 0],
      [2.6, -0.9],
    ])
      prop(wall, [u, v], [y - 0.1, y + 1.02], 0.04);
    rod(wall, [u, 0.94, 0.1], [u, 0.94, 1.05], 0.03);
  }

  for (const [low, high] of [
    [-2.9, -0.6],
    [0.2, 3.4],
  ]) {
    b.use(0x7e7e7e);
    plan.block(b, [low, high], [13.4, 14.5], [-1.9, -0.72]);
    b.use(0x4c4c4c);
    plan.deck(b, [low + 0.08, high - 0.08], [13.48, 14.42], -0.71);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  tower(b, glass);
  rintoulStreet(b, glass);
  porch(b, glass);
  colomboStreet(b, glass);
  ramp(b, glass);
  forecourt(b);

  return { solid: b.build(), glass: glass.build() };
}

export const newtownCommunityCentre: Civic = {
  id: "newtown-community-centre",
  name: "Newtown Community Centre",
  osm: 553203071,
  site: [1748881.8, 5425017.4, 22.9],
  create,
};
