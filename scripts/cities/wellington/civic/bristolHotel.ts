import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  pediment,
  pilaster,
  sashes,
  scroll,
  shops,
  turned,
  verandah,
} from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { widthOf } from "./letters";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Bristol Hotel on Cuba Mall: James Gardiner's hotel of 1909, with an
// arched gable and a balcony, and the pub beside it with a row of round-headed
// windows. One long black verandah has both under it.
//
// The council's blocks are behind them, with new fronts and a verandah. The
// taller one is on the block it shares with its neighbour. The fronts are off
// Tom Ackroyd's photo of April 2020 on Wikimedia Commons and Bahnfrend's of
// January 2013, and their sizes and the wall above the pub's roof from the
// council's aerial photos (2022).
//
// Guessed: the heights of the taller one's floors, which the aerial photos
// don't show square on, and what's under the verandah at its north end. The
// carving in the gable is only its outline.

const PAINT = 0x8e8e8e;
const TRIM = 0xa0a0a0;
const WORN = 0x7e7e7e;
const TIMBER = 0x5a5a5a;
const DARK = 0x444444;
const BOARD = 0x3e3e3e;
const LETTER = 0xc8c8c8;

/** The taller one stands further out than the pub. */
const FACE = 0.66;
const NEAR = 0.34;
const SIDES = [-1, 1];

/** The taller one, from the north, then the pub. */
const TALL = 11.24;
const HALF = TALL / 2;
const PUB = 12.08;

const FIRST: Span = [5.2, 7.62];
const STRING = 8.4;
const SECOND: Span = [9.15, 11.15];
const CORNICE = 12.9;
const PARAPET = 14.86;

const EDGE: Span = [3.02, 3.86];

const about = (off: number, half: number) => around(HALF + off, half);

const ground = () => -0.12;

/** A big window in timber: three lights, an arch in the middle one's, a strip over. */
function great(front: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = front;
  const v = FACE - 0.24;
  const u = (hole.u[0] + hole.u[1]) / 2;
  const [low, high] = hole.y;
  sashes(front, glass, hole, {
    v,
    paint: TIMBER,
    meet: 0.86,
    small: [9, 1],
    lit: 0.8,
  });
  b.use(TIMBER);

  for (const off of [-0.44, 0.44])
    front.block(around(u + off, 0.05), [low, high - 0.34], v + 0.07, v);

  for (const side of SIDES) {
    const l = side < 0 ? hole.u[0] : u + 0.44;
    const r = side < 0 ? u - 0.44 : hole.u[1];
    patch(front, around((l + r) / 2, 0.02), [low, high - 0.34], v + 0.035);

    for (const share of [0.36, 0.7])
      patch(front, [l, r], around(low + (high - low) * share, 0.02), v + 0.035);
  }

  const arc = Array.from({ length: 9 }, (_, i): Span => {
    const angle = (Math.PI * i) / 8;

    return [u - Math.cos(angle) * 0.38, high - 0.78 + Math.sin(angle) * 0.38];
  });

  front.band(arc, 0.06, v + 0.06, v);
}

