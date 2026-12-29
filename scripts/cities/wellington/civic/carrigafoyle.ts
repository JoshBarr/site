import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  barges,
  boards,
  framed,
  type Gable,
  gableWall,
  light,
  slopeAt,
  strip,
} from "./chapelParts";
import { balustrade } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { panelled, roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { prop, sash } from "./shopParts";
import type { Civic } from "./types";

// Carrigafoyle at 195 The Terrace: a boarding house of 1903 by Penty and
// Blake, in cream boards with dark barge boards, red fretwork in its gables
// and a spike on each. The house is a whole model, and the flats of its own
// name next door are a front on the council's block.
//
// The street front is off three photos by Ballofstring (2014, on Wikimedia
// Commons), its sizes worked out from two of them together. The roofs are off
// the council's block and its aerial photo of 2025, which still has the front
// chimney the block leaves out, and the side and the back are off the
// council's photos of 2022.
//
// Guessed: the grey of each paint, the fretwork's curls, and the back below
// the trees. The neighbour's gate and the deck's stairs are left out.

const WALL = 0x9a9a9a;
const JOINT = 0x747474;
const TRIM = 0xacacac;
const BARGE = 0x3e3e3e;
const RED = 0x646464;
const FRET = 0x7a7a7a;
const FRAME = 0x3c3c3c;
const IRON = { paint: 0x585858, line: 0x4c4c4c, ribs: 0.36, under: 0x868686 };
const BRICK = 0x626262;
const POT = 0x767676;

const LONG = 15.49;
const FOOT = 5.4;
const STRING = 10.86;
const PLATE = 13.55;
const RIDGE: Span = [-5, 16.62];

/** `u` south along the front, and `v` out to the street. */
const on = (u: number, v: number): Place => [
  -5.14 - u * 0.4041 - v * 0.9147,
  -6.47 + u * 0.9147 - v * 0.4041,
];

const at = (u: number, v: number, y: number): Vec => {
  const [x, z] = on(u, v);

  return [x, y, z];
};

/** The front roof's slope, up from its gutter. */
const slope = (v: number) => 13.7 + (0.62 - v) * 0.52;

const EDGES = {
  paint: WALL,
  every: 0.262,
};

/** A turned spike on a gable's point, over a flared foot. */
function spike(b: ModelBuilder, [x, y, z]: Vec) {
  const ring = (half: number, up: number): Vec[] =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([m, n]): Vec => [x + m * half, y + up, z + n * half]);

  b.use(FRET);
  b.loft([ring(0.17, -0.08), ring(0.09, 0.14), ring(0.08, 0.46)], {
    caps: false,
  });
  b.use(TRIM);
  b.loft([ring(0.14, 0.46), ring(0.14, 0.54)]);
  b.use(FRET);
  b.loft([ring(0.075, 0.54), ring(0.085, 0.72), ring(0.01, 1.12)], {
    caps: false,
  });
}

/** Scrolls cut from a board: rings in a row, and a fan of three over them. */
function fretwork(
  e: Elevation,
  middle: number,
  foot: number,
  size: number,
  v: number
) {
  const curl = (u: number, y: number, radius: number, [from, to]: Span) => {
    const n = to - from > 4 ? 8 : 6;

    rim(
      e,
      Array.from({ length: n + 1 }, (_, i): Span => {
        const turn = to - ((to - from) * i) / n;

        return [u + Math.cos(turn) * radius, y + Math.sin(turn) * radius];
      }),
      size * 0.1,
      v
    );
  };

  e.b.use(FRET);

  for (const side of [-1, 1]) {
    curl(middle + side * size * 0.33, foot + size * 0.3, size * 0.21, [
      0,
      Math.PI * 2,
    ]);
    curl(middle + side * size * 0.78, foot + size * 0.21, size * 0.12, [
      0,
      Math.PI * 2,
    ]);
  }

  const hub = foot + size * 0.6;
  curl(middle, hub, size * 0.36, [0, Math.PI]);

  for (const lean of [-0.6, 0, 0.6]) {
    const [du, dy] = [Math.sin(lean) * size, Math.cos(lean) * size];
    const [pu, py] = [dy * 0.045, -du * 0.045];
    sheet(
      e,
      [
        [middle - pu, hub - py],
        [middle + pu, hub + py],
        [middle + du * 0.4 + pu, hub + dy * 0.4 + py],
        [middle + du * 0.4 - pu, hub + dy * 0.4 - py],
      ],
      v
    );
  }
}

/**
 * A gable's dark boards, the tie across them with a fretted or a boarded
 * panel over it, and its spike.
 */
