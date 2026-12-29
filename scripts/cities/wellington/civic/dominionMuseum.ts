import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Dominion Museum and National Art Gallery of 1936, Massey University's Te
// Whare Pukākā now, behind the Carillon: a porch of fluted square columns up a
// broad flight of steps, under a frieze with its name.
//
// Heights and places along the walls are off the council's photos of 2025. The
// front is from two on Wikimedia Commons: one from the Carillon's balcony by
// Ballofstring, and one from the steps by Pakoire (2023), which has the
// lettering, the carved panels and the lamps. How it looks lit is from
// one of the light show of 2015. The sides are from the council's
// alone, so what stands out from them and how far is judged from the shadows.
//
// The council's front is a flat sheet where the columns are, so that's taken
// out and there's a porch in its place. How deep it is comes from the floor
// seen from the Carillon, 6 m, and its ceiling is a guess past its lamps. Later
// banners between the columns, and the hoses and plant, aren't here.

const TURN = (23.9 * Math.PI) / 180;

const place = (u: number, v: number): Place => [
  u * Math.cos(TURN) - v * Math.sin(TURN),
  u * Math.sin(TURN) + v * Math.cos(TURN),
];

/** Where the front wall is on axes turned to face it, and its left end's u. */
const FACE = -48.38;
const START = 38.97;

// Along the front, m from the left, as it's seen.
const MIDDLE = 37.15;
const BAY = 3.65;
const COLUMN = 1.5;
const PORCH: Span = [19.6, 54.7];
const CENTRE: Span = [17.3, 57.35];

// Up it.
const FLOOR = 1.72;
const LANDING = 1.22;
const BEAM = 8.6;
const CEILING = 8.95;
const HEAD = 10.3;

/** How far forward of the wall the porch is, and how far back its inner wall. */
const OUT = 0.45;
const DEEP = -6;

// Greys.
const STONE = 0x646464;
const LIGHT = 0x6e6e6e;
const FLUTE = 0x565656;
const CARVED = 0x767676;
const CUT = 0x484848;
const INCISED = 0x505050;
const COPPER = 0x8a8a8a;
const STEP = 0x686868;
const TREAD = 0x747474;
const BRONZE = 0x3c3c3c;
const DOOR = 0x464646;
const LAMP = 0x808080;

/** The columns light up from the lamps behind them, a little. */
const DIM = 0x0e0e0e;
const INSIDE = 0x3a3a3a;

/** The middle of each opening, left to right. */
const bays = Array.from({ length: 9 }, (_, i) => MIDDLE + (i - 4) * BAY);

/** The middle of each column that stands free. */
const columns = Array.from({ length: 8 }, (_, i) => MIDDLE + (i - 3.5) * BAY);

/** A flat piece on a wall. */
function plate(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );
}

/** One square column: grooves down a plain face, which stop short of its foot. */
function column(e: Elevation, [l, r]: Span) {
  e.b.use(LIGHT, DIM);
  e.block([l, r], [FLOOR, HEAD], OUT, -0.85, "upright");
  e.b.use(FLUTE, DIM);
  e.row([l + 0.24, r - 0.24], [3.5, 9.9], OUT + 0.02, 0.21, 0.09);
  e.b.use(CARVED, DIM);
  e.block([l - 0.05, r + 0.05], [FLOOR, 2.05], OUT + 0.05, -0.9);
  e.block([l - 0.06, r + 0.06], [10.08, HEAD], OUT + 0.09, -0.85);
}

/** The carved panel over an opening: a rosette with bars either side. */
function panel(e: Elevation, middle: number) {
  const half = (BAY - COLUMN) / 2;
  const { b } = e;
  b.use(STONE, DIM);
  e.block([middle - half, middle + half], [BEAM, HEAD], 0.02, -0.7);
  b.use(LIGHT, DIM);
  e.block([middle - half, middle + half], [BEAM + 0.18, BEAM + 0.3], 0.16);
  b.use(CARVED, DIM);
  e.disc(middle, 9.55, 0.45, 0.16, { back: 0 });
  b.use(FLUTE, DIM);
  e.disc(middle, 9.55, 0.31, 0.17, { sides: 10 });
  b.use(CARVED, DIM);
  e.disc(middle, 9.55, 0.18, 0.2, { sides: 8 });

  for (const s of [-1, 1])
    for (const [y, near, far] of [
      [9.23, 0.4, 0.72],
      [9.47, 0.5, 0.92],
      [9.71, 0.4, 0.72],
    ]) {
      const u: Span =
        s < 0 ? [middle - far, middle - near] : [middle + near, middle + far];

      plate(e, u, [y, y + 0.17], 0.06);
    }
}