/** The taller front's walls, windows, and the piers between them. */
function hotel(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const greats = SIDES.map((side): Opening => ({
    u: about(side * 3.32, 1.2),
    y: FIRST,
  }));

  const recess: Opening = { u: about(0, 1.05), y: [4.9, 7.9] };

  const upper = [-3.72, -2.42, -0.62, 0.62, 2.42, 3.72].map((off): Opening => ({
    u: about(off, 0.42),
    y: [Math.abs(off) < 1 ? 8.75 : SECOND[0], SECOND[1]],
  }));

  b.use(PAINT);
  front.skin(
    [0, TALL],
    [3.4, CORNICE],
    FACE,
    [...greats, recess, ...upper],
    FACE - 0.3
  );

  for (const hole of greats) {
    great(front, glass, hole);
    b.use(TRIM);
    front.surround(hole, 0.12, FACE + 0.05, FACE);
    front.block(
      [hole.u[0] - 0.2, hole.u[1] + 0.2],
      [5.02, 5.2],
      FACE + 0.14,
      FACE
    );
  }

  for (const hole of upper) {
    sashes(front, glass, hole, { v: FACE - 0.2, paint: TIMBER, meet: 0.5 });
    const u = (hole.u[0] + hole.u[1]) / 2;
    b.use(TRIM);
    front.surround(hole, 0.13, FACE + 0.07, FACE);
    // A keystone with a cap of its own.
    front.block(around(u, 0.14), [11.2, 11.66], FACE + 0.17, FACE);
    front.block(around(u, 0.2), [11.66, 11.76], FACE + 0.23, FACE);
  }

  // The way out to the verandah's roof, set back behind two square columns.
  b.use(WORN);
  patch(front, recess.u, recess.y, FACE - 0.29);
  b.use(DARK);

  for (const off of [-0.72, 0, 0.72])
    patch(front, about(off, 0.24), [5.05, 7.1], FACE - 0.28);

  for (const side of SIDES)
    pilaster(front, HALF + side * 0.42, 0.15, [4.9, 7.9], FACE + 0.12, {
      tone: TRIM,
      back: FACE - 0.18,
      order: "leaves",
    });

  for (const side of SIDES) {
    const end = HALF + side * (HALF - 0.42);
    b.use(TRIM);
    front.block(
      around(end, 0.38),
      [3.6, CORNICE],
      FACE + 0.14,
      FACE,
      "upright"
    );
    front.block(
      around(HALF + side * 1.62, 0.3),
      [4.6, 7.9],
      FACE + 0.14,
      FACE,
      "upright"
    );
    front.block(
      around(end, 0.5),
      [STRING - 0.12, STRING + 0.24],
      FACE + 0.46,
      FACE
    );
    scroll(front, end, [7.3, STRING - 0.1], 0.2, 0.32, FACE + 0.14);
    b.use(PAINT);

    for (const y of [
      [5.4, 7],
      [9.1, 9.7],
      [9.95, 11],
      [11.2, 11.8],
    ] satisfies Span[])
      front.block(around(end, 0.22), y, FACE + 0.18, FACE);
  }

  // The string course between the floors, under the upper windows.
  b.use(TRIM);
  front.moulding(
    [0, TALL],
    [
      [FACE, 7.98],
      [FACE + 0.08, 8],
      [FACE + 0.1, STRING - 0.12],
      [FACE + 0.3, STRING],
      [FACE + 0.3, STRING + 0.12],
      [FACE, STRING + 0.18],
    ]
  );

  for (const side of SIDES)
    front.block(about(side * 3.07, 1.35), [8.96, 9.12], FACE + 0.14, FACE);
  balcony(front);
}

/** The boarded balcony, on two great scrolls with leaves at their feet. */
function balcony(front: Elevation) {
  const { b } = front;
  const out = FACE + 1.05;
  const span = about(0, 1.72);
  b.use(TRIM);
  front.moulding(span, [
    [FACE, 8.2],
    [out - 0.12, 8.24],
    [out, 8.4],
    [out + 0.06, 8.5],
    [out + 0.06, 8.6],
    [FACE, 8.62],
  ]);

  for (const side of SIDES)
    scroll(front, HALF + side * 1.5, [7, 8.22], 0.17, 0.95, FACE);
  b.use(PAINT);
  front.block(span, [8.6, 9.62], out, out - 0.06);

  for (const u of [span[0], span[1] - 0.06])
    front.block([u, u + 0.06], [8.6, 9.62], out, FACE);
  b.use(WORN);

  for (let u = span[0] + 0.14; u < span[1]; u += 0.15)
    patch(front, around(u, 0.012), [8.66, 9.54], out + 0.005);
  b.use(TRIM);
  front.block(
    [span[0] - 0.04, span[1] + 0.04],
    [9.6, 9.7],
    out + 0.04,
    out - 0.1
  );

  // The little platform below it, and its ladder down to the verandah.
  b.use(TIMBER);
  front.block(about(0, 0.95), [4.72, 4.78], FACE + 0.95, FACE);

  for (const y of [5.22, 5.7]) {
    front.block(about(0, 0.95), [y, y + 0.03], FACE + 0.95, FACE + 0.92);

    for (const side of SIDES)
      front.block(
        around(HALF + side * 0.94, 0.015),
        [y, y + 0.03],
        FACE + 0.95,
        FACE
      );
  }

  for (const off of [-0.94, -0.3, 0.3, 0.94])
    front.block(
      about(off, 0.018),
      [4.75, 5.73],
      FACE + 0.95,
      FACE + 0.92,
      "upright"
    );
  ladder(front, HALF + 1.15, [4.78, 3.9], FACE + 0.8);
}

