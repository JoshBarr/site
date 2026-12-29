import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// St Hilda's Anglican Church on The Parade, Island Bay: Frederick de Jersey
// Clere's timber church of 1910, whose brick front came down for First Light
// Studio's new west end of 2023, a white gable round a folded gold screen with
// a pattern cut through it.
//
// The council's 2022 model has the brick front, which the tiles leave out:
// `gone`. The new end stands 4.2 m further out, as the council's aerial photos
// of 2025 show. Its screen is off David Hensel's photos for the Institute of
// Architects' awards (2024), by day and by night, and its sides off Alixun's
// on Panoramax (April 2025).
//
// Guessed: how deep the screen's folds are and how far back in the gable it
// stands, and what's behind its holes, which are only painted: dark by day,
// and lit at night as in the photo.

const WHITE = 0xcacaca;
const BOARDS = 0xb6b6b6;
const TILES = 0x505050;
const COURSE = 0x3e3e3e;
const GOLD = [0xb2b2b2, 0x9c9c9c];
const SCORED = [0x9c9c9c, 0x8a8a8a];
const SEAM = 0x787878;
const HOLE = 0x3a3a3a;
const SOFFIT = 0x8c8c8c;
const TIMBER = 0x5a5a5a;
const LAMP_OFF = 0x808080;

/** The old front's line, and how far the new one is out from it. */
const OLD: [Place, Place] = [
  [-7.03, -17.07],
  [-9.77, -8.72],
];

const OUT = 4.2;

/** The gable: its foot, its walls' faces, and its roof's line across. */
const FOOT = -1.4;
const WALLS: Span = [-0.08, 8.88];
const RIDGE = 4.45;
const TOP = 9.72;
const PITCH = 1.15;

const roofAt = (u: number) => TOP - Math.abs(u - RIDGE) * PITCH;

/** The screen: ten leaves, folded in and out where they meet. */
const LEAVES = 10;
const SCREEN: Span = [0.36, 8.54];
const LEAF = (SCREEN[1] - SCREEN[0]) / LEAVES;
const BOTTOM = -0.75;
const JOINTS = [2.2, 5.17];

/** How low its scored part comes at each fold, in points. */
const POINTS = [-0.29, 0.61, 1.47, 0.61, -0.29, 0.61, -0.29, 0.61, 1.47, 0.61];

/** How far back from the gable's face the screen is, by how far along. */
function fold(u: number) {
  const k = (u - SCREEN[0]) / LEAF;
  const i = Math.floor(k);
  const at = (n: number) => (n % 2 ? -0.42 : -0.68);

  return at(i) + (at(i + 1) - at(i)) * (k - i);
}

/** How high the screen goes: in steps, a little under the gable's slopes. */
const screenTop = (u: number) => roofAt(u) - 0.52;

/** What a hole shows at night: lamps low in the middle, and dark mullions. */
function behind(u: number, y: number) {
  const off = Math.abs(u - RIDGE);

  if (Math.abs(off - 0.85) < 0.12 || Math.abs(off - 2.45) < 0.12)
    return 0x1c1c1c;

  const lamps = 1 - Math.hypot(off / 2.3, (y - 2.7) / 1.5);

  if (lamps > 0) return Math.round(0x58 + 0xa0 * lamps) * 0x010101;

  // The timber arches inside go up with the roof.
  const under = roofAt(u) - y;

  if (under < 1.35) return 0x343434;

  return under < 2.2 ? 0x787878 : 0x585858;
}

/** How bright the lamps at its foot leave the screen at some height. */
const litAt = (y: number) =>
  Math.round(0x18 + 0x88 / (1 + ((y - BOTTOM) / 1.1) ** 1.6)) * 0x010101;