function dress(
  e: Elevation,
  gable: Gable,
  { wide, tie, panel = 0 }: { wide: number; tie: number; panel?: number }
) {
  const { b } = e;
  const { middle, top, pitch, out } = gable;
  const steep = Math.hypot(1, pitch);
  const inner = (u: number) => slopeAt(gable, u) - 0.04 - wide * steep * 0.9;
  const reach = (inner(middle) - tie) / pitch;

  // Pale boards behind, with the fretwork's dark hole between them.
  b.use(TRIM);
  sheet(
    e,
    [
      [middle - reach, tie],
      [middle + reach, tie],
      [middle, inner(middle)],
    ],
    out - 0.07
  );

  if (panel) {
    b.use(0x4c4c4c);
    sheet(
      e,
      [
        [middle - panel, tie],
        [middle + panel, tie],
        [middle + panel, inner(middle + panel)],
        [middle, inner(middle)],
        [middle - panel, inner(middle - panel)],
      ],
      out - 0.05
    );
    fretwork(e, middle, tie + 0.02, panel, out - 0.03);
  }

  b.use(BARGE);
  e.block(
    [middle - reach - wide, middle + reach + wide],
    [tie - 0.15, tie],
    out,
    out - 0.09
  );

  for (const side of panel ? [-1, 1] : [0]) {
    const u = middle + side * (panel + 0.05);
    e.block(
      around(u, 0.05),
      [tie - 0.32, inner(u) + 0.05],
      out + 0.03,
      out - 0.07
    );
  }

  b.use(RED);
  strip(
    e,
    [middle - reach, middle + reach],
    [tie - 0.23, tie - 0.15],
    out - 0.03
  );
  barges(e, gable, { wide, paint: BARGE, edge: 0x484848, back: out - 0.07 });
  spike(b, e.at([middle, top, out - 0.03]));
}

/** A long bracket down a wall, under the foot of a gable. */
function bracket(e: Elevation, u: number, [low, high]: Span, deep: number) {
  e.b.use(BARGE);
  e.moulding(around(u, 0.05), [
    [0, low],
    [0.1, low],
    [0.13, low + (high - low) * 0.55],
    [deep, high - 0.1],
    [deep, high],
  ]);
}

/** The frieze and the brackets under the eaves. */
function eaves(e: Elevation, [l, r]: Span) {
  const { b } = e;
  b.use(RED);
  strip(e, [l, r], [13.23, PLATE], 0.05);
  b.use(TRIM);
  e.moulding(
    [l, r],
    [
      [0, 13.1],
      [0.08, 13.14],
      [0.08, 13.23],
    ],
    false
  );
  e.face(
    [
      [l, PLATE, 0],
      [r, PLATE, 0],
      [r, PLATE, 0.6],
      [l, PLATE, 0.6],
    ],
    [0, -1, 0]
  );
  b.use(BARGE);
  e.moulding(
    [l, r],
    [
      [0.52, PLATE - 0.02],
      [0.66, PLATE],
      [0.7, 13.7],
      [0.6, 13.71],
    ]
  );

  const n = Math.round((r - l) / 0.49);

  for (let i = 0; i < n; i++)
    e.moulding(around(l + ((r - l) * (i + 0.5)) / n, 0.07), [
      [0.05, 13.14],
      [0.18, 13.17],
      [0.5, 13.45],
      [0.5, PLATE],
    ]);
}

/** A window with a dark sash in a wide pale frame. */
const upper = (e: Elevation, glass: PaneBuilder, u: Span, y: Span) =>
  sash(
    e,
    glass,
    { u, y },
    { paint: TRIM, frame: FRAME, wide: 0.15, out: 0.07, sill: 0, glow: 0x74 }
  );

/** Tall lights with small ones of leaded glass over them. */
function lower(
  e: Elevation,
  glass: PaneBuilder,
  spans: readonly Span[],
  y: Span
) {
  const { b } = e;
  const cut = y[1] - 0.55;

  for (const u of spans) {
    sash(
      e,
      glass,
      { u, y: [y[0], cut - 0.09] },
      {
        paint: TRIM,
        frame: FRAME,
        wide: 0.1,
        out: 0.07,
        sill: 0,
        glow: 0x80,
        meet: 0.42,
      }
    );
    framed(
      e,
      glass,
      { u, y: [cut, y[1]] },
      { paint: TRIM, wide: 0.1, out: 0.07, sill: 0, across: 1, glow: 0x58 }
    );
    b.use(0x707070);
    const middle = (u[0] + u[1]) / 2;
    e.disc(middle, cut + 0.27, 0.15, 0.078, { sides: 8 });
    b.use(0x4c4c4c);
    e.disc(middle, cut + 0.27, 0.11, 0.08, { sides: 8 });

    for (const side of [-1, 1])
      strip(e, around(middle + side * 0.27, 0.012), [cut, y[1]], 0.078);
  }

  const [l, r] = [spans[0][0] - 0.2, spans[spans.length - 1][1] + 0.2];
  b.use(TRIM);
  e.block([l, r], [cut - 0.11, cut - 0.02], 0.12);
}

/** The ledge on brackets over a window. */
function hood(e: Elevation, [l, r]: Span, y: number) {
  const { b } = e;
  b.use(RED);
  strip(e, [l + 0.2, r - 0.2], [y - 0.28, y], 0.05);
  b.use(BARGE);
  e.moulding(
    [l, r],
    [
      [0, y - 0.06],
      [0.26, y - 0.04],
      [0.36, y + 0.1],
      [0, y + 0.16],
    ]
  );

  const n = Math.max(1, Math.round((r - l - 0.6) / 1.1));

  for (let i = 0; i <= n; i++) {
    const u = l + 0.3 + ((r - l - 0.6) * i) / n;
    e.moulding(around(u, 0.05), [
      [0.03, y - 0.3],
      [0.1, y - 0.26],
      [0.24, y - 0.05],
    ]);
  }
}