/** A steep little ladder, along the wall. */
function ladder(front: Elevation, u: number, [from, to]: Span, v: number) {
  const { b } = front;
  b.use(TIMBER);
  b.sides = 4;

  for (const near of [v, v + 0.4])
    b.cylinder(
      front.at([u, from + 0.5, near]),
      front.at([u + 0.55, to, near]),
      0.022
    );

  for (let i = 1; i < 5; i++) {
    const at = u + 0.55 * (i / 5);
    const y = from + 0.5 + (to - from - 0.5) * (i / 5);
    front.block(around(at, 0.03), [y, y + 0.025], v + 0.4, v);
  }
}

/** The hotel's cornice, and the arched gable over it with its name. */
function crown(front: Elevation) {
  const { b } = front;
  b.use(TRIM);
  front.moulding(
    [0, TALL],
    [
      [FACE, 11.98],
      [FACE + 0.1, 12.02],
      [FACE + 0.1, 12.14],
      [FACE, 12.18],
    ]
  );
  front.row([0.95, TALL - 0.95], [12.34, 12.52], FACE + 0.16, 0.13, 0.1, FACE);

  for (const off of [-4.35, -3.07, -1.5, 0, 1.5, 3.07, 4.35])
    scroll(front, HALF + off, [12.02, CORNICE + 0.1], 0.15, 0.42, FACE);

  for (const side of SIDES) {
    const u = HALF + side * (HALF - 0.42);

    // The ends' capitals, two rows of leaves.
    pilaster(front, u, 0.36, [11.9, CORNICE], FACE + 0.2, {
      tone: TRIM,
      back: FACE,
      order: "leaves",
    });
  }

  b.use(TRIM);
  front.moulding(
    [-0.05, TALL + 0.05],
    [
      [FACE, CORNICE - 0.12],
      [FACE + 0.16, CORNICE - 0.08],
      [FACE + 0.2, CORNICE + 0.08],
      [FACE + 0.55, CORNICE + 0.12],
      [FACE + 0.62, CORNICE + 0.34],
      [FACE + 0.72, CORNICE + 0.44],
      [FACE + 0.72, CORNICE + 0.54],
      [-0.1, CORNICE + 0.6],
    ]
  );
  const back = -0.45;
  const foot = CORNICE + 0.55;
  b.use(PAINT);
  front.block([0, TALL], [CORNICE, PARAPET - 0.24], FACE, back);
  b.use(TRIM);

  for (const side of SIDES) {
    const inner = HALF + side * 1.75;
    const end = HALF + side * HALF;
    const span: Span = side < 0 ? [end, inner] : [inner, end];
    front.block(span, [14, 14.12], FACE + 0.06, FACE);
    front.moulding(span, [
      [FACE, PARAPET - 0.28],
      [FACE + 0.1, PARAPET - 0.24],
      [FACE + 0.16, PARAPET],
      [back - 0.05, PARAPET + 0.04],
    ]);

    // Dies on either side of the gable and at the ends, with urns on those.
    front.block(
      around(HALF + side * 1.98, 0.27),
      [foot, PARAPET - 0.1],
      FACE + 0.12,
      back
    );
    front.block(
      around(HALF + side * 1.98, 0.33),
      [PARAPET - 0.1, PARAPET + 0.06],
      FACE + 0.18,
      back
    );
    const die = HALF + side * (HALF - 0.36);
    front.block(around(die, 0.34), [foot, PARAPET], FACE + 0.12, back);
    front.block(around(die, 0.42), [PARAPET, PARAPET + 0.16], FACE + 0.2, back);

    for (const way of [1, -1]) {
      const urn = new Elevation(
        b,
        front.place(die - way, -0.16),
        front.place(die + way, -0.16)
      );

      turned(
        urn,
        [1, 0],
        [
          [PARAPET + 0.16, 0.13],
          [PARAPET + 0.26, 0.09],
          [PARAPET + 0.42, 0.25],
          [PARAPET + 0.56, 0.25],
          [PARAPET + 0.64, 0.1],
          [PARAPET + 0.78, 0.06],
          [PARAPET + 0.92, 0],
        ]
      );
    }
  }

  gable(front, foot, back);
}

