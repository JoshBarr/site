import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  apart,
  balustrade,
  column,
  course,
  moved,
  pediment,
  pilaster,
  sashes,
  turned,
} from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Te Aro branch of the Bank of New Zealand (William Turnbull, 1913), on
// the corner of Manners and Cuba Streets: a temple front to each street, four
// Corinthian columns under a gable, and the way in across the corner.
//
// The council's block is behind it, with the flats that were put on its roof
// in the 1980s, which have their own walls and windows here. How it's set out
// is from Bahnfrend's photos (January 2013) and the council's aerial photos
// (2022). The corner, the capitals and the cornice are from anoldent's (2000),
// Gordon Haws' (2005) and Jane's (2009), all on Wikimedia Commons. The
// hamburger signs on it then have gone.
//
// Guessed: how far things stand out, the doors, and the lamps by them. The
// carving over the arches and the lions' heads are only their outlines.

const STONE = 0x929292;
const PALE = 0xa0a0a0;
const WORN = 0x808080;
const DEEP = 0x6a6a6a;
const FLATS = 0x767676;
const TRIM = 0x929292;
const SASH = 0x4c4c4c;

/** Its corners as the council has them, from Manners Street round to Cuba. */
const WEST: Place = [-12.3, -1.6];
const LEFT: Place = [1.55, 10.95];
const RIGHT: Place = [4.05, 10.6];
const NORTH: Place = [11.3, -5.6];

/** Its walls stand out from the council's by this, and its porticos more. */
const FACE = 0.46;

const PLINTH = 3;
const FLOOR = 4.1;
const ENTABLATURE = 12.2;
const CORNICE = 13.95;
const ATTIC = 16.3;
const TOP = 17.05;

interface Front {
  wall: Elevation;
  /** How far it goes on past the council's corners, to meet the next. */
  ends: Span;
  /** The portico along it, how far out that is, and its columns. */
  portico: Span;
  step: number;
  columns: number[];
  arches: number[];
  /** Windows to either side of that, one over another. */
  sides: number[];
  /** A door in place of the lowest of those. */
  door: number;
}

/** A window's three plain sides and its sill, in pale stone. */
function architrave(wall: Elevation, hole: Opening, v: number, wide = 0.16) {
  wall.b.use(PALE);
  wall.surround(hole, wide, v + 0.07, v);
  wall.block(
    [hole.u[0] - wide - 0.06, hole.u[1] + wide + 0.06],
    [hole.y[0] - 0.14, hole.y[0]],
    v + 0.15,
    v
  );
}

/** A small gable over a window. */
function hood(wall: Elevation, u: number, half: number, y: number, v: number) {
  wall.b.use(PALE);
  wall.block(around(u, half), [y, y + 0.12], v + 0.24, v);
  pediment(wall, around(u, half), [y + 0.12, y + 0.62], {
    v: v + 0.06,
    back: v,
    out: 0.2,
    thick: 0.15,
    tone: PALE,
    field: WORN,
  });
}

/** A lion's head on a bundle of rods: only its outline. */
function lion(wall: Elevation, u: number, y: number, v: number) {
  const { b } = wall;
  b.use(PALE);
  wall.shape(
    [
      [u - 0.07, y - 0.85],
      [u + 0.07, y - 0.85],
      [u + 0.12, y - 0.3],
      [u - 0.12, y - 0.3],
    ],
    v + 0.12,
    v
  );
  wall.disc(u, y - 0.18, 0.2, v + 0.27, { sides: 7, back: v });
}

/** What's over an arch: a shield between leaves, up to the string course. */
function carving(wall: Elevation, u: number, y: number, v: number) {
  const { b } = wall;
  b.use(PALE);
  wall.shape(
    [
      [u - 0.12, y - 0.1],
      [u + 0.12, y - 0.1],
      [u + 0.28, y + 0.45],
      [u + 0.2, y + 0.95],
      [u - 0.2, y + 0.95],
      [u - 0.28, y + 0.45],
    ],
    v + 0.24,
    v
  );
  b.use(WORN);

  for (const side of [-1, 1])
    for (const [off, up, radius] of [
      [0.42, 0.62, 0.17],
      [0.62, 0.42, 0.14],
      [0.42, 0.28, 0.12],
    ])
      wall.disc(u + side * off, y + up, radius, v + 0.13, {
        sides: 6,
        back: v,
      });
}