/** Trim that carries a window's frame down to the hood under it. */
function apron(e: Elevation, spans: readonly Span[], [low, high]: Span) {
  e.b.use(TRIM);
  strip(
    e,
    [spans[0][0] - 0.15, spans[spans.length - 1][1] + 0.15],
    [high - 0.15, high],
    0.03
  );

  for (const u of [
    ...spans.map(([l]) => l - 0.075),
    spans[spans.length - 1][1] + 0.075,
  ])
    strip(e, around(u, 0.075), [low, high], 0.03);

  for (const [l, r] of spans)
    for (const [u, side] of [
      [l, 1],
      [r, -1],
    ])
      sheet(
        e,
        [
          [u, high - 0.15],
          [u, high - 0.36],
          [u + side * 0.21, high - 0.15],
        ],
        0.03
      );
}

const FRONT: Gable = {
  middle: 2.6,
  top: 15.65,
  pitch: 0.594,
  reach: 3.32,
  out: 0.6,
};

const SMALL: Gable = {
  middle: 7.74,
  top: 14.76,
  pitch: 0.594,
  reach: 1.8,
  out: 0.62,
};

function street(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, on(0, 0), on(LONG, 0));

  const pair: Span[] = [
    [6.72, 7.6],
    [7.8, 8.68],
  ];

  const upstairs: Opening[] = [
    { u: [0.8, 1.67], y: [10.98, 13.28] },
    { u: [3.44, 4.29], y: [10.98, 13.28] },
    ...pair.map((u): Opening => ({ u, y: [10.98, 13.28] })),
    { u: [12.25, 13.06], y: [11, 12.86] },
  ];

  const holes = upstairs.map(({ u, y }): Opening => ({
    u: [u[0] - 0.15, u[1] + 0.15],
    y: [y[0], y[1] + 0.15],
  }));

  b.use(WALL);
  strip(e, [0, LONG], [FOOT, PLATE], 0);
  boards(e, [6.5, 13.1], () => [0, LONG], {
    ...EDGES,
    paint: JOINT,
    skip: [
      ...holes,
      { u: [5.9, 9.5], y: [6.9, 9.7] },
      { u: [2.4, 5], y: [6, 9.8] },
    ],
  });

  for (const { u, y } of upstairs) upper(e, glass, u, y);

  const triple: Span[] = [
    [6.15, 7.02],
    [7.27, 8.14],
    [8.39, 9.26],
  ];

  lower(e, glass, [[0.9, 1.75]], [7.04, 9.3]);
  lower(e, glass, triple, [7.04, 9.3]);
  lower(e, glass, [[12.27, 13.1]], [7.04, 9.3]);
  hood(e, [0.47, 2.2], 9.72);
  hood(e, [5.62, 9.72], 9.72);
  hood(e, [11.85, 13.5], 9.72);

  // A little pediment in the middle of the long one.
  b.use(WALL);
  sheet(
    e,
    [
      [6.95, 9.84],
      [8.53, 9.84],
      [7.74, 10.5],
    ],
    0.2
  );
  b.use(BARGE);
  e.band(
    [
      [6.8, 9.8],
      [7.74, 10.44],
      [8.68, 9.8],
    ],
    0.13,
    0.34,
    0
  );

  apron(e, [[0.8, 1.67]], [9.88, STRING]);
  apron(e, [[3.44, 4.29]], [9.88, STRING]);
  apron(e, pair, [9.9, STRING]);
  apron(e, [[12.25, 13.06]], [9.88, STRING]);

  b.use(TRIM);
  e.moulding(
    [0, LONG + 0.1],
    [
      [0, STRING - 0.02],
      [0.08, STRING],
      [0.1, STRING + 0.09],
      [0, STRING + 0.13],
    ]
  );

  for (const u of [5.02, 10.07, LONG - 0.18])
    e.block([u, u + 0.18], [FOOT, 13.1], 0.045, 0, "upright");

  // The big gable, and its band of shingles.
  const wall: Gable = { ...FRONT, top: FRONT.top - 0.05, out: 0 };
  b.use(WALL);
  gableWall(e, wall, [0, 5.1], 13.4, 0.02);
  b.use(RED);
  strip(e, [0, 5.12], [13.44, 13.87], 0.07);
  b.use(0x565656);

  for (const y of [13.55, 13.66, 13.77])
    strip(e, [0, 5.12], [y, y + 0.02], 0.075);

  b.use(TRIM);
  e.block([0, 5.12], [13.87, 13.95], 0.1);
  e.block([0, 5.12], [13.36, 13.44], 0.1);

  for (const u of [0.7, 1.35, 2, 2.65, 3.3, 3.95])
    strip(e, around(u, 0.05), [13.95, 14.5], 0.04);

  bracket(e, 5.1, [12.69, 13.75], 0.5);
  dress(e, FRONT, { wide: 0.3, tie: 14.42, panel: 0.55 });

  // The small one over the pair of windows.
  b.use(WALL);
  gableWall(
    e,
    { ...SMALL, top: SMALL.top - 0.05, out: 0 },
    [6.4, 9.08],
    13.42,
    0.02
  );
  b.use(TRIM);

  for (const u of [6.9, 7.46, 8.02, 8.58])
    strip(e, around(u, 0.045), [13.44, 14], 0.04);

  for (const u of [6.47, 8.93]) bracket(e, u, [12.7, 13.72], 0.5);

  dress(e, SMALL, { wide: 0.24, tie: 14.18 });
  eaves(e, [9.2, LONG + 0.45]);
  eaves(e, [5.2, 6.4]);

  // The pipe from the valley between the two.
  b.use(TRIM);
  b.sides = 5;
  b.cylinder(e.at([5.95, 13.6, 0.55]), e.at([5.95, 13.1, 0.1]), 0.045);
  b.cylinder(e.at([5.95, 13.1, 0.1]), e.at([5.95, 6.3, 0.1]), 0.045);
  b.sides = 8;
}