/** What's over the columns, `v` m out: beam, frieze, cornice and parapet. */
function entablature(e: Elevation, u: Span, v: number) {
  const { b } = e;
  b.use(STONE, DIM);
  e.moulding(u, [
    [-0.6, HEAD],
    [v + 0.03, HEAD],
    [v + 0.03, 10.56],
    [v + 0.1, 10.58],
    [v + 0.1, 10.84],
    [v + 0.2, 10.9],
    [v + 0.2, 11],
    [v, 11.03],
    [v, 12.42],
    [v + 0.12, 12.48],
    [v + 0.12, 12.6],
    [v + 0.02, 12.64],
    [v + 0.02, 13.16],
    [v + 0.16, 13.2],
    [v + 0.16, 13.5],
  ]);
  b.use(CUT);
  plate(e, u, [13.22, 13.42], v + 0.18);
  b.use(LIGHT);
  e.row(u, [13.22, 13.4], v + 0.2, 0.34, 0.18);
  b.use(COPPER);
  e.moulding(u, [
    [v, 13.42],
    [v + 0.78, 13.46],
    [v + 0.82, 13.66],
    [v + 0.95, 13.84],
    [v + 0.95, 13.98],
    [v + 0.2, 14.16],
  ]);
  b.use(STONE);
  e.moulding(u, [
    [v + 0.2, 14.1],
    [v + 0.2, 14.72],
    [v + 0.28, 14.76],
    [v + 0.28, 15.18],
    [v + 0.36, 15.2],
    [v + 0.36, 15.4],
    [-0.6, 15.4],
  ]);
  // A key pattern along it, as near as it can be seen.
  b.use(CUT);
  e.row([u[0] + 0.1, u[1] - 0.1], [14.84, 15.08], v + 0.3, 0.4, 0.2);
}

/** The frieze's lettering and wreaths, and a tablet and shield over each column. */
function lettering(e: Elevation) {
  const { b } = e;

  for (const u of columns) {
    b.use(LIGHT, DIM);
    e.block([u - 0.85, u + 0.85], [12.74, 13.04], OUT + 0.06);
    // A shield over each, in the parapet.
    b.use(CARVED);
    e.shape(
      [
        [u, 14.5],
        [u + 0.3, 14.7],
        [u + 0.3, 15.5],
        [u - 0.3, 15.5],
        [u - 0.3, 14.7],
      ],
      OUT + 0.5,
      OUT
    );
  }

  b.use(INCISED, DIM);

  for (const [text, y, wide] of [
    ["NATIONAL ART GALLERY AND DOMINION MUSEUM", 11.72, 23.4],
    [
      "ERECTED BY THE PEOPLE AND DEDICATED TO THE SERVICE OF ART AND SCIENCE",
      11.24,
      22.6,
    ],
  ] as const)
    e.letters(text, [MIDDLE, y, OUT - 0.01], wide / widthOf(text), {
      weight: 0.1,
      depth: 0.03,
      flat: true,
    });

  for (const s of [-1, 1]) {
    e.letters(
      "MCMXXXVI",
      [MIDDLE + s * 14.75, 11.55, OUT - 0.01],
      2.7 / widthOf("MCMXXXVI"),
      { weight: 0.1, depth: 0.03, flat: true }
    );

    for (const far of [12.85, 16.65]) {
      b.use(CARVED, DIM);
      e.disc(MIDDLE + s * far, 11.72, 0.4, OUT + 0.1, { sides: 10, back: OUT });
      b.use(STONE, DIM);
      e.disc(MIDDLE + s * far, 11.72, 0.2, OUT + 0.14, { sides: 8 });
      b.use(INCISED, DIM);
    }
  }
}

