import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Plimmer House: a little Gothic house of boards from about 1868, now the
// Boulcott Street Bistro. All of it is modelled, as the council's block has
// its turret and its steep gable as lumps. Its front is from photos by beedee
// eye (Wikimedia Commons, 2005), of Heritage New Zealand's list (by day and by
// night, 2017, and about 1910) and True Commercial (2018); its plan and
// heights are from the council's block and the aerial photo of 2025. Guessed:
// the sides and the back, which no photo shows and are left plain, the low
// roof there, and how the fretwork's curves go between one drop and the next.

const WHITE = 0xc8c8c8;
const FRAME = 0xd0d0d0;
const LINE = 0x9a9a9a;
const LOUVRE = 0xb0b0b0;
const SLOT = 0x6e6e6e;
const ROOF = 0x4c4c4c;
const RIB = 0x5a5a5a;
const EDGE = 0x3e3e3e;
const WOOD = 0x565656;
const BRICK = 0x6a6a6a;

/** The front's floodlit at night. */
const FLOOD = 0x2c2c2c;

/** How far it's turned: `u` is to the right along the front, `v` toward the street. */
const [COS, SIN] = [Math.cos(0.4138), Math.sin(0.4138)];

const place = (u: number, v: number): Place => [
  -COS * u + SIN * v,
  -SIN * u - COS * v,
];

const spot = (u: number, v: number, y: number): Vec => {
  const [x, z] = place(u, v);

  return [x, y, z];
};

const wallOf = (b: ModelBuilder, from: Place, to: Place) =>
  new Elevation(b, place(...from), place(...to));

interface Gable {
  middle: number;
  half: number;
  eaves: number;
  ridge: number;
}

/** The wing at the front, and the lower one to its left. */
const MAIN: Gable = { middle: 0.68, half: 2.2, eaves: 2.95, ridge: 8 };
const LOW: Gable = { middle: -5.32, half: 1.68, eaves: 2.7, ridge: 4.9 };
const [MAIN_FRONT, MAIN_BACK] = [4.1, -1.8];
const LOW_FRONT = 0.2;
const BACK = -14;

/** A gabled wall, painted, and the lines between its boards. */
function boards(
  wall: Elevation,
  [l, r]: Span,
  { eaves, ridge }: { eaves: number; ridge?: number },
  foot: number,
  glow = 0
) {
  const { b } = wall;
  const middle = (l + r) / 2;

  b.use(WHITE, glow);
  patch(wall, [l, r], [foot, eaves], 0);

  if (ridge)
    sheet(
      wall,
      [
        [l, eaves],
        [r, eaves],
        [middle, ridge],
      ],
      0
    );

  b.use(LINE, glow);

  for (let y = foot + 0.6; y < (ridge ?? eaves) - 0.5; y += 0.3) {
    const share = ridge && y > eaves ? 1 - (y - eaves) / (ridge - eaves) : 1;

    patch(
      wall,
      around(middle, ((r - l) / 2) * share - 0.03),
      [y, y + 0.022],
      0.008
    );
  }
}

/** One side of a roof, from its eaves up to its ridge, with its ribs. */
function slope(
  b: ModelBuilder,
  [a, c, d, e]: [Vec, Vec, Vec, Vec],
  under: Vec
) {
  const along = Math.hypot(c[0] - a[0], c[2] - a[2]);
  const n = Math.max(2, Math.round(along / 0.5));

  const at = (p: Vec, q: Vec, t: number, up: number): Vec => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t + up,
    p[2] + (q[2] - p[2]) * t,
  ];

  b.use(ROOF).quad(under, a, c, d, e);
  b.use(RIB);

  for (let i = 0; i <= n; i++) {
    const [t, w] = [i / n, 0.025 / along];
    const [near, far] = [Math.max(t - w, 0), Math.min(t + w, 1)];

    b.quad(
      under,
      at(a, c, near, 0.035),
      at(a, c, far, 0.035),
      at(e, d, far, 0.035),
      at(e, d, near, 0.035)
    );
  }
}

