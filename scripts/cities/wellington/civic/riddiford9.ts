import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { fronts, strut } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { footpath, lean, overhead } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, posts, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// A narrow brick shop of 1924 at 9 Riddiford Street, between two tall piers
// with caps that flare out, its date on a plaque between its two windows.
//
// The council's block is behind, with its roofs. The front's off Alixun's
// photos on Panoramax (April 2025), and its sizes are from those and the
// council's aerial photos (2022).
//
// Guessed: the shopfront, most of which is in the verandah's shade. The
// grocer's boards are left blank.

const BRICK = 0x868686;
const PIER = 0x6e6e6e;
const PINK = 0x929292;
const PALE = 0xa8a8a8;
const STONE = 0xb4b4b4;
const GREEN = 0x525252;
const YELLOW = 0xa4a4a4;

const LINE: Place[] = [
  [-14.9, -1.6],
  [-13.4, 5.3],
];

const TOP = 9.44;

const PIERS: Span[] = [
  [0, 1.06],
  [6.02, 7.06],
];

const WINDOWS = [1.86, 5.44].map((u): Opening => ({
  u: around(u, 0.46),
  y: [5.12, 6.8],
}));

/** Four bricks standing out in a diamond. */
function diamond(wall: Elevation, u: number, y: number, v: number) {
  for (const [du, dy] of [
    [0, 0.14],
    [0.14, 0],
    [0, -0.14],
    [-0.14, 0],
  ])
    wall.disc(u + du, y + dy, 0.085, v + 0.06, { sides: 4, back: v });
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const inner: Span = [PIERS[0][1], PIERS[1][0]];
  const middle = (inner[0] + inner[1]) / 2;

  b.use(BRICK);
  wall.skin(inner, [4.4, 6.8], 0, WINDOWS, -0.2);

  for (const [i, hole] of WINDOWS.entries()) {
    sashes(wall, glass, hole, {
      v: -0.13,
      paint: GREEN,
      small: [2, 2],
      frame: 0.08,
      seed: 91 + i,
    });

    // The bottom sash has its bars too.
    b.use(GREEN);
    patch(wall, around((hole.u[0] + hole.u[1]) / 2, 0.014), hole.y, -0.1);
  }

  b.use(PALE);
  wall.block(inner, [6.8, 7.24], 0.03, -0.2);
  b.use(PINK);
  wall.block(inner, [7.24, TOP - 0.1], 0, -0.3);
  b.use(STONE);
  wall.block(inner, [TOP - 0.1, TOP], 0.07, -0.36);

  // The frieze: a row of flutes between two ledges, and a boss in the middle.
  wall.block(inner, [7.24, 7.31], 0.1);
  wall.block(inner, [7.54, 7.62], 0.12);
  b.use(shade(PINK, 0.8));
  patch(wall, inner, [7.31, 7.54], 0.02);
  b.use(STONE);
  wall.row(inner, [7.33, 7.52], 0.05, 0.16, 0.085, 0.02);
  b.use(0x585858);
  wall.disc(middle, 7.43, 0.13, 0.14, { sides: 10, back: 0.02 });

  // The plaque.
  b.use(STONE);
  wall.block(around(middle, 0.47), [5.66, 6.18], 0.05);
  b.use(shade(STONE, 0.72));
  patch(wall, around(middle, 0.4), [5.73, 6.11], 0.056);
  b.use(0xc8c8c8);
  wall.letters("1924", [middle, 5.79, 0.062], 0.25, {
    depth: 0.02,
    weight: 0.2,
  });

  // The piers, brick to the top, each with a cap that flares.
  for (const u of PIERS) {
    const at = (u[0] + u[1]) / 2;
    b.use(PIER);
    wall.block(u, [4.4, 9.6], 0.16, -0.6);
    wall.face(
      [
        [u[0], 4.4, -0.6],
        [u[1], 4.4, -0.6],
        [u[1], 9.6, -0.6],
        [u[0], 9.6, -0.6],
      ],
      [0, 0, -1]
    );
    b.use(shade(PIER, 1.2));
    diamond(wall, at, 8.95, 0.16);
    diamond(wall, at, 5.66, 0.16);

    b.use(STONE);

    const cap = [
      [0, 9.56],
      [0.05, 9.64],
      [0.2, 9.8],
      [0.24, 9.84],
      [0.24, 9.94],
    ].map(([out, y]) => [
      wall.at([u[0] - out, y, -0.6 - out]),
      wall.at([u[1] + out, y, -0.6 - out]),
      wall.at([u[1] + out, y, 0.16 + out]),
      wall.at([u[0] - out, y, 0.16 + out]),
    ]);

    b.loft(cap);
  }

  // The ledge under the windows, on bricks set end on.
  b.use(STONE);
  wall.block([-0.02, 7.1], [4.94, 5.06], 0.26, 0);
  b.use(PALE);
  wall.block([-0.02, 7.1], [4.86, 4.94], 0.2, 0);
  b.use(BRICK);

  for (const u of [0.5, 1.86, 3.54, 5.44, 6.56])
    wall.block(around(u, 0.13), [4.66, 4.86], 0.17, 0, "hung");

  returns(wall, shade(PIER, 0.86), [-1, TOP - 0.1]);
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  shopRow(
    wall,
    glass,
    [
      { u: [0.45, 2.75], across: 2, over: 3, show: "tables" },
      { u: [2.95, 4.05], door: true, across: 2, over: 1 },
      { u: [4.6, 6.6], across: 2, over: 2 },
    ],
    {
      foot: footpath,
      top: 2.7,
      up: 4.4,
      line: 2.2,
      tone: 0x4e4e4e,
      frame: 0x9a9a9a,
      riser: 0.5,
      seed: 241,
    }
  );

  // The strip beside the door that the prices are painted on.
  b.use(YELLOW);
  wall.block([4.12, 4.52], [-0.4, 2.75], 0.07, 0, "upright");

  const ends: Span = [0.02, length - 0.02];
  lean(wall, ends, {
    high: 4.56,
    low: 3.64,
    reach: 2.75,
    paint: 0x7a7a7a,
    gutter: YELLOW,
    beam: 0x5a5a5a,
    deep: 0.12,
  });
  b.use(0x464646);
  wall.block([ends[0] + 0.32, ends[1] - 0.7], [2.98, 3.66], 2.9, 2.76);
  b.use(YELLOW);
  wall.block([ends[0], ends[0] + 0.32], [2.98, 3.68], 2.92, 2.76);
  wall.block([ends[1] - 0.7, ends[1]], [2.98, 3.68], 2.92, 2.76);

  // Its two ends, painted, and hung from the wall on thin stays.
  for (const [u, side] of [
    [ends[0] - 0.012, -1],
    [ends[1] + 0.012, 1],
  ])
    wall.face(
      [
        [u, 3, 0],
        [u, 3, 2.76],
        [u, 3.66, 2.76],
        [u, 4.6, 0],
      ],
      [side, 0, 0]
    );

  b.use(0x8a8a8a);

  for (const u of [1.2, 5.9]) strut(wall, [u, 5, 0.16], [u, 3.86, 2.3], 0.025);
  b.use(0x484848);
  posts(wall, [0.25, 2.6, 5, 6.85], 2.66, footpath, 3.55, 0.06);

  // The board hung across the footpath, blank.
  b.use(0x4a4a4a, 0x101010);
  wall.block([3.42, 3.5], [2.45, 2.95], 2.4, 0.5);
  wall.face(
    [
      [3.42, 2.45, 0.5],
      [3.5, 2.45, 0.5],
      [3.5, 2.95, 0.5],
      [3.42, 2.95, 0.5],
    ],
    [0, 0, -1]
  );
  lamps(wall, [0.4, length - 0.4], 3.1, 1.5, 2.2);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  front(wall, glass);
  street(wall, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford9: Civic = {
  id: "riddiford-9",
  name: "9 Riddiford Street",
  osm: 522783928,
  site: [1748862.3, 5425583.7, 17.4],
  gone: [{ outline: overhead(LINE), high: 4.7 }],
  create,
};