function gable(front: Elevation, foot: number, back: number) {
  const { b } = front;
  const half = 1.72;

  const rise = (off: number) =>
    14.55 + 1.16 * Math.sqrt(Math.max(0, 1 - (off / half) ** 2));

  const arc = Array.from({ length: 13 }, (_, i): Span => {
    const off = -Math.cos((Math.PI * i) / 12) * half;

    return [HALF + off, rise(off)];
  });

  b.use(PAINT);
  front.shape(
    [[HALF - half, foot], [HALF + half, foot], ...arc.toReversed()],
    FACE + 0.04,
    back
  );
  b.use(TRIM);
  front.band(arc, 0.16, FACE + 0.2, back);
  b.use(WORN);

  const text = "HOTEL BRISTOL";
  const size = 0.24;
  const wide = widthOf(text) * size;

  [...text].forEach((letter, i) => {
    if (letter === " ") return;

    const from = widthOf(text.slice(0, i)) * size;
    const to = widthOf(text.slice(0, i + 1)) * size;
    const off = (from + to) / 2 - wide / 2;
    front.letters(
      letter,
      [HALF + off, rise(off * 1.14) - 0.4, FACE + 0.045],
      size,
      {
        depth: 0.03,
        weight: 0.2,
        flat: true,
      }
    );
  });

  // A shield with leaves curling away on either side.
  b.use(TRIM);
  front.shape(
    [
      [HALF - 0.2, 14.86],
      [HALF - 0.22, 14.28],
      [HALF, 14],
      [HALF + 0.22, 14.28],
      [HALF + 0.2, 14.86],
    ],
    FACE + 0.16,
    FACE
  );

  for (const side of SIDES) {
    front.band(
      [
        [0.3, 13.62],
        [0.55, 13.98],
        [0.86, 14.02],
        [1.06, 13.78],
        [1.3, 13.6],
      ].map(([off, y]): Span => [HALF + side * off, y + 0.4]),
      0.12,
      FACE + 0.12,
      FACE
    );

    for (const [off, y, r] of [
      [0.42, 14.2, 0.11],
      [0.78, 13.74, 0.12],
      [1.1, 13.98, 0.09],
    ])
      front.disc(HALF + side * off, y + 0.4, r, FACE + 0.13, {
        sides: 6,
        back: FACE + 0.04,
      });
  }

  b.sides = 6;
  b.use(0x9a9a9a);
  b.cylinder(
    front.at([HALF, 14.6, back - 0.2]),
    front.at([HALF, 19.6, back - 0.2]),
    0.05
  );
}