/** Every opening in a front, and the wall round them. */
function walls(front: Front, glass: PaneBuilder) {
  const { wall, ends, portico, step, arches, sides, door } = front;
  const { b, length } = wall;
  const [low, high]: Span = [FLOOR, ENTABLATURE];
  const out = FACE + step;

  const upper = (u: number): Opening => ({
    u: around(u, 0.48),
    y: [9.55, 11.45],
  });

  const attic = (u: number): Opening => ({
    u: around(u, 0.46),
    y: [14.35, 15.85],
  });

  const arch = (u: number): Opening => ({
    u: around(u, 0.52),
    y: [FLOOR + 0.05, 7.55],
    rise: 0.52,
  });

  const small = (u: number): Opening => ({
    u: around(u, 0.46),
    y: [6.4, 7.3],
  });

  const lower = (u: number): Opening => ({
    u: around(u, 0.46),
    y: [3.55, 5.2],
  });

  const middle = [...arches.map(arch), ...arches.map(upper)];

  const flanks = sides.flatMap((u) => [
    small(u),
    upper(u),
    ...(u === door ? [] : [lower(u)]),
  ]);

  b.use(STONE);
  wall.skin(portico, [low, high], out, middle, out - 0.34);
  wall.skin(portico, [CORNICE, ATTIC], out, arches.map(attic), out - 0.26);

  for (const span of [
    [-ends[0], portico[0]],
    [portico[1], length + ends[1]],
  ] satisfies Span[]) {
    const within = (hole: Opening) =>
      hole.u[0] > span[0] && hole.u[1] < span[1];

    wall.skin(span, [PLINTH, high], FACE, flanks.filter(within), FACE - 0.24);
    wall.skin(
      span,
      [CORNICE, ATTIC],
      FACE,
      sides.map(attic).filter(within),
      FACE - 0.24
    );
  }

  // The portico's own sides, where it steps out.
  for (const [u, side] of [
    [portico[0], -1],
    [portico[1], 1],
  ])
    for (const [foot, top] of [
      [PLINTH, high],
      [CORNICE, ATTIC],
    ])
      wall.face(
        [
          [u, foot, FACE],
          [u, foot, out],
          [u, top, out],
          [u, top, FACE],
        ],
        [side, 0, 0]
      );

  for (const hole of middle) {
    sashes(wall, glass, hole, { v: out - 0.27, paint: SASH });
    architrave(wall, hole, out, hole.rise ? 0.2 : 0.16);
  }

  for (const hole of flanks) {
    const short = hole.y[1] - hole.y[0] < 1;
    sashes(wall, glass, hole, {
      v: FACE - 0.18,
      paint: SASH,
      meet: short ? 0 : 0.5,
      across: short ? 2 : 1,
    });
    architrave(wall, hole, FACE);
  }

  for (const u of [...arches, ...sides]) {
    const v = arches.includes(u) ? out : FACE;
    sashes(wall, glass, attic(u), { v: v - 0.18, paint: SASH, lit: 0.3 });
    architrave(wall, attic(u), v, 0.13);
  }

  for (const u of arches) {
    carving(wall, u, 7.6, out);
    b.use(PALE);
    wall.block(around(u, 0.72), [8.95, 9.35], out + 0.05, out);
  }

  for (const u of sides) {
    hood(wall, u, 0.82, 7.65, FACE);
    b.use(PALE);
    wall.block(around(u, 0.7), [8.75, 9.25], FACE + 0.05, FACE);

    if (u === door) continue;

    wall.moulding(around(u, 0.86), [
      [FACE, 5.45],
      [FACE + 0.1, 5.5],
      [FACE + 0.3, 5.68],
      [FACE + 0.3, 5.82],
      [FACE, 5.86],
    ]);

    for (const off of [-0.68, 0.68])
      wall.block(around(u + off, 0.08), [4.9, 5.5], FACE + 0.2, FACE, "hung");
  }
}