/** The screen's leaves, which lamps at their feet light. */
function screen(e: Elevation) {
  for (let i = 0; i < LEAVES; i++) {
    const [l, r] = [SCREEN[0] + i * LEAF, SCREEN[0] + (i + 1) * LEAF];
    const cuts = [BOTTOM, -0.35, 0.05, 0.5, 1, 1.6, 2.2, 3.4, JOINTS[1], 99];

    for (let k = 1; k < cuts.length; k++) {
      const low = cuts[k - 1];
      const [a, b] = [l, r].map((u) => Math.min(cuts[k], screenTop(u)));

      if (Math.max(a, b) <= low) continue;
      e.b.use(
        GOLD[i % 2],
        litAt(k === cuts.length - 1 ? 7 : (low + cuts[k]) / 2)
      );

      const points: Span[] = [
        [l, low],
        [r, low],
        [r, Math.max(b, low)],
        [l, Math.max(a, low)],
      ];

      e.face(
        points.map(([u, y]) => [u, y, fold(u === r ? r - 1e-6 : u)] as const),
        [0, 0, 1]
      );
    }

    // The seam down each fold.
    if (!i) continue;
    e.b.use(SEAM, 0x202020);
    e.face(
      [
        [l - 0.018, BOTTOM, fold(l) + 0.02],
        [l + 0.018, BOTTOM, fold(l) + 0.02],
        [l + 0.018, screenTop(l), fold(l) + 0.02],
        [l - 0.018, screenTop(l), fold(l) + 0.02],
      ],
      [0, 0, 1]
    );
  }

  pattern(e);
}

/**
 * The holes: triangles only scored at first, then cut out and growing, and over
 * them stars that leave only a lattice.
 */
function pattern(e: Elevation) {
  const cell = LEAF / 4;
  const at = (u: number, y: number) => [u, y, fold(u) + 0.012] as const;
  const rise = 0.16;

  for (let row = 0; row < 21; row++) {
    const y = -0.21 + row * rise;

    for (let i = 0; i < LEAVES * 4; i++) {
      const u = SCREEN[0] + (i + 0.5) * cell;
      const leaf = Math.floor(i / 4);
      const across = (i % 4) + 0.5;
      const [from, to] = [POINTS[leaf], POINTS[leaf + 1] ?? POINTS[0]];

      if (y < from + ((to - from) * across) / 4) continue;
      const cutOut = row > 11 + (across % 2);
      const size = cutOut ? Math.min(0.62 + (row - 12) * 0.04, 0.95) : 0.72;
      const flip = row > 16 ? -1 : 1;
      const half = (cell / 2) * size;

      if (cutOut) e.b.use(HOLE, behind(u, y));
      else e.b.use(SCORED[leaf % 2], litAt(y + 0.5));

      e.face(
        [
          at(u - half, y - half * 0.62 * flip),
          at(u + half, y - half * 0.62 * flip),
          at(u, y + half * 0.62 * flip),
        ],
        [0, 0, 1]
      );
    }
  }

  // Stars, on two grids that fill each other's gaps.
  const pitch = LEAF / 3;

  for (let row = 0; row < 50; row++) {
    const y = 3.32 + (row * pitch) / 2;
    const odd = row % 2;

    for (let i = 0; i < LEAVES * 3; i++) {
      if (odd && i % 3 === 2) continue;
      const u = SCREEN[0] + (i + (odd ? 1 : 0.5)) * pitch;
      const half = pitch * Math.min(0.29 + row * 0.01, 0.42);

      if (y + half > screenTop(u) - 0.08) continue;

      if (Math.abs(y - JOINTS[1]) < half * 0.7) continue;
      e.b.use(HOLE, behind(u, y));
      e.face(
        [at(u - half, y), at(u, y - half), at(u + half, y), at(u, y + half)],
        [0, 0, 1]
      );
    }
  }

  e.b.use(SEAM, 0x202020);

  for (const y of JOINTS)
    for (let i = 0; i < LEAVES; i++) {
      const [l, r] = [SCREEN[0] + i * LEAF, SCREEN[0] + (i + 1) * LEAF];

      if (Math.min(screenTop(l), screenTop(r)) < y) continue;
      e.face(
        [
          [l, y - 0.015, fold(l) + 0.02],
          [r, y - 0.015, fold(r - 1e-6) + 0.02],
          [r, y + 0.015, fold(r - 1e-6) + 0.02],
          [l, y + 0.015, fold(l) + 0.02],
        ],
        [0, 0, 1]
      );
    }
}

