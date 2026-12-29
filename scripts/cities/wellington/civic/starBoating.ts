import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { finial, Front, type Spot } from "./joinery";
import { PaneBuilder } from "./shapes";
import { sign, widthOf } from "./letters";
import type { Civic } from "./types";

// The Star Boating Club's shed of 1885, the long one with two roofs by the
// lagoon, and the lower shed that joins it to the Wellington Rowing Club's:
// pale boards and dark trim, seven pointed boat doors under a balcony, and
// bargeboards with finials on every gable.
//
// The blocks have the sheds and their roofs. What's added is off Heritage New
// Zealand's photos of it (list number 1431, 2019), read against the blocks'
// own sizes. The wharf's side is from one photo taken along it, so where its
// windows and doors come is only near enough. Guesses: the stairs' slope, and
// the doors of the shed between, on its wharf side. The block's balcony on
// the north is solid to the ground and to the top of its rail, so it's drawn
// on that.
//
// The site is OpenStreetMap's for the club, which is the shed between.

const CREAM = 0xc8c8c8;
const WHITE = 0xdcdcdc;
const SHADED = 0x9c9c9c;
const TRIM = 0x484848;
const DOOR = 0x3c3c3c;
const RED_DOOR = 0x505050;
const SLATE = 0x606060;
const ROOF = 0x6a6a6a;
const BOARD = 0x3e3e3e;
const LETTER = 0xf0f0f0;
const LIT = 0x9c9c9c;

const GROUND = 0;

/** Under the eaves. */
const TOP = 7.38;

/** The balcony's floor, and its rail. */
const FLOOR = 4.38;
const RAIL = 5.48;

/** Clear of the sills that the blocks have on some walls. */
const CLEAR = 0.1;

/** Brackets close together under the roof's edge. */
function eaves(front: Front, l: number, r: number) {
  const count = Math.round((r - l) / 0.72);

  for (let i = 0; i <= count; i++) {
    const u = l + ((r - l) * i) / count;
    front.bracket(TRIM, u, 0.05, [
      [CLEAR, TOP - 0.4],
      [0.42, TOP - 0.08],
      [0.42, TOP],
    ]);
  }
}

/**
 * A gable's boards, brackets, tie and finial. `reach` is how far along it
 * goes to each side of its peak, and `off` how far out its edge is.
 */
function gable(
  b: ModelBuilder,
  front: Front,
  middle: number,
  reach: number,
  peak: number,
  off: number
) {
  const slope = (peak - 7.45) / 4.5;
  const roof = (u: number) => peak - Math.abs(u - middle) * slope;

  for (const way of [-1, 1]) {
    const end = middle + reach * way;
    front.stick(
      TRIM,
      [end, roof(end) - 0.1],
      [middle, roof(middle) - 0.1],
      0.24,
      { off, deep: 0.06 }
    );
    front.stick(
      TRIM,
      [end, roof(end) - 0.62],
      [middle, roof(middle) - 0.62],
      0.1,
      { off: CLEAR, deep: 0.05 }
    );

    for (let k = 1; k < 6; k++) {
      const u = middle + (reach * way * k) / 6;
      front.bracket(TRIM, u, 0.05, [
        [CLEAR, roof(u) - 0.62],
        [off, roof(u) - 0.32],
        [off, roof(u) - 0.18],
      ]);
    }
  }

  const tie = peak - 1.25;
  const wide = 2.35;
  front.stick(TRIM, [middle - wide, tie], [middle + wide, tie], 0.11, {
    off: off - 0.03,
  });
  front.stick(TRIM, [middle, tie - 0.55], [middle, peak], 0.12, { off });
  const [x, , z] = front.at(middle, 0, off + 0.03);
  finial(b, TRIM, [x, peak - 0.1, z], 1.45, 0.08);
}

