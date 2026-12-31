import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { mullions, shifted, shopRow, strip } from "./willisParts";

// 57 Willis Street: a grey tower whose floors each flare out at the foot like
// a lampshade, with rows of sunk panels in them, over a low building that runs
// from Willis Street to Victoria Street. Unity Books is at its foot.
//
// The council's 2022 model has the tower and the low floors as plain boxes.
// The floors, their sunk panels, the struts over the verandahs and the boards
// were measured off its photos (2022). The flare, the ribbed head and the grey
// paint are from photos on Wikimedia Commons by Panamitsu (July 2026); the
// bookshop and its two signs are from ones by Lisa Maule (2021), and the
// street from Panoramax (2025).
//
// Guessed: how far the floors flare, where the other shops' doors are, and the
// pattern of sunk panels to the north-east, half of it in shade in the photos.
// The tenant's name on the boards is left off.

const PANEL = 0x8c8c8c;
const EDGE = 0x9a9a9a;
const SUNK = 0x585858;
const HEAD = 0x484848;
const RIB = 0x5c5c5c;
const BOARD = 0x3e3e3e;
const PALE = 0xb8b8b8;
const STRUT = 0xbcbcbc;
const DECK = 0xa0a0a0;
const FRAME = 0x505050;
const LAMP = 0x808080;

/** The tower on plan, each side left to right as the street sees it. */
const TOWER: Place[] = [
  [-8.2, -19.4],
  [-18.4, 3.1],
  [10.8, 16.4],
  [21, -6.2],
];

/** Where the sunk panels are on the sides that people see. */
const SUNKEN: readonly (readonly number[])[] = [
  [4.1, 6.7, 10.5, 13.1, 15.7, 19.4, 22],
  [],
  [4.1, 6.7, 10.5, 13.1, 15.7, 19.4, 22],
  [3.3, 5.9, 8.4, 11.9, 14.5, 17, 20.6, 23.2, 25.8, 29.3],
];

const PANES = [17, 6, 17, 22];
const STOREY = 3.43;
const STOREYS = 14;
const ROOF = 58.35;

/** A storey's glass: its foot and head, from the top floor down. */
const glassOf = (floor: number): Span => {
  const middle = 55.4 - STOREY * floor;

  return [middle - 0.48, middle + 0.48];
};

const at = ([x, z]: Place, y: number): Vec => [x, y, z];

/** One floor's flared skirt all round, and its glass. */
function storey(
  b: ModelBuilder,
  glass: PaneBuilder,
  sides: readonly Elevation[],
  floor: number
) {
  const [sill, top] = glassOf(floor);
  const foot = floor + 1 < STOREYS ? glassOf(floor + 1)[1] : 8.8;
  const [near, far] = [0.16, 0.62];
  const inner = shifted(TOWER, () => near);
  const outer = shifted(TOWER, () => far);
  const under = shifted(TOWER, () => 0.02);

  sides.forEach((e, side) => {
    const next = (side + 1) % 4;
    const middle: Vec = [1.3, (sill + foot) / 2, -1.5];

    strip(e, glass, [0, e.length], [sill, top], {
      v: 0.08,
      panes: PANES[side],
      seed: floor * 13 + side * 101,
      lit: side === 1 ? 0.2 : 0.36,
    });
    b.use(PANEL);
    b.quad(
      middle,
      at(outer[side], foot),
      at(outer[next], foot),
      at(inner[next], sill),
      at(inner[side], sill)
    );
    b.use(SUNK);
    flat(b, [outer[side], outer[next], under[next], under[side]], foot, false);
    b.use(EDGE);
    flat(b, [inner[side], inner[next], under[next], under[side]], sill);

    // Each sunk panel is wider at its foot, with light on its sloping sill.
    const lean = (y: number) =>
      near + ((far - near) * (sill - y)) / (sill - foot) + 0.012;

    const [low, high] = [foot + 0.62, sill - 0.62];

    for (const u of SUNKEN[side]) {
      b.use(SUNK);
      e.face(
        [
          [u - 0.86, low, lean(low)],
          [u + 0.86, low, lean(low)],
          [u + 0.58, high, lean(high)],
          [u - 0.58, high, lean(high)],
        ],
        [0, 0, 1]
      );
      b.use(EDGE);
      e.face(
        [
          [u - 0.86, low, lean(low) + 0.01],
          [u + 0.86, low, lean(low) + 0.01],
          [u + 0.6, low + 0.34, lean(low + 0.34) + 0.01],
          [u - 0.6, low + 0.34, lean(low + 0.34) + 0.01],
        ],
        [0, 0, 1]
      );
    }
  });
}

