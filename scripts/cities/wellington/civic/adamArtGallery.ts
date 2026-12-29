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
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Adam Art Gallery, Te Pātaka Toi: a glass box on the university's plaza
// that you go in by, and down the hill behind it a tall narrow wedge covered in
// big metal shingles.
//
// The outline and heights are the council's 2022 model's. The glass box, its
// eave, its rails and the white wall with the name are laid out from photos of
// 2014 and 2018 on Wikimedia Commons, and the shingles from another of 2014 and
// the council's own photo of that side.
//
// The white wall by the glass really runs out at a slant to the dark panel. The
// council's block there is square, so here it goes round the corner instead.
// What's on the side that faces the city wasn't to be seen, and is left plain.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

/** Where that is, NZTM and above the sea. */
const GALLERY = [1748132.7, 5427696.9, 92.5] as const;

// The glass box, whose fourth side is the gallery.
const BACK_LEFT: Place = [-6.8, 11.4];
const LEFT: Place = [-7.36, 15.12];
const RIGHT: Place = [-1.84, 15.92];
const BACK_RIGHT: Place = [-1.36, 12.6];
const BOX_WEST = wallFrom(BACK_LEFT, LEFT);
const BOX_FRONT = wallFrom(LEFT, RIGHT);
const BOX_EAST = wallFrom(RIGHT, BACK_RIGHT);

/** The plaza, the foot of the glass, and the four rows of it. */
const PLAZA = 7.8;
const ROWS = share(8.5, 12.98, 4);
const MIDDLE = ROWS[2];

/** The white wall beside it, and the wedge's long side and two ends. */
const NOTICE_SIDE = wallFrom(RIGHT, [-1.84, 17.6]);
const NOTICE = wallFrom([-1.84, 17.6], [0.8, 17.58]);
const LONG = wallFrom([19.24, -16.36], [-8.92, -2.6]);
const NORTH_END = wallFrom([21.6, -11.51], [19.24, -16.36]);
const SOUTH_END = wallFrom([-8.92, -2.6], [-6.45, 2.1]);
const WEDGE_TOP = 15.36;

// Greys.
const FRAME = 0xc8c8c8;
const STEEL = 0x8c8c8c;
const WHITE = 0xe0e0e0;
const CONCRETE = 0x8e8e8e;
const PANEL = 0x3a3a3a;
const LETTERS = 0xf0f0f0;

/** How brightly each row of glass is lit at night, from its foot up. */
const LIT = [0x909090, 0x888888, 0x6c6c6c, 0x5c5c5c];
const SHINGLES = [0x8c8c8c, 0x969696, 0xa0a0a0, 0x929292];

/** Its lengths along a side of the glass, and which are glazed. */
interface GlassSide {
  wall: Wall;
  bays: number[];
  low: number;
}

const SIDES: GlassSide[] = [
  { wall: BOX_WEST, bays: [0.12, 2.5, BOX_WEST.length - 0.12], low: 0 },
  {
    wall: BOX_FRONT,
    bays: [0.12, 1.12, 2.83, 4.5, BOX_FRONT.length - 0.08],
    low: 0,
  },
  { wall: BOX_EAST, bays: [0.08, 1.6, BOX_EAST.length], low: 2 },
];

function glassBox(b: ModelBuilder, glass: PaneBuilder) {
  for (const { wall, bays, low } of SIDES) {
    const ends = [bays[0], bays[bays.length - 1]] as const;

    for (let row = low; row < 4; row++)
      panesOn(b, glass, wall, bays, [ROWS[row], ROWS[row + 1]], {
        glow: LIT[row],
        bay: row * 7,
      });
    b.use(FRAME);

    for (const t of bays)
      block(b, wall, [t - 0.07, t + 0.07], [ROWS[low], ROWS[4]], [0.03, 0.13]);

    for (const y of ROWS.slice(low))
      face(b, wall, ends, [y - 0.05, y + 0.05], 0.12);

    // The eave, over all of it, and the roof's white edge set back above.
    b.use(STEEL);
    block(b, wall, [-0.35, wall.length + 0.35], [13.02, 13.12], [0.01, 0.36]);
    b.use(WHITE);
    block(b, wall, [-0.02, wall.length + 0.02], [13.12, 13.62], [-0.2, 0.04]);
  }

  // What the eave hangs from.
  b.use(STEEL);

  for (const [wall, places] of [
    [BOX_FRONT, [0.55, 2.8, 4.95]],
    [BOX_WEST, [0.5, 3]],
  ] as const)
    for (const t of places)
      block(b, wall, [t - 0.06, t + 0.06], [13.12, 13.3], [0.05, 0.5]);

  b.use(CONCRETE);

  for (const wall of [BOX_WEST, BOX_FRONT])
    block(b, wall, [-0.1, wall.length + 0.1], [PLAZA - 0.6, 8.45], [0, 0.1]);

  b.use(PANEL);
  face(b, BOX_FRONT, [2.62, 3.08], [8.1, 8.33], 0.11);

  // Rails half way up, round the west corner and out past the east one.
  b.use(FRAME);

  for (const [wall, from, to] of [
    [BOX_WEST, 0.6, BOX_WEST.length + 0.3],
    [BOX_FRONT, -0.3, 1.12],
    [BOX_FRONT, 4.5, BOX_FRONT.length + 0.3],
  ] as const) {
    block(b, wall, [from, to], [MIDDLE + 0.02, MIDDLE + 0.08], [0.27, 0.33]);
    const middle = (from + to) / 2;
    block(b, wall, [middle - 0.03, middle + 0.03], [MIDDLE, 10.86], [0.1, 0.3]);
  }
}