/** The long side on the lagoon, and the balcony all along it. */
function lagoonSide(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [-13.5, -35.02], [-10.26, -3.9]);
  const end = front.length;
  const middle = 15.38;
  const skin = CLEAR - 0.04;
  front.panel(CREAM, [0, end], [GROUND, TOP], skin);
  front.shape(
    CREAM,
    [
      [middle - 4.4, TOP],
      [middle + 4.4, TOP],
      [middle, 9.15],
    ],
    skin
  );
  front.stick(TRIM, [0.02, GROUND], [0.02, TOP], 0.24, { off: skin });
  front.stick(TRIM, [end - 0.06, GROUND], [end - 0.06, TOP], 0.2, {
    off: skin,
  });

  for (const l of [1.4, 5.4, 9.62, 13.95, 18.2, 22.5, 26.8])
    front.door([l, l + 2.45], [GROUND, 3.1], {
      tone: DOOR,
      trim: TRIM,
      wide: 0.17,
      point: 0.45,
      off: skin,
    });

  // Upstairs, all of it opens onto the balcony.
  const style = { trim: TRIM, off: skin, lit: LIT };
  front.window([2.1, 3.02], [5.1, 6.9], style);
  front.window([7.45, 11.45], [5.15, 7], { ...style, across: 3, up: 1 });
  front.window([18.98, 23.1], [5.15, 7], { ...style, across: 3, up: 1 });
  front.window([25, 26.9], [5.15, 6.95], { ...style, across: 2 });

  for (const [l, r] of [
    [6.05, 7.2],
    [23.3, 24.45],
    [27.55, 28.55],
  ])
    front.door([l, r], [FLOOR, 6.95], {
      tone: DOOR,
      trim: TRIM,
      leaves: 1,
      off: skin,
    });

  front.window([middle - 1.25, middle + 1.25], [FLOOR + 0.1, 7.25], {
    ...style,
    across: 4,
    up: 3,
    point: 0.7,
    sill: false,
  });
  eaves(front, 0.3, middle - 4.9);
  eaves(front, middle + 4.9, end - 0.2);
  gable(b, front, middle, 4.55, 9.42, 0.5);

  // The balcony, out as far as the lower shed.
  const out = 1.42;
  front.box(TRIM, [-1, end - 0.6], [FLOOR - 0.32, FLOOR], [out - 0.12, out]);
  front.box(
    SHADED,
    [-1, end - 0.6],
    [FLOOR - 0.14, FLOOR - 0.02],
    [0, out - 0.1]
  );

  for (let u = 0.4; u < end - 0.6; u += 1.1)
    front.bracket(TRIM, u, 0.06, [
      [0.05, FLOOR - 0.5],
      [out - 0.1, FLOOR - 0.34],
      [out - 0.1, FLOOR - 0.12],
    ]);

  front.balustrade(TRIM, [-1, end - 0.6], [FLOOR, RAIL], out - 0.06, 19);
  board(b, front, middle, out + 0.02);
}

/** The Boatshed's board on the balcony, with a hump over its middle. */
function board(b: ModelBuilder, front: Front, middle: number, off: number) {
  const [low, high] = [4.22, 5.5];
  const [l, r] = [middle - 4.55, middle + 4.55];

  const outline: Spot[][] = [
    [
      [l - 0.45, low],
      [r + 0.45, low],
      [r + 0.45, low + 0.35],
      [r, low + 0.55],
      [l, low + 0.55],
      [l - 0.45, low + 0.35],
    ],
    [
      [l, low + 0.5],
      [r, low + 0.5],
      [r, high],
      [l, high],
    ],
    [
      [middle - 1.55, high - 0.02],
      [middle + 1.55, high - 0.02],
      [middle + 1.4, high + 0.3],
      [middle + 0.8, high + 0.5],
      [middle - 0.8, high + 0.5],
      [middle - 1.4, high + 0.3],
    ],
  ];

  for (const spots of outline) {
    front.shape(BOARD, spots, off + 0.06);
    // Its back shows from the balcony.
    front.shape(BOARD, spots, off);
  }

  // Its letters are wide apart.
  const write = (text: string, y: number, size: number, apart: number) => {
    const letters = [...text];
    const wide = letters.map((c) => widthOf(c) * size + apart);
    let u = middle - (wide.reduce((sum, w) => sum + w, 0) - apart) / 2;
    b.use(LETTER, 0x606060);
    letters.forEach((c, i) => {
      sign(b, c, front.at(u, y, off + 0.06), front.way, {
        size,
        weight: 0.25,
        depth: 0.05,
      });
      u += wide[i];
    });
  };

  write("BOATSHED", low + 0.26, 0.8, 0.22);
  write("THE", high - 0.12, 0.42, 0.12);
}