/** The glazed porch, its door on the side away from the flats. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const [l, r, out] = [2.35, 5.1, 1.73];
  const front = new Elevation(b, on(l, out), on(r, out));
  const south = new Elevation(b, on(r, out), on(r, 0));
  const north = new Elevation(b, on(l, 0), on(l, out));

  const lights = (e: Elevation, list: readonly Span[], foot: number) => {
    b.use(TRIM);
    strip(e, [0, e.length], [FOOT, 9.36], 0);

    for (const u of list) {
      framed(
        e,
        glass,
        { u, y: [8.73, 9.25] },
        { paint: TRIM, wide: 0.05, out: 0.06, sill: 0, across: 1, glow: 0x64 }
      );

      if (foot)
        framed(
          e,
          glass,
          { u, y: [foot, 8.42] },
          { paint: TRIM, wide: 0.05, out: 0.06, sill: 0, across: 1, glow: 0x88 }
        );
    }

    b.use(TRIM);
    e.block([0, e.length], [8.46, 8.64], 0.1);
    b.use(RED);
    e.block([0, e.length], [9.34, 9.66], 0.05);
  };

  lights(
    front,
    [
      [0.16, 0.86],
      [1.02, 1.72],
      [1.88, 2.59],
    ],
    7
  );
  lights(
    north,
    [
      [0.14, 0.76],
      [0.94, 1.56],
    ],
    7
  );
  lights(south, [[0.14, 1.6]], 0);

  // Its door in black and white, with a light over it and one each side.
  framed(
    south,
    glass,
    { u: [0.4, 1.34], y: [8.14, 8.42] },
    { paint: TRIM, wide: 0.05, out: 0.06, sill: 0, across: 1, glow: 0x88 }
  );
  panelled(south, [0.42, 1.32], [6.5, 8.04], {
    door: 0x3c3c3c,
    panel: 0x8c8c8c,
    trim: TRIM,
    wide: 0.06,
  });

  for (const u of [
    [0.12, 0.28],
    [1.48, 1.64],
  ] satisfies Span[])
    light(south, glass, { u, y: [6.9, 8.42] }, { across: 1, v: 0.05 });

  // The roof runs back to the wall, tiled.
  const gable: Gable = {
    middle: 1.52,
    top: 10.78,
    pitch: 0.633,
    reach: 1.82,
    out: 0.45,
  };

  for (const side of [-1, 1]) {
    const edge = 3.87 + side * gable.reach;
    const low = gable.top - gable.reach * gable.pitch;
    roof(
      b,
      [
        at(edge, 0, low),
        at(edge, 2.16, low),
        at(3.87, 2.16, gable.top),
        at(3.87, 0, gable.top),
      ],
      { paint: 0x4a4a4a, line: 0x3e3e3e, courses: 0.2, under: 0x868686 }
    );
  }

  b.use(WALL);
  gableWall(front, { ...gable, top: gable.top - 0.05 }, [0, 2.75], 9.6, 0.02);
  dress(front, gable, { wide: 0.2, tie: 10.02, panel: 0.27 });

  for (const u of [0.02, 2.73]) bracket(front, u, [8.8, 9.7], 0.36);

  // The eaves' gutter on the door's side.
  b.use(TRIM);
  south.block([-0.4, out], [9.56, 9.66], 0.62, 0.5);
}

const SIDE: Gable = {
  middle: 5,
  top: 16.62,
  pitch: 0.52,
  reach: 5.62,
  out: 0.46,
};

/** The gable end to the south, the deck behind it and the lean-to below. */
function south(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, on(LONG, 0), on(LONG, -10.14));
  const { length } = e;
  b.use(WALL);
  strip(e, [0, length], [-3, 13.6], 0);
  gableWall(e, { ...SIDE, top: SIDE.top - 0.06, out: 0 }, [0, length], 13.6, 0);
  boards(e, [5.2, 13.3], () => [0, length], { ...EDGES, paint: JOINT });
  upper(e, glass, [4.2, 4.95], [11.3, 13.2]);
  upper(e, glass, [5.6, 6.05], [12, 13.2]);
  panelled(e, [8.6, 9.4], [10.95, 12.95], {
    door: 0x5a5a5a,
    panel: 0x4a4a4a,
    trim: TRIM,
  });
  b.use(TRIM);
  e.block([0, 0.18], [FOOT, 13.1], 0.045, 0, "upright");
  e.block([0, length], [STRING, STRING + 0.11], 0.09);
  b.use(RED);
  strip(e, [0.05, length], [13.3, 13.62], 0.05);
  b.use(TRIM);
  e.block([0.05, length], [13.62, 13.7], 0.09);
  dress(e, SIDE, { wide: 0.3, tie: 15.36, panel: 0.6 });

  for (const u of [0.1, length - 0.1]) bracket(e, u, [12.7, 13.65], 0.42);

  // The deck off the upper floor.
  const [l, r, out] = [7.7, 12.2, 1.1];
  b.use(0x6a6a6a);
  e.block([l, r], [10.66, 10.9], out);
  b.use(0x7a7a7a);

  for (const y of [11.85, 11.05])
    e.block([l, r], [y, y + 0.07], out, out - 0.06);

  e.row([l, r], [11.1, 11.87], out - 0.02, 0.15, 0.05);
  e.row([l, r], [11.1, 11.87], out - 0.021, 0.15, 0.05);
  const end = new Elevation(b, e.place(l, 0), e.place(l, out));
  end.row([0, out], [11.1, 11.87], 0, 0.15, 0.05);
  end.block([0, out], [11.85, 11.92], 0.02, -0.04);

  for (const u of [l + 0.1, r - 0.1])
    prop(e, [u, out - 0.08], [-2, 11.9], 0.06);

  // The lean-to along the wall at the street end.
  const [near, far, wide] = [1.3, 7, 1.12];
  const edge = new Elevation(b, e.place(near, wide), e.place(far, wide));
  const face = new Elevation(b, e.place(near, 0), e.place(near, wide));
  b.use(WALL);
  strip(edge, [0, edge.length], [2, 9.24], 0);
  face.face(
    [
      [0, FOOT, 0],
      [wide, FOOT, 0],
      [wide, 9.24, 0],
      [0, 9.86, 0],
    ],
    [0, 0, 1]
  );
  boards(face, [6.4, 9.2], () => [0, wide], { ...EDGES, paint: JOINT });
  boards(edge, [4, 9.2], () => [0, edge.length], { ...EDGES, paint: JOINT });
  sash(
    face,
    glass,
    { u: [0.24, 0.92], y: [7.8, 8.62] },
    { paint: TRIM, frame: FRAME, wide: 0.08 }
  );

  roof(
    b,
    [
      at(LONG, -near + 0.2, 9.9),
      at(LONG + 1.3, -near + 0.2, 9.18),
      at(LONG + 1.3, -far, 9.18),
      at(LONG, -far, 9.9),
    ],
    { ...IRON, thick: 0.14 }
  );
}