/** The dark ribbed head that hangs over the top floor. */
function head(b: ModelBuilder) {
  const outer = shifted(TOWER, () => 0.75);

  outer.forEach((p, i) => {
    const e = new Elevation(b, p, outer[(i + 1) % 4]);
    b.use(HEAD);
    patch(e, [0, e.length], [56, ROOF + 0.12], 0);
    b.use(RIB);

    for (let u = 0.4; u < e.length; u += 0.8)
      patch(e, around(u, 0.09), [56.05, ROOF + 0.05], 0.03);

    bar(e, [0, e.length], [ROOF, ROOF + 0.14], 0.05, -0.8);
    b.use(BOARD);
    flat(b, [p, outer[(i + 1) % 4], TOWER[(i + 1) % 4], TOWER[i]], 56, false);
  });
}

/** What's over a verandah: a dark board between pale ends, struts and glass. */
function upper(
  e: Elevation,
  glass: PaneBuilder,
  {
    board,
    struts,
    deck,
    seed,
  }: { board: Span; struts: readonly number[]; deck: number; seed: number }
) {
  const { b, length } = e;
  b.use(PALE);
  bar(e, [0, board[0]], [7.25, 8.98], 0.22, 0);
  bar(e, [board[1], length], [7.25, 8.98], 0.22, 0);
  ends(e, [0, length], [7.25, 8.98], 0.22);
  b.use(BOARD);
  e.block(board, [7.15, 8.95], 0.3, 0);

  strip(e, glass, [0, length], [deck, 7.25], {
    v: 0.07,
    panes: Math.round(length / 1.6),
    rooms: 6,
    seed,
    lit: 0.6,
  });

  // The struts lean out from under the board to the verandah's edge.
  b.use(STRUT);

  for (const u of struts) {
    const top: [number, number, number][] = [
      [u - 0.2, 7.4, 0.1],
      [u + 0.2, 7.4, 0.1],
      [u + 0.2, deck, 1.95],
      [u - 0.2, deck, 1.95],
    ];

    e.face(top, [0, 1, 1]);

    for (const side of [-1, 1])
      e.face(
        [
          [u + side * 0.2, 7.4, 0.1],
          [u + side * 0.2, deck, 1.95],
          [u + side * 0.2, deck, 1.5],
          [u + side * 0.2, 6.9, 0.05],
        ],
        [side, 0, 0]
      );
  }
}

/** The verandah's edge and ribbed top, on the council's slab. */
function verandah(
  e: Elevation,
  [low, high]: Span,
  deep: number,
  lamps: number
) {
  const { b, length } = e;
  b.use(DECK);
  bar(e, [0, length], [low - 0.03, high + 0.03], 0.05, -0.12);
  ends(e, [0, length], [low - 0.03, high + 0.03], 0.05, -deep);
  b.use(PALE);
  bar(e, [0, length], [high - 0.14, high + 0.06], 0.1, 0);
  e.face(
    [
      [0, high + 0.02, -deep],
      [length, high + 0.02, -deep],
      [length, high + 0.02, 0],
      [0, high + 0.02, 0],
    ],
    [0, 1, 0]
  );
  b.use(DECK);

  for (let u = 0.6; u < length; u += 1.2)
    e.face(
      [
        [u, high + 0.035, -deep],
        [u + 0.12, high + 0.035, -deep],
        [u + 0.12, high + 0.035, 0],
        [u, high + 0.035, 0],
      ],
      [0, 1, 0]
    );

  b.use(LAMP, 0xffffff);

  for (let i = 0; i < lamps; i++)
    e.block(
      around((length * (i + 0.5)) / lamps, 0.7),
      [low - 0.08, low - 0.04],
      -0.9,
      -1.02
    );
}

