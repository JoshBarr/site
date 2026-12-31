import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { sides, slab } from "./southCubaParts";
import { lamps, returns, shopRow } from "./upperCubaParts";
import { hangingSign } from "./warehouseParts";
import type { Civic } from "./types";

// 196 Cuba Street, two low white storeys with green windows and wavy hoods over
// two of them, and three places at its foot: Rasa, a tattooist's, and El
// Matador.
//
// The council's block is behind it, with its roofs. The front and its signs are
// off drivers' photos on KartaView (2018 and 2019), and its sizes are from the
// council's aerial photos (2022).
//
// Guessed: the shopfronts, which parked cars hide the foot of in every photo,
// and what's behind their glass. El Matador has a bull and its matador standing
// on the verandah, which are left off.

const WALL = 0x9c9c9c;
const FRAME = 0x4e4e4e;
const HOOD = 0x6a6a6a;
const BLACK = 0x3c3c3c;
const PALE = 0xa8a8a8;
const METAL = 0x7a7a7a;
const TIMBER = 0x545454;

const LINE: Place[] = [
  [3.31, 10.09],
  [10.3, -5.2],
];

const LONG = 16.8;
const TOP = 7.92;
const BOARD: Span = [2.84, 3.36];
const REACH = 2.05;
const GLASS: Span = [5.12, 6.56];

/** The windows: how many lights each has. */
const upper: readonly (readonly [Span, number])[] = [
  [[2.15, 4.1], 3],
  [[5.6, 6.12], 1],
  [[7.42, 8.64], 2],
  [[9.12, 10.4], 2],
  [[11.6, 12.12], 1],
  [[13.6, 15.6], 3],
];

const foot = (u: number) => -0.44 - u * 0.028;

/** A hood of boards over a window, its edge cut in waves. */
function hood(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const out = 0.46;
  b.use(HOOD);
  wall.face(
    [
      [l, 7.66, 0],
      [r, 7.66, 0],
      [r, 7.24, out],
      [l, 7.24, out],
    ],
    [0, 1, 1]
  );
  wall.block([l, r], [7.08, 7.25], out + 0.02, out - 0.02);

  // What hangs between the waves, each a point with a slope to both sides.
  const n = 8;
  const wide = (r - l) / n;
  b.use(0x5e5e5e);

  for (let i = 0; i <= n; i++) {
    const u = l + i * wide;
    const [p, q] = [Math.max(l, u - wide * 0.42), Math.min(r, u + wide * 0.42)];
    wall.face(
      [
        [p, 7.09, out + 0.01],
        [Math.max(l, u - 0.05), 6.88, out + 0.01],
        [Math.min(r, u + 0.05), 6.88, out + 0.01],
        [q, 7.09, out + 0.01],
      ],
      [0, 0, 1]
    );
  }

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, 7.66, 0],
        [u, 7.24, out],
        [u, 6.9, out],
        [u, 7.05, 0],
      ],
      [side, 0, 0]
    );
  b.use(0x505050);
  wall.face(
    [
      [l, 7.6, 0],
      [r, 7.6, 0],
      [r, 7.1, out],
      [l, 7.1, out],
    ],
    [0, -1, -0.8]
  );
}

function storey(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const holes = upper.map(([u]): Opening => ({ u, y: GLASS }));
  b.use(WALL);
  wall.skin([0, LONG], [3.2, TOP], 0, holes, -0.26);

  for (const [i, [u, lights]] of upper.entries()) {
    const hole: Opening = { u, y: GLASS };
    sashes(wall, glass, hole, {
      v: -0.2,
      paint: FRAME,
      meet: 0.52,
      lit: 0.5,
      seed: i * 7 + 5,
      frame: 0.09,
    });
    b.use(FRAME);

    for (let k = 1; k < lights; k++)
      wall.block(
        around(u[0] + ((u[1] - u[0]) * k) / lights, 0.05),
        GLASS,
        -0.12,
        -0.2,
        "upright"
      );
    wall.block([u[0] - 0.03, u[1] + 0.03], [5.04, 5.12], 0.05);
  }

  hood(wall, [1.5, 4.42]);
  hood(wall, [13.02, 15.92]);

  // A small monogram, high up in the middle.
  b.use(HOOD);

  for (const [from, to] of [
    [8.68, 8.98],
    [8.98, 8.68],
  ])
    for (const [low, high, k] of [
      [7.12, 7.36, 0],
      [7.36, 7.6, 1],
    ])
      wall.face(
        [
          [(k ? to : from) - 0.03, low, 0.02],
          [(k ? to : from) + 0.03, low, 0.02],
          [(k ? from : to) + 0.03, high, 0.02],
          [(k ? from : to) - 0.03, high, 0.02],
        ],
        [0, 0, 1]
      );
  patch(wall, [8.7, 8.96], [7.6, 7.65], 0.02);
  patch(wall, [8.7, 8.96], [7.07, 7.12], 0.02);
  b.use(0x8c8c8c);
  slab(wall, [0, LONG], [TOP - 0.02, TOP + 0.04], [-0.5, 0.03]);
}