/** The roofs over the front, and the big gables behind them. */
function roofs(b: ModelBuilder, glass: PaneBuilder) {
  const [ridge, top] = RIDGE;
  const end = LONG + 0.46;
  const low = slope(0.62);

  // The long roof along the street, and its back.
  roof(
    b,
    [
      at(5.92, 0.62, low),
      at(end, 0.62, low),
      at(end, ridge, top),
      at(3.87, ridge, top),
      at(3.2, -2.4, slope(-2.4)),
    ],
    IRON
  );
  roof(
    b,
    [
      at(end, -10.6, low),
      at(9.9, -10.6, low),
      at(9.9, ridge, top),
      at(end, ridge, top),
    ],
    IRON
  );

  // The street's two gables run back into it.
  for (const [gable, back, clip] of [
    [FRONT, -2.4, 0.03],
    [SMALL, -1.42, 0],
  ] as const) {
    const { middle, reach } = gable;

    for (const side of [-1, 1]) {
      const u = clip && side < 0 ? clip : middle + side * reach;
      const y = slopeAt(gable, u);

      // Where its slope meets the long roof's at the back.
      const meet = clip ? 3.2 : middle;

      roof(
        b,
        clip && side < 0
          ? [
              at(middle, back, gable.top),
              at(u, back, y),
              at(u, 0.62, y),
              at(middle, 0.62, gable.top),
            ]
          : [
              at(middle, 0.62, gable.top),
              at(u, 0.62, y),
              at(meet, back, clip ? slope(back) : gable.top),
              ...(clip ? [at(middle, back, gable.top)] : []),
            ],
        IRON
      );
    }
  }

  // Rooms in the roof under one long slope, their windows to the south.
  const [wall, high, back] = [3.87, 17.72, -12.4];
  const tall = (u: number) => high - (wall - u) * 0.548;
  roof(
    b,
    [
      at(0.03, -2.05, tall(0.03)),
      at(4.1, -2.05, tall(4.1)),
      at(4.1, back, tall(4.1)),
      at(0.03, back, tall(0.03)),
    ],
    { ...IRON, thick: 0.2 }
  );

  const face = new Elevation(b, on(0, -2.4), on(wall, -2.4));
  b.use(TRIM);
  face.face(
    [
      [0, 14, 0],
      [wall, 14, 0],
      [wall, tall(wall) - 0.12, 0],
      [0, tall(0) - 0.12, 0],
    ],
    [0, 0, 1]
  );
  light(face, glass, { u: [3.2, 3.62], y: [16.1, 16.95] }, { across: 1 });

  const side = new Elevation(b, on(wall, -2.4), on(wall, back));
  b.use(TRIM);
  strip(side, [0, side.length], [14, high], 0);

  for (const u of [
    [0.25, 1.15],
    [1.25, 2.15],
    [6.2, 7.1],
  ] satisfies Span[])
    framed(
      side,
      glass,
      { u, y: [16.72, 17.32] },
      { paint: 0x5a5a5a, wide: 0.05, across: 1 }
    );

  const rear = new Elevation(b, on(wall, back), on(0, back));
  b.use(WALL);
  rear.face(
    [
      [0, 13, 0],
      [wall, 13, 0],
      [wall, tall(0) - 0.05, 0],
      [0, high - 0.05, 0],
    ],
    [0, 0, 1]
  );

  // The gable that stands up behind the street's, fretted like them.
  const second: Gable = {
    middle: 7.35,
    top: 18.15,
    pitch: 0.58,
    reach: 2.55,
    out: 0.4,
  };

  const from = -4.3;

  const [near, far] = [
    second.middle - second.reach,
    second.middle + second.reach,
  ];

  const y = slopeAt(second, near);
  roof(
    b,
    [
      at(second.middle, from, second.top),
      at(near, from, y),
      at(wall, -5.9, slopeAt(second, wall)),
      at(wall, -11.4, slopeAt(second, wall)),
      at(second.middle, -11.4, second.top),
    ],
    IRON
  );
  roof(
    b,
    [
      at(second.middle, -11.4, second.top),
      at(10.5, -11.4, slopeAt(second, 10.5)),
      at(10.5, -5.4, slopeAt(second, 10.5)),
      at(far, from, y),
      at(second.middle, from, second.top),
    ],
    IRON
  );

  const front = new Elevation(b, on(0, from - 0.4), on(LONG, from - 0.4));
  b.use(TRIM);
  gableWall(
    front,
    { ...second, top: second.top - 0.06, out: 0 },
    [near + 0.2, far - 0.2],
    16,
    0
  );
  dress(front, second, { wide: 0.26, tie: 17.05, panel: 0.42 });

  const behind = new Elevation(b, on(LONG, -11.4), on(0, -11.4));
  b.use(WALL);
  gableWall(
    behind,
    { ...second, middle: LONG - 7.35, top: second.top - 0.05, out: 0 },
    [LONG - 10.5, LONG - wall],
    13.4,
    0
  );

  // Chimneys: the street's own has four pots in a row.
  for (const [u, v, foot, pots] of [
    [[9.7, 10.2], [-3.8, -2.4], 14.8, 4],
    [[7.45, 8.35], [-13.1, -11.5], 13.5, 3],
  ] as const) {
    const ring = (more: number, up: number) => [
      at(u[0] - more, v[0] - more, up),
      at(u[1] + more, v[0] - more, up),
      at(u[1] + more, v[1] + more, up),
      at(u[0] - more, v[1] + more, up),
    ];

    b.use(BRICK);
    b.loft([ring(0, foot), ring(0, 17.5)], { caps: false });
    b.loft([ring(0.05, 17.5), ring(0.05, 17.72)]);
    b.use(POT);
    b.sides = 7;

    for (let i = 0; i < pots; i++) {
      const place = v[0] + ((v[1] - v[0]) * (i + 0.5)) / pots;
      b.cylinder(
        at((u[0] + u[1]) / 2, place, 17.7),
        at((u[0] + u[1]) / 2, place, 18.22),
        0.13
      );
    }

    b.sides = 8;
  }
}

