import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { ends, patch } from "./officeFronts";
import { clad, panes, proud, RAIL, WINDOW } from "./officeGlass";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Rydges hotel, 75 Featherston Street, by Studio Pacific Architecture,
// 2006: a tower whose fronts step back along the street like teeth, with a
// lower wing of rooms at its north end. The council's block has its shape, so
// these are fronts for it.
//
// The heights and widths come from the council's photos of 2022. How the
// balconies, the louvres and the street look is from Studio Pacific's photo of
// 2006, and the south-west end from a builder's, taken at night.
//
// The ground floor behind the canopy, the wing's far end, which curtains are
// drawn and which rooms are lit are guesses. The hotel's signs are left off,
// as they're a chain's.

const WHITE = 0xc4c4c4;
const PANEL = 0xb8b8b8;
const STONE = 0xa4a4a4;
const JOINT = 0x8e8e8e;
const FRAME = 0x404040;
const LAMP = 0x808080;

const STOREY = 2.95;

/** Where the top three floors' balconies start, over the glass. */
const LEDGE = 43.8;
const ROOF = 51.9;

/** The lowest floor over the street's, and the wall below it. */
const FIRST = 11.35;
const CANOPY = 3.9;
const GROUND = -1.4;

/** The teeth along Featherston Street from the north, and their returns. */
const TEETH: readonly (readonly [from: Place, to: Place, back: Place])[] = [
  [
    [1.2, -6.3],
    [-1.5, -2.9],
    [-0.5, -2],
  ],
  [
    [-0.5, -2],
    [-3.4, 0.8],
    [-2.5, 1.9],
  ],
  [
    [-2.5, 1.9],
    [-5.1, 4.8],
    [-4.2, 5.8],
  ],
  [
    [-4.2, 5.8],
    [-6.9, 8.5],
    [-6, 9.6],
  ],
  [
    [-6, 9.6],
    [-8.6, 12.3],
    [-7.8, 13.4],
  ],
  [
    [-7.8, 13.6],
    [-10.4, 16.3],
    [-9.4, 17.4],
  ],
  [
    [-9.6, 17.7],
    [-12.2, 20.3],
    [-11.3, 21.4],
  ],
  [
    [-11.3, 21.4],
    [-14.1, 24.2],
    [-13.2, 25.3],
  ],
];

/** The same on the harbour side, from the south. */
const HARBOUR: readonly (readonly [from: Place, to: Place])[] = [
  [
    [-0.6, 37.5],
    [1.8, 35],
  ],
  [
    [1.1, 34],
    [3.6, 31.2],
  ],
  [
    [2.7, 29.9],
    [4.3, 28.3],
  ],
  [
    [3.5, 27],
    [6.5, 24],
  ],
  [
    [5.6, 22.7],
    [6.9, 20.2],
  ],
  [
    [13.3, 7.2],
    [15.5, 4.3],
  ],
  [
    [14.9, 3.2],
    [17.4, 0.1],
  ],
];

/** Floors of hotel rooms behind glass, some curtains drawn, some lights on. */
function floors(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [foot, top]: Span,
  seed: number,
  pane = 1.25
) {
  const { b } = wall;

  b.use(FRAME);
  patch(wall, [l, r], [foot, top], 0.03);

  for (let y = foot, i = 0; y < top - 0.5; y += STOREY, i++) {
    const high = Math.min(y + STOREY, top);
    const on = roll(seed * 53 + i * 17) < 0.3;
    const drawn = roll(seed * 29 + i * 11);
    const tone = drawn < 0.4 ? 0x3a : drawn < 0.75 ? 0x68 : 0x86;

    // Short of the glass's edges, so that no light's seen past them.
    b.use(tone * 0x010101, on ? 0x8c8c8c : 0x0c0c0c);
    patch(wall, [l + 0.12, r - 0.12], [y + 0.7, high - 0.04], 0.04);
  }

  panes(wall, glass, [l, r], [foot, top], { pane, rise: STOREY, v: 0.08 });
}