/** A roof with a gable at each end that runs back from the street. */
function roof(
  b: ModelBuilder,
  { middle, half, eaves, ridge }: Gable,
  [front, back]: Span,
  over: number
) {
  const drop = ((ridge - eaves) * over) / half;
  const under = spot(middle, (front + back) / 2, 0);

  for (const side of [-1, 1]) {
    const u = middle + side * (half + over);
    const low = eaves - drop;

    slope(
      b,
      [
        spot(u, front, low + 0.06),
        spot(u, back, low + 0.06),
        spot(middle, back, ridge + 0.06),
        spot(middle, front, ridge + 0.06),
      ],
      under
    );

    // Its underside, where it hangs over.
    b.use(WHITE).quad(
      spot(middle, (front + back) / 2, 30),
      spot(u, front, low),
      spot(u, back, low),
      spot(middle, back, ridge),
      spot(middle, front, ridge)
    );

    const gutter = wallOf(
      b,
      side < 0 ? [u, back] : [u, front],
      side < 0 ? [u, front] : [u, back]
    );

    b.use(FRAME);
    gutter.block([0, gutter.length], [low - 0.06, low + 0.09], 0.1, 0);
  }
}

/** The fretted boards under a gable's edges, with a spike over its top. */
function fretwork(
  wall: Elevation,
  { half, eaves, ridge }: Gable,
  drops: number,
  over: number,
  size: number
) {
  const { b } = wall;
  const middle = wall.length / 2;
  const v = 0.3;
  const foot = eaves - ((ridge - eaves) * over) / half;

  b.use(FRAME, FLOOD);

  for (const side of [-1, 1]) {
    const [u, y] = [middle + side * (half + over), foot];
    const [du, dy] = [middle - u, ridge - y];
    const long = Math.hypot(du, dy);
    // In from the edge, and down.
    const [nu, ny] = [(side * -dy) / long, (-side * -du) / long];
    const deep = 0.17 * size;

    wall.shape(
      [
        [u, y],
        [middle, ridge],
        [middle, ridge - (deep * long) / Math.abs(du)],
        [u + nu * deep, y + ny * deep],
      ],
      v,
      v - 0.07
    );

    // A curl at its foot.
    wall.disc(u + nu * 0.1, y - 0.06, 0.15 * size, v + 0.02, {
      sides: 10,
      back: v - 0.07,
    });
    b.use(LINE, FLOOD);
    wall.disc(u + nu * 0.1, y - 0.06, 0.06 * size, v + 0.025, { sides: 8 });
    b.use(FRAME, FLOOD);

    let last: Span | undefined;

    for (let i = 0; i <= drops; i++) {
      const t = 0.07 + (i / drops) * 0.8;
      const top: Span = [u + du * t + nu * deep, y + dy * t + ny * deep];
      const low = top[1] - 0.34 * size;

      // A drop with a point, that hangs straight down.
      wall.block(
        around(top[0], 0.026 * size),
        [low, top[1] + 0.12],
        v - 0.01,
        v - 0.05,
        "upright"
      );
      wall.shape(
        [
          [top[0], low - 0.12 * size],
          [top[0] + 0.065 * size, low],
          [top[0], low + 0.08 * size],
          [top[0] - 0.065 * size, low],
        ],
        v,
        v - 0.05
      );

      // The curve from one to the next.
      if (last) {
        const [p, q] = [last, [top[0], low + 0.1] as const];

        const line = Array.from({ length: 5 }, (_, k): Span => {
          const angle = (k / 4) * (Math.PI / 2);

          return [
            p[0] + (q[0] - p[0]) * (1 - Math.cos(angle)),
            p[1] - 0.24 * size + (q[1] - p[1] + 0.24 * size) * Math.sin(angle),
          ];
        });

        wall.band(line, side * 0.045 * size, v - 0.01, v - 0.05);
      }

      last = [top[0], top[1]];
    }
  }

  // The spike: a post that hangs below the point and stands up over it.
  const [out, wide] = [v - 0.03, 0.075 * size];

  b.use(FRAME, FLOOD);
  wall.block(
    around(middle, wide),
    [ridge - 0.75 * size, ridge + 0.55 * size],
    out + wide,
    out - wide
  );
  wall.block(
    around(middle, wide * 1.7),
    [ridge + 0.1 * size, ridge + 0.2 * size],
    out + wide * 1.7,
    out - wide * 1.7
  );

  for (const [from, to] of [
    [ridge + 0.55 * size, ridge + 1.25 * size],
    [ridge - 0.75 * size, ridge - 1.1 * size],
  ])
    for (const [p, q] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map((corner, i, all) => [corner, all[(i + 1) % 4]] as const))
      wall.face(
        [
          [middle + p[0] * wide, from, out + p[1] * wide],
          [middle + q[0] * wide, from, out + q[1] * wide],
          [middle, to, out],
        ],
        [p[0] + q[0], 0, p[1] + q[1]]
      );
}