/** The pub: a gable over two of its windows, and three more beside that. */
function pub(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const v = NEAR;
  const windows = [1.95, 3.45, 6.35, 8.5, 10.6];

  const holes = windows.map((u): Opening => ({
    u: around(u, 0.4),
    y: [5.6, 7.72],
    rise: 0.4,
  }));

  b.use(PAINT);
  front.skin([0, PUB], [3.4, 9.42], v, holes, v - 0.26);

  holes.forEach((hole, i) => {
    const u = windows[i];
    sashes(front, glass, hole, { v: v - 0.18, paint: TIMBER, meet: 0.5 });
    b.use(TRIM);
    front.surround(hole, 0.17, v + 0.07, v);

    // The arch rests on a moulding, and there's a panel under the sill.
    for (const side of SIDES)
      front.block(around(u + side * 0.58, 0.2), [7.22, 7.34], v + 0.12, v);
    front.block(around(u, 0.66), [5.46, 5.6], v + 0.13, v);
    b.use(TRIM);
    front.shape(
      [
        [u - 0.08, 7.68],
        [u + 0.08, 7.68],
        [u + 0.12, 8.02],
        [u - 0.12, 8.02],
      ],
      v + 0.13
    );
  });

  // Thin strips from the sills up to the cornice.
  for (const u of [0.95, 2.7, 4.45, 5.35, 7.42, 9.55, 11.6])
    front.block(around(u, 0.09), [4.9, 8.2], v + 0.05, v, "upright");
  front.block([0, PUB], [4.78, 4.92], v + 0.08, v);
  front.moulding(
    [0, PUB],
    [
      [v, 8.14],
      [v + 0.1, 8.18],
      [v + 0.12, 8.32],
      [v + 0.3, 8.4],
      [v + 0.34, 8.54],
      [v, 8.6],
    ]
  );

  b.use(PAINT);
  front.block([5.2, PUB], [9.38, 9.56], v + 0.08, -0.35);
  b.use(TRIM);

  for (const [u, half, high] of [
    [5.25, 0.26, 9.72],
    [8.5, 0.16, 9.66],
    [PUB - 0.3, 0.3, 9.86],
  ]) {
    front.block(around(u, half), [8.54, high], v + 0.12, -0.35);
    front.block(around(u, half + 0.05), [high, high + 0.1], v + 0.18, -0.4);
  }

  front.block(around(PUB - 0.3, 0.3), [3.6, 8.2], v + 0.1, v, "upright");

  // Its gable, with an arch inside it and a leaf on its peak.
  pediment(front, [-0.02, 5.05], [8.5, 10.12], {
    v: v + 0.04,
    back: -0.4,
    out: 0.34,
    thick: 0.3,
    tone: TRIM,
    field: PAINT,
  });
  front.band(
    Array.from({ length: 9 }, (_, i): Span => {
      const t = i / 4 - 1;

      return [2.52 + t * 1.05, 8.62 + 0.62 * (1 - t * t)];
    }),
    0.08,
    v + 0.1,
    v
  );

  for (const side of SIDES)
    front.shape(
      [
        [2.52 + side * 1.12, 8.62],
        [2.52 + side * 1.85, 8.62],
        [2.52 + side * 1.4, 8.84],
        [2.52 + side * 1.1, 8.98],
      ],
      v + 0.09,
      v
    );
  front.shape(
    [
      [2.36, 10.08],
      [2.68, 10.08],
      [2.76, 10.38],
      [2.52, 10.66],
      [2.28, 10.38],
    ],
    v + 0.3,
    v + 0.12
  );
  hanging(front, 4.75, v);
  ladder(front, 2.2, [4.6, 3.9], v + 0.2);
}

/** The ring that hangs out over the street, and the board under it. */
function hanging(front: Elevation, u: number, v: number) {
  const { b } = front;
  const [near, far] = [v + 0.25, v + 1.35];

  for (const [from, to] of [
    [near, far],
    [far, near],
  ]) {
    const face = new Elevation(b, front.place(u, from), front.place(u, to));
    const middle = face.length / 2;

    const ring = Array.from({ length: 15 }, (_, i): Span => {
      const angle = (Math.PI * 2 * i) / 14;

      return [middle - Math.cos(angle) * 0.46, 6.98 + Math.sin(angle) * 0.46];
    });

    b.use(DARK);
    face.band(ring, 0.07, 0.05);
    b.use(DARK);
    patch(face, [0, face.length], [5.72, 6.3], 0.06);
    b.use(0xa8a8a8);
    patch(face, [0.05, face.length - 0.05], [5.77, 6.25], 0.065);
    b.use(DARK);
    face.letters("UPSTAIRS BAR &", [middle, 6.05, 0.07], 0.12, {
      depth: 0.01,
      flat: true,
    });
    face.letters("POOL ROOM", [middle, 5.84, 0.07], 0.14, {
      depth: 0.01,
      flat: true,
    });
  }

  b.use(DARK);
  bar(front, around(u, 0.03), [6.94, 7], far, v);
  bar(front, around(u, 0.03), [5.98, 6.03], near + 0.05, v);
}

/** The wall over the pub's roof: the hotel's sign, and its windows. */
function flank(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-10.5, -11.3], [16.2, 0.6]);
  const v = 0.06;
  b.use(0x585858);
  wall.block([0.32, 1.72], [10.55, 13.85], v + 0.03, 0);
  b.use(LETTER);
  wall.letters("HOTEL", [1.02, 13.24, v + 0.04], 0.32, {
    depth: 0.02,
    flat: true,
  });
  wall.letters("BRISTOL", [1.02, 12.78, v + 0.04], 0.27, {
    depth: 0.02,
    flat: true,
  });
  b.use(DARK);
  wall.disc(1.02, 11.62, 0.6, v + 0.045, { sides: 16 });
  b.use(0x9a9a9a);
  wall.disc(1.02, 11.62, 0.5, v + 0.05, { sides: 16 });
  b.use(DARK);
  sheet(
    wall,
    [
      [0.46, 11.62],
      [1.02, 11.3],
      [1.58, 11.62],
      [1.02, 11.94],
    ],
    v + 0.055
  );

  for (const u of [8.1, 10.5, 13.3, 16.1, 18, 20.2, 22.2, 24.9, 27.3]) {
    const hole: Opening = { u: around(u, 0.4), y: [9.95, 11.95] };
    sashes(wall, glass, hole, { v: v + 0.05, paint: 0xa8a8a8, meet: 0.5 });
    b.use(WORN);
    wall.block(around(u, 0.52), [9.82, 9.95], v + 0.12, 0);
  }
}

