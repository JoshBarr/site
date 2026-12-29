import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import { roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { hanging, prop, rod } from "./shopParts";
import { brace, broad, corbel, hung, lapped } from "./thorndonParts";
import type { Civic } from "./types";

// The Shamrock at 224 Tinakori Road, 1893, by P. F. Jacobsen: a timber hotel
// that stood in Molesworth Street until it was moved here in 1981. White
// boards, green trim, and a shamrock on the parapet over its cut corner.
//
// All of it is modelled. Its plan, its roofs and its heights are off the
// council's block of 2022. The two streets' fronts are off Tom Ackroyd's photo
// on Wikimedia Commons (2023) and Vivienne Morrell's two on Heritage New
// Zealand's list (2012), and so are the restaurant's signs. The back is off the
// council's photos from the air and an older photo on the same list.
//
// Guessed: the stairs and the ground floor in the yard behind, which are under
// a tree, and how far the corner's cut, as the block has it narrower.

const WALL = 0xc2;
const TRIM = 0x5e5e5e;
const RED = 0x4a4a4a;
const PLINTH = 0x424242;
const SHEET = 0xae;
const WHITE = 0xc8c8c8;

const SLATE = {
  paint: 0x585858,
  line: 0x4c4c4c,
  ribs: 0.5,
  under: 0x808080,
};

const GREEN_IRON = {
  paint: 0x868686,
  line: 0x767676,
  ribs: 0.4,
  under: 0x707070,
};

/** Its corners, from the lane round by the cut one to the garden's. */
const LANE: Place = [-15.65, 6.31];
const LEFT: Place = [-5.72, 15.47];
const RIGHT: Place = [-3.28, 15.42];
const GARDEN: Place = [9.28, 1.77];

/** Where the yard's two walls meet, and the far end of each. */
const YARD: Place = [-4.03, 4.04];
const YARD_LANE: Place = [-9.25, -0.8];
const YARD_GARDEN: Place = [3.23, -3.86];

const EAVE = 7.86;
const PARAPET = 8.12;
const TOP = 9.03;
const FOOT = 0.62;
const BAND = 4.42;

/** Where its letters' feet are, along and up, in letters' heights. */
const FEET = new Map<string, readonly Span[]>([
  ["T", [[0.37, 0]]],
  [
    "H",
    [
      [0.12, 0],
      [0.74, 0],
      [0.12, 0.93],
      [0.74, 0.93],
    ],
  ],
  [
    "E",
    [
      [0.08, 0],
      [0.08, 0.93],
    ],
  ],
  [
    "A",
    [
      [0.09, 0],
      [0.77, 0],
    ],
  ],
  [
    "M",
    [
      [0.12, 0],
      [0.9, 0],
      [0.06, 0.93],
      [0.96, 0.93],
    ],
  ],
  [
    "R",
    [
      [0.12, 0],
      [0.72, 0],
      [0.06, 0.93],
    ],
  ],
  [
    "K",
    [
      [0.12, 0],
      [0.12, 0.93],
      [0.72, 0],
      [0.7, 0.93],
    ],
  ],
]);

/** Its name on the parapet, in fat letters with slabs for feet. */
function named(e: Elevation, middle: number) {
  const text = "THE SHAMROCK";
  const [size, y, v] = [0.52, 8.27, 0.045];
  e.b.use(TRIM);
  e.letters(text, [middle, y, 0.035], size, {
    weight: 0.2,
    depth: 0.02,
    flat: true,
  });

  const from = middle - (widthOf(text) * size) / 2;

  for (const [i, letter] of [...text].entries()) {
    // How far along it starts: what's before it, and the gap after that.
    const before = i ? widthOf(text.slice(0, i)) + 0.06 : 0;

    for (const [u, up] of FEET.get(letter) ?? []) {
      const at = from + (before + u) * size;
      const low = y + up * size;
      strip(
        e,
        [at - 0.2 * size, at + 0.2 * size],
        [low, low + 0.09 * size],
        v + 0.015
      );
    }
  }
}

/** A clover leaf cut from a board, `size` m high. */
function shamrock(e: Elevation, [u, y]: Span, size: number, v: number) {
  e.b.use(TRIM);
  const middle = y + size * 0.42;

  for (const turn of [90, 205, 335]) {
    const angle = (turn * Math.PI) / 180;
    const [du, dy] = [Math.cos(angle), Math.sin(angle)];
    const far = size * 0.32;
    const wide = size * 0.13;

    // Each leaf is a heart: two rounds, and what's between them and the stem.
    for (const side of [-1, 1])
      e.disc(
        u + du * far - dy * wide * side,
        middle + dy * far + du * wide * side,
        size * 0.17,
        v + 0.004 * side,
        { sides: 10 }
      );

    e.face(
      [
        [u, middle, v],
        [
          u + du * far - dy * wide * 2.1,
          middle + dy * far + du * wide * 2.1,
          v,
        ],
        [
          u + du * far + dy * wide * 2.1,
          middle + dy * far - du * wide * 2.1,
          v,
        ],
      ],
      [0, 0, 1]
    );
  }

  e.face(
    [
      [u - size * 0.03, middle, v],
      [u + size * 0.03, middle, v],
      [u + size * 0.13, y - size * 0.06, v],
      [u + size * 0.02, y - size * 0.06, v],
    ],
    [0, 0, 1]
  );
}

/** A sash window with a curved head in a frame with ears, over a dark sill. */
function pane(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  { key = false, glow = 0x60 } = {}
) {
  const { b } = e;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  hung(e, glass, hole, { paint: TRIM, sash: RED, wide: 0.15, sill: 0, glow });

  b.use(TRIM);
  e.block([l - 0.21, r + 0.21], [high + 0.13, high + 0.21], 0.12);
  e.block([l - 0.21, l - 0.14], [high - 0.32, high + 0.13], 0.05, 0, "upright");
  e.block([r + 0.14, r + 0.21], [high - 0.32, high + 0.13], 0.05, 0, "upright");
  e.block([l - 0.21, l - 0.14], [low, low + 0.36], 0.05, 0, "upright");
  e.block([r + 0.14, r + 0.21], [low, low + 0.36], 0.05, 0, "upright");
  b.use(RED);
  e.block([l - 0.26, r + 0.26], [low - 0.13, low], 0.15);

  if (key) corbel(e, (l + r) / 2, [high - 0.04, high + 0.42], 0.17, 0.06);
}

const upper = (u: number): Opening => ({
  u: [u - 0.4, u + 0.4],
  y: [5.24, 7.04],
  rise: 0.13,
});

const lower = (u: number, half = 0.4): Opening => ({
  u: [u - half, u + half],
  y: [1.46, 3.7],
  rise: 0.14,
});

/** A pilaster up both floors, with a dark panel in it upstairs. */
function pilaster(e: Elevation, u: number, half: number) {
  const { b } = e;
  b.use(TRIM);
  e.block([u - half, u + half], [FOOT, 7.42], 0.09, 0, "upright");
  e.block([u - half - 0.04, u + half + 0.04], [FOOT, 0.86], 0.12);
  e.block([u - half - 0.04, u + half + 0.04], [4.74, 5.05], 0.13);
  b.use(RED);
  strip(e, [u - half * 0.5, u + half * 0.5], [5.2, 7.1], 0.098);

  for (const side of [-1, 1])
    corbel(e, u + side * half * 0.55, [7.44, EAVE], 0.36, 0.07);

  corbel(e, u, [4.1, BAND], 0.2, 0.08);
}

/** The band between the floors, the cornice, and the parapet over it. */
function bands(e: Elevation, [l, r]: Span) {
  const { b } = e;
  b.use(TRIM);
  e.moulding(
    [l, r],
    [
      [0.03, BAND],
      [0.1, BAND + 0.08],
      [0.22, BAND + 0.16],
      [0.24, BAND + 0.26],
      [0.03, BAND + 0.34],
    ]
  );
  e.block([l, r], [4.02, 4.1], 0.06);
  e.block([l, r], [7.36, 7.46], 0.08);
  e.moulding(
    [l, r],
    [
      [0.04, EAVE - 0.02],
      [0.2, EAVE + 0.03],
      [0.4, EAVE + 0.1],
      [0.46, EAVE + 0.24],
      [0.04, EAVE + 0.3],
    ]
  );
  e.b.use(PLINTH);
  strip(e, [l, r], [-2.4, FOOT], 0.04);
  e.block([l, r], [FOOT - 0.06, FOOT], 0.07, 0.04);
}

function parapet(e: Elevation, [l, r]: Span) {
  const { b } = e;
  lapped(e, [PARAPET, TOP - 0.12], [l, r], WALL, { v: 0.02 });
  b.use(TRIM);
  e.block([l, r], [TOP - 0.14, TOP], 0.1, -0.3);
  b.use(0x8c8c8c);
  e.face(
    [
      [l, PARAPET, -0.3],
      [r, PARAPET, -0.3],
      [r, TOP - 0.14, -0.3],
      [l, TOP - 0.14, -0.3],
    ],
    [0, 0, -1]
  );
}

/** Tall doors in dark panels, under a light with a curved head. */
function doors(
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [foot, top]: Span,
  leaves: number
) {
  const { b } = e;
  const back = -0.18;
  const sill = foot + 2.35;
  const step = (r - l) / leaves;

  for (let i = 0; i < leaves; i++) {
    const [p, q] = [l + step * i + 0.02, l + step * (i + 1) - 0.02];
    const middle = (p + q) / 2;
    b.use(RED);
    strip(e, [p, q], [foot, sill], back);

    for (const [a, c] of [
      [p + 0.09, middle - 0.04],
      [middle + 0.04, q - 0.09],
    ])
      for (const [low, high, tone] of [
        [0.18, 0.78, 0x3c3c3c],
        [0.98, 1.72, 0x3a3a3a],
        [1.86, 2.2, 0x3a3a3a],
      ]) {
        if (leaves > 1 && a > middle) continue;
        b.use(TRIM);
        const [from, to] = leaves > 1 ? [p + 0.12, q - 0.12] : [a, c];
        strip(e, [from, to], [foot + low, foot + high], back + 0.012);
        b.use(tone, low > 0.5 ? 0x303030 : 0);
        strip(
          e,
          [from + 0.05, to - 0.05],
          [foot + low + 0.05, foot + high - 0.05],
          back + 0.02
        );
      }
  }

  b.use(TRIM);
  strip(e, [l, r], [sill, sill + 0.14], back + 0.06);
  hung(
    e,
    glass,
    { u: [l, r], y: [sill + 0.14, top], rise: 0.24 },
    { paint: TRIM, sash: RED, wide: 0, sill: 0, meet: 0, v: back, glow: 0xa0 }
  );
}

/** The front on Harriett Street. */
function harriett(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, LANE, LEFT);
  const long = e.length;
  const above = [2.41, 5.6, 8.66, 11.4].map(upper);

  const below = [
    { ...lower(1.96), key: false },
    { ...lower(3.04), key: false },
    { ...lower(5.6), key: true },
    { ...lower(11.3), key: true },
  ];

  const way: Opening = { u: [8.1, 9.2], y: [0.2, 3.72], rise: 0.24 };

  broad(e, [FOOT, PARAPET], [0, long], WALL, {
    seed: 7,
    every: 0.24,
    holes: [...above, ...below, way],
  });

  for (const hole of above) pane(e, glass, hole, { glow: 0x58 });

  for (const { key, ...hole } of below) pane(e, glass, hole, { key });

  bands(e, [0, long + 0.1]);
  parapet(e, [0, long]);
  pilaster(e, 0.3, 0.26);
  pilaster(e, long - 0.2, 0.2);
  b.use(TRIM);
  e.surround(way, 0.24, 0.09, -0.22);
  strip(e, [way.u[0], way.u[1]], [0.2, 3.6], -0.19);
  doors(e, glass, [way.u[0], way.u[1]], [0.2, 3.72], 1);
  corbel(e, 8.65, [3.74, 4.04], 0.16, 0.07);

  b.use(0x747474);
  e.block([7.95, 9.35], [-1.6, 0.2], 0.4);
  e.block([7.95, 9.35], [-1.6, 0], 0.75, 0.4);

  for (const u of [7.98, 9.3]) {
    b.use(RED);
    rod(e, [u, 1.05, 0.1], [u, 0.8, 0.78], 0.035);
    rod(e, [u, 0, 0.78], [u, 0.85, 0.78], 0.035);
  }

  named(e, long / 2 + 0.3);

  // The restaurant's small sign, square to the wall.
  b.use(0x3e3e3e);
  const [near, far] = hanging(e, 7.2, [0.12, 0.92], [2.7, 3.6], 0.03);
  b.use(0xd0d0d0);

  for (const face of [near, far]) {
    face.letters("INDUS", [0.4, 3.3, 0.006], 0.16, {
      depth: 0.004,
      flat: true,
    });
    face.letters("INDIAN", [0.4, 3.08, 0.006], 0.09, {
      depth: 0.004,
      flat: true,
    });
    face.letters("CUISINE", [0.4, 2.94, 0.006], 0.09, {
      depth: 0.004,
      flat: true,
    });
  }

  b.use(TRIM);
  rod(e, [7.2, 3.72, 0], [7.2, 3.72, 0.95], 0.02);
}