/** A sash window in its frame. */
function sash(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  { lit = 1, glow = 0xa8 }: { lit?: number; glow?: number } = {}
) {
  const { b } = wall;
  const middle = (hole.y[0] + hole.y[1]) / 2;

  wall.glaze(glass, hole, { v: 0.06, across: 1, lit, glow });
  b.use(FRAME, FLOOD);
  wall.surround(hole, 0.1, 0.1);
  wall.block(
    [hole.u[0], hole.u[1]],
    [middle - 0.03, middle + 0.03],
    0.085,
    0.05
  );
  wall.block(
    [hole.u[0] - 0.16, hole.u[1] + 0.16],
    [hole.y[0] - 0.1, hole.y[0]],
    0.17
  );
}

/** A shutter with its slats. */
function shutter(wall: Elevation, u: number, half: number, [low, high]: Span) {
  const { b } = wall;

  b.use(LOUVRE, FLOOD);
  wall.block(around(u, half), [low, high], 0.07);
  b.use(SLOT, FLOOD);

  for (let y = low + 0.12; y < high - 0.12; y += 0.11)
    patch(wall, around(u, half - 0.06), [y, y + 0.045], 0.076);
}

function mainWing(b: ModelBuilder, glass: PaneBuilder) {
  const { middle, half, eaves, ridge } = MAIN;
  const [l, r] = around(middle, half);
  const front = wallOf(b, [l, MAIN_FRONT], [r, MAIN_FRONT]);
  const at = half;

  boards(front, [0, front.length], MAIN, -1, FLOOD);

  const back = wallOf(b, [r, MAIN_BACK], [l, MAIN_BACK]);
  boards(back, [0, back.length], MAIN, 2);

  const [left, right] = [
    wallOf(b, [l, MAIN_BACK], [l, MAIN_FRONT]),
    wallOf(b, [r, MAIN_FRONT], [r, MAIN_BACK]),
  ];

  boards(left, [0, left.length], { eaves }, -1);
  boards(right, [0, right.length], { eaves }, -1);

  roof(b, MAIN, [MAIN_FRONT + 0.32, MAIN_BACK - 0.2], 0.3);
  fretwork(front, MAIN, 8, 0.3, 1);

  // The bedroom's window, with a hood and shutters.
  const upper: Opening = { u: around(at, 0.45), y: [3.85, 5.8] };

  sash(front, glass, upper, { glow: 0x90 });
  front.block(around(at, 0.68), [5.9, 6.0], 0.2);
  shutter(front, at - 0.8, 0.2, [3.8, 5.75]);
  shutter(front, at + 0.8, 0.2, [3.8, 5.75]);
  shutter(front, at - 1.68, 0.17, [0.55, 2.2]);
  shutter(front, at + 1.68, 0.17, [0.55, 2.2]);

  // The bay under it: a wide window, and a narrow one on each slanted side.
  const plan: Place[] = [
    [middle - 1.32, MAIN_FRONT],
    [middle - 0.72, MAIN_FRONT + 0.95],
    [middle + 0.72, MAIN_FRONT + 0.95],
    [middle + 1.32, MAIN_FRONT],
  ];

  for (let i = 1; i < plan.length; i++) {
    const wall = wallOf(b, plan[i - 1], plan[i]);
    const inset = i === 2 ? 0.19 : 0.3;

    boards(wall, [0, wall.length], { eaves: 2.6 }, -0.9, FLOOD);
    b.use(FRAME, FLOOD);
    wall.block([0, wall.length], [2.36, 2.62], 0.05);
    wall.block([0, wall.length], [0.42, 0.5], 0.09);
    sash(
      wall,
      glass,
      { u: [inset, wall.length - inset], y: [0.55, 2.25] },
      { glow: 0xb8 }
    );
  }

  const eave: Vec[] = [
    [middle - 1.62, MAIN_FRONT + 0.02],
    [middle - 0.86, MAIN_FRONT + 1.24],
    [middle + 0.86, MAIN_FRONT + 1.24],
    [middle + 1.62, MAIN_FRONT + 0.02],
  ].map(([u, v]) => spot(u, v, 2.62));

  const top: Vec[] = [
    [middle - 0.72, MAIN_FRONT + 0.02],
    [middle - 0.6, MAIN_FRONT + 0.12],
    [middle + 0.6, MAIN_FRONT + 0.12],
    [middle + 0.72, MAIN_FRONT + 0.02],
  ].map(([u, v]) => spot(u, v, 3.62));

  for (let i = 1; i < eave.length; i++)
    slope(
      b,
      [eave[i - 1], eave[i], top[i], top[i - 1]],
      spot(middle, MAIN_FRONT, 1)
    );

  b.use(FRAME, FLOOD).polygon(spot(middle, MAIN_FRONT, 9), eave);

  for (let i = 1; i < eave.length; i++) {
    const [p, q] = [eave[i - 1], eave[i]];

    b.quad(
      spot(middle, MAIN_FRONT, 2.6),
      [p[0], 2.55, p[2]],
      [q[0], 2.55, q[2]],
      [q[0], 2.66, q[2]],
      [p[0], 2.66, p[2]]
    );
  }

  // The chimney on the uphill side, with a metal cowl.
  const [stackU, stackV] = [r + 0.32, 1.3];

  const stack = (grow: number, y: number): Vec[] =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([p, q]) =>
      spot(stackU + p * (0.3 + grow), stackV + q * (0.36 + grow), y)
    );

  b.use(WHITE);
  b.loft([stack(0, -0.5), stack(0, 6.5)]);
  b.loft([stack(0.06, 6.5), stack(0.06, 6.68)]);
  b.use(SLOT).cylinder(
    spot(stackU, stackV, 6.68),
    spot(stackU, stackV, 7.1),
    0.13
  );
  b.cylinder(
    spot(stackU - 0.22, stackV, 7.2),
    spot(stackU + 0.22, stackV, 7.26),
    0.17
  );

  // Its ridge.
  b.use(EDGE);
  b.cylinder(
    spot(middle, MAIN_FRONT + 0.3, ridge + 0.08),
    spot(middle, MAIN_BACK - 0.2, ridge + 0.08),
    0.07
  );
}