/** The columns on their pedestals, balusters between them, and the gable. */
function portico(front: Front) {
  const { wall, portico: span, step, columns, arches } = front;
  const { b } = wall;
  const out = FACE + step;

  for (const u of columns) {
    b.use(STONE);
    wall.block(around(u, 0.62), [PLINTH, FLOOR - 0.12], out + 0.62, FACE);
    b.use(PALE);
    wall.block(around(u, 0.68), [FLOOR - 0.14, FLOOR], out + 0.68, FACE);
    column(wall, u, [FLOOR, ENTABLATURE], {
      tone: STONE,
      radius: 0.43,
      v: out + 0.12,
    });
  }

  for (const [i, u] of arches.entries())
    balustrade(
      wall,
      [columns[i] + 0.62, columns[i + 1] - 0.62],
      [PLINTH + 0.05, FLOOR - 0.05],
      out + 0.42,
      { tone: PALE, back: out, behind: DEEP, every: (u - columns[i]) / 5 }
    );

  // The string course, from one column to the next.
  b.use(PALE);
  wall.moulding(
    span,
    [
      [out, 8.55],
      [out + 0.1, 8.6],
      [out + 0.16, 8.78],
      [out, 8.84],
    ],
    false
  );

  // Pilasters stand over the columns, with the lions on them.
  for (const u of columns) {
    pilaster(wall, u, 0.42, [CORNICE + 0.02, ATTIC], out + 0.2, {
      tone: STONE,
      back: out,
    });
    b.use(WORN);
    patch(wall, around(u, 0.26), [14.45, 15.7], out + 0.206);
    lion(wall, u, ATTIC - 0.1, out + 0.2);
  }

  pediment(wall, span, [TOP, 19.2], {
    v: out + 0.14,
    back: 0,
    out: 0.42,
    thick: 0.42,
    tone: PALE,
    field: STONE,
    dentils: 0.42,
  });
  const middle = (span[0] + span[1]) / 2;
  b.use(PALE);
  wall.disc(middle, 17.82, 0.46, out + 0.24, { sides: 14, back: out + 0.14 });
  b.use(DEEP);
  wall.disc(middle, 17.82, 0.31, out + 0.25, { sides: 14 });

  b.use(DEEP);
  wall.letters("BANK OF NEW ZEALAND", [middle, 12.72, out + 0.22], 0.42, {
    weight: 0.13,
    depth: 0.03,
    flat: true,
  });
}

/** The door at the far end of each street, under a ledge of its own. */
function sideDoor(front: Front, glass: PaneBuilder, ground: number) {
  const { wall, door: u } = front;
  const { b } = wall;
  const hole: Opening = { u: around(u, 0.62), y: [ground, 4.35] };
  wall.glaze(glass, hole, {
    v: FACE + 0.06,
    across: 2,
    rise: 2.6,
    from: ground,
    lit: 1,
    glow: 0x60,
  });
  b.use(STONE);

  for (const off of [-0.86, 0.86]) {
    wall.block(around(u + off, 0.24), [ground - 0.6, 4.4], FACE + 0.34);
    wall.block(around(u + off, 0.3), [4.24, 4.4], FACE + 0.4);
  }

  b.use(PALE);
  wall.moulding(around(u, 1.25), [
    [FACE, 4.4],
    [FACE + 0.34, 4.42],
    [FACE + 0.36, 5],
    [FACE + 0.62, 5.2],
    [FACE + 0.62, 5.4],
    [FACE, 5.5],
  ]);
  b.use(WORN);

  for (let i = 0; i < 3; i++)
    wall.block(
      around(u, 0.95),
      [ground - 0.75, ground - i * 0.17],
      FACE + 0.35 + i * 0.28
    );
}