/** The front on Tinakori Road. */
function tinakori(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, RIGHT, GARDEN);
  const long = e.length;
  const above = [1.5, 4.36, 7.4, 10.3, 13.35, 16.35].map(upper);

  const below = [
    { ...lower(1.02, 0.42), key: false },
    { ...lower(2.12, 0.42), key: false },
    { ...lower(3.92, 0.42), key: false },
    { ...lower(5.02, 0.42), key: false },
    { ...lower(7.4), key: true },
    { ...lower(13.2), key: true },
    { ...lower(15.6), key: true },
  ];

  const way: Opening = { u: [9.72, 10.88], y: [0.2, 3.72], rise: 0.24 };
  const side: Opening = { u: [16.98, 17.82], y: [0.2, 2.5] };

  broad(e, [FOOT, PARAPET], [0, long], WALL, {
    seed: 31,
    every: 0.24,
    holes: [...above, ...below, way, side],
  });

  for (const hole of above) pane(e, glass, hole, { glow: 0x58 });

  for (const { key, ...hole } of below) pane(e, glass, hole, { key });

  bands(e, [-0.1, long]);
  parapet(e, [0, 9.2]);
  parapet(e, [11.6, long]);
  pilaster(e, 0.2, 0.2);
  pilaster(e, 9.02, 0.18);
  pilaster(e, 11.55, 0.18);
  pilaster(e, long - 0.3, 0.26);

  b.use(TRIM);
  e.surround(way, 0.24, 0.09, -0.22);
  strip(e, [way.u[0], way.u[1]], [0.2, 3.6], -0.19);
  doors(e, glass, [way.u[0], way.u[1]], [0.2, 3.72], 1);
  corbel(e, 10.3, [3.74, 4.04], 0.16, 0.07);

  // White steps, up to the way to the rooms.
  b.use(0xb8b8b8);

  for (let i = 0; i < 4; i++)
    e.block(
      [9.5, 11.1],
      [-2, 0.2 - i * 0.24],
      0.35 + i * 0.3,
      i ? 0.05 + i * 0.3 : 0
    );

  // A narrow door by the garden, under a pediment.
  b.use(TRIM);
  e.block([16.78, 16.98], [0.2, 2.62], 0.1, 0, "upright");
  e.block([17.82, 18.02], [0.2, 2.62], 0.1, 0, "upright");
  e.block([16.62, 18.18], [2.62, 2.82], 0.24);
  e.shape(
    [
      [16.62, 2.82],
      [18.18, 2.82],
      [17.4, 3.3],
    ],
    0.2
  );
  strip(e, [16.98, 17.82], [0.2, 2.62], -0.06);
  b.use(0x3e3e3e);
  strip(e, [17.12, 17.68], [0.4, 1.3], -0.05);
  strip(e, [17.12, 17.68], [1.45, 2.4], -0.05);
  b.use(0x646464);
  e.block([16.7, 18.1], [-2, 0.2], 0.4);
  e.block([16.7, 18.1], [-2, -0.2], 0.8, 0.4);
  e.block([16.7, 18.1], [-2, -0.6], 1.2, 0.8);

  named(e, 5);

  // The restaurant's board, over the first two windows.
  b.use(0x464646);
  e.block([0.5, 5.7], [3.72, 4.72], 0.34, 0.03);
  b.use(0xd8d8d8);
  e.letters("INDUS", [1.95, 4.08, 0.345], 0.46, {
    weight: 0.16,
    depth: 0.004,
    flat: true,
  });
  e.letters("RESTAURANT & BAR", [1.95, 3.86, 0.345], 0.12, {
    depth: 0.004,
    flat: true,
  });
  e.letters("AUTHENTIC", [4.5, 4.34, 0.345], 0.16, {
    depth: 0.004,
    flat: true,
  });
  e.letters("INDIAN CUISINE", [4.5, 4.08, 0.345], 0.16, {
    depth: 0.004,
    flat: true,
  });

  // Over the way in, a small gable with hollow sides between two blocks.
  const [l, r] = [9.0, 11.8];
  const middle = (l + r) / 2;

  for (const u of [l + 0.2, r - 0.2]) {
    b.use(TRIM);
    e.block([u - 0.2, u + 0.2], [PARAPET, 9.5], 0.12, -0.3);
    e.block([u - 0.26, u + 0.26], [9.42, 9.56], 0.2, -0.36);
    b.use(RED);
    strip(e, [u - 0.1, u + 0.1], [8.6, 8.95], 0.128);
  }

  const line: Span[] = [
    [l + 0.4, 9.2],
    [l + 0.62, 9.34],
    [l + 0.86, 9.62],
    [middle - 0.16, 9.96],
    [middle + 0.16, 9.96],
    [r - 0.86, 9.62],
    [r - 0.62, 9.34],
    [r - 0.4, 9.2],
  ];

  gablet(e, line, 0.08);
  shamrock(e, [middle, 8.62], 0.92, 0.08);
  b.use(TRIM);
  e.block([middle - 0.16, middle + 0.16], [10.02, 10.12], 0.1, -0.05);
  e.disc(middle, 10.2, 0.13, 0.08, { sides: 8, back: -0.03 });
}

