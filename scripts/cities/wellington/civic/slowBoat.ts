import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { moved, sashes, verandah } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { footway, fronts, shopWindow } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { iron } from "./shopParts";
import { returns } from "./upperCubaParts";
import type { Civic } from "./types";

// Slow Boat Records, 183 Cuba Street: a low shop with a big yellow board along
// its verandah, a strip of small panes over that, and a steep ribbed roof with
// a fin of concrete standing up through it.
//
// The council's block is behind it, less its verandah. The left half of the
// front is off David Nind's photo of 2019, on Wikimedia Commons, and the rest
// off Brendan Grant's painting of it on the shop's own site. The sizes are
// from the council's aerial photos (2022). The mark at each end of the board
// is left as a plain disc.
//
// Guessed: how the shopfront is split up at its south end, and how tall the
// thin fin there is, which the painting has higher.

const LINE: Place[] = [
  [-8.6, -11.9],
  [-13.7, -0.5],
];

const YELLOW = 0xb4b4b4;
const BLACK = 0x3a3a3a;
const FRAME = 0x9a9a9a;
const CONCRETE = 0x5c5c5c;

/** The verandah's board, and how far out it is. */
const BOARD: Span = [3.3, 4.1];
const REACH = 2.4;

/** The foot of the steep roof and its head: how far out, and how high. */
const EAVE: Span = [0.25, 4.66];
const RIDGE: Span = [-1.09, 7.7];

const FIN: Span = [9.18, 10.52];
const SHOP: Span = [0.42, 12.3];

const ground = (u: number) => 0.2 + u * 0.024;

/** The shop's bays, and what's on the yellow board over each. */
const BAYS: readonly (readonly [u: Span, board: string, across: number])[] = [
  [[0.6, 2.3], "", 3],
  [[2.42, 4.56], "SLOW", 1],
  [[4.68, 6.82], "BOAT", 1],
  [[6.94, 9.5], "RECORDS", 2],
  [[10.98, 12.16], "", 1],
];

const DOOR: Span = [9.66, 10.8];

function roof(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const strip: Opening = {
    u: [SHOP[0], length - 0.12],
    y: [BOARD[1] + 0.04, 4.54],
  };

  b.use(FRAME);
  wall.skin([0, length], [BOARD[0], EAVE[1] - 0.02], 0, [strip], -0.2);
  wall.glaze(glass, strip, { v: -0.1, across: 12, lit: 1, glow: 0x48 });
  b.use(FRAME);
  wall.row(
    [strip.u[0], strip.u[1]],
    [strip.y[0], strip.y[1]],
    -0.05,
    0.62,
    0.06
  );

  for (const u of [
    [0.36, FIN[0]],
    [FIN[1], length - 0.2],
  ] satisfies Span[])
    iron(wall, u, [EAVE, RIDGE], {
      paint: 0x747474,
      rib: 0x8a8a8a,
      under: 0x5a5a5a,
      every: 0.31,
      share: 0.2,
    });

  // The gutter, and the pale cap along the top.
  b.use(0x606060);
  wall.block([0.36, length - 0.02], [EAVE[1] - 0.12, EAVE[1]], 0.34, 0);
  b.use(0xa0a0a0);
  wall.block(
    [0.36, length - 0.02],
    [RIDGE[1] - 0.05, RIDGE[1] + 0.09],
    -1,
    -1.35
  );

  b.use(CONCRETE);
  wall.block(FIN, [BOARD[1], 9.14], -0.06, -1.9);
  wall.block([length - 0.24, length + 0.02], [BOARD[1], 8.02], 0.3, -1.4);

  // The end of the wall next door's, which is this shop's as well.
  b.use(0x787878);
  wall.shape(
    [
      [0, BOARD[1]],
      [0.36, BOARD[1]],
      [0.36, 8.1],
      [0, 8.1],
    ],
    0.3,
    -1.2
  );
}

function board(wall: Elevation) {
  const { b, length } = wall;
  const all: Span = [0.06, length - 0.06];
  verandah(wall, all, {
    out: REACH,
    edge: BOARD,
    soffit: BOARD[0] + 0.12,
    board: YELLOW,
    top: 0x8a8a8a,
    under: 0xa8a8a8,
  });

  const face = REACH + 0.058;
  b.use(BLACK);
  wall.letters("SLOW BOAT RECORDS", [length / 2, 3.47, face], 0.46, {
    flat: true,
    depth: 0.01,
    weight: 0.2,
  });

  for (const u of [1.55, length - 1.55]) {
    b.use(0x606060);
    wall.disc(u, (BOARD[0] + BOARD[1]) / 2, 0.24, face, { sides: 14 });
    b.use(BLACK);
    wall.disc(u, (BOARD[0] + BOARD[1]) / 2, 0.11, face + 0.004, { sides: 8 });
  }

  // Bare tubes under it, end on to the shop.
  b.use(0x808080, 0xe8e8e8);

  for (const u of [1.6, 4.7, 7.8, 10.9])
    wall.block(around(u, 0.6), [BOARD[0] + 0.05, BOARD[0] + 0.12], 1.25, 1.17);
}

function shop(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const head = 2.52;

  const windows = BAYS.map(([u]): Opening => ({
    u,
    y: [ground(u[1]) + 0.38, head],
  }));

  const over = BAYS.map(([u]): Opening => ({ u, y: [head + 0.1, 3.12] }));

  const door: Opening = { u: DOOR, y: [ground(DOOR[1]) + 0.03, 3.12] };
  b.use(FRAME);
  wall.skin(
    [0, length],
    [-0.6, BOARD[0]],
    0,
    [...windows, ...over, door],
    -0.2
  );
  b.use(BLACK);
  patch(wall, SHOP, [-0.5, ground(length) + 0.24], 0.012);

  for (const [i, [u, name, across]] of BAYS.entries()) {
    shopWindow(wall, glass, windows[i], {
      v: -0.12,
      frame: FRAME,
      across,
      glow: 0xa8,
      seed: 183 + i,
    });
    b.use(YELLOW, 0x282828);
    patch(wall, u, over[i].y, -0.06);

    if (!name) continue;

    b.use(BLACK);
    wall.letters(name, [(u[0] + u[1]) / 2, head + 0.21, -0.05], 0.3, {
      flat: true,
      depth: 0.01,
      weight: 0.2,
    });
  }

  sashes(wall, glass, door, {
    v: -0.14,
    paint: FRAME,
    meet: 0.77,
    across: 2,
    lit: 1,
    glow: 0x90,
    seed: 4,
  });

  // Its piers: the shared wall's end, and the fin's foot beside the door.
  b.use(0x6c6c6c);
  wall.block([0, SHOP[0]], [-0.6, BOARD[0]], 0.09);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  roof(wall, glass);
  board(wall);
  shop(wall, glass);
  returns(wall, FRAME, [-0.6, EAVE[1]]);

  return { solid: b.build(), glass: glass.build() };
}

export const slowBoat: Civic = {
  id: "slow-boat",
  name: "Slow Boat Records",
  osm: 644824747,
  site: [1748644.4, 5427034.4, 12.1],
  // The council's verandah, half of which is missing.
  gone: [{ outline: footway(moved(LINE, -0.2), 3.6), high: 4.3 }],
  create,
};