/** What's under the verandah, dark glass between brick piers. */
function bars(tall: Elevation, low: Elevation, glass: PaneBuilder) {
  const { b } = tall;

  const look = {
    foot: ground,
    top: 2.7,
    tone: 0x4e4e4e,
    frame: DARK,
    riser: 0.25,
  };

  shops(
    tall,
    glass,
    [
      { span: [0.7, 5.1], door: [3.9, 4.9], seed: 31 },
      { span: [5.7, 10.4], seed: 35 },
    ],
    { ...look, v: FACE }
  );
  shops(
    low,
    glass,
    [
      { span: [0.9, 4.4], door: [2, 3.2], seed: 41 },
      { span: [5.1, 11.2], door: [9.8, 10.8], seed: 44 },
    ],
    { ...look, v: NEAR }
  );
  b.use(0x606060);

  for (const u of [0.45, 4.75, 11.6])
    low.block(around(u, 0.28), [-0.6, 3], NEAR + 0.1, NEAR);
}

function street(front: Elevation) {
  const { b, length } = front;
  verandah(front, [0, length], {
    out: 2.75,
    edge: EDGE,
    soffit: 3.12,
    from: 0.3,
    board: BOARD,
    under: 0x767676,
    rods: [1.3, 3.6, 7.6, 9.9, 12.4, 15.4, 19.2, 22.6].map(
      (u) => [u, 4.75] as const
    ),
    lamps: [1.6, 4.3, 7, 9.7],
  });

  // The boards along it are black in white frames, with what's on offer.
  const out = 2.806;
  b.use(LETTER);

  for (const y of [EDGE[0], EDGE[1] - 0.06])
    patch(front, [0, length], [y, y + 0.06], out);

  for (const u of [0.03, 3.23, 14.73, length - 0.03])
    patch(front, around(u, 0.03), EDGE, out);

  for (const [text, u, y, size] of [
    ["7 POOL TABLES", 4.9, 3.5, 0.17],
    ["16 BEERS ON TAP", 4.9, 3.21, 0.17],
    ["HOTEL BRISTOL", 8.7, 3.24, 0.4],
    ["FUNCTION ROOM", 12.7, 3.5, 0.17],
    ["GAMING ROOM", 12.7, 3.21, 0.17],
  ] as const)
    front.letters(text, [u, y, out + 0.004], size, { depth: 0.01, flat: true });

  // A string of bulbs under the edge.
  b.use(0x808080, 0xffffff);

  for (let u = 6; u < length; u += 0.75)
    patch(front, around(u, 0.025), [EDGE[0] - 0.09, EDGE[0] - 0.04], 2.7);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const tall = new Elevation(b, [-6.14, -21.97], [-10.75, -11.72]);
  const low = new Elevation(b, [-10.75, -11.72], [-15.7, -0.7]);
  b.use(PAINT);
  ends(tall, [0, TALL], [-0.6, 14.6], FACE);
  ends(low, [0, PUB], [-0.6, 9.4], NEAR);
  hotel(tall, glass);
  crown(tall);
  pub(low, glass);
  flank(b, glass);
  bars(tall, low, glass);
  street(new Elevation(b, [-6.14, -21.97], [-15.7, -0.7]));

  return { solid: b.build(), glass: glass.build() };
}

export const bristolHotel: Civic = {
  id: "bristol-hotel",
  name: "Bristol Hotel",
  osm: 430288866,
  site: [1748713.8, 5427185.8, 9.1],
  // The council's verandah, along both.
  gone: [
    {
      outline: [
        [-6.2, -22.1],
        [-15.85, -0.65],
        [-19.6, -2.2],
        [-10, -23.8],
      ],
      high: 4.6,
    },
  ],
  create,
};