/** The eight-sided turret in the corner, and the porch at its foot. */
function turret(b: ModelBuilder, glass: PaneBuilder) {
  const [u, v] = [-2.3, -0.52];

  const ring = (radius: number): Place[] =>
    Array.from({ length: 8 }, (_, i): Place => {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;
      const reach = radius / Math.cos(Math.PI / 8);

      return [u - Math.sin(angle) * reach, v - Math.cos(angle) * reach];
    });

  const [walls, eaves] = [ring(1.27), ring(1.5)];

  walls.forEach((from, i) => {
    const to = walls[(i + 1) % 8];
    const wall = wallOf(b, from, to);

    boards(wall, [0, wall.length], { eaves: 5.6 }, -0.6, FLOOD >> 1);
    b.use(FRAME);
    wall.block([-0.03, wall.length + 0.03], [5.38, 5.6], 0.06);

    // The narrow pointed window looks at the street.
    if (i !== 3) return;

    const hole: Opening = {
      u: around(wall.length / 2, 0.17),
      y: [3.85, 5.05],
      rise: 0.34,
      pointed: true,
    };

    wall.glaze(
      glass,
      { ...hole, y: [3.85, 4.71] },
      { v: 0.05, across: 1, lit: 1 }
    );
    b.use(0x343434, 0x8c8c8c);
    sheet(
      wall,
      [
        [hole.u[0], 4.71],
        [hole.u[1], 4.71],
        [wall.length / 2, 5.05],
      ],
      0.02
    );
    b.use(FRAME, FLOOD);
    wall.surround(hole, 0.07, 0.08);
    wall.block(around(wall.length / 2, 0.28), [3.76, 3.85], 0.12);
  });

  const peak = spot(u, v, 7);

  eaves.forEach((p, i) => {
    const q = eaves[(i + 1) % 8];
    const [low, high] = [spot(...p, 5.58), spot(...q, 5.58)];

    b.use(ROOF).triangle(spot(u, v, 5), low, high, peak);
    b.use(FRAME).triangle(spot(u, v, 9), low, high, spot(u, v, 5.58));

    // A ridge down each corner.
    b.use(RIB).cylinder(low, peak, 0.035);
  });

  b.use(EDGE).cylinder(spot(u, v, 6.9), spot(u, v, 7.25), 0.05);

  // The porch: a lean-to roof from the turret out to a post at its corner.
  const [l, r] = [-3.65, MAIN.middle - MAIN.half];
  const [far, near] = [0.55, 2.35];
  const under = spot((l + r) / 2, 1.5, 0);

  slope(
    b,
    [
      spot(l - 0.12, near, 2.2),
      spot(r, near, 2.2),
      spot(r, far, 2.95),
      spot(l - 0.12, far, 2.95),
    ],
    under
  );
  b.use(WHITE).quad(
    spot((l + r) / 2, 1.5, 20),
    spot(l - 0.12, near, 2.14),
    spot(r, near, 2.14),
    spot(r, far, 2.89),
    spot(l - 0.12, far, 2.89)
  );

  const fascia = wallOf(b, [l - 0.12, near], [r, near]);

  b.use(EDGE);
  fascia.block([0, fascia.length], [2.02, 2.22], 0.04);

  const side = wallOf(b, [l, LOW_FRONT], [l, near - 0.1]);

  boards(side, [0, side.length], { eaves: 2.3 }, -1);

  const inner = wallOf(b, [l + 0.1, near - 0.1], [l + 0.1, LOW_FRONT]);

  boards(inner, [0, inner.length], { eaves: 2.4 }, -1, FLOOD);
  b.use(WOOD);
  wallOf(b, [l, near - 0.1], [l + 0.12, near - 0.1]).block(
    [0, 0.12],
    [-1, 2.1],
    0.02
  );

  // The door in its shade, with coloured panes, and the menu beside it.
  const door = wallOf(b, [l + 0.1, 1.15], [r, 1.15]);

  boards(door, [0, door.length], { eaves: 2.6 }, -0.8, 0x303030);
  b.use(WOOD);
  door.block(around(1.45, 0.52), [-0.45, 1.98], 0.05);

  const tones = [0x8a8a8a, 0x4a4a4a, 0xa0a0a0, 0x5c5c5c, 0x787878];

  for (const row of [0, 1, 2])
    for (const column of [0, 1, 2]) {
      const middle = row === 1 && column === 1;
      const tone = middle ? 0xb0b0b0 : tones[(row * 2 + column * 3) % 5];

      b.use(tone, tone);
      patch(
        door,
        around(1.45 + (column - 1) * 0.25, 0.115),
        [0.55 + row * 0.44, 0.55 + row * 0.44 + 0.41],
        0.056
      );
    }

  b.use(WOOD);
  door.block(around(0.42, 0.2), [0.65, 1.25], 0.06);
  b.use(0xa8a8a8, 0x404040);
  patch(door, around(0.42, 0.14), [0.72, 1.18], 0.066);
  b.use(BRICK);
  b.quad(
    spot((l + r) / 2, 1.5, -5),
    spot(l, near + 0.3, -0.42),
    spot(r, near + 0.3, -0.3),
    spot(r, 1.1, -0.3),
    spot(l, 1.1, -0.42)
  );
}