/** The two gables on the north, their balcony, and the store under it. */
function northEnd(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [2.44, -36.65], [-13.5, -35.02]);
  const end = front.length;
  const skin = CLEAR - 0.04;
  const peaks = [4.36, 11.93];
  front.panel(CREAM, [0, end], [GROUND, TOP], skin);

  for (const u of peaks)
    front.shape(
      CREAM,
      [
        [u - 3.8, TOP],
        [u + 3.8, TOP],
        [u, 9.1],
      ],
      skin
    );

  front.stick(TRIM, [0.02, GROUND], [0.02, TOP], 0.3, { off: skin });
  front.stick(TRIM, [end - 0.02, GROUND], [end - 0.02, TOP], 0.3, {
    off: skin,
  });

  const style = { trim: TRIM, off: skin, lit: LIT, wide: 0.15 };

  for (const [middle, wide, door, sash] of [
    [peaks[0], 1.38, 6.05, 1.65],
    [peaks[1] - 0.15, 1.2, 9.45, 13.4],
  ]) {
    front.window([middle - wide, middle + wide], [FLOOR + 0.15, 7.2], {
      ...style,
      across: 4,
      up: 3,
      point: 0.72,
      sill: false,
    });
    front.window([sash, sash + 1.02], [4.95, 6.85], style);
    front.window([door, door + 0.8], [FLOOR + 0.05, 6.8], {
      ...style,
      up: 3,
      sill: false,
    });
  }

  gable(b, front, peaks[0], 3.95, 9.42, 0.5);
  gable(b, front, peaks[1], 3.95, 9.42, 0.5);

  // On the block's own balcony, from its beam to the top of its rail.
  const [l, r, out] = [3.24, 13.46, 3.04];
  front.panel(CREAM, [5.26, 11.4], [GROUND, FLOOR - 0.5], out + 0.02);
  front.panel(0x5a5a5a, [l, 11.4], [FLOOR, 5.4], out + 0.02);
  front.box(TRIM, [l, r], [FLOOR - 0.5, FLOOR - 0.1], [out - 0.1, out + 0.08]);
  front.balustrade(TRIM, [l, r], [FLOOR - 0.06, RAIL], out + 0.12, 8);

  for (const u of [3.4, 6.2, 11.3])
    front.box(
      TRIM,
      [u - 0.09, u + 0.09],
      [GROUND - 0.4, FLOOR - 0.4],
      [out - 0.02, out + 0.14]
    );

  // Its end over the open part, and the side of the store.
  const side = new Front(b, glass, front.place(l), front.place(l, out));
  side.panel(0x5a5a5a, [0, out], [FLOOR, 5.42], 0.03);
  side.box(TRIM, [0, out], [FLOOR - 0.5, FLOOR - 0.1], [-0.1, 0.05]);
  side.balustrade(TRIM, [0.1, out + 0.1], [FLOOR - 0.06, RAIL], 0.08, 2);
  new Front(b, glass, front.place(5.24), front.place(5.24, out)).panel(
    SHADED,
    [0, out],
    [GROUND, 4.9],
    0.03
  );

  // The store's roof, two small windows and corner boards.
  front.mould(
    ROOF,
    [6.1, 11.75],
    [
      [out, 3.35],
      [out + 0.62, 2.5],
      [out + 0.62, 2.4],
      [out, 2.4],
    ]
  );
  front.window([7.3, 7.85], [1.2, 2.1], { ...style, off: out + 0.02 });
  front.window([10.2, 10.75], [1.2, 2.1], { ...style, off: out + 0.02 });

  stairs(front, end);
}

/** The stairs up to the lagoon's balcony from the north. */
function stairs(front: Front, end: number) {
  const [head, foot] = [end + 1.35, end - 2.4];
  const steps = 14;
  const [near, far] = [0.12, 1.15];

  for (let i = 0; i < steps; i++) {
    const [u, v] = [i, i + 1].map((k) => foot + ((head - foot) * k) / steps);
    const y = ((i + 1) * (FLOOR - 0.05)) / steps;
    front.box(TRIM, [u, v], [y - 0.06, y], [near, far]);
  }

  for (const side of [near, far]) {
    front.bar(TRIM, [foot, 0.05, side], [head, FLOOR, side], 0.09);
    front.bar(TRIM, [foot, 1, side], [head, FLOOR + 1, side], 0.05);

    for (let k = 0; k <= 4; k++) {
      const u = foot + ((head - foot) * k) / 4;
      const y = (FLOOR * k) / 4;
      front.bar(TRIM, [u, y, side], [u, y + 1.05, side], 0.05);
    }
  }
}

/** The side on the wharf: a gable in the middle over the club's own door. */
function wharfSide(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [5.59, -6.33], [2.44, -36.65]);
  const end = front.length;
  const middle = 14.9;
  const skin = CLEAR - 0.04;
  front.panel(CREAM, [0, end], [GROUND, TOP], skin);
  front.shape(
    CREAM,
    [
      [middle - 4, TOP],
      [middle + 4, TOP],
      [middle, 9.05],
    ],
    skin
  );
  front.stick(TRIM, [0.1, GROUND], [0.1, TOP], 0.2, { off: skin });
  front.stick(TRIM, [end - 0.02, GROUND], [end - 0.02, TOP], 0.3, {
    off: skin,
  });

  const style = { trim: TRIM, off: skin, lit: LIT };

  for (const u of [5.2, 8.4, 11.3, 18.9, 22.2, 25.5, 28.6])
    front.window([u - 0.42, u + 0.42], [4.85, 6.75], style);

  front.window([1.4, 3], [4.85, 6.75], { ...style, across: 2 });
  front.window([middle - 0.8, middle + 0.8], [4.6, 7.2], {
    ...style,
    across: 2,
    up: 3,
    point: 0.7,
  });

  // Doors and windows by turns, all of them pointed.
  for (const u of [4.5, 12.4, 21.4, 28.8])
    front.window([u - 0.4, u + 0.4], [0.95, 2.75], {
      ...style,
      point: 0.28,
      lit: 0x3a3a3a,
    });

  for (const [u, wide] of [
    [8.6, 0.75],
    [15.2, 0.7],
    [17.9, 0.75],
    [25.5, 0.95],
  ])
    front.door([u - wide, u + wide], [GROUND, 2.55], {
      tone: DOOR,
      trim: TRIM,
      wide: 0.17,
      point: 0.5,
      off: skin,
    });

  eaves(front, 0.2, middle - 4.6);
  eaves(front, middle + 4.6, end - 0.3);
  gable(b, front, middle, 4.2, 9.35, 0.5);

  // The hanging sign by the door.
  front.box(BOARD, [13.2, 13.28], [2.9, 4], [0.15, 1.05]);
}