/** A balcony, further out at one end than the other, with a glass rail. */
function balcony(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  y: number,
  [near, far]: Span
) {
  const { b } = wall;
  const front = new Elevation(b, wall.place(l, near), wall.place(r, far));
  const low = y - 0.3;

  b.use(WHITE);
  patch(front, [0, front.length], [low, y], 0);

  for (const [h, facing] of [
    [low, -1],
    [y, 1],
  ])
    wall.face(
      [
        [l, h, 0],
        [r, h, 0],
        [r, h, far],
        [l, h, near],
      ],
      [0, facing, 0]
    );

  for (const [u, v, side] of [
    [l, near, -1],
    [r, far, 1],
  ])
    wall.face(
      [
        [u, low, 0],
        [u, low, v],
        [u, y, v],
        [u, y, 0],
      ],
      [side, 0, 0]
    );

  panes(front, glass, [0, front.length], [y, y + 1], {
    pane: 9,
    v: -0.05,
    look: RAIL,
  });

  b.use(FRAME);
  patch(front, [0, front.length], [y + 0.96, y + 1.03], -0.03);
}

/** A white wall with holes in it: louvres over glass, `v` m out. */
function openings(
  wall: Elevation,
  glass: PaneBuilder,
  spans: readonly Span[],
  [low, high]: Span,
  v: number,
  seed: number,
  louvres = true
) {
  const { b, length } = wall;
  const [sill, top] = [6, 10.8];
  const part = 8.3;

  const holes = spans.map((u): Opening => ({ u, y: [sill, top] }));

  b.use(WHITE);
  wall.skin([0, length], [low, high], v, holes, v - 0.2);

  spans.forEach(([l, r], i) => {
    const on = louvres && roll(seed * 7 + i) < 0.7;

    b.use(FRAME, on ? 0x3c3c3c : 0);
    patch(wall, [l, r], [part, top], v - 0.2);
    b.use(0x6c6c6c);

    for (let k = 0; louvres && k < 5; k++)
      patch(
        wall,
        [l, r],
        [part + 0.25 + k * 0.45, part + 0.45 + k * 0.45],
        v - 0.14
      );

    wall.glaze(
      glass,
      { u: [l, r], y: [sill, part] },
      {
        v: v - 0.13,
        across: Math.max(1, Math.round((r - l) / 1.2)),
        seed: seed + i,
        behind: 0x50,
        look: WINDOW,
      }
    );
  });
}

/** The street's floor: shopfronts and the lobby between stone piers. */
function street(wall: Elevation, glass: PaneBuilder, bays: number, seed = 1) {
  const { b, length } = wall;

  for (let i = 0; i < bays; i++) {
    const [l, r] = [(length * i) / bays, (length * (i + 1)) / bays];

    wall.glaze(
      glass,
      { u: [l + 0.5, r - 0.1], y: [GROUND, 3.4] },
      {
        v: 0.08,
        across: 3,
        seed: seed * 3 + i,
        lit: 0.8,
        glow: 0xb0,
        look: WINDOW,
      }
    );
    b.use(STONE);
    patch(wall, [l, l + 0.5], [GROUND, 3.95], 0.12);
    patch(wall, [l + 0.5, r], [3.4, 3.95], 0.1);
  }
}

/** One tooth of the tower: glass with a white fin at its point. */
function tooth(
  wall: Elevation,
  glass: PaneBuilder,
  seed: number,
  foot = FIRST
) {
  const { b, length } = wall;
  const edge = length - 0.45;

  floors(wall, glass, [0, edge], [foot, ROOF], seed);

  b.use(WHITE);
  wall.block([edge, length + 0.1], [foot, LEDGE], 0.16, -0.06, "upright");
  wall.block([edge, length + 0.1], [LEDGE, ROOF], 0.06, -0.06, "upright");

  for (let i = 0; i < 3; i++)
    balcony(
      wall,
      glass,
      [0.05, length + 0.1],
      LEDGE + STOREY * i,
      [0.25, 0.95]
    );
}

/** Windows one over the other in a plain wall. */
function column(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  [first, last]: Span,
  tall: Span,
  seed: number
) {
  for (let y = first, i = 0; y < last; y += STOREY, i++)
    wall.glaze(
      glass,
      { u: span, y: [y + tall[0], y + tall[1]] },
      {
        v: 0.09,
        across: span[1] - span[0] > 1.6 ? 2 : 1,
        seed: seed + i,
        lit: 0.35,
        behind: 0x44,
        look: WINDOW,
      }
    );
}