/** The white gable round the screen, and the walls and roof behind it. */
function gable(e: Elevation) {
  const { b } = e;
  const [l, r] = WALLS;

  const outside: Span[] = [
    [l, FOOT],
    [l, roofAt(l)],
    [RIDGE, TOP],
    [r, roofAt(r)],
    [r, FOOT],
  ];

  const inside: Span[] = [
    [l + 0.12, FOOT],
    [l + 0.12, roofAt(l) - 0.1],
    [RIDGE, TOP - 0.2],
    [r - 0.12, roofAt(r) - 0.1],
    [r - 0.12, FOOT],
  ];

  const screenEdge: Span[] = [
    [SCREEN[0] - 0.04, FOOT],
    [SCREEN[0] - 0.04, screenTop(SCREEN[0])],
    [RIDGE, screenTop(RIDGE)],
    [SCREEN[1] + 0.04, screenTop(SCREEN[1])],
    [SCREEN[1] + 0.04, FOOT],
  ];

  for (let i = 1; i < outside.length; i++) {
    const [p, q, s, t] = [outside[i - 1], outside[i], inside[i], inside[i - 1]];

    b.use(WHITE, 0x262626);
    e.face(
      [p, q, s, t].map(([u, y]) => [u, y, 0] as const),
      [0, 0, 1]
    );

    // Its lining, splayed back to the screen and bright from the lamps.
    const [m, n] = [screenEdge[i], screenEdge[i - 1]];
    const slopes = i === 2 || i === 3;
    b.use(slopes ? SOFFIT : BOARDS, slopes ? 0x4c4c4c : 0x585858);
    e.face(
      [
        [t[0], t[1], 0],
        [s[0], s[1], 0],
        [m[0], m[1], -0.7],
        [n[0], n[1], -0.7],
      ],
      [RIDGE - (t[0] + s[0]) / 2, 3 - (t[1] + s[1]) / 2, 0.01]
    );
  }

  // What's dark between the top of the screen and the lining.
  b.use(HOLE, 0x3a3a3a);
  e.face(
    [
      [SCREEN[0], roofAt(SCREEN[0]) - 0.7, -0.72],
      [SCREEN[1], roofAt(SCREEN[1]) - 0.7, -0.72],
      [RIDGE, TOP - 0.4, -0.72],
    ],
    [0, 0, 1]
  );

  // The roof, over the old one's end, with a white edge to it.
  const back = -(OUT + 3.75);

  for (const [from, to] of [
    [l - 0.1, RIDGE],
    [RIDGE, r + 0.1],
  ]) {
    b.use(TILES);
    e.face(
      [
        [from, roofAt(from) + 0.03, -0.08],
        [to, roofAt(to) + 0.03, -0.08],
        [to, roofAt(to) + 0.03, back],
        [from, roofAt(from) + 0.03, back],
      ],
      [from < RIDGE ? -1 : 1, 1, 0]
    );
    b.use(COURSE);

    for (let i = 1; i < 18; i++) {
      const u = from + ((to - from) * i) / 18;
      e.face(
        [
          [u - 0.02, roofAt(u - 0.02) + 0.05, -0.1],
          [u + 0.02, roofAt(u + 0.02) + 0.05, -0.1],
          [u + 0.02, roofAt(u + 0.02) + 0.05, back],
          [u - 0.02, roofAt(u - 0.02) + 0.05, back],
        ],
        [from < RIDGE ? -1 : 1, 1, 0]
      );
    }
  }

  b.use(WHITE);
  e.band(outside.slice(1, 4), 0.07, 0.01, -0.12);

  // Its sides, in weatherboards, and the gutters over them.
  for (const [u, side, deep] of [
    [l, -1, -7.45],
    [r, 1, -5.2],
  ]) {
    const top = roofAt(u);

    b.use(BOARDS);
    e.face(
      [
        [u, FOOT, 0],
        [u, FOOT, deep],
        [u, top, deep],
        [u, top, 0],
      ],
      [side, 0, 0]
    );
    e.face(
      [
        [u, 4.1, deep],
        [u, 4.1, back],
        [u, top, back],
        [u, top, deep],
      ],
      [side, 0, 0]
    );

    b.use(WHITE);

    const gutter: Span = side < 0 ? [u - 0.14, u] : [u, u + 0.14];
    e.block(gutter, [top - 0.13, top + 0.02], -0.02, back);
  }
}

/** A side wall, from its left end as it's seen from outside. */
const side = (e: Elevation, u: number, from: number, to: number) => {
  const [a, b] = [e.place(u, from), e.place(u, to)];

  return new Elevation(e.b, a, b);
};