/** Its two names side by side, in three lines, from a corner and at a slant. */
function names(
  b: ModelBuilder,
  wall: Wall,
  [left, y]: readonly [number, number],
  size: number,
  turn: number,
  off: number
) {
  const lines = [
    ["Te", "Adam"],
    ["Pātaka", "Art"],
    ["Toi", "Gallery"],
  ];

  const angle = (turn * Math.PI) / 180;
  const column = widthOf("Pātaka") * size;

  lines.forEach(([maori, english], i) => {
    const up = -i * size * 1.32;

    for (const [text, start, weight] of [
      [maori, column - widthOf(maori) * size, 0.11],
      [english, column + size * 0.45, 0.2],
    ] as const)
      lettersOn(
        b,
        wall,
        text,
        {
          left: left + start * Math.cos(angle) - up * Math.sin(angle),
          y: y + start * Math.sin(angle) + up * Math.cos(angle),
          off,
        },
        { size, weight, turn }
      );
  });
}

function notice(b: ModelBuilder) {
  b.use(WHITE);
  block(b, NOTICE_SIDE, [0.15, 1.72], [PLAZA, 10.62], [0.02, 0.14]);
  block(b, NOTICE, [-0.12, 1.3], [PLAZA, 10.62], [0.02, 0.14]);
  b.use(CONCRETE);
  block(b, NOTICE, [1.3, 2.68], [PLAZA - 0.2, 10.74], [0.02, 0.42]);
  b.use(PANEL, 0x101010);
  face(b, NOTICE, [1.4, 2.52], [8.1, 10.66], 0.44);
  b.use(LETTERS, 0x909090);
  names(b, NOTICE, [1.56, 8.95], 0.13, 55, 0.46);
  names(b, BOX_FRONT, [2.92, 11.47], 0.17, 0, 0.13);
}

/**
 * Staggered shingles over a wall, each tipped out at its foot and a little
 * askew, so that they catch the light one by one. `shown` says where they are.
 */
function shingles(
  b: ModelBuilder,
  wall: Wall,
  low: number,
  shown: (t: number, y: number) => boolean
) {
  const rows = Math.round((WEDGE_TOP - low) / 0.545);
  const high = (WEDGE_TOP - low) / rows;
  const count = Math.round(wall.length / 1.26);
  const long = wall.length / count;

  for (let row = 0; row < rows; row++)
    for (let i = 0; i <= count; i++) {
      const start = (i - (row % 2) / 2) * long;

      const [from, to] = [
        Math.max(0, start),
        Math.min(wall.length, start + long),
      ];

      const y = low + row * high;

      if (to - from < 0.1 || !shown((from + to) / 2, y + high)) continue;

      // The same every time, but with no pattern to be seen.
      const chance = (i * 37 + row * 61 + i * row * 13) % 101;
      const skew = ((chance % 11) - 5) * 0.003;
      b.use(SHINGLES[chance % SHINGLES.length]);

      const corner = (t: number, up: number, off: number): Vec =>
        upright(on(wall, t, off), y + up);

      b.quad(
        corner((from + to) / 2, high / 2, -3),
        corner(from + 0.012, 0.012, 0.08 + skew),
        corner(to - 0.012, 0.012, 0.08 - skew),
        corner(to - 0.012, high, 0.035),
        corner(from + 0.012, high, 0.035)
      );
    }
}

function wedge(b: ModelBuilder) {
  // A lower part stands in front of its south end.
  shingles(b, LONG, 0.65, (t, y) => {
    if (t < 21.6 || t > 30.2) return true;

    return y > (t < 25.8 ? 12.2 : 14);
  });
  shingles(b, NORTH_END, -2.1, () => true);
  shingles(b, SOUTH_END, 9.4, () => true);
}

export const adamArtGallery: Civic = {
  id: "adam-art-gallery",
  name: "Adam Art Gallery",
  osm: 251420391,
  site: GALLERY,
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();
    glassBox(solid, glass);
    notice(solid);
    wedge(solid);

    return { solid: solid.build(), glass: glass.build() };
  },
};