/** A piece of the parapet that stands up over the rest, edged in green. */
function gablet(e: Elevation, line: readonly Span[], wide: number) {
  const { b } = e;
  const [l, r] = [line[0][0], line[line.length - 1][0]];

  for (const [v, way] of [
    [0.02, 1],
    [-0.2, -1],
  ])
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];

      if (q[0] - p[0] < 1e-3) continue;
      b.use(way > 0 ? WALL * 0x010101 : 0x8c8c8c);
      e.face(
        [
          [p[0], PARAPET, v],
          [q[0], PARAPET, v],
          [q[0], q[1], v],
          [p[0], p[1], v],
        ],
        [0, 0, way]
      );
    }

  // The boards go on across it.
  b.use(0x848484);

  for (let y = PARAPET + 0.24; y < line[0][1]; y += 0.24)
    strip(e, [l, r], [y, y + 0.03], 0.028);

  b.use(TRIM);
  e.band(line, wide, 0.12, -0.24);
}

/** The cut corner, with the bar's doors, and the tall round piece over it. */
function corner(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, LEFT, RIGHT);
  const long = e.length;
  const middle = long / 2;

  const over: Opening = {
    u: [middle - 0.55, middle + 0.55],
    y: [5.24, 7.04],
    rise: 0.13,
  };

  const way: Opening = {
    u: [middle - 0.78, middle + 0.78],
    y: [0.2, 3.62],
    rise: 0.26,
  };

  broad(e, [FOOT, PARAPET], [0, long], WALL, {
    seed: 61,
    every: 0.24,
    holes: [over, way],
  });
  pane(e, glass, over);
  bands(e, [-0.12, long + 0.12]);
  pilaster(e, 0.14, 0.14);
  pilaster(e, long - 0.14, 0.14);
  b.use(TRIM);
  e.surround(way, 0.26, 0.1, -0.22);
  strip(e, [way.u[0], way.u[1]], [0.2, 3.45], -0.2);
  doors(e, glass, [way.u[0], way.u[1]], [0.2, 3.62], 2);

  b.use(0x5c5c5c);

  for (let i = 0; i < 4; i++)
    e.block(
      [0.1, long - 0.1],
      [-2.2, 0.2 - i * 0.24],
      0.35 + i * 0.3,
      i ? 0.05 + i * 0.3 : 0
    );

  b.use(RED);

  for (const u of [0.24, long - 0.24]) {
    e.block([u - 0.05, u + 0.05], [-0.6, 0.92], 0.9, 0.8);
    rod(e, [u, 1.2, 0.1], [u, 0.88, 0.86], 0.05);
  }

  // The lamp over the doors, on its bracket.
  rod(e, [middle, 4.66, 0.1], [middle, 4.66, 0.62], 0.03);
  b.use(TRIM);
  b.sides = 6;
  b.cylinder(e.at([middle, 4.4, 0.62]), e.at([middle, 4.72, 0.62]), 0.04);
  b.loft(
    [
      [3.72, 0.08],
      [4.22, 0.17],
      [4.24, 0.23],
      [4.44, 0.06],
    ].map(([y, half]) =>
      Array.from({ length: 6 }, (_, i): Vec => {
        const angle = (i / 6) * Math.PI * 2;

        return e.at([
          middle + Math.cos(angle) * half,
          y,
          0.62 + Math.sin(angle) * half,
        ]);
      })
    )
  );
  b.use(0x808080, 0xffffff);
  b.loft(
    [
      [3.78, 0.1],
      [4.2, 0.175],
    ].map(([y, half]) =>
      Array.from({ length: 6 }, (_, i): Vec => {
        const angle = (i / 6) * Math.PI * 2;

        return e.at([
          middle + Math.cos(angle) * half,
          y,
          0.62 + Math.sin(angle) * half,
        ]);
      })
    ),
    { caps: false }
  );
  b.sides = 8;

  const reach = middle - 0.16;

  const line = Array.from({ length: 13 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / 12);

    return [middle + Math.cos(angle) * reach, 9.14 + Math.sin(angle) * 0.98];
  });

  gablet(e, line, 0.13);
  shamrock(e, [middle, 8.42], 1.28, 0.05);

  for (const u of [0.05, long - 0.05]) {
    b.use(TRIM);
    e.block([u - 0.2, u + 0.2], [PARAPET, 9.16], 0.1, -0.3);
    e.block([u - 0.27, u + 0.27], [9.08, 9.22], 0.18, -0.36);
    b.use(RED);
    strip(e, [u - 0.09, u + 0.09], [8.45, 8.8], 0.108);
  }

  // A shell on the top of it.
  b.use(RED);
  e.block([middle - 0.42, middle + 0.42], [10.22, 10.3], 0.14, -0.1);

  for (const [at, y, size] of [
    [0, 10.48, 0.22],
    [-0.24, 10.36, 0.13],
    [0.24, 10.36, 0.13],
  ])
    e.disc(middle + at, y, size, 0.08, { sides: 8, back: -0.04 });
}