/** What's on the north side: a downpipe and an old arch, boarded over. */
function northSide(e: Elevation) {
  const wall = side(e, WALLS[0], -7.45, 0);
  const { b } = e;

  // Boards, as fine shadows under each.
  b.use(SEAM);

  for (let y = -0.55; y < 4.2; y += 0.3)
    wall.face(
      [
        [0, y, 0.015],
        [7.3, y, 0.015],
        [7.3, y + 0.025, 0.015],
        [0, y + 0.025, 0.015],
      ],
      [0, 0, 1]
    );

  b.use(WHITE);
  wall.block([2.7, 2.79], [-0.7, 4.3], 0.1);
  wall.block([0, 7.36], [-0.95, -0.62], 0.05);

  const arch: Opening = {
    u: [0.1, 1.9],
    y: [-0.6, 2.25],
    rise: 1.2,
    pointed: true,
  };

  b.use(0xa8a8a8);
  wall.face(
    [[0.1, -0.6], ...head(arch), [1.9, -0.6]].map(
      ([u, y]) => [u, y, 0.03] as const
    ),
    [0, 0, 1]
  );
  b.use(WHITE);
  wall.surround(arch, 0.06, 0.07);
}

/** A slim cross: upright, and arms along the wall. */
function cross(
  e: Elevation,
  [u, y, v]: readonly [number, number, number],
  [tall, half, up]: readonly [number, number, number],
  thick: number
) {
  for (const [across, height] of [
    [
      [u - thick, u + thick],
      [y, y + tall],
    ],
    [
      [u - half, u + half],
      [y + up - thick, y + up + thick],
    ],
  ] satisfies [Span, Span][]) {
    e.block(across, height, v + thick, v - thick);
    e.face(
      [
        [across[0], height[0], v - thick],
        [across[1], height[0], v - thick],
        [across[1], height[1], v - thick],
        [across[0], height[1], v - thick],
      ],
      [0, 0, -1]
    );
  }
}

/** White slats that shade the top of a hall window. */
function shutters(e: Elevation, [l, r]: Span, [low, high]: Span) {
  const every = (high - low) / 5;

  for (let i = 0; i < 5; i++) {
    const y = low + i * every;

    e.b.use(WHITE);
    e.moulding(
      [l, r],
      [
        [0.42, y],
        [0.42, y + 0.05],
        [0.24, y + every * 0.95],
        [0.24, y + every * 0.95 - 0.05],
        [0.42, y],
      ],
      false
    );
  }

  for (const u of [l, r])
    e.block([u - 0.035, u + 0.035], [low - 0.02, high + 0.04], 0.4);
}

function create() {
  const b = new ModelBuilder();
  const old = new Elevation(b, ...OLD);
  const front = new Elevation(b, old.place(0, OUT), old.place(old.length, OUT));

  gable(front);
  screen(front);
  northSide(front);

  b.use(WHITE, 0xffffff);
  cross(front, [RIDGE, TOP - 0.05, -0.12], [1.32, 0.38, 0.92], 0.045);

  // The lamps in the bed under the screen.
  b.use(LAMP_OFF, 0xffffff);

  for (let i = 0; i < 9; i++) {
    const u = SCREEN[0] + 0.3 + i * 0.94;
    front.block([u, u + 0.24], [-0.82, -0.74], 0.12, 0);
  }

  // The hall's windows on The Parade.
  const hall = new Elevation(b, [-13.93, -1.58], [-16.05, 4.6]);
  shutters(hall, [0.1, 2.26], [1.72, 2.78]);
  shutters(hall, [4.6, 6.4], [1.72, 2.78]);
  shutters(
    new Elevation(b, [-15.92, 4.64], [-17.36, 9.3]),
    [2.4, 4.7],
    [1.55, 2.48]
  );

  // The cross on the east end.
  b.use(TIMBER);
  cross(
    new Elevation(b, [7.16, -2.67], [10.14, -11.91]),
    [4.94, 3.3, 0.1],
    [2.45, 0.85, 1.75],
    0.09
  );

  return { solid: b.build() };
}

export const stHildas: Civic = {
  id: "stHildas",
  name: "St Hilda's Anglican Church, Island Bay",
  osm: 326499907,
  site: [1748220.1, 5421887.8, 5.2],
  gone: [
    {
      outline: [
        [-7.33, -17.43],
        [-10.21, -8.65],
        [-6.27, -7.36],
        [-3.72, -16.25],
      ],
      high: 10.2,
    },
  ],
  create,
};
