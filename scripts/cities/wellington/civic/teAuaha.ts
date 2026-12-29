import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  block,
  face,
  lettersOn,
  on,
  panesOn,
  share,
  upright,
  type Wall,
  wallFrom,
} from "./faces";
import { widthOf } from "./letters";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Te Auaha, on Dixon Street, under an hotel: an old white shop front kept whole,
// a slot of dark glass with a giant "A" hung in it over the doors, and a box of
// striped glass with the name up both its corners.
//
// The outline and heights are the council's 2022 model's. How the front is
// divided is measured off the council's photo of that side, and its mouldings,
// the "A", the letters and the canopies are off photos of 2018 and 2021 on
// Wikimedia Commons.
//
// The white front's verandah is made big enough to cover the plain one that the
// scene puts there. How far the mouldings stand out is a guess, and the shop
// windows are only roughly where they are. The storeys of
// the hotel above are left as they were.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

/** Where that is, NZTM and above the sea. */
const CAMPUS = [1748698.5, 5427326.5, 6.5] as const;

/** The three parts of the front, from Cuba Street, and the box's two ends. */
const OLD = wallFrom([35.86, -8.22], [14.94, -17.66]);
const SLOT = wallFrom([13.9, -17.71], [8.6, -20.06]);
const BOX = wallFrom([9.23, -21.46], [-17.61, -33.38]);
const BOX_LEFT = wallFrom([8.6, -20.06], [9.23, -21.46]);
const BOX_RIGHT = wallFrom([-17.7, -33.43], [-18.33, -32]);
const BOX_VERANDAH = wallFrom([10.08, -22.84], [-16.95, -34.86]);

// Greys.
const WHITE = 0xe6e6e6;
const CREAM = 0xc6c6c6;
const YELLOW = 0xd4d4d4;
const EDGE = 0x5a5a5a;
const DARK = 0x3a3a3a;
const FRAME = 0x565656;
const STRIPE = 0xcecece;
const LETTERS = 0xf0f0f0;
const POSTER = 0xb4b4b4;

/** The old front's upper windows, and the pilasters between groups of them. */
const WINDOWS = [
  [0.1, 1],
  [2.1, 4.8],
  [6.1, 7.6],
  [9, 10.5],
  [11.8, 14.6],
  [15.8, 18.8],
  [20, 22.3],
] as const;

const SILL = 6.95;
const HEAD = 9.45;
const PILASTERS = [5.45, 11.15, 22.65];

/** Its mouldings, as how high and how far out: under the windows, and over. */
const BASE = [
  [5.1, 0.06],
  [5.28, 0.46],
  [5.52, 0.5],
  [5.7, 0.34],
  [6.3, 0.26],
  [6.72, 0.2],
  [6.8, 0.26],
  [SILL, 0.26],
];

const CORNICE = [
  [HEAD, 0.14],
  [10.95, 0.14],
  [11.05, 0.24],
  [11.25, 0.24],
  [11.3, 0.16],
  [11.95, 0.18],
  [12.15, 0.5],
  [12.3, 0.68],
  [12.55, 0.72],
  [12.62, 0.26],
  [13.15, 0.26],
  [13.2, 0.36],
  [13.36, 0.36],
];

/** Mouldings run along a wall, with their ends closed. */
function moulding(
  b: ModelBuilder,
  wall: Wall,
  ends: readonly [number, number],
  profile: number[][]
) {
  const last = profile.length - 1;

  const outline = [[profile[0][0], 0.01], ...profile, [profile[last][0], 0.01]];

  b.loft(
    ends.map((t) =>
      outline.map(([y, off]): Vec => upright(on(wall, t, off), y))
    )
  );
}

function oldFront(b: ModelBuilder, glass: PaneBuilder) {
  const { length } = OLD;
  b.use(WHITE);
  moulding(b, OLD, [0, length + 0.05], BASE);
  moulding(b, OLD, [0, length + 0.05], CORNICE);
  // The piers between the windows, each with a small cap.
  const edges = [0, ...WINDOWS.flat(), length + 0.05];

  for (let i = 0; i < edges.length; i += 2) {
    const ends = [edges[i], edges[i + 1]] as const;
    block(b, OLD, ends, [SILL, HEAD], [0.01, 0.16]);

    if (ends[1] - ends[0] > 0.4)
      block(b, OLD, ends, [HEAD - 0.16, HEAD], [0.16, 0.24]);
  }

  for (const t of PILASTERS) {
    block(b, OLD, [t - 0.3, t + 0.3], [SILL - 0.1, 10.95], [0.12, 0.32]);
    block(b, OLD, [t - 0.36, t + 0.36], [10.4, 10.75], [0.3, 0.42]);
    block(b, OLD, [t - 0.26, t + 0.26], [11.1, 12.1], [0.16, 0.5]);
    block(b, OLD, [t - 0.4, t + 0.4], [12.6, 13.46], [0.2, 0.42]);
  }

  WINDOWS.forEach(([left, right], i) => {
    const panes = share(left, right, right - left > 2 ? 3 : 1);
    // Not every room's in use of an evening.
    const glow = i % 3 ? 0x707070 : 0x262626;
    panesOn(b, glass, OLD, panes, [SILL, HEAD], { bay: i * 4, glow });
    b.use(DARK);

    for (const t of panes)
      face(b, OLD, [t - 0.05, t + 0.05], [SILL, HEAD], 0.1);

    for (const y of [SILL + 0.05, 8.7, HEAD - 0.05])
      face(b, OLD, [left, right], [y - 0.05, y + 0.05], 0.1);
  });

  // A dark band over the verandah, which has a deep pale edge, and the shops.
  b.use(DARK);
  face(b, OLD, [0, length], [4.2, 5.12], 0.04);
  b.use(CREAM);
  block(b, OLD, [0, 24.5], [3.52, 4.36], [0.02, 2.66]);
  b.use(DARK);
  face(b, OLD, [0, length], [-0.8, 3.62], 0.03);

  for (const [from, to] of [
    [0.4, 5],
    [6, 10.8],
    [11.7, 16.2],
    [17.2, 21.3],
  ])
    panesOn(b, glass, OLD, share(from, to, 2), [0.35, 3.2], {
      bay: 40 + from,
      off: 0.05,
      glow: 0x909090,
    });
}