/** The two ends and the yard, all in iron, and what leans on them. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const garden = new Elevation(b, GARDEN, YARD_GARDEN);
  const lane = new Elevation(b, YARD_LANE, LANE);
  const yard = new Elevation(b, YARD_GARDEN, YARD);
  const back = new Elevation(b, YARD, YARD_LANE);

  for (const [e, windows, low] of [
    [garden, [2.4, 6.35], 0],
    [lane, [3.35, 6.75], 0],
    [yard, [2.6, 5.4, 8.4], 4.35],
    [back, [2.4, 5.2], 4.35],
  ] as const) {
    const holes = windows.map((u): Opening => ({
      u: [u - 0.42, u + 0.42],
      y: [low || 5.24, 7.04],
      rise: 0.13,
    }));

    lapped(e, [-1.6, low ? 8.1 : 8.6], [0, e.length], SHEET, {
      every: 0.3,
      holes,
    });

    for (const hole of holes)
      if (low)
        hung(e, glass, hole, {
          paint: WHITE,
          sash: WHITE,
          across: [2, 2],
          meet: 0.7,
        });
      else pane(e, glass, hole);
  }

  // Their tops go up to meet the parapet at the street's end.
  for (const [e, u, side] of [
    [garden, 0, 1],
    [lane, lane.length, -1],
  ] as const) {
    b.use(SHEET * 0x010101);
    e.face(
      [
        [u, 8.6, 0.01],
        [u + side * 0.9, 8.6, 0.01],
        [u + side * 0.3, TOP, 0.01],
        [u, TOP, 0.01],
      ],
      [0, 0, 1]
    );
    b.use(TRIM);
    e.block([0, e.length], [8.56, 8.66], 0.05, -0.2);
    const [from, to] = side > 0 ? [0, 0.28] : [u - 0.28, u];
    e.block([from, to], [-1.6, TOP], 0.05, 0, "upright");
  }

  // The kitchen's lean-to by the lane.
  const [far, near]: Place[] = [
    [-11.68, -3.06],
    [-17.73, 3.51],
  ];

  const kitchen = new Elevation(b, far, near);

  const holes: Opening[] = [
    { u: [1.2, 1.9], y: [1.2, 2.3] },
    { u: [6.9, 7.6], y: [1.2, 2.3] },
  ];

  lapped(kitchen, [-1.2, 3.1], [0, kitchen.length], SHEET, {
    every: 0.3,
    holes,
  });

  for (const hole of holes)
    hung(kitchen, glass, hole, { paint: TRIM, sash: WHITE, across: [2, 2] });

  b.use(RED);
  strip(kitchen, [3.2, 4.8], [0.2, 2.35], 0.03);
  b.use(WHITE);

  for (const u of [3.2, 4, 4.76])
    kitchen.block([u - 0.04, u + 0.04], [0.2, 2.4], 0.07);

  const end = new Elevation(b, near, LANE);

  const small: Opening[] = [
    { u: [0.55, 1.2], y: [1.5, 2.6] },
    { u: [2.05, 2.6], y: [1.7, 2.7] },
  ];

  lapped(end, [-1.2, 3.1], [0, end.length], SHEET, {
    every: 0.3,
    holes: small,
  });
  b.use(SHEET * 0x010101);
  rake(end, 3.1, 4.4, 1);

  for (const hole of small)
    hung(end, glass, hole, {
      paint: TRIM,
      sash: WHITE,
      wide: 0.1,
      across: [2, 2],
    });

  const other = new Elevation(b, YARD_LANE, far);
  lapped(other, [-1.2, 3.1], [0, other.length], SHEET, { every: 0.3 });
  b.use(SHEET * 0x010101);
  rake(other, 3.1, 4.4, -1);
  roof(
    b,
    [
      [-9.05, 4.52, -1],
      [-15.55, 4.52, 6.55],
      [-18.3, 3.1, 3.55],
      [-11.7, 3.1, -3.65],
    ],
    GREEN_IRON
  );
  b.use(WHITE);
  kitchen.block([-0.5, kitchen.length + 0.5], [2.96, 3.12], 0.5, 0.42);
  b.use(0x9c9c9c);
  b.sides = 6;
  b.cylinder([-13.6, 3.6, 1.6], [-13.6, 5.2, 1.6], 0.16);
  b.sides = 8;

  glasshouse(b);
  verandah(b);
}

/** What closes the end of a lean-to, over its wall: high at one side. */
const rake = (e: Elevation, low: number, high: number, side: -1 | 1) =>
  e.face(
    [
      [0, low, 0],
      [e.length, low, 0],
      [side < 0 ? 0 : e.length, high, 0],
    ],
    [0, 0, 1]
  );