/** Behind the columns: a floor, a ceiling with its lamps, doors and windows. */
function porch(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [l, r] = PORCH;
  b.use(TREAD, 0x161616);
  e.block([l, r], [0, FLOOR], 1.1, DEEP);

  // Its ends and ceiling.
  b.use(LIGHT, 0x222222);

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ])
    e.face(
      [
        [u, FLOOR, DEEP],
        [u, FLOOR, 0],
        [u, CEILING, 0],
        [u, CEILING, DEEP],
      ],
      [side, 0, 0]
    );
  b.use(0x727272, INSIDE);
  e.face(
    [
      [l, CEILING, DEEP],
      [r, CEILING, DEEP],
      [r, CEILING, 0],
      [l, CEILING, 0],
    ],
    [0, -1, 0]
  );
  b.use(LIGHT, 0x2c2c2c);

  for (const u of columns)
    e.block([u - 0.5, u + 0.5], [BEAM, CEILING], -0.85, DEEP, "hung");
  e.block([l, r], [BEAM, CEILING], DEEP + 0.4, DEEP, "hung");

  b.sides = 6;

  for (const u of bays) {
    b.use(LAMP, 0xe0e0e0);
    b.cylinder(e.at([u, 8.68, -3.2]), e.at([u, 8.9, -3.2]), 0.3);
  }

  b.sides = 8;

  // Tall windows with bronze grilles, and doors in the middle three bays.
  const openings = bays.map((u, i) => ({
    door: Math.abs(i - 4) < 2,
    u: [u - 0.85, u + 0.85] satisfies Span,
  }));

  b.use(STONE, 0x282828);
  e.skin(
    PORCH,
    [FLOOR, CEILING],
    DEEP,
    openings.map(({ door, u }) => ({ u, y: [door ? FLOOR : 3.7, 8.3] })),
    DEEP - 0.5
  );

  for (const { door, u } of openings) {
    const foot = door ? 4.6 : 3.7;

    e.glaze(
      glass,
      { u, y: [foot, 8.3] },
      { v: DEEP - 0.35, across: 2, rise: 1.15, lit: 1, glow: 0x8c }
    );
    b.use(BRONZE);
    e.row(u, [foot, 8.3], DEEP - 0.28, 0.33, 0.05);

    for (let y = foot; y < 8.2; y += 0.92)
      plate(e, u, [y, y + 0.14], DEEP - 0.26);

    if (!door) {
      b.use(CARVED, 0x2c2c2c);
      e.block([u[0] - 0.12, u[1] + 0.12], [3.5, 3.7], DEEP + 0.12, DEEP - 0.3);
      continue;
    }

    b.use(DOOR, 0x101010);
    e.block(u, [FLOOR, 4.6], DEEP - 0.3, DEEP - 0.5);
    // Studded with square panels, four across and six up.
    b.use(0x5c5c5c, 0x141414);

    for (let k = 0; k < 4; k++)
      for (let row = 0; row < 6; row++) {
        const [p, y] = [u[0] + 0.1 + k * 0.4, FLOOR + 0.12 + row * 0.46];

        plate(e, [p, p + 0.3], [y, y + 0.34], DEEP - 0.28);
      }
  }

  // Dark tablets under the windows beside the doors.
  b.use(BRONZE);

  for (const u of [bays[2], bays[6]])
    e.block([u - 0.55, u + 0.55], [2.5, 3.2], DEEP + 0.06, DEEP);
}

/** A stone urn on the block at each end of the upper steps. */
function urn(e: Elevation, u: number) {
  const { b } = e;
  b.use(LIGHT);
  e.block([u - 0.85, u + 0.85], [-1, 1.95], 3.3, OUT);
  e.block([u - 0.92, u + 0.92], [1.95, 2.1], 3.38, OUT);
  b.use(0x5c5c5c);
  b.loft(
    [
      [2.1, 0.42],
      [2.3, 0.26],
      [2.6, 0.24],
      [2.78, 0.46],
      [3.36, 0.42],
      [3.65, 0.56],
    ].map(([y, radius]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (i / 8) * Math.PI * 2;

        return e.at([
          u + Math.cos(angle) * radius,
          y,
          2.3 + Math.sin(angle) * radius,
        ]);
      })
    )
  );
}