/** Slats round part of the verandah's roof, for whoever sits up there. */
function slats(wall: Elevation) {
  const { b } = wall;
  b.use(0x606060);

  for (let i = 0; i < 6; i++)
    slab(wall, [9, 10.7], around(3.56 + i * 0.22, 0.05), [1.1, 1.14]);

  for (const u of [9.04, 9.86, 10.66])
    slab(wall, around(u, 0.04), [3.36, 4.76], [1.05, 1.1]);
}

/** The verandah's three boards, each its own shop's. */
function verandah(wall: Elevation) {
  const { b } = wall;
  const [low, high] = BOARD;

  for (const [y, up, tone] of [
    [high - 0.02, 1, METAL],
    [low + 0.04, -1, 0x707070],
  ]) {
    b.use(tone);
    wall.face(
      [
        [0.03, y, 0],
        [LONG - 0.03, y, 0],
        [LONG - 0.03, y, REACH],
        [0.03, y, REACH],
      ],
      [0, up, 0]
    );
  }

  for (const [u, tone] of [
    [[0.03, 5.3], BLACK],
    [[5.32, 10.7], PALE],
    [[10.72, LONG - 0.03], 0x9a9a9a],
  ] satisfies [Span, number][]) {
    b.use(tone);
    wall.block(u, BOARD, REACH + 0.07, REACH);
    patch(wall, u, BOARD, REACH + 0.07);
  }

  // The rolled metal edge over the last two, and the ends back to the wall.
  b.use(METAL);
  wall.moulding(
    [5.32, LONG - 0.03],
    [
      [REACH + 0.09, high - 0.01],
      [REACH + 0.09, high + 0.05],
      [REACH, high + 0.15],
      [REACH - 0.2, high + 0.17],
      [REACH - 0.24, high - 0.03],
    ]
  );
  b.use(BLACK);
  wall.block([0.03, 0.09], BOARD, REACH, 0);
  b.use(0x9a9a9a);
  wall.block([LONG - 0.09, LONG - 0.03], BOARD, REACH, 0);

  // Joints in El Matador's board.
  b.use(0x808080);

  for (let u = 11.4; u < LONG - 0.3; u += 0.62)
    patch(wall, around(u, 0.012), [low + 0.02, high - 0.02], REACH + 0.074);
}

/** Black and white squares on a wall. */
function chequer(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  rows: number
) {
  const { b } = wall;
  const size = (high - low) / rows;
  const n = Math.round((r - l) / size);
  const wide = (r - l) / n;
  b.use(0xb0b0b0);
  patch(wall, [l, r], [low, high], v);
  b.use(BLACK);

  for (let i = 0; i < n; i++)
    for (let k = 0; k < rows; k++)
      if ((i + k) % 2)
        patch(
          wall,
          [l + i * wide, l + (i + 1) * wide],
          [low + k * size, low + (k + 1) * size],
          v + 0.004
        );
}

function shops(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 2.4], across: 3, over: 6, show: "tables" },
      { u: [2.7, 3.7], door: true, over: 2 },
      { u: [4, 5.1], across: 2, over: 3, show: "tables" },
      { u: [5.7, 7.6], across: 2, show: "goods" },
      { u: [7.9, 8.8], door: true, across: 1 },
      { u: [9.1, 10.4], across: 1, show: "goods" },
      { u: [11, 13.1], across: 2, over: 2, show: "tables" },
      { u: [13.4, 14.4], door: true, across: 1, over: 1 },
      { u: [14.7, 16.4], across: 2, over: 2, show: "tables" },
    ],
    {
      foot,
      top: 2.42,
      line: 1.75,
      up: 3.2,
      tone: TIMBER,
      frame: 0x626262,
      riser: 0.55,
      seed: 196,
    }
  );

  for (const [l, r] of [
    [11, 13.1],
    [14.7, 16.4],
  ])
    chequer(wall, [l, r], [foot(l) + 0.06, foot(l) + 0.46], 0.02, 2);

  // The signs under the verandah.
  hangingSign(wall, [7.75, 2.2], {
    from: 0.35,
    wide: 1.4,
    tall: 0.4,
    board: PALE,
  });
  hangingSign(wall, [15.4, 2.2], {
    from: 0.72,
    wide: 1.16,
    tall: 0.36,
    board: BLACK,
  });
  b.use(BLACK);
  wall.block(around(15.4, 0.06), [2.2, 2.56], 0.72, 0.22);

  for (const face of sides(wall, 15.4, 0.06, [0.22, 0.72]))
    chequer(face, [0, face.length], [2.2, 2.56], 0.004, 3);
  lamps(wall, [0.6, 5], 2.86, 1, 2.2);
  lamps(wall, [11, 16.6], 2.86, 1, 2.4);
}

export const elMatador: Civic = {
  id: "el-matador",
  name: "196 Cuba Street, with El Matador and Rasa",
  osm: 254945193,
  site: [1748580.8, 5426976.7, 14.5],
  joined: true,
  // The council's own verandah.
  gone: [
    {
      outline: footway(
        [
          [2.9, 11],
          [10.1, -5.3],
        ],
        3
      ),
      high: 3.8,
    },
  ],
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const [wall] = fronts(b, LINE);
    storey(wall, glass);
    returns(wall, WALL, [-1.2, TOP]);
    slats(wall);
    verandah(wall);
    shops(wall, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