/** The back: a gable and a flat-topped wall over two floors of verandah. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const low = -6;

  const gable: Gable = {
    middle: 3.33,
    top: 17.35,
    pitch: 0.52,
    reach: 3.75,
    out: 0.42,
  };

  const e = new Elevation(b, on(14.53, -15.4), on(2.6, -15.4));
  b.use(WALL);
  strip(e, [0, e.length], [low, 14.5], 0);
  gableWall(e, { ...gable, top: gable.top - 0.05, out: 0 }, [0, 6.9], 14.5, 0);

  for (const u of [
    [1.85, 2.75],
    [2.95, 3.85],
    [4.05, 4.95],
  ] satisfies Span[])
    upper(e, glass, u, [12.75, 15.1]);

  for (const u of [
    [8.2, 8.95],
    [9.2, 9.95],
  ] satisfies Span[])
    upper(e, glass, u, [12.85, 14.35]);

  b.use(TRIM);
  barges(e, gable, { wide: 0.2, paint: TRIM, edge: 0x585858 });
  e.block([6.9, e.length], [14.42, 14.56], 0.25);

  // Its side, and its face over the long roof.
  const side = new Elevation(b, on(14.53, -10.1), on(14.53, -15.4));
  b.use(WALL);
  strip(side, [0, side.length], [-3, 15.4], 0);
  boards(side, [3, 15.2], () => [0, side.length], {
    ...EDGES,
    every: 0.524,
    paint: JOINT,
  });
  b.use(TRIM);
  side.block([0, side.length], [15.28, 15.42], 0.42, 0.3);

  const face = new Elevation(b, on(7.6, -10.2), on(14.53, -10.2));
  b.use(WALL);
  gableWall(
    face,
    { ...gable, middle: 3.6, top: gable.top - 0.05, out: 0 },
    [0, 6.93],
    13.4,
    0
  );

  for (const way of [-1, 1]) {
    const edge = 11.2 + way * gable.reach;
    const y = gable.top - gable.reach * gable.pitch;
    roof(
      b,
      [
        at(edge, -15.82, y),
        at(edge, -10, y),
        at(11.2, -10, gable.top),
        at(11.2, -15.82, gable.top),
      ],
      IRON
    );
  }

  roof(
    b,
    [
      at(3.87, -11.3, 15.9),
      at(8, -11.3, 15.9),
      at(8, -15.6, 14.5),
      at(3.87, -15.6, 14.5),
    ],
    IRON
  );

  // A small dormer.
  b.use(WALL);
  b.loft(
    [14, 16.4].map((y) => [
      at(11.9, -7.7, y),
      at(13.5, -7.7, y),
      at(13.5, -9.8, y),
      at(11.9, -9.8, y),
    ])
  );
  const lit = new Elevation(b, on(13.5, -7.7), on(13.5, -9.8));
  framed(
    lit,
    glass,
    { u: [0.35, 1.75], y: [15.35, 16.15] },
    { paint: TRIM, across: 2 }
  );

  // The wing at the corner by the flats, under a hipped end.
  const corners: Place[] = [
    [7.75, 2.39],
    [10.46, 1.37],
    [8.63, -3.6],
    [7.12, -1.06],
  ];

  const peak: Vec = [7.4, 14.85, -0.2];
  b.use(WALL);

  for (let i = 1; i < corners.length; i++) {
    const wall = new Elevation(b, corners[i - 1], corners[i]);
    strip(wall, [0, wall.length], [low, 13.6], 0);

    if (i === 2) {
      for (const y of [11.5, 8, 5, 1.6])
        for (const u of [0.9, 3.1])
          upper(wall, glass, [u, u + 0.95], [y - 0.2, y + 1.6]);

      b.use(WALL);
    }
  }

  const line = [...corners, on(0.05, -12.3), on(3.9, -12.3)];

  line.forEach((p, i) => {
    const q = line[(i + 1) % line.length];
    roof(b, [[p[0], 13.65, p[1]], [q[0], 13.65, q[1]], peak], IRON);
  });

  // The wall along the gap between the house and the flats.
  const gap = new Elevation(b, on(0.03, -13.4), on(0.03, -2.2));
  b.use(WALL);
  strip(gap, [0, gap.length], [-3, 15.6], 0);

  verandahs(b, glass, low);
}

function verandahs(b: ModelBuilder, glass: PaneBuilder, low: number) {
  const e = new Elevation(b, on(14.14, -17.42), on(0.9, -17.42));
  b.use(TRIM);
  strip(e, [0, e.length], [low, 11.4], 0);

  const window = (u: Span, y: Span, across: number) =>
    framed(
      e,
      glass,
      { u, y },
      { paint: TRIM, wide: 0.06, out: 0.05, across, glow: 0x78, sill: 0.05 }
    );

  window([0.1, 1.4], [8.75, 11.3], 1);
  window([1.6, 5.65], [8.75, 11.3], 3);
  window([5.8, 7.2], [8.75, 11.3], 1);
  window([7.4, 11.4], [8.65, 11.3], 3);
  window([11.55, 12.75], [8.65, 11.3], 1);
  window([0.45, 2.15], [5.5, 6.8], 3);
  window([2.75, 5.65], [5.5, 7.4], 3);
  window([5.8, 7.2], [5.5, 7.4], 1);
  window([7.4, 11.3], [5.5, 7.3], 3);
  panelled(e, [12.05, 12.75], [4.4, 6.7], {
    door: 0x5a5a5a,
    panel: 0x4a4a4a,
    trim: TRIM,
  });
  balustrade(e, [1.55, 7.2], [7.75, 8.6], 0.08, {
    tone: TRIM,
    back: 0,
    every: 0.4,
  });

  const side = new Elevation(b, on(14.14, -15.4), on(14.14, -17.42));
  b.use(TRIM);
  strip(side, [0, side.length], [low, 11.6], 0);
  roof(
    b,
    [
      at(14.4, -15.4, 12.35),
      at(14.4, -17.7, 11.42),
      at(0.7, -17.7, 11.42),
      at(2.6, -15.4, 12.35),
    ],
    {
      ...IRON,
      paint: 0x8a8a8a,
      line: 0x767676,
    }
  );
}

/** The pickets along the footpath, the gate's posts and the iron shed. */
function fence(b: ModelBuilder) {
  const e = new Elevation(b, on(0, 1.8), on(LONG + 1.2, 1.8));
  const foot = (u: number) => 6.32 + u * 0.022;

  for (const [l, r] of [
    [0.1, 2.25],
    [6.65, 14.3],
  ] satisfies Span[]) {
    b.use(TRIM);

    for (let u = l; u < r; u += 0.17)
      for (const way of [1, -1])
        e.face(
          [
            [u, foot(u) - 0.3, way * 0.012],
            [u + 0.08, foot(u) - 0.3, way * 0.012],
            [u + 0.08, foot(u) + 0.68, way * 0.012],
            [u + 0.04, foot(u) + 0.78, way * 0.012],
            [u, foot(u) + 0.68, way * 0.012],
          ],
          [0, 0, way]
        );

    for (const y of [0.15, 0.5])
      e.block([l, r], [foot(l) + y, foot(l) + y + 0.08], -0.02, -0.07);
  }

  b.use(FRAME);

  for (const u of [5.33, 6.5, 12.3]) {
    e.block(around(u, 0.08), [5.8, foot(u) + 0.86], 0.08, -0.08, "upright");
    b.use(FRAME);
    e.block(around(u, 0.13), [foot(u) + 0.86, foot(u) + 0.94], 0.13, -0.13);
  }

  // The shed at the corner.
  const [l, r] = [14.45, 16.65];
  const [top, deep] = [7.92, -1.3];
  b.use(0x444444);
  e.block([l, r], [5.6, top], 0.15, deep);
  b.use(0x3a3a3a);
  e.row([l, r], [6, top - 0.1], 0.16, 0.12, 0.04);
  b.use(0x505050);
  e.block([l - 0.08, r + 0.08], [top, top + 0.07], 0.25, deep);
  b.use(0x8c8c8c);
  strip(e, [l + 0.2, l + 0.75], [7, 7.6], 0.17);
}