/** Clear sheets on white bars, against the end by the garden. */
function glasshouse(b: ModelBuilder) {
  const [p, q]: Place[] = [
    [11.1, -0.3],
    [5.35, -5.62],
  ];

  const e = new Elevation(b, p, q);
  const front = new Elevation(b, [8.95, 1.5], p);
  b.use(0x9a9a9a);
  strip(e, [0, e.length], [-1.6, 2.45], 0);
  strip(front, [0, front.length], [-1.8, 2.45], 0);
  rake(front, 2.45, 4.25, -1);
  const rear = new Elevation(b, q, [3.4, -3.7]);
  strip(rear, [0, rear.length], [-1.6, 2.45], 0);
  rake(rear, 2.45, 4.25, 1);
  roof(
    b,
    [
      [9.1, 4.28, 1.6],
      [11.35, 2.4, -0.45],
      [5.5, 2.4, -5.85],
      [3.3, 4.28, -3.8],
    ],
    { paint: 0xa4a4a4, line: WHITE, ribs: 0.9, under: 0x9a9a9a }
  );
  b.use(WHITE);

  for (let i = 0; i <= 8; i++) {
    const u = (e.length * i) / 8;
    e.block([u - 0.03, u + 0.03], [-1.6, 2.45], 0.03, 0, "upright");
  }

  for (let i = 0; i <= 4; i++) {
    const u = (front.length * i) / 4;
    const high = 4.25 - (1.8 * i) / 4;
    front.block([u - 0.03, u + 0.03], [-1.8, high], 0.03, 0, "upright");
  }

  for (const y of [0.2, 2.4])
    front.block([0, front.length], [y, y + 0.07], 0.035);
}