/** The low wing to the left, the roof across, and what's behind. */
function restOfHouse(b: ModelBuilder, glass: PaneBuilder) {
  const { middle, half, eaves } = LOW;
  const [l, r] = around(middle, half);
  const front = wallOf(b, [l, LOW_FRONT], [r, LOW_FRONT]);

  boards(front, [0, front.length], LOW, -1.4, FLOOD >> 1);
  fretwork(front, LOW, 5, 0.22, 0.72);

  for (const u of [-0.52, 0, 0.52])
    sash(
      front,
      glass,
      { u: around(half + u, u === 0 ? 0.2 : 0.17), y: [0.5, 2.05] },
      { glow: 0x70 }
    );

  shutter(front, half - 0.98, 0.18, [0.45, 2.1]);
  shutter(front, half + 0.98, 0.18, [0.45, 2.1]);

  const lane = wallOf(b, [l, BACK], [l, LOW_FRONT]);

  boards(lane, [0, lane.length], { eaves }, -1.4);
  roof(b, LOW, [LOW_FRONT + 0.3, -9.2], 0.2);

  // The roof across the house, from the low wing to a gable on the bank.
  const [near, far] = [-1.66, -6.94];
  const [east, west] = [middle, 1.95];
  const across = (near + far) / 2;
  const top = 4.88;
  const under = spot(-1.6, across, 0);

  for (const v of [near, far]) {
    const low = v + Math.sign(v - across) * 0.22;

    slope(
      b,
      [
        spot(east, low, 2.66),
        spot(west + 0.15, low, 2.66),
        spot(west + 0.15, across, top),
        spot(east, across, top),
      ],
      under
    );
  }

  const bank = wallOf(b, [west, near], [west, far]);

  boards(bank, [0, bank.length], { eaves: 2.75, ridge: top - 0.06 }, 0);

  // The low back part, with four skylights.
  const uphill = 3.8;
  const [start, side] = [-1.9, wallOf(b, [uphill, -1.9], [uphill, BACK])];

  boards(side, [0, side.length], { eaves: 2.75 }, -0.2);
  boards(
    wallOf(b, [MAIN.middle + MAIN.half, start], [uphill, start]),
    [0, uphill - MAIN.middle - MAIN.half],
    { eaves: 2.75 },
    -0.2
  );

  const rear = wallOf(b, [uphill, BACK], [l, BACK]);

  boards(rear, [0, rear.length], { eaves: 2.75 }, -1);

  const crown = 3.35;
  const ridgeU = (l + uphill) / 2;

  slope(
    b,
    [
      spot(uphill + 0.15, start + 0.1, 2.72),
      spot(uphill + 0.15, BACK - 0.15, 2.72),
      spot(ridgeU, BACK + 3, crown),
      spot(ridgeU, start - 3, crown),
    ],
    spot(ridgeU, -8, 0)
  );
  slope(
    b,
    [
      spot(l - 0.1, BACK - 0.15, 2.72),
      spot(l - 0.1, -8, 2.72),
      spot(ridgeU, -8, crown),
      spot(ridgeU, BACK + 3, crown),
    ],
    spot(ridgeU, -10, 0)
  );
  slope(
    b,
    [
      spot(uphill + 0.15, BACK - 0.15, 2.72),
      spot(l - 0.1, BACK - 0.15, 2.72),
      spot(ridgeU, BACK + 3, crown),
      spot(ridgeU, BACK + 3, crown),
    ],
    spot(ridgeU, -10, 0)
  );

  for (const [u, v] of [
    [1.9, -8.2],
    [2.7, -8.5],
    [2.6, -10.2],
    [2.6, -11.9],
  ]) {
    const y =
      2.72 + ((uphill + 0.15 - u) / (uphill + 0.15 - ridgeU)) * (crown - 2.72);

    const lid = (grow: number, up: number): Vec[] =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([p, q]) =>
        spot(u + p * (0.32 + grow), v + q * (0.32 + grow), y + up)
      );

    b.use(FRAME).loft([lid(0.06, -0.1), lid(0.06, 0.14)]);
    b.use(EDGE, 0x202020).loft([lid(0, 0.14), lid(0, 0.17)]);
  }
}