/** Featherston Street's teeth, down to the pavement. */
function featherston(b: ModelBuilder, glass: PaneBuilder) {
  TEETH.forEach(([from, to, back], i) => {
    const wall = proud(b, from, to);
    const side = proud(b, to, back);
    const { length } = wall;

    tooth(wall, glass, 3 + i * 5);

    // The two by the way in are glass right down to the canopy.
    if (i === 2 || i === 3) {
      b.use(0x7c7c7c, 0x4c4c4c);
      patch(wall, [0, length - 0.45], [5.6, FIRST], 0.03);
      panes(wall, glass, [0, length - 0.45], [5.6, FIRST], { rise: 1.15 });
      b.use(WHITE);
      wall.block([length - 0.45, length], [CANOPY, FIRST], 0.16, 0, "upright");
      patch(wall, [0, length - 0.45], [CANOPY, 5.6], 0.1);
    } else
      openings(
        wall,
        glass,
        [[0.15, length - 0.55]],
        [CANOPY, FIRST + 0.5],
        0.24,
        i * 3
      );

    street(wall, glass, 1, i);

    b.use(WHITE);
    wall.block(
      [length - 0.02, length + 0.1],
      [GROUND, FIRST + 0.5],
      0.24,
      -0.06,
      "upright"
    );
    b.use(PANEL);
    patch(side, [-0.1, side.length + 0.1], [GROUND, ROOF], 0.04);
    b.use(JOINT);

    for (let y = FIRST; y < LEDGE; y += STOREY * 3)
      patch(side, [0, side.length], [y, y + 0.06], 0.05);
  });

  // The north corner's is glass nearly to the roof.
  const north = proud(b, [3.4, -11], [1.3, -6.3]);

  floors(north, glass, [0, north.length], [FIRST, 50.2], 71);
  openings(north, glass, [[0.5, 4.3]], [CANOPY, FIRST + 0.5], 0.24, 73);
  street(north, glass, 1, 9);
}

/** The tower's north-east side, over the wing. */
function overWing(b: ModelBuilder, glass: PaneBuilder) {
  const wall = proud(b, [18.1, -5.35], [5, -11.3]);
  const { length } = wall;

  b.use(PANEL);
  patch(wall, [0, 9.8], [23.6, ROOF], 0.03);
  b.use(FRAME);
  patch(wall, [0.6, 3.4], [23.6, ROOF], 0.04);
  floors(wall, glass, [9.8, length], [23.15, 50.2], 91);
  column(wall, glass, [5.4, 7.4], [LEDGE, ROOF - 1], [0.8, 2.3], 95);

  for (let y = 26.1; y < ROOF; y += STOREY)
    balcony(wall, glass, [0, 4.1], y, [1.3, 1.3]);
}