/** The gallery round the yard: posts, crossed rails and a curved iron roof. */
function verandah(b: ModelBuilder) {
  const [far, inner, end]: Place[] = [
    [1.25, -3.5],
    [-4.02, 1.8],
    [-8, -1.9],
  ];

  const deck = 4.3;

  for (const [e, wall] of [
    [new Elevation(b, far, inner), 1.62],
    [new Elevation(b, inner, end), 1.62],
  ] as const) {
    const long = e.length;
    b.use(WHITE);
    e.block([0, long], [deck - 0.22, deck], 0.04, -wall);
    e.block([0, long], [6.86, 7], 0.02, -0.06);
    e.block([0, long], [deck + 0.9, deck + 0.98], 0.03, -0.04);
    e.block([0, long], [deck + 0.12, deck + 0.18], 0.02, -0.03);
    const bays = Math.round(long / 1.7);

    for (let i = 0; i < bays; i++) {
      const [l, r] = [i, i + 1].map((k) => (long * k) / bays);
      brace(e, [l, deck + 0.15], [r, deck + 0.92], 0.06, [-0.03, 0]);
      brace(e, [l, deck + 0.92], [r, deck + 0.15], 0.06, [-0.035, -0.005]);
    }

    for (let i = 0; i <= bays; i++) {
      const u = Math.min(Math.max((long * i) / bays, 0.05), long - 0.05);
      prop(e, [u, 0], [-1, 6.9], 0.055);
    }

    // The roof, in three flat pieces round its curve.
    const line: Span[] = [
      [0.28, 6.86],
      [0.02, 7.24],
      [-0.6, 7.56],
      [-wall, 7.84],
    ];

    for (let i = 1; i < line.length; i++) {
      const [[v, y], [w, z]] = [line[i - 1], line[i]];
      const [from, to] = [-0.2, long + 0.2];

      for (const [tone, way] of [
        [SLATE.paint, 1],
        [0x747474, -1],
      ]) {
        b.use(tone);
        e.face(
          [
            [from, y, v],
            [to, y, v],
            [to, z, w],
            [from, z, w],
          ],
          [0, way * (v - w), way * (z - y)]
        );
      }
    }
  }

  // Down to the yard.
  const stair = new Elevation(b, inner, end);
  b.use(WHITE);

  for (const v of [0.12, 1.02]) {
    brace(stair, [1.2, deck - 0.1], [5.4, 0.1], 0.26, [v - 0.05, v]);
    brace(stair, [1.2, deck + 0.9], [5.4, 1.1], 0.08, [v - 0.05, v]);

    for (let i = 0; i <= 3; i++) {
      const u = 1.2 + (4.2 * i) / 3;
      const y = deck - 0.1 - (4.2 * i) / 3;
      stair.block([u - 0.04, u + 0.04], [y, y + 1], v, v - 0.05, "upright");
    }
  }

  b.use(0x8c8c8c);

  for (let i = 0; i < 14; i++) {
    const u = 1.3 + i * 0.3;
    const y = deck - 0.2 - i * 0.3;
    stair.block([u, u + 0.28], [y - 0.05, y], 1, 0.1);
  }
}