/** Half the "A": how high, how far out from its middle, and its hole's edge. */
const LEG = [
  [6.25, 1.56, 0.46],
  [7.25, 1.54, 0.46],
  [7.25, 1.54, 0],
  [7.98, 1.52, 0],
  [7.98, 1.52, 0.3],
  [11.73, 1.42, 0.47],
  [11.73, 1.42, 0],
  ...Array.from({ length: 7 }, (_, i) => {
    const angle = ((i + 1) / 7) * (Math.PI / 2);

    return [11.73 + 1.42 * Math.sin(angle), 1.42 * Math.cos(angle), 0];
  }),
];

/** The giant letter, hung in front of the glass. */
function giantA(b: ModelBuilder) {
  const [middle, back, front] = [2.85, 0.35, 0.95];

  for (const side of [-1, 1]) {
    const at = (across: number, y: number, off: number): Vec =>
      upright(on(SLOT, middle + across * side, off), y);

    for (let i = 1; i < LEG.length; i++) {
      const [low, wide, hole] = LEG[i - 1];
      const [high, wideUp, holeUp] = LEG[i];
      // Where only the hole changes, there's an edge across it to draw.
      b.use(EDGE);

      if (low === high) {
        const edge = Math.max(hole, holeUp);
        const inside = at(edge / 2, hole ? high + 1 : high - 1, back);

        b.quad(
          inside,
          at(0, low, back),
          at(edge, low, back),
          at(edge, low, front),
          at(0, low, front)
        );
        continue;
      }

      b.quad(
        at(0, (low + high) / 2, back),
        at(wide, low, back),
        at(wideUp, high, back),
        at(wideUp, high, front),
        at(wide, low, front)
      );

      if (hole)
        b.quad(
          at(wide, (low + high) / 2, back),
          at(hole, low, back),
          at(holeUp, high, back),
          at(holeUp, high, front),
          at(hole, low, front)
        );
      b.use(YELLOW);
      b.quad(
        at((wide + hole) / 2, (low + high) / 2, back - 1),
        at(hole, low, front),
        at(wide, low, front),
        at(wideUp, high, front),
        at(holeUp, high, front)
      );
    }

    b.use(EDGE);
    b.quad(
      at(1, 8, 0.6),
      at(0.46, 6.25, back),
      at(1.56, 6.25, back),
      at(1.56, 6.25, front),
      at(0.46, 6.25, front)
    );
  }
}

/** The slot between: dark glass, the doors, and a canopy with the name on. */
function slot(b: ModelBuilder, glass: PaneBuilder) {
  const { length } = SLOT;
  const bays = share(0.05, length - 0.05, 4);
  const rows = [4.95, 6.9, 9.6, 12.3, 15];

  for (let i = 1; i < rows.length; i++)
    panesOn(b, glass, SLOT, bays, [rows[i - 1], rows[i]], {
      bay: 60 + i * 5,
      glow: 0x2e2e2e,
    });
  b.use(FRAME);

  for (const y of rows) face(b, SLOT, [0, length], [y - 0.05, y + 0.05], 0.1);
  b.use(CREAM);
  block(b, SLOT, [-0.6, length], [15.05, 15.5], [0.02, 0.3]);
  // Two posters beside the doors, which have a dark beam over.
  b.use(DARK);
  face(b, SLOT, [0, length], [-0.8, 4.7], 0.04);
  b.use(POSTER, 0x606060);

  for (const [left, right] of [
    [0.15, 1.75],
    [4.05, 5.65],
  ])
    face(b, SLOT, [left, right], [0.15, 3.3], 0.07);
  panesOn(b, glass, SLOT, [1.95, 2.9, 3.85], [0.1, 3.3], {
    bay: 90,
    off: 0.06,
    glow: 0xb0b0b0,
  });

  const words = "New Zealand Institute of Creativity";
  const wide = 4.9;
  b.use(FRAME);
  block(b, SLOT, [0.1, length - 0.1], [4.6, 4.75], [2.35, 2.5]);

  for (const t of [1, 2.9, 4.8])
    block(b, SLOT, [t - 0.05, t + 0.05], [4.58, 4.74], [0.05, 2.4]);
  b.use(LETTERS, 0x808080);
  lettersOn(
    b,
    SLOT,
    words,
    { left: (length - wide) / 2, y: 4.7, off: 2.69 },
    { size: wide / widthOf(words), weight: 0.15 }
  );
}