/** Over the shed between: the south gables, and its own two fronts. */
function between(b: ModelBuilder, glass: PaneBuilder) {
  const south = new Front(b, glass, [-10.2, -3.85], [5.6, -5.46]);
  south.panel(CREAM, [0, south.length], [5.22, TOP], CLEAR - 0.04);

  for (const u of [3.95, 11.65]) {
    south.shape(
      CREAM,
      [
        [u - 3.8, TOP],
        [u + 3.8, TOP],
        [u, 9.1],
      ],
      CLEAR - 0.04
    );
    gable(b, south, u, 3.9, 9.42, 0.5);

    for (const k of [-1.7, 0.7])
      south.window([u + k, u + k + 0.95], [5.4, 7], {
        trim: TRIM,
        off: CLEAR - 0.04,
        lit: LIT,
      });
  }

  // On the lagoon it's painted as the Rowing Club's is.
  const lagoon = new Front(b, glass, [-11.82, -4.35], [-11.02, 3.03]);
  const end = lagoon.length;
  lagoon.panel(WHITE, [0, end], [GROUND, 4.2], CLEAR - 0.04);
  lagoon.panel(0xb4b4b4, [0, end], [4.45, 5.22], CLEAR - 0.04);

  for (const u of [0.08, 3.55, end - 0.08])
    lagoon.stick(SLATE, [u, GROUND], [u, 4.2], 0.18, { off: CLEAR - 0.04 });

  lagoon.stick(SLATE, [0, 3.35], [end, 3.35], 0.14, { off: CLEAR - 0.04 });

  for (const l of [0.75, 4.35])
    lagoon.door([l, l + 2.1], [GROUND, 3.2], {
      tone: RED_DOOR,
      trim: SLATE,
      off: CLEAR - 0.04,
    });

  lagoon.box(SLATE, [0, end], [4.18, 4.48], [0.02, 0.2]);
  lagoon.balustrade(SLATE, [0, end], [4.48, 5.5], 0.16, 4);

  // On the wharf, as the Star's.
  const wharf = new Front(b, glass, [12.07, 3.24], [10.87, -6.93]);
  const north = new Front(b, glass, [10.87, -6.93], [5.59, -6.33]);

  for (const [front, posts, doors] of [
    [
      wharf,
      [0.08, 1.5, 4.55, 6.05, wharf.length - 0.08],
      [
        [1.85, 4.2],
        [6.4, 8.9],
      ],
    ],
    [north, [0.08, 2.6, north.length - 0.08], []],
  ] as const) {
    const long = front.length;
    front.panel(CREAM, [0, long], [GROUND, 5.2], CLEAR - 0.04);
    front.stick(TRIM, [-0.08, 5.08], [long, 5.08], 0.26, {
      off: CLEAR - 0.04,
      deep: 0.1,
    });
    front.stick(TRIM, [0, 3.75], [long, 3.75], 0.16, { off: CLEAR - 0.04 });

    for (const u of posts)
      front.stick(TRIM, [u, GROUND], [u, 5], 0.2, { off: CLEAR - 0.04 });

    for (const span of doors)
      front.door(span, [GROUND + 0.2, 3.55], {
        tone: DOOR,
        trim: TRIM,
        leaves: 4,
        off: CLEAR - 0.04,
      });

    front.balustrade(
      TRIM,
      [0, long],
      [5.2, 6.22],
      0.02,
      Math.round(long / 1.5)
    );
  }

  // The rail goes on along the head of the stairs' wall.
  new Front(b, glass, [5.75, 2.42], [12.07, 3.15]).balustrade(
    TRIM,
    [0, 6.35],
    [5.2, 6.22],
    0,
    4
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  lagoonSide(b, glass);
  northEnd(b, glass);
  wharfSide(b, glass);
  between(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const starBoating: Civic = {
  id: "star-boating",
  name: "Star Boating Club",
  osm: 841564860,
  site: [1749025.9, 5427660.2, 2],
  create,
};