/** The end by Whitmore Street: glass, then white walls that step back. */
function southWest(b: ModelBuilder, glass: PaneBuilder) {
  const corner = proud(b, [-13.2, 25.3], [-14.4, 27.9]);

  floors(corner, glass, [0, corner.length], [FIRST, 49.3], 111);
  openings(corner, glass, [[0.2, 2.2]], [CANOPY, FIRST + 0.5], 0.2, 113);

  const curtain = proud(b, [-14.4, 27.9], [-10.2, 33.7]);

  floors(curtain, glass, [0, curtain.length], [FIRST, 49.3], 121, 1.02);

  for (const wall of [corner, curtain]) {
    b.use(WHITE);
    wall.block([0, wall.length], [49.3, 49.6], 0.2, 0);
  }

  const rooms = proud(b, [-10.1, 34.3], [-7.4, 35.6]);

  b.use(PANEL);
  patch(rooms, [0, rooms.length], [11.5, ROOF], 0.03);
  column(rooms, glass, [0.2, 1.4], [FIRST, ROOF - 1], [0.9, 2.7], 131);

  const plain = proud(b, [-8.1, 37.1], [-5.8, 38.1]);

  b.use(PANEL);
  patch(plain, [0, plain.length], [11.5, ROOF], 0.03);
  b.use(JOINT);

  for (let y = FIRST + STOREY; y < ROOF; y += STOREY)
    patch(plain, [0, plain.length], [y, y + 0.05], 0.04);

  // Where the walls step back, and the corner under the glass.
  b.use(PANEL);

  for (const line of [
    [
      [-10.2, 33.7],
      [-10.1, 34.3],
    ],
    [
      [-7.4, 35.6],
      [-8.1, 37.1],
    ],
    [
      [-5.8, 38.1],
      [-6.3, 39.2],
    ],
  ] as const)
    clad(b, line, [11.5, ROOF], 0.08);

  b.use(WHITE);
  clad(
    b,
    [
      [-14.4, 27.85],
      [-13.45, 29.85],
    ],
    [GROUND, 11.55],
    0.15
  );

  const last = proud(b, [-6.3, 39.2], [-2.3, 41.05]);

  floors(last, glass, [0, 2.7], [FIRST, ROOF], 141);
  b.use(PANEL);
  patch(last, [2.7, last.length], [11.5, ROOF], 0.04);

  for (let y = FIRST + STOREY; y < ROOF; y += STOREY)
    balcony(last, glass, [0, last.length], y, [1, 1]);

  // Slim posts where the walls turn, or the block's lights show in the cracks.
  for (const [[x, z], [low, high], tone] of [
    [[-14.4, 27.9], [GROUND, 11.55], WHITE],
    [[-14.4, 27.9], [11.55, 49.3], FRAME],
    [[-10.2, 33.7], [11.5, 49.3], FRAME],
    [[-10.1, 34.35], [11.5, ROOF], PANEL],
    [[-7.4, 35.6], [11.5, ROOF], PANEL],
    [[-8.1, 37.1], [11.5, ROOF], PANEL],
    [[-5.8, 38.1], [11.5, ROOF], PANEL],
    [[-6.3, 39.2], [11.5, ROOF], PANEL],
  ] as const) {
    const post = new Elevation(b, [x - 0.17, z - 0.1], [x + 0.17, z + 0.1]);

    b.use(tone);
    post.block([0, post.length], [low, high], 0.17, -0.17, "upright");
  }

  const base = proud(b, [-13.5, 29.8], [-2.8, 44.55], 0.3);

  openings(
    base,
    glass,
    [
      [0.6, 4.9],
      [5.6, 10.4],
      [10.95, 17.6],
    ],
    [CANOPY, 11.55],
    0.24,
    151,
    false
  );
  street(base, glass, 4, 21);
}

/** The harbour side, either side of a tall blank wall. */
function harbour(b: ModelBuilder, glass: PaneBuilder) {
  HARBOUR.forEach(([from, to], i) => {
    const wall = proud(b, from, to);

    tooth(wall, glass, 161 + i * 7, FIRST + STOREY);
    b.use(PANEL);
    patch(wall, [0, wall.length], [i < 5 ? 11.5 : 7.2, FIRST + STOREY], 0.04);
  });

  for (const line of [
    ...HARBOUR.slice(1).map(([to], i) => [HARBOUR[i][1], to] as const),
    [HARBOUR[4][1], [7.8, 20.2]],
    [
      [13.1, 8.4],
      [13.3, 7.2],
    ],
    [HARBOUR[6][1], [15.9, -0.6]],
  ] as const)
    if (Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]) < 3)
      clad(b, line, [7.2, ROOF], 0.08);

  const south = proud(b, [-2.3, 41.05], [-0.6, 37.5]);

  b.use(PANEL);
  patch(south, [0, south.length], [11.5, ROOF], 0.03);
  column(south, glass, [1.4, 3.5], [FIRST, ROOF - 1], [0.9, 2.3], 211);

  const north = proud(b, [15.9, -0.6], [18.1, -5.3]);

  b.use(PANEL);
  patch(north, [0, north.length], [7.2, ROOF], 0.03);
  column(north, glass, [1.7, 4.2], [FIRST, ROOF - 1], [0.9, 2.3], 221);
  b.use(FRAME);

  for (let y = FIRST; y < ROOF - 1; y += STOREY)
    patch(north, [0.2, 1.3], [y + 0.9, y + 1.25], 0.05);

  const blank = proud(b, [7.8, 20.2], [13.1, 8.4]);

  b.use(PANEL);
  patch(blank, [-0.15, blank.length + 0.15], [7.2, 58.05], 0.03);
  b.use(JOINT);

  for (let y = 17; y < 58; y += 5.85)
    patch(blank, [0, blank.length], [y, y + 0.06], 0.04);

  b.use(FRAME);
  patch(blank, [7.3, 8], [52.5, 53.3], 0.05);
}