/** The wall across the corner: the way in under a ledge on two columns. */
function corner(b: ModelBuilder, glass: PaneBuilder, line: readonly Place[]) {
  const wall = new Elevation(b, line[0], line[1]);
  const { length } = wall;
  const u = length / 2;
  const door: Opening = { u: around(u, 0.78), y: [0.62, 4.5] };
  const small: Opening = { u: around(u, 0.55), y: [6.25, 7] };
  const upper: Opening = { u: around(u, 0.56), y: [9.35, 11.4] };
  const attic: Opening = { u: around(u, 0.54), y: [14.35, 15.9] };

  b.use(STONE);
  wall.skin([0, length], [-0.6, ENTABLATURE], 0, [door, small, upper], -0.24);
  wall.skin([0, length], [CORNICE, ATTIC], 0, [attic], -0.24);
  wall.glaze(glass, door, {
    v: -0.16,
    across: 2,
    rise: 2.7,
    from: 0.62,
    lit: 1,
    glow: 0x70,
  });
  b.use(SASH);
  bar(wall, door.u, [3.25, 3.37], -0.1, -0.16);

  sashes(wall, glass, small, { v: -0.18, paint: SASH, meet: 0, across: 2 });

  for (const hole of [upper, attic])
    sashes(wall, glass, hole, { v: -0.18, paint: SASH });

  for (const hole of [small, upper, attic]) architrave(wall, hole, 0);

  hood(wall, u, 0.98, 7.55, 0);
  hood(wall, u, 0.86, 16.05, 0.02);
  b.use(PALE);

  for (const side of [-1, 1]) {
    // The long drops of leaves beside the window, and urns on the ledge.
    wall.block(around(u + side * 0.92, 0.07), [8.9, 11.6], 0.08);
    turned(
      wall,
      [u + side * 0.98, 0.36],
      [
        [5.92, 0.14],
        [6.02, 0.08],
        [6.1, 0.1],
        [6.3, 0.24],
        [6.5, 0.24],
        [6.52, 0.14],
        [6.72, 0.11],
        [6.9, 0.03],
      ]
    );
    column(wall, u + side * 1.02, [0.95, 4.6], {
      tone: STONE,
      radius: 0.24,
      v: 0.3,
      fluted: false,
      order: "scrolls",
    });
    b.use(WORN);
    wall.block(around(u + side * 1.02, 0.36), [-0.6, 0.95], 0.66);
    b.use(PALE);
  }

  wall.moulding(around(u, length / 2 + 0.12), [
    [0, 4.6],
    [0.56, 4.62],
    [0.58, 5.2],
    [0.72, 5.3],
    [0.94, 5.58],
    [0.94, 5.72],
    [0, 5.92],
  ]);
  b.use(WORN);
  wall.row([u - 1.2, u + 1.2], [5.24, 5.42], 0.74, 0.22, 0.11, 0.6);

  for (let i = 0; i < 4; i++)
    wall.block(
      around(u, 0.72 + i * 0.05),
      [-0.6, 0.62 - i * 0.16],
      0.1 + i * 0.3
    );

  // A lamp under the ledge.
  b.use(0x808080, 0xffffff);
  wall.block(around(u, 0.16), [4.5, 4.58], 0.42, 0.2);
}

/** Rustic work at the bottom: long stones with a dark joint between. */
function plinth(b: ModelBuilder, line: readonly Place[]) {
  const joints = [-1, 0.45, 1.1, 1.75, 2.4, PLINTH - 0.02];
  b.use(STONE);

  for (let i = 1; i < joints.length; i++) {
    const [low, high] = [joints[i - 1] + 0.03, joints[i] - 0.03];
    b.use(i === 1 ? WORN : STONE);
    course(b, line, [
      [0.02, low - 0.03],
      [0.14, low],
      [0.14, high],
      [0.02, high + 0.03],
    ]);
  }

  b.use(DEEP);
  course(b, line, [
    [0.02, -1],
    [0.02, PLINTH],
  ]);
  b.use(PALE);
  course(b, line, [
    [0, PLINTH - 0.04],
    [0.22, PLINTH],
    [0.22, PLINTH + 0.12],
    [0, PLINTH + 0.2],
  ]);
}