/** The striped box's rows of glass, from its foot up. */
const ROWS = [4.92, 5.6, 6.68, 9.32, 10.32, 11.08, 12.9, 15.2];
const BAYS = share(0.04, BOX.length - 0.04, 16);

/** The clear windows in it: whole bays half way up, and slits at the top. */
const CLEAR = [
  [0.1, 3],
  [7.5, 10.2],
  [14.7, 17.4],
  [21.9, 24.6],
] as const;

const SLITS = Array.from({ length: 8 }, (_, i) => [3 + i * 3.6, 3.9 + i * 3.6]);

/** Upright white stripes on a row of glass, but for what's clear. */
function stripes(
  b: ModelBuilder,
  wall: Wall,
  row: number,
  clear: readonly (readonly number[])[]
) {
  const [low, high] = [ROWS[row] + 0.05, ROWS[row + 1] - 0.05];
  const count = Math.round(wall.length / 0.306);
  b.use(STRIPE);

  for (let i = 0; i < count; i++) {
    const t = ((i + 0.5) * wall.length) / count;

    if (clear.some(([from, to]) => t > from - 0.05 && t < to + 0.05)) continue;
    // Some rows are closer than others.
    const half = row % 2 ? 0.075 : 0.095;
    face(b, wall, [t - half, t + half], [low, high], 0.09);
  }
}

function stripedBox(b: ModelBuilder, glass: PaneBuilder) {
  for (let row = 0; row + 1 < ROWS.length; row++) {
    const level = [ROWS[row], ROWS[row + 1]] as const;
    const look = { bay: row * 20, glow: 0x4c4c4c };
    panesOn(b, glass, BOX, BAYS, level, look);
    panesOn(b, glass, BOX_LEFT, [0.02, BOX_LEFT.length], level, look);
    stripes(b, BOX, row, row === 2 ? CLEAR : row === 6 ? SLITS : []);
    stripes(b, BOX_LEFT, row, []);
  }

  // The clear ones are brighter at night, and have a fin at their right.
  for (const [from, to] of CLEAR) {
    panesOn(b, glass, BOX, [from, (from + to) / 2, to], [6.72, 9.28], {
      off: 0.09,
      glow: 0x909090,
    });
    b.use(FRAME);
    block(b, BOX, [to, to + 0.1], [6.68, 9.36], [0.05, 0.4]);
  }

  b.use(FRAME);

  for (const y of ROWS)
    face(b, BOX, [0, BOX.length], [y - 0.035, y + 0.035], 0.12);
  b.use(CREAM);
  block(b, BOX, [-0.05, BOX.length + 0.05], [15.2, 15.55], [0.02, 0.2]);
  block(b, BOX, [-0.05, BOX.length + 0.05], [4.4, 4.9], [0.02, 0.24]);
  block(
    b,
    BOX_VERANDAH,
    [-0.05, BOX_VERANDAH.length + 0.05],
    [3.82, 4.45],
    [-1.4, 0.05]
  );

  // Its gallery and shops, glazed all along.
  b.use(DARK);
  face(b, BOX, [0, BOX.length], [-0.8, 3.85], 0.03);
  panesOn(b, glass, BOX, BAYS.slice(1, 16), [0.4, 3.5], {
    off: 0.05,
    glow: 0x909090,
    bay: 200,
  });
}

/** The name in letters over a metre tall, up the ends of the box. */
function names(b: ModelBuilder) {
  const text = "TE AUAHA";
  const size = 8 / widthOf(text);

  for (const wall of [BOX_LEFT, BOX_RIGHT]) {
    const feet = 0.78 + size / 2;
    b.use(LETTERS, 0x606060);
    lettersOn(
      b,
      wall,
      text,
      { left: feet, y: 4.85, off: 0.3 },
      { size, weight: 0.24, turn: 90, depth: 0.28 }
    );
    b.use(DARK);

    for (const y of [5.4, 7.6, 9.9, 12.2])
      block(b, wall, [0.9, 1.2], [y, y + 0.16], [0.02, 0.32]);
  }
}

export const teAuaha: Civic = {
  id: "te-auaha",
  name: "Te Auaha",
  osm: 430288873,
  site: CAMPUS,
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();
    oldFront(solid, glass);
    slot(solid, glass);
    giantA(solid);
    stripedBox(solid, glass);
    names(solid);

    return { solid: solid.build(), glass: glass.build() };
  },
};