/** The bookshop: its name over the door, and on a lit box that hangs out. */
function books(b: ModelBuilder, wall: Elevation) {
  b.use(PALE, 0x5a5a5a);
  wall.block([9.6, 13], [2.62, 3.02], 0.2, 0.05);
  b.use(FRAME);
  wall.letters("UNITY BOOKS", [11.3, 2.71, 0.21], 0.23, {
    flat: true,
    depth: 0.01,
  });
  const u = 13.3;

  b.use(0xc0c0c0, 0x8a8a8a);
  wall.block(around(u, 0.13), [3.08, 3.6], 2.45, 0.35);
  b.use(FRAME);

  for (const [near, far, side] of [
    [2.45, 0.35, 0.13],
    [0.35, 2.45, -0.13],
  ]) {
    const face = new Elevation(
      b,
      wall.place(u + side, near),
      wall.place(u + side, far)
    );

    face.letters("UNITY BOOKS", [1.05, 3.24, 0.01], 0.21, {
      flat: true,
      depth: 0.01,
    });
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const sides = TOWER.map((p, i) => new Elevation(b, p, TOWER[(i + 1) % 4]));

  for (let floor = 0; floor < STOREYS; floor++) storey(b, glass, sides, floor);

  head(b);

  const willis = new Elevation(b, [-17.9, -28], [-32.1, 4.2]);
  const victoria = new Elevation(b, [19.4, 25], [33.3, -5.5]);

  upper(willis, glass, {
    board: [4.3, 28.6],
    struts: [4.6, 12.5, 20.7, 29],
    deck: 5.14,
    seed: 401,
  });
  upper(victoria, glass, {
    board: [4.9, 27.3],
    struts: [4.4, 11.7, 20.2, 27.6],
    deck: 4.52,
    seed: 431,
  });
  verandah(new Elevation(b, [-20.6, -29.5], [-34.4, 0.8]), [4.3, 5.1], 2.5, 5);
  verandah(new Elevation(b, [22.6, 26.5], [36.3, -4.2]), [3.5, 4.5], 3, 5);

  // Willis Street, left to right: a shop, the bookshop, the way in, and more.
  const STREET = 0.3;
  b.use(FRAME);
  patch(willis, [0, willis.length], [STREET - 0.9, 4.32], 0.03);
  shopRow(
    willis,
    glass,
    [
      [0.4, 3.8],
      [4.3, 9.4],
      [13.1, 16.8],
      [23, 28.4],
      [29, 34.6],
    ],
    [STREET + 0.45, 3.9],
    { seed: 451, frame: 0x424242, wide: 1.7 }
  );
  shopRow(
    willis,
    glass,
    [
      [9.7, 12.9],
      [18, 21.8],
    ],
    [STREET, 2.6],
    { seed: 461, frame: 0xa0a0a0, wide: 1.6 }
  );
  books(b, willis);

  const QUAY = -0.55;
  b.use(FRAME);
  patch(victoria, [0, victoria.length], [QUAY - 0.8, 3.52], 0.03);
  shopRow(
    victoria,
    glass,
    [
      [1, 7.6],
      [8.4, 15],
      [16.4, 20],
      [21.4, 27],
      [27.8, 32.8],
    ],
    [QUAY + 0.4, 2.9],
    { seed: 471, frame: 0x424242, wide: 1.8 }
  );
  b.use(PALE);

  for (const u of [0.4, 8, 15.7, 20.7, 27.4, 33.1])
    victoria.block(around(u, 0.25), [QUAY - 0.8, 3.5], 0.14, 0.03, "upright");

  // Joints down the low building's side walls to the lanes.
  b.use(EDGE);
  mullions(
    new Elevation(b, [33.3, -5.5], [0.1, -20.1]),
    [0, 30],
    [0, 8.8],
    8,
    0.03,
    0.05
  );

  return { solid: b.build(), glass: glass.build() };
}

export const willis57: Civic = {
  id: "willis-57",
  name: "57 Willis Street",
  osm: 843316987,
  site: [1748704.2, 5427752.8, 2],
  create,
};