/** Up from the road to a landing, and from that to the porch. */
function steps(e: Elevation) {
  const { b } = e;

  const flight = (u: Span, [near, high]: Span, [far, low]: Span, n: number) => {
    for (let i = 1; i <= n; i++) {
      const y = high + ((low - high) * i) / n;
      const out = near + ((far - near) * i) / n;
      b.use(i % 2 ? STEP : TREAD, 0x080808);
      e.block(u, [y - 1.1, y], out, near - 0.3);
    }
  };

  flight([22.3, 52], [1.1, FLOOR], [2.55, LANDING + 0.125], 3);
  b.use(STEP, 0x080808);
  e.block([CENTRE[0], CENTRE[1]], [0, LANDING], 5.4, 0);
  flight([18.3, 56.4], [5.4, LANDING], [9.4, -0.55], 11);

  for (const u of [22.35, 51.95]) urn(e, u);

  // Low walls that turn in round the landing's ends.
  for (const s of [-1, 1]) {
    const end = s < 0 ? CENTRE[0] + 0.1 : CENTRE[1] - 0.1;

    const across = (p: number, q: number): Span =>
      s < 0 ? [end + p, end + q] : [end - q, end - p];

    b.use(LIGHT);
    e.block(across(0, 0.4), [-1, 1.95], 5.3, 0.1);
    e.block(across(0, 2.4), [-1, 1.95], 5.3, 4.9);
  }

  // Two handrails, down both flights.
  b.use(BRONZE);
  b.sides = 4;

  for (const u of [32, 42.3]) {
    const line = (
      [
        [1.3, FLOOR],
        [2.7, LANDING],
        [5.3, LANDING],
        [9.3, -0.5],
      ] satisfies Span[]
    ).map(([v, y]) => [e.at([u, y, v]), e.at([u, y + 0.95, v])] as const);

    line.forEach(([foot, top], i) => {
      b.cylinder(foot, top, 0.035);

      if (i) b.cylinder(line[i - 1][1], top, 0.035);
    });
  }

  b.sides = 8;
}

/** A copper cornice with teeth under it, up to `top`. */
function cornice(e: Elevation, u: Span, top: number, v: number) {
  const { b } = e;
  b.use(CUT);
  plate(e, u, [top - 1, top - 0.85], v + 0.02);
  b.use(LIGHT);
  e.row(u, [top - 1, top - 0.85], v + 0.04, 0.6, 0.32);
  b.use(COPPER);
  e.moulding(u, [
    [v, top - 0.85],
    [v + 0.42, top - 0.8],
    [v + 0.46, top - 0.5],
    [v + 0.6, top - 0.36],
    [v + 0.6, top - 0.2],
    [v, top],
  ]);
}

/** Carving over a group of windows: a boss at each end and a panel between. */
function carving(e: Elevation, [l, r]: Span, y: number, v: number) {
  const { b } = e;
  const middle = (l + r) / 2;
  b.use(CARVED);

  for (const u of [l + 0.45, r - 0.45])
    e.disc(u, y, 0.2, v + 0.05, { sides: 8 });
  plate(e, [middle - 0.55, middle + 0.55], [y - 0.17, y + 0.17], v + 0.05);
}

/** The lower blocks either side of the porch, set well back. */
function wings(e: Elevation) {
  const { b } = e;
  const back = -3.9;

  for (const [l, r, first] of [
    [3.95, CENTRE[0], 8.2],
    [CENTRE[1], 70.95, 61.2],
  ]) {
    cornice(e, [l, r], 14.1, back);
    b.use(LIGHT);
    e.block([l, r], [11.1, 11.28], back + 0.1, back);
    carving(e, [first - 0.1, first + 5.2], 10.3, back);
    // The roof of what's in front, at the foot of the windows.
    b.use(COPPER);
    e.block([l - 0.6, r + (l > 40 ? 0.6 : 0)], [4.35, 4.72], -0.12, -0.5);
  }
}

interface Side {
  /** Along it, m from its left: the bay that stands out, and how far. */
  bay: Span;
  out: number;
  /** Each length of wall either side, and how high it goes. */
  lengths: readonly [from: number, to: number, top: number][];
  /** The round-headed pilasters' middles, on the bay. */
  pilasters: readonly number[];
  /** Groups of windows with carving over them. */
  groups: readonly Span[];
}