/** The lower wing's rooms, their balconies set like the tower's teeth. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const front = proud(b, [10.7, -31], [2.5, -13.5]);
  const { length } = front;
  const bay = 4.32;
  const deck = 11.9;
  const top = 23.35;
  const edges = [0, 1, 2, 3, 4].map((k) => k * bay);

  openings(
    front,
    glass,
    edges.map((u): Span => [u + 0.4, Math.min(u + bay - 0.4, length - 0.1)]),
    [CANOPY, deck],
    0.5,
    231
  );
  street(front, glass, 5, 31);
  b.use(WHITE);
  front.face(
    [
      [0, deck, 0],
      [length, deck, 0],
      [length, deck, 0.5],
      [0, deck, 0.5],
    ],
    [0, 1, 0]
  );
  ends(front, [0, length], [CANOPY, deck], 0.5, -0.06);
  panes(front, glass, [0, length], [deck, deck + 1], {
    pane: 4.8,
    v: 0.45,
    look: RAIL,
  });

  edges.forEach((u, i) => {
    const end = Math.min(u + bay, length);

    floors(front, glass, [u, end], [deck, top], 241 + i * 3, 1.4);
    b.use(WHITE);
    front.block(
      [end - 0.45, end],
      [deck, top],
      i < 4 ? 0.55 : 0.36,
      0.02,
      "upright"
    );

    if (i > 3) return;

    for (let k = 1; k < 4; k++)
      balcony(front, glass, [u, end + 0.1], deck + STOREY * k, [0.35, 1.5]);
  });

  b.use(WHITE);

  for (const line of [
    [
      [11.2, -32.25],
      [10.7, -31],
    ],
    [
      [2.45, -13.5],
      [7, -11.35],
    ],
  ] as const)
    clad(b, line, [GROUND, top], 0.15);

  // Its north end has one more bay, turned to face up the street.
  const end = proud(b, [15.5, -34], [11.2, -32.2]);

  floors(end, glass, [0.6, end.length - 0.4], [deck, top], 263, 1.4);
  openings(end, glass, [[0.6, 4]], [CANOPY, deck], 0.2, 271);

  for (let k = 1; k < 4; k++)
    balcony(end, glass, [0.2, end.length], deck + STOREY * k, [0.3, 1.2]);

  const back = proud(b, [19.1, -6], [29.1, -28]);

  b.use(PANEL);
  patch(back, [0, back.length], [7.2, top], 0.03);

  for (const [i, span] of [
    [0, 1.3],
    [2.8, 5.7],
    [6.9, 9.9],
    [11.2, 14.1],
    [15.3, 18.6],
  ].entries())
    floors(back, glass, [span[0], span[1]], [deck, top - 0.3], 281 + i, 1.45);

  column(back, glass, [20.8, 23.6], [deck, top - 1], [0.9, 2.3], 291);
}

/** The lifts' and the plant's blank white walls over the roof. */
function plant(b: ModelBuilder) {
  b.use(PANEL);
  clad(
    b,
    [
      [13.1, 8.4],
      [4.6, 4.55],
      [-0.95, 16.6],
      [7.7, 20.4],
    ],
    [52.8, 58.05],
    0.2
  );
  clad(
    b,
    [
      [12.3, 3.2],
      [6.9, 0.8],
      [5.1, 4.8],
    ],
    [52.8, 55.2],
    0.12
  );
}

/** Lamps in the canopy's soffit. */
function lamps(b: ModelBuilder) {
  const line = new Elevation(b, [1.1, -14.1], [-15.5, 23.6]);

  b.use(LAMP, 0xffffff);

  for (let i = 0; i < 12; i++) {
    const u = ((i + 0.5) * line.length) / 12;

    line.face(
      [
        [u - 0.3, 3.66, -0.12],
        [u + 0.3, 3.66, -0.12],
        [u + 0.3, 3.66, 0.12],
        [u - 0.3, 3.66, 0.12],
      ],
      [0, -1, 0]
    );
  }
}

export const rydges: Civic = {
  id: "rydges",
  name: "Rydges Hotel",
  osm: 258708588,
  site: [1748957.5, 5428547, 2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    featherston(b, glass);
    overWing(b, glass);
    southWest(b, glass);
    harbour(b, glass);
    wing(b, glass);
    plant(b);
    lamps(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
