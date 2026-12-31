import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { GLASS, spar } from "./masseyParts";
import { around, bar, ends, lights, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Massey University's K1 on King Street, a plain white workshop of two floors
// with a low boarded wing beside it. The windows, the brick under them, the
// canopies and the blank back are from the council's own photos from the air
// (2022), the roof from its aerial (2025), and the wing's front from a
// photo on Massey's own page about it. What's in the building isn't on the
// model: its boards are blank. Guessed: the doors under the long canopy, which
// are in deep shade, and the wing's windows' exact widths.

const WHITE = 0xc0c0c0;
const SHADE = 0x8c8c8c;
const FRAME = 0xd0d0d0;
const BRICK = 0x747474;

/** The city's own wall is a little further out than its corners say. */
const OUT = 0.05;

/** Panes side by side in white frames, on a skin over the wall. */
function panes(
  wall: Elevation,
  [l, r]: Span,
  [sill, top]: Span,
  across: number,
  down = 1,
  lit = 0.35
) {
  const { b } = wall;
  b.use(FRAME);
  patch(wall, [l - 0.07, r + 0.07], [sill - 0.07, top + 0.07], OUT + 0.03);
  wall.moulding(
    [l - 0.1, r + 0.1],
    [
      [OUT, sill - 0.14],
      [OUT + 0.12, sill - 0.14],
      [OUT + 0.12, sill - 0.06],
      [OUT, sill - 0.05],
    ],
    false
  );

  const rows = lights([sill, top], down, 0.07);

  for (const pane of lights([l, r], across, 0.09)) {
    const chance = roll(Math.round(pane[0] * 331 + sill * 97 + r * 41));
    b.use(
      GLASS + Math.round(chance * 6) * 0x010101,
      (chance < lit ? 0x34 + Math.round(chance * 90) : 0x08) * 0x010101
    );

    for (const row of rows) patch(wall, pane, row, OUT + 0.055);
  }
}

/** A white wall down to the ground, with a cap along its top. */
function skin(wall: Elevation, low: number, tone = WHITE, l = 0) {
  const { b } = wall;
  b.use(tone);
  patch(wall, [l - 0.04, wall.length + 0.04], [low, 5.98], OUT);
  b.use(0x9c9c9c);
  bar(wall, [l - 0.12, wall.length + 0.12], [5.62, 5.7], OUT + 0.05);
  b.use(0xc8c8c8);
  bar(wall, [l - 0.12, wall.length + 0.12], [5.7, 6.06], OUT + 0.07, -0.2);
}

const NE: Place = [1, -10.96];
const NW: Place = [-6.94, -12.88];
const SW: Place = [-12.46, 10.04];
const SE: Place = [2.97, 13.77];

/** The front on King Street, which steps back twice as it goes north. */
function street(b: ModelBuilder) {
  const first = new Elevation(b, SE, [4.92, 5.79]);
  const second = new Elevation(b, [1.34, 4.94], [3.11, -2.42]);
  const third = new Elevation(b, [-0.84, -3.34], NE);
  skin(first, -5.2);
  skin(second, -5.2);
  skin(third, -4.6);

  // A shop's width of glass over brick, and a workshop window in small panes.
  panes(first, [0.47, 3.78], [-1.3, 1.6], 2);
  panes(first, [4.3, 7.6], [-0.55, 1.5], 4, 3);
  b.use(BRICK);
  patch(first, [0.47, 3.78], [-3, -1.42], OUT + 0.02);
  b.use(0xa2a2a2);
  patch(first, [4.3, 7.6], [-3.4, -0.75], OUT + 0.02);
  b.use(SHADE);
  patch(first, [-0.04, first.length + 0.04], [-5.2, -3.4], OUT + 0.03);

  // Upstairs, windows in fours over panels of brick.
  for (const [wall, l, r, sill, top, low] of [
    [second, 0.12, 3.2, 4.36, 5.23, 2.7],
    [second, 3.68, 7, 4.36, 5.23, 2.7],
    [third, 0.12, 3.25, 4.1, 4.96, 2.46],
  ] as const) {
    panes(wall, [l, r], [sill, top], 4);
    b.use(BRICK);
    patch(wall, [l, r], [low, sill - 0.24], OUT + 0.02);
  }

  // A long canopy over the way in, and glass in the shade under it.
  canopy(second, [0.1, 6.5], [2.25, 2.55], 1.9);
  b.use(0x5c5c5c);
  patch(second, [0.1, 6.45], [-5, 2.25], OUT + 0.02);
  panes(second, [0.4, 2.5], [-2.9, 1.7], 2, 2, 0.8);
  panes(second, [3.9, 6.1], [-2.9, 1.7], 2, 2, 0.8);
  b.use(0x484848);
  patch(second, [2.75, 3.7], [-4.2, -1.7], OUT + 0.04);
  b.use(0x9a9a9a);
  second.block([0.1, 4.6], [-5.4, -3.3], 1.75, 1.55);

  // A smaller one next to it, over a door.
  canopy(third, [0, 3.3], [0.7, 0.95], 1);
  b.use(0x5c5c5c);
  patch(third, [0.05, 3.25], [-4.4, 0.7], OUT + 0.02);
  panes(third, [1.7, 2.9], [-2.2, 0.2], 1, 1, 0.8);
  b.use(0x505050);
  patch(third, [0.3, 1.4], [-3.4, 0.1], OUT + 0.05);
  b.use(0x5e5e5e);
  third.block([3.65, 4.8], [0.2, 0.55], OUT + 0.05);

  b.use(0x9a9a9a);

  for (const [wall, u] of [
    [first, 8.05],
    [second, 7.35],
    [third, 7.55],
  ] as const)
    wall.block(around(u, 0.05), [-4.4, 5.62], OUT + 0.12, OUT, "upright");
}

/** A flat slab that stands out over a door, with lamps under it. */
function canopy(wall: Elevation, span: Span, y: Span, out: number) {
  const { b } = wall;
  b.use(0xa8a8a8);
  bar(wall, span, y, out);
  ends(wall, span, y, out);
  b.use(0x808080, 0xffffff);

  for (let u = span[0] + 0.9; u < span[1]; u += 2.2)
    wall.face(
      [
        [u, y[0] - 0.02, out * 0.5],
        [u + 0.2, y[0] - 0.02, out * 0.5],
        [u + 0.2, y[0] - 0.02, out * 0.5 + 0.2],
        [u, y[0] - 0.02, out * 0.5 + 0.2],
      ],
      [0, -1, 0]
    );
}

/** The steps' ends, the back towards the car park, and the south end. */
function others(b: ModelBuilder) {
  const south = new Elevation(b, SW, SE);
  const west = new Elevation(b, NW, SW);
  const north = new Elevation(b, NE, NW);
  skin(south, 2.4);
  skin(west, -2);
  skin(north, -4);
  skin(new Elevation(b, [4.92, 5.79], [1.34, 4.94]), -5.2);
  skin(new Elevation(b, [3.11, -2.42], [-0.84, -3.34]), -5.2);

  // Below the low wing's roof, the south wall only shows east of it.
  b.use(WHITE);
  patch(south, [8.55, south.length + 0.04], [-5, 2.4], OUT);
  b.use(SHADE);
  patch(south, [8.55, south.length + 0.04], [-5, -3.2], OUT + 0.03);
  b.use(0x868686);
  bar(south, [8.6, 15.7], [1.4, 1.5], OUT + 0.08);

  // A door out on to the wing's roof, and a shuttered window under it.
  b.use(0x6a6a6a);
  patch(south, [0.65, 1.75], [2.5, 4.4], OUT + 0.03);
  b.use(FRAME);
  patch(south, [8.75, 10.75], [-1.1, 0.85], OUT + 0.02);
  b.use(0x4a4a4a);
  patch(south, [8.85, 10.65], [-1, 0.75], OUT + 0.045);
  b.use(0x5e5e5e);

  for (let y = -0.8; y < 0.7; y += 0.22)
    patch(south, [8.85, 10.65], around(y, 0.015), OUT + 0.065);
  b.use(0x9a9a9a);
  south.block([15.45, 15.55], [-4.2, 5.6], OUT + 0.12, OUT, "upright");

  b.use(0x5a5a5a);
  patch(south, [4.95, 5.25], [4.2, 4.45], OUT + 0.03);

  for (const u of [4.4, 22.9])
    patch(west, around(u, 0.3), [4.5, 5.1], OUT + 0.03);

  // The foot of the back wall is darker, where the car park's against it.
  b.use(SHADE);
  patch(west, [-0.04, west.length + 0.04], [-2, 2.2], OUT + 0.025);

  // The north end: a few small windows, a door and the pipes.
  panes(north, [3.4, 3.95], [3.95, 4.45], 1);
  panes(north, [4.2, 4.75], [3.95, 4.45], 1);
  panes(north, [1.4, 1.75], [0.1, 0.95], 1, 2);
  panes(north, [1.95, 2.7], [0.1, 0.95], 1, 2);
  panes(north, [3.5, 3.9], [0.1, 0.95], 1, 2);
  b.use(FRAME);
  patch(north, [4.3, 5.4], [-1.9, 0.5], OUT + 0.02);
  b.use(0x585858);
  patch(north, [4.4, 5.3], [-1.9, 0.4], OUT + 0.045);
  b.use(SHADE);
  bar(north, [0, 4.2], [-0.5, -0.38], OUT + 0.1);
  patch(north, [-0.04, north.length + 0.04], [-4, -2.2], OUT + 0.03);

  for (const [u, low, high] of [
    [1.15, -2, 5.6],
    [3.75, 0.9, 2.4],
  ])
    north.block(around(u, 0.05), [low, high], OUT + 0.12, OUT, "upright");
}

/** The low wing: boards over a dark foot, and five sets of windows. */
function wing(b: ModelBuilder) {
  const wall = new Elevation(b, [-7.3, 26.38], [-3.98, 12.1]);
  const long = wall.length;
  b.use(0x727272);
  patch(wall, [-0.05, long], [-2, 2.2], OUT);
  b.use(0x4e4e4e);
  patch(wall, [-0.05, long], [-3.6, -1.9], OUT + 0.02);

  // The joints between its boards.
  b.use(0x848484);

  for (const u of [0.45, 3.4, 6.05, 8.6, 11.1, 13.05])
    patch(wall, around(u, 0.04), [-1.9, 2.2], OUT + 0.02);

  for (const [l, r] of [
    [0.75, 3.1],
    [3.65, 5.75],
    [6.3, 8.35],
    [8.85, 10.85],
    [11.3, 12.85],
  ])
    panes(wall, [l, r], [-1.55, 0.05], r - l > 1.8 ? 3 : 2, 1, 0.5);

  // Its thin roof stands out on brackets.
  b.use(0x5c5c5c);
  bar(wall, [-0.5, long - 0.1], [2.4, 2.56], 0.95, -0.1);
  ends(wall, [-0.5, long - 0.1], [2.4, 2.56], 0.95, -0.1);
  b.use(0x747474);

  for (let i = 0; i < 11; i++) {
    const u = 0.1 + i * 1.4;

    for (const way of [-1, 1])
      wall.face(
        [
          [u + way * 0.03, 1.95, OUT],
          [u + way * 0.03, 2.4, 0.85],
          [u + way * 0.03, 2.4, OUT],
        ],
        [way, 0, 0]
      );
  }

  // Glass doors in the corner, under a flat canopy.
  panes(wall, [13.3, 14.4], [-2.3, 0.2], 2, 1, 1);
  canopy(wall, [12.7, long], [0.5, 0.72], 1.5);
}

/** The aerial, a hatch and some pipes on the roof. */
function roof(b: ModelBuilder) {
  b.use(0x6a6a6a);
  spar(b, [-7.6, 6, 5.2], [-7.6, 9.2, 5.2], 0.04);
  spar(b, [-8.6, 8.9, 5], [-6.6, 8.9, 5.4], 0.03);

  for (const t of [-0.8, -0.3, 0.2, 0.7])
    spar(
      b,
      [-7.6 + t + 0.08, 8.9, 5.2 + t * 0.2 - 0.4],
      [-7.6 + t - 0.08, 8.9, 5.2 + t * 0.2 + 0.4],
      0.02
    );

  b.use(0x8a8a8a);

  for (const [x, z] of [
    [-5.2, -4.4],
    [-3.6, 2.1],
    [-0.6, 9.8],
    [3.2, 7.4],
  ])
    b.cylinder([x, 5.98, z], [x, 6.6, z], 0.12);
}

function build() {
  const b = new ModelBuilder();
  street(b);
  others(b);
  wing(b);
  roof(b);

  return { solid: b.build() };
}

export const masseyK1: Civic = {
  id: "massey-k1",
  name: "Massey University, K1",
  osm: 866264363,
  site: [1748841.5, 5425971.4, 15.7],
  create: build,
};