/** Even blocks under a ledge, along each of its straights. */
function blocks(
  b: ModelBuilder,
  line: readonly Place[],
  rise: Span,
  [back, out]: Span,
  every: number,
  wide: number
) {
  for (let i = 1; i < line.length; i++) {
    const wall = new Elevation(b, line[i - 1], line[i]);

    if (wall.length > 1)
      wall.row([0.05, wall.length - 0.05], rise, out, every, wide, back);
  }
}

/** The bands that go right round it. */
function bands(b: ModelBuilder, line: readonly Place[]) {
  b.use(STONE);
  course(b, line, [
    [-0.2, ENTABLATURE - 0.02],
    [0.12, ENTABLATURE - 0.02],
    [0.12, 12.42],
    [0.2, 12.44],
    [0.2, 13.2],
  ]);
  b.use(PALE);
  course(b, line, [
    [0.2, 13.2],
    [0.34, 13.26],
    [0.34, 13.38],
    [0.38, 13.62],
    [0.9, 13.64],
    [0.98, 13.88],
    [0.98, 13.96],
    [0, 14.12],
  ]);
  b.use(WORN);
  blocks(b, line, [13.4, 13.62], [0.36, 0.84], 0.6, 0.22);

  b.use(STONE);
  course(b, line, [
    [-0.2, ATTIC - 0.02],
    [0.05, ATTIC - 0.02],
    [0.05, 16.55],
  ]);
  b.use(PALE);
  course(b, line, [
    [0.05, 16.52],
    [0.24, 16.6],
    [0.24, 16.72],
    [0.5, 16.8],
    [0.56, 16.98],
    [0.56, TOP],
    [0, TOP + 0.06],
  ]);
  b.use(WORN);
  blocks(b, line, [16.6, 16.74], [0.2, 0.36], 0.44, 0.2);
}

/** The wall along the edge of the roof, with a higher block at its corners. */
function parapet(
  b: ModelBuilder,
  fronts: readonly Front[],
  line: readonly Place[]
) {
  const roof = (wall: Elevation, span: Span, high: number, v: number) => {
    b.use(STONE);
    wall.block(span, [TOP - 0.02, high], v, -0.5);
    b.use(PALE);
    wall.block(
      [span[0] - 0.08, span[1] + 0.08],
      [high, high + 0.16],
      v + 0.1,
      -0.58
    );
  };

  for (const {
    wall,
    portico: [l, r],
    step,
  } of fronts) {
    roof(wall, [0.1, l - 0.4], 17.5, FACE);
    roof(wall, [r + 0.4, wall.length - 0.1], 17.5, FACE);

    for (const u of [l + 0.1, r - 0.1])
      roof(wall, around(u, 0.52), 17.78, FACE + step);
  }

  const corner = new Elevation(b, line[0], line[1]);
  roof(corner, [0.05, corner.length - 0.05], 17.6, 0);
}