/** Two hipped roofs that meet over the corner, low behind the parapet. */
function roofs(b: ModelBuilder) {
  const low = 8.12;
  const top = 9.82;

  const ends: Vec[] = [
    [3.51, top, 1.99],
    [-4.23, top, 10.31],
    [-9.45, top, 5.42],
  ];

  const pieces: Vec[][] = [
    [[-3.4, low, 15.2], [9, low, 1.75], ends[0], ends[1]],
    [[-15.35, low, 6.3], [-5.5, low, 15.3], ends[1], ends[2]],
    [[-5.5, low, 15.3], [-3.4, low, 15.2], ends[1]],
    [[9, low, 1.75], [3.1, low, -3.7], ends[0]],
    [[-9.1, low, -0.7], [-15.35, low, 6.3], ends[2]],
    [[3.1, low, -3.7], [-4.05, 8.06, 3.6], ends[1], ends[0]],
    [[-4.05, 8.06, 3.6], [-9.1, low, -0.7], ends[2], ends[1]],
  ];

  for (const piece of pieces) roof(b, piece, SLATE);

  b.use(0x6c6c6c);
  b.sides = 6;
  b.cylinder(ends[0], ends[1], 0.07);
  b.cylinder(ends[1], ends[2], 0.07);
  b.sides = 8;
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  harriett(b, glass);
  corner(b, glass);
  tinakori(b, glass);
  behind(b, glass);
  roofs(b);

  return { solid: b.build(), glass: glass.build() };
}

export const shamrockHotel: Civic = {
  id: "shamrock-hotel",
  name: "The Shamrock Hotel",
  osm: 397042043,
  site: [1748456.1, 5429117.5, 30.8],
  instead: "building",
  create,
};