const PAINT = 0x7d7d7d;
const BAND = 0x686868;
const PALE = 0xa0a0a0;

/**
 * The front of the flats next door, plain plaster of the 1930s or so: three
 * garages, a bay at one end and two floors of balconies at the other.
 */
function flats(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-2.63, -15.55], [-6.37, -6.99]);
  const { length } = e;
  const [bay, back] = [5.39, -1.21];
  const top = 15.2;

  const wall = (from: Span, to: Span) =>
    new Elevation(b, e.place(...from), e.place(...to));

  const inner = wall([0, back], [bay, back]);
  const cheek = wall([bay, back], [bay, 0]);
  const north = wall([0, -1.2], [0, 0]);
  const south = wall([length, 0], [length, -1.36]);

  const steel = (on: Elevation, u: Span, y: Span, across: number) => {
    framed(
      on,
      glass,
      { u, y },
      { paint: PALE, wide: 0.06, out: 0.07, across: 1, glow: 0x7c }
    );
    b.use(PALE);

    for (let i = 1; i < across; i++)
      strip(on, around(u[0] + ((u[1] - u[0]) * i) / across, 0.025), y, 0.082);

    for (let i = 1; i < 4; i++)
      strip(on, u, around(y[0] + ((y[1] - y[0]) * i) / 4, 0.012), 0.08);
  };

  b.use(PAINT);
  strip(e, [bay, length], [9.6, top], 0);
  strip(inner, [0, bay], [9.6, top], 0);
  strip(cheek, [0, cheek.length], [9.6, top], 0);
  strip(south, [0, south.length], [5, top], 0);
  strip(north, [0, north.length], [4, 9.6], 0);
  b.use(PALE);
  strip(e, [0, length], [4, 9], 0);

  // Garages between pale piers.
  for (const u of [
    [0.41, 2.87],
    [3.56, 5.93],
    [6.6, 8.95],
  ] satisfies Span[]) {
    b.use(0x6e6e6e);
    strip(e, u, [5.4, 8.66], 0.01);
    b.use(0x5a5a5a);

    for (let y = 6.4; y < 8.6; y += 0.24) strip(e, u, [y, y + 0.025], 0.015);
  }

  // A band along each floor, which is the balcony's front.
  for (const [low, high] of [
    [8.9, 9.62],
    [11.95, 12.55],
  ]) {
    b.use(BAND);
    e.block([0, length], [low, high], 0.04, back);
    b.use(PALE);
    e.block([0, length], [high, high + 0.08], 0.06, back);
    north.block([0, 1.2], [high, high + 0.08], 0.02);
  }

  // Grooves near the top, and the edge of the roof.
  for (const [on, r, from] of [
    [e, length, bay],
    [inner, bay, 0],
    [cheek, cheek.length, 0],
  ] as const) {
    b.use(BAND);
    strip(on, [from, r], [14.25, 14.6], 0.01);
    b.use(PALE);
    on.block([from, r], [15.08, 15.24], 0.05);
  }

  for (const y of [9.82, 12.62]) {
    steel(inner, [1.1, 2.23], [y, y + 1.2], 2);
    steel(inner, [3.36, 4.47], [y, y + 1.2], 2);
    steel(cheek, [0.4, 0.95], [y - 0.1, y + 1.3], 1);
    steel(e, [6.59, 8.43], [y, y + 1.35], 3);
    b.use(0x3e3e3e);
    e.block([0.05, bay], [y + 0.4, y + 0.44], 0, -0.04);
    north.block([0, 1.16], [y + 0.4, y + 0.44], 0, -0.04);

    for (const u of [0.07, 1.85, 3.6, bay - 0.05])
      e.block(around(u, 0.018), [y - 0.12, y + 0.4], 0, -0.03);
  }

  // Its name between two patches of waves.
  b.use(0x464646);
  e.block([2.98, 6.59], [9.02, 9.5], 0.08, 0.04);
  b.use(0x8a8a8a, 0x101010);
  e.letters("CARRIGAFOYLE", [4.785, 9.12, 0.085], 0.28, {
    flat: true,
    depth: 0,
  });

  for (const u of [3.2, 6.37])
    for (const y of [9.13, 9.23, 9.33])
      strip(e, around(u, 0.13), [y, y + 0.04], 0.086);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  street(b, glass);
  porch(b, glass);
  south(b, glass);
  roofs(b, glass);
  back(b, glass);
  fence(b);
  flats(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const carrigafoyle: Civic = {
  id: "carrigafoyle",
  name: "Carrigafoyle",
  osm: 918576134,
  site: [1748485.1, 5427883.7, 44.9],
  instead: "building",
  joined: true,
  // The house's part of the block: the rest is the flats.
  gone: [
    {
      outline: [
        [-5.1, -6.5],
        [-6.1, -4.7],
        [-7.8, -5.4],
        [-9.3, -1.8],
        [-8, -1.2],
        [-12.3, 8.2],
        [-2.2, 12.3],
        [5.4, 14],
        [11.3, 1.8],
        [8.75, -3.4],
        [7.4, -1],
        [0.9, -3.9],
      ],
      high: 18.6,
    },
    // And the flats' street wall, which has balconies in it.
    {
      outline: [
        [-2.8, -15.65],
        [-6.55, -7.1],
        [-5.15, -6.45],
        [-1.45, -15],
      ],
      high: 15.3,
    },
  ],
  create,
};