/** The flats on the roof: plain walls with waves along their tops. */
function flats(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, [-10.6, -4.3], [-0.5, 5.8]);
  const south = new Elevation(b, [-0.5, 5.75], [3.7, 5.1]);
  const east = new Elevation(b, [3.7, 5], [8.9, -6.5]);

  const side = (wall: Elevation, holes: Opening[]) => {
    b.use(FLATS);
    wall.skin([0, wall.length], [16.2, 23.72], 0.06, holes, -0.02);

    for (const hole of holes) {
      sashes(wall, glass, hole, {
        v: 0.02,
        paint: TRIM,
        meet: 0,
        across: 2,
        lit: 0.5,
        frame: 0.09,
      });
      b.use(TRIM);
      wall.surround(hole, 0.13, 0.1, 0.05);
      wall.block(
        [hole.u[0] - 0.13, hole.u[1] + 0.13],
        [hole.y[0] - 0.13, hole.y[0]],
        0.14,
        0.05
      );
    }

    // Their coping.
    b.use(TRIM);
    wall.block([-0.1, wall.length + 0.1], [23.68, 23.88], 0.2, -0.3);
  };

  const at = (
    left: number,
    right: number,
    high: number,
    low: number
  ): Opening => ({
    u: [left, right],
    y: [23.68 - low, 23.68 - high],
  });

  side(west, [
    at(1.5, 3, 1.4, 3.2),
    at(4.6, 6.1, 1.4, 3.2),
    at(9.6, 10.9, 1.2, 2.9),
    at(12.2, 13.7, 1.2, 2.3),
    at(1.9, 2.8, 4.7, 6.2),
    at(4.5, 6.2, 4.7, 5.7),
  ]);
  side(east, [
    at(2, 3.3, 1.9, 3.4),
    at(6, 7.1, 1.9, 2.9),
    at(8.6, 9.9, 2, 3.5),
    at(10.6, 11.8, 2, 3.5),
    at(5.6, 7, 5.2, 6),
    at(9.7, 11, 5.2, 6.4),
  ]);

  // The corner flat's own: a gable, and glass behind a balcony with facets.
  const middle = south.length / 2;
  b.use(FLATS);
  south.skin([0, south.length], [16.2, 23.4], 0.06, [
    { u: [0.4, south.length - 0.4], y: [19.9, 22.3] },
  ]);
  south.glaze(
    glass,
    { u: [0.4, south.length - 0.4], y: [19.9, 22.3] },
    { v: 0.05, across: 4, lit: 1, glow: 0x80 }
  );
  pediment(south, [-0.45, south.length + 0.45], [23.3, 24.95], {
    v: 0.6,
    back: -0.3,
    out: 0.16,
    thick: 0.24,
    tone: TRIM,
  });
  b.use(FLATS);
  south.block([-0.3, south.length + 0.3], [23, 23.32], 0.6, -0.1);

  const rail = [
    south.place(-0.2, 0),
    south.place(0.55, 1.15),
    south.place(middle, 1.45),
    south.place(south.length - 0.55, 1.15),
    south.place(south.length + 0.2, 0),
  ];

  course(b, rail, [
    [0, 19.35],
    [0, 20.55],
  ]);
  b.use(TRIM);
  course(
    b,
    rail,
    [
      [0.05, 20.5],
      [0.05, 20.66],
      [-0.12, 20.66],
      [-0.12, 19.9],
    ],
    { caps: false }
  );
  b.use(DEEP);
  b.polygon(
    [1.6, 25, 6],
    rail.map(([x, z]) => [x, 19.36, z])
  );
  b.polygon(
    [1.6, 15, 6],
    rail.map(([x, z]) => [x, 19.95, z])
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const street = new Elevation(b, WEST, LEFT);
  const across = moved([WEST, LEFT, RIGHT, NORTH], FACE).slice(1, 3);
  const cross = new Elevation(b, RIGHT, NORTH);

  const manners: Front = {
    wall: street,
    ends: [0, apart(across[0], street.place(street.length, FACE))],
    portico: [5.72, 15.83],
    step: 0.25,
    columns: [6.3, 9.3, 12.25, 15.25],
    arches: [7.8, 10.78, 13.75],
    sides: [2.1, 4.85, 17.15],
    door: 2.1,
  };

  const cuba: Front = {
    wall: cross,
    ends: [apart(across[1], cross.place(0, FACE)), 0],
    portico: [2.88, 12.99],
    step: 0.6,
    columns: [3.45, 6.45, 9.4, 12.4],
    arches: [4.95, 7.93, 10.9],
    sides: [1.45, 14.05, 16.5],
    door: 16.5,
  };

  const steps = ({ wall, portico: [l, r], step }: Front) => [
    wall.place(l, 0),
    wall.place(l, step),
    wall.place(r, step),
    wall.place(r, 0),
  ];

  const line = moved(
    [WEST, ...steps(manners), LEFT, RIGHT, ...steps(cuba), NORTH],
    FACE
  );

  for (const front of [manners, cuba]) {
    walls(front, glass);
    portico(front);
  }

  sideDoor(manners, glass, 0.55);
  sideDoor(cuba, glass, 0.35);
  plinth(b, line);
  bands(b, line);
  corner(b, glass, across);
  parapet(b, [manners, cuba], across);
  flats(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const bnzTeAro: Civic = {
  id: "bnz-te-aro",
  name: "Bank of New Zealand, Te Aro",
  osm: 254754052,
  site: [1748774.6, 5427420.3, 4.2],
  create,
};