/** One long side: a bay with tall windows in the middle of a plainer wall. */
function side(
  e: Elevation,
  { bay: [l, r], out, lengths, pilasters, groups }: Side
) {
  const { b } = e;

  for (const [from, to, top] of lengths) {
    cornice(e, [from, to], top, 0);
    b.use(LIGHT);
    e.block([from, to], [11.35, 11.5], 0.08);
  }

  for (const group of groups) carving(e, group, 10.05, 0);

  cornice(e, [l, r], 15.05, out);
  b.use(STONE);
  // Broad piers at the bay's ends, then a mullion between each two windows.
  const [near, far] = [pilasters[0] - 1.95, pilasters[3] + 1.95];
  e.block([l, near], [4, 11.35], out + 0.25, out);
  e.block([far, r], [4, 11.35], out + 0.25, out);
  b.use(LIGHT);
  e.block([l - 0.05, near + 0.05], [11.2, 11.5], out + 0.34, out);
  e.block([far - 0.05, r + 0.05], [11.2, 11.5], out + 0.34, out);

  for (const u of pilasters) {
    const ring = (y: number, size: number) =>
      [
        [-0.52, 0],
        [-0.52, 0.22],
        [-0.3, 0.48],
        [0.3, 0.48],
        [0.52, 0.22],
        [0.52, 0],
      ].map(([p, q]) => e.at([u + p * size, y, out + q * size]));

    b.use(STONE).loft([ring(4, 1), ring(11.6, 1)], { caps: false });
    b.use(LIGHT).loft([
      ring(11.6, 1.12),
      ring(11.8, 1.12),
      ring(12.1, 0.95),
      ring(12.4, 0.5),
    ]);
  }

  // A boss over each window of the bay, and its sill.
  b.use(CARVED);
  const every = pilasters[1] - pilasters[0];

  for (let i = 0; i < 5; i++) {
    const u = pilasters[0] + (i - 0.5) * every;
    e.disc(u, 10.05, 0.2, out + 0.05, { sides: 8 });
    e.block([u - 0.68, u + 0.68], [4.95, 5.2], out + 0.2, out);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const front = new Elevation(b, place(START, FACE), place(START - 75, FACE));

  const half = COLUMN / 2;

  for (const u of columns) column(front, [u - half, u + half]);
  column(front, [PORCH[0] + 0.05, bays[0] - 1.08]);
  column(front, [bays[8] + 1.08, PORCH[1] - 0.05]);

  for (const u of bays) panel(front, u);

  // Plain wall at each end, a step behind the columns.
  for (const u of [
    [CENTRE[0], PORCH[0]],
    [PORCH[1], CENTRE[1]],
  ] satisfies Span[]) {
    b.use(STONE);
    front.block(u, [-1.5, HEAD], 0.04, -0.6);
    entablature(front, u, 0.04);
    b.use(LIGHT);
    front.block(u, [-1.5, 2.2], 0.14, 0);
  }

  entablature(front, PORCH, OUT);
  lettering(front);
  porch(front, glass);
  steps(front);
  wings(front);

  // Both long sides, on the wall over the ground floor.
  side(new Elevation(b, place(34.56, 32.4), place(34.56, -48)), {
    bay: [35.3, 50.95],
    out: 4.1,
    lengths: [
      [10, 31.9, 14.95],
      [54.5, 74.7, 14.25],
    ],
    pilasters: [39.4, 41.85, 44.3, 46.75],
    groups: [
      [11.4, 16.3],
      [18.3, 21.7],
      [23.1, 26.5],
      [28, 30.4],
      [54.9, 58.1],
      [59.8, 63.1],
      [64.6, 68],
      [69.5, 72.8],
    ],
  });
  side(new Elevation(b, place(-32.48, -48.14), place(-32.48, 32)), {
    bay: [29.45, 45.15],
    out: 3.56,
    lengths: [
      [4, 25.3, 14.05],
      [48.6, 70.4, 14.7],
    ],
    pilasters: [33.65, 36.1, 38.55, 41],
    groups: [
      [12.4, 16],
      [17.3, 20.9],
      [22.3, 25],
      [49.2, 52.5],
      [54, 57.3],
      [58.9, 62.2],
      [63.9, 69.2],
    ],
  });

  // A balcony under the one tall group, on the south-east side.
  const east = new Elevation(b, place(34.56, 32.4), place(34.56, -48));
  b.use(LIGHT);
  east.block([11.1, 16.4], [4.1, 5.1], 1, 0);
  east.block([11, 16.5], [5.05, 5.25], 1.1, 0);

  for (const u of [11.6, 15.6]) east.block([u, u + 0.3], [3.4, 4.1], 0.7, 0);

  return { solid: b.build(), glass: glass.build() };
}

/** The sheet of the council's wall that the porch is in place of. */
const sheet = (
  [
    [21.1, FACE - 0.1],
    [21.1, FACE + 0.12],
    [-18.5, FACE + 0.12],
    [-18.5, FACE - 0.1],
  ] satisfies Place[]
).map(([u, v]) => place(u, v));

export const dominionMuseum: Civic = {
  id: "dominionMuseum",
  name: "Dominion Museum Building",
  osm: -3895124,
  site: [1748744.4, 5426435.9, 35.2],
  gone: [{ outline: sheet, high: 15.4 }],
  create,
};
