import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { pediment, sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { fronts, strut } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { flat, footpath, overhead, upstand } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Moore's Building, 13 Riddiford Street: one storey of plaster over a shop,
// with its name along the frieze under a pediment, windows set deep between
// piers, and a little white oriel in the middle one.
//
// The council's block is behind, with its roof and its plain south wall. The
// front's off Alixun's photos on Panoramax (April 2025), and its sizes are
// from those and the council's aerial photos (2022).
//
// Guessed: the shopfront, which is in the verandah's shade, and the carving on
// the two shields, which is plainer here. The board along the verandah is a
// charity's, and is left blank.

const PLASTER = 0x9e9e9e;
const PALE = 0xb2b2b2;
const DEEP = 0x8a8a8a;
const SHADED = 0x6e6e6e;
const WHITE = 0xc6c6c6;
const FASCIA = 0x747474;
const PEELED = 0xbcbcbc;

const LINE: Place[] = [
  [-10.5, -2.7],
  [-8.5, 6.4],
];

/** The front stands out this much further, for its windows to be deep in. */
const FACE = 0.1;
const DEPTH = -0.27;

const MIDDLE = 4.55;
const SILL = 4.14;
const HEAD = 5.94;
const CORNICE = 6.86;
const PARAPET = 7.82;

const SIDES = [1.72, 7.38].map((u): Opening => ({
  u: around(u, 0.68),
  y: [SILL, HEAD],
}));

const WIDE: Opening = { u: around(MIDDLE, 1.32), y: [SILL, HEAD] };

const TRANSOM = 5.42;

/** A light with leaded panes over it. */
function leaded(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  v: number,
  seed: number
) {
  sashes(
    wall,
    glass,
    { u, y: [SILL + 0.08, TRANSOM - 0.03] },
    { v, paint: WHITE, meet: 0, frame: 0.09, seed }
  );
  sashes(
    wall,
    glass,
    { u, y: [TRANSOM + 0.03, HEAD] },
    { v, paint: WHITE, meet: 0, grid: [4, 3], frame: 0.06, seed }
  );
}

/** The canted oriel in the middle opening, three lights round its front. */
function oriel(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = WIDE.u;

  const corners: readonly Span[] = [
    [l + 0.05, DEPTH + 0.02],
    [l + 0.52, 0.2],
    [r - 0.52, 0.2],
    [r - 0.05, DEPTH + 0.02],
  ];

  for (const [i, [u, v]] of corners.slice(1).entries()) {
    const [from, out] = corners[i];

    const face = new Elevation(b, wall.place(from, out), wall.place(u, v));

    const { length } = face;
    b.use(WHITE);
    face.skin(
      [0, length],
      [SILL - 0.05, HEAD + 0.06],
      0,
      [{ u: [0.06, length - 0.06], y: [SILL + 0.06, HEAD] }],
      -0.08
    );

    if (i === 1) {
      leaded(face, glass, [0.06, length / 2 - 0.03], -0.05, 71);
      leaded(face, glass, [length / 2 + 0.03, length - 0.06], -0.05, 72);
      b.use(WHITE);
      patch(face, around(length / 2, 0.04), [SILL, HEAD], 0.005);
    } else leaded(face, glass, [0.06, length - 0.06], -0.05, 71 + i);
  }

  // Its floor and its lid.
  for (const [y, up] of [
    [SILL - 0.05, -1],
    [HEAD + 0.06, 1],
  ])
    wall.face(
      corners.map(([u, v]) => [u, y, v] as const),
      [0, up, 0]
    );
}

/** A carved shield with its drops, over a pier's own capital. */
function shield(wall: Elevation, u: number) {
  const { b } = wall;
  const v = FACE + 0.1;
  b.use(PALE);
  wall.shape(
    [
      [-0.2, 6.0],
      [-0.23, 5.75],
      [-0.12, 5.5],
      [0, 5.42],
      [0.12, 5.5],
      [0.23, 5.75],
      [0.2, 6.0],
      [0, 6.06],
    ].map(([du, y]): Span => [u + du, y]),
    v + 0.09,
    v
  );
  b.use(DEEP);
  wall.disc(u, 5.76, 0.115, v + 0.1, { sides: 8 });
  b.use(PALE);
  wall.disc(u, 5.76, 0.07, v + 0.13, { sides: 8, back: v + 0.09 });

  for (const [y, half] of [
    [5.32, 0.09],
    [5.17, 0.075],
    [5.04, 0.055],
  ])
    wall.disc(u, y, half, v + 0.06, { sides: 6, back: v });
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];

  b.use(PLASTER);
  wall.skin(all, [3.3, PARAPET - 0.1], FACE, [...SIDES, WIDE], DEPTH);

  for (const [i, { u, y }] of SIDES.entries()) {
    b.use(PLASTER);
    patch(wall, u, y, DEPTH + 0.01);
    leaded(wall, glass, [u[0] + 0.24, u[1] - 0.24], DEPTH + 0.08, 81 + i);
  }

  oriel(wall, glass);

  // The sill's band, the architrave and the frieze with the name along it.
  b.use(PALE);
  wall.moulding(all, [
    [FACE, SILL - 0.3],
    [FACE + 0.06, SILL - 0.26],
    [FACE + 0.09, SILL - 0.08],
    [FACE + 0.2, SILL - 0.04],
    [FACE + 0.2, SILL + 0.02],
    [FACE, SILL + 0.05],
  ]);

  for (const u of [
    [0.98, 2.78],
    [6.32, 8.12],
  ] satisfies Span[])
    wall.block(u, [6, 6.22], FACE + 0.07, FACE);
  wall.block(around(MIDDLE, 1.72), [5.98, 6.28], FACE + 0.12, FACE);
  wall.block(around(MIDDLE, 1.72), [6.22, 6.3], FACE + 0.18, FACE);
  b.use(shade(PALE, 1.04));
  wall.block(around(MIDDLE, 1.72), [6.3, 6.66], FACE + 0.05, FACE);

  for (const u of [MIDDLE - 1.55, MIDDLE + 1.55, 0.55, 8.55])
    wall.disc(u, 6.47, 0.1, FACE + 0.13, { sides: 10, back: FACE });
  b.use(0x5c5c5c);
  wall.letters("MOORE'S BUILDING", [MIDDLE, 6.38, FACE + 0.056], 0.19, {
    depth: 0.01,
    flat: true,
    font: "slab",
  });

  // The outer piers, each with a shield on it.
  for (const u of [0.55, 8.55]) {
    b.use(shade(PLASTER, 1.05));
    wall.block(
      around(u, 0.32),
      [SILL + 0.04, CORNICE - 0.2],
      FACE + 0.1,
      FACE,
      "upright"
    );
    b.use(PALE);
    wall.block(around(u, 0.38), [6.08, 6.2], FACE + 0.18, FACE);
    shield(wall, u);
  }

  // The cornice on its blocks, and the pediment over the middle.
  b.use(SHADED);
  patch(wall, all, [CORNICE - 0.2, CORNICE], FACE + 0.02);
  b.use(PALE);
  wall.row(
    [0.05, length - 0.05],
    [CORNICE - 0.18, CORNICE - 0.02],
    FACE + 0.3,
    0.31,
    0.13,
    FACE
  );
  wall.moulding(
    [-0.02, length + 0.02],
    [
      [FACE, CORNICE - 0.03],
      [FACE + 0.4, CORNICE],
      [FACE + 0.42, CORNICE + 0.1],
      [FACE + 0.5, CORNICE + 0.18],
      [FACE + 0.5, CORNICE + 0.23],
      [FACE, CORNICE + 0.3],
    ]
  );
  pediment(wall, around(MIDDLE, 2.12), [CORNICE + 0.22, 7.98], {
    v: FACE + 0.1,
    back: FACE - 0.1,
    out: 0.42,
    thick: 0.24,
    tone: PALE,
    field: SHADED,
    dentils: 0.33,
  });
  b.use(DEEP);
  wall.disc(MIDDLE, 7.36, 0.17, FACE + 0.16, { sides: 10, back: FACE + 0.1 });

  // The parapet: low at the ends, with a small pedestal, and tall between.
  const back = -0.44;
  const tall = around(MIDDLE, 1.95);
  b.use(shade(PLASTER, 1.06));
  upstand(wall, [0, tall[0]], [7.1, PARAPET - 0.08], FACE, back);
  upstand(wall, [tall[1], length], [7.1, PARAPET - 0.08], FACE, back);
  upstand(wall, tall, [7.1, 8.34], FACE, back);
  b.use(PALE);
  wall.block([0, tall[0]], [PARAPET - 0.08, PARAPET], FACE + 0.06, back - 0.05);
  wall.block(
    [tall[1], length],
    [PARAPET - 0.08, PARAPET],
    FACE + 0.06,
    back - 0.05
  );
  wall.block(
    [tall[0] - 0.05, tall[1] + 0.05],
    [8.34, 8.42],
    FACE + 0.06,
    back - 0.05
  );
  wall.block(around(0.55, 0.36), [7.1, PARAPET + 0.02], FACE + 0.14, FACE);
  wall.block(around(8.55, 0.36), [7.1, PARAPET + 0.02], FACE + 0.14, FACE);

  returns(wall, DEEP, [-1, PARAPET - 0.1]);
  b.use(DEEP);

  for (const [u, side] of [
    [0, -1],
    [length, 1],
  ])
    wall.face(
      [
        [u, 3.3, 0],
        [u, 3.3, FACE],
        [u, PARAPET - 0.1, FACE],
        [u, PARAPET - 0.1, 0],
      ],
      [side, 0, 0]
    );
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 3.1], across: 3, over: 3 },
      { u: [3.35, 4.45], door: true, across: 2, over: 1 },
      { u: [4.7, 6.7], across: 2, over: 2 },
      { u: [7.1, 8.9], across: 2, over: 2, show: "nothing" },
    ],
    {
      foot: footpath,
      top: 2.65,
      up: 3.32,
      line: 2.15,
      tone: 0x565656,
      frame: 0x4a4a4a,
      riser: 0.6,
      seed: 257,
    }
  );

  flat(wall, [0.02, 6.1], { edge: [2.86, 3.36], reach: 2.75, board: FASCIA });
  flat(wall, [6.12, length - 0.02], {
    edge: [2.86, 3.36],
    reach: 2.75,
    board: PEELED,
  });
  b.use(0x9a9a9a);

  for (const u of [0.55, 3, 6.05, 8.55])
    strut(wall, [u, 4.84, FACE], [u, 3.34, 2.6], 0.03);

  // The pipe down the south wall, just round the corner, and its box.
  const flank = new Elevation(b, [-8.5, 6.4], [11, 2.2]);
  b.use(DEEP);
  flank.block([0.5, 1.02], [6.35, 6.6], 0.3, 0.02);
  flank.block([0.7, 0.84], [4.5, 6.35], 0.16, 0.02);
  lamps(wall, [0.4, length - 0.4], 2.96, 1.5, 2.6);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  front(wall, glass);
  street(wall, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford13: Civic = {
  id: "riddiford-13",
  name: "Moore’s Building",
  osm: 522783926,
  site: [1748859.7, 5425575.8, 17.4],
  gone: [{ outline: overhead(LINE), high: 3.75 }],
  create,
};