/** The picket fence along the pavement, the bistro's sign and its lamp. */
function frontGarden(b: ModelBuilder) {
  const line = 6;

  // The pavement climbs from left to right.
  const ground = (u: number) => -0.42 + u * 0.105;

  const picket = (u: number, half: number, tall: number) => {
    const wall = wallOf(b, [u - half, line], [u + half, line]);
    const foot = ground(u) - 0.25;
    const top = ground(u) + tall;

    for (const [v, facing] of [
      [0.02, 1],
      [-0.02, -1],
    ])
      wall.face(
        [
          [0, foot, v],
          [half * 2, foot, v],
          [half * 2, top - half, v],
          [half, top + half * 0.6, v],
          [0, top - half, v],
        ],
        [0, 0, facing]
      );
  };

  b.use(FRAME, 0x141414);

  for (const [from, to] of [
    [-7.9, -3.45],
    [-1.85, 4.95],
  ]) {
    const n = Math.round((to - from) / 0.135);

    for (let i = 1; i < n; i++)
      picket(from + ((to - from) * i) / n, 0.038, 0.92);

    for (const up of [0.28, 0.7]) {
      const [p, q] = [ground(from) + up, ground(to) + up];

      b.loft([
        [
          spot(from, line - 0.03, p),
          spot(from, line - 0.09, p),
          spot(from, line - 0.09, p + 0.07),
          spot(from, line - 0.03, p + 0.07),
        ],
        [
          spot(to, line - 0.03, q),
          spot(to, line - 0.09, q),
          spot(to, line - 0.09, q + 0.07),
          spot(to, line - 0.03, q + 0.07),
        ],
      ]);
    }

    const posts = Math.round((to - from) / 2.2);

    for (let i = 0; i <= posts; i++) {
      const u = from + ((to - from) * i) / posts;
      const [foot, top] = [ground(u) - 0.3, ground(u) + 1.12];

      const square = (y: number, half = 0.055): Vec[] =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([p, q]) => spot(u + p * half, line + q * half, y));

      b.loft([square(foot), square(top), square(top + 0.09, 0.005)]);
    }
  }

  // The path to the door, of bricks.
  b.use(BRICK).quad(
    spot(-2.6, 4, -5),
    spot(-3.4, line + 0.2, ground(-3.4) + 0.05),
    spot(-1.9, line + 0.2, ground(-1.9) + 0.05),
    spot(-1.6, 2.4, -0.28),
    spot(-3.6, 2.4, -0.4)
  );

  // The sign stands behind the fence, left of the gate.
  const sign = wallOf(b, [-5.3, 5], [-3.95, 5]);
  const middle = sign.length / 2;
  const foot = -0.7;

  b.use(EDGE);

  for (const u of [0.03, sign.length - 0.03])
    sign.block(around(u, 0.045), [foot - 0.4, 1.32], 0.05, -0.05);

  sign.block([0, sign.length], [0.1, 0.42], 0.03, -0.03);
  sign.block([0, sign.length], [1.24, 1.3], 0.05, -0.05);
  b.use(0xd4d4d4, 0x505050);
  sign.block([0.08, sign.length - 0.08], [0.44, 1.22], 0.03, -0.03);

  const oval = (wide: number, tall: number, sides = 24): Span[] =>
    Array.from({ length: sides + 1 }, (_, i): Span => {
      const angle = (i / sides) * Math.PI * 2;

      return [middle - Math.cos(angle) * wide, 0.83 + Math.sin(angle) * tall];
    });

  b.use(EDGE);

  const ring = oval(0.54, 0.34);

  for (const [k, outer] of ring.entries()) {
    if (k === 0) continue;

    const inside = oval(0.52, 0.32);

    sheet(sign, [ring[k - 1], outer, inside[k], inside[k - 1]], 0.036);
  }

  sign.letters("BOULCOTT", [middle, 0.93, 0.033], 0.11, {
    weight: 0.14,
    depth: 0.005,
    flat: true,
  });
  sign.letters("STREET", [middle, 0.81, 0.033], 0.075, {
    weight: 0.14,
    depth: 0.005,
    flat: true,
  });
  sign.letters("BISTRO & WINEBAR", [middle, 0.67, 0.033], 0.07, {
    weight: 0.14,
    depth: 0.005,
    flat: true,
  });

  // A round lamp on a post.
  b.use(EDGE).cylinder(spot(-6.1, 3.4, -1.2), spot(-6.1, 3.4, 1.35), 0.035);
  b.use(0x808080, 0xffffff);
  b.loft(
    [-1, -0.6, 0, 0.6, 1].map((t) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (i / 8) * Math.PI * 2;
        const radius = 0.2 * Math.sqrt(Math.max(1 - t * t, 0.01));

        return spot(
          -6.1 + Math.cos(angle) * radius,
          3.4 + Math.sin(angle) * radius,
          1.53 + t * 0.2
        );
      })
    )
  );
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  mainWing(b, glass);
  turret(b, glass);
  restOfHouse(b, glass);
  frontGarden(b);

  return { solid: b.build(), glass: glass.build() };
}

export const plimmerHouse: Civic = {
  id: "plimmerHouse",
  name: "Plimmer House",
  osm: 608581989,
  site: [1748544.8, 5427954.6, 31.8],
  instead: "building",
  create: build,
};
