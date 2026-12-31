import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boards } from "./chapelParts";
import { sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { crown, signboard } from "./riddifordMiddle";
import { lean, upstand } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, posts, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// The Office, a bar on Riddiford Street in the fork with Rintoul Street: a
// white timber front with two pairs of pointed windows, under a parapet that
// steps up to a low gable.
//
// The council's block is behind it, less the verandah on this side. The
// front's off Alixun's photos of April 2025 on Panoramax, and its sizes are
// from the council's aerial photos (2022).
//
// Guessed: the windows behind the verandah's boards, and the north end, which a
// pole hides. The back, on Rintoul Street, is as the council has it.

const BOARDS = 0xc0c0c0;
const TRIM = 0xcacaca;
const SHADOW = 0x969696;
const SIGN = 0x424242;

/** The front, a little out from the council's. */
const START: Place = [10.05, 3.38];
const END: Place = [8, -6];

const LEDGE = 7.2;
const EDGE = 2.1;

const ground = (u: number) => -0.72 + u * 0.01;

/** Two narrow pointed sashes under one flat hood. */
function pair(wall: Elevation, glass: PaneBuilder, u: number, seed: number) {
  const { b } = wall;

  const holes = [-0.45, 0.45].map((off): Opening => ({
    u: around(u + off, 0.29),
    y: [4.8, 6.5],
    rise: 0.5,
    pointed: true,
  }));

  for (const [i, hole] of holes.entries()) {
    const [l, r] = hole.u;
    const line = head(hole);
    const spring = line[0][1];
    sashes(wall, glass, hole, {
      v: -0.12,
      paint: TRIM,
      meet: 0.46,
      lit: seed > 30 ? 1 : 0,
      seed: seed + i * 5,
    });
    b.use(TRIM);
    wall.band(line, 0.09, 0.1);

    for (const at of [l - 0.05, r + 0.05])
      wall.block(around(at, 0.045), [4.78, spring], 0.07, 0, "upright");

    // The moulding over each turns out at its feet.
    b.use(SHADOW);
    wall.band(
      line.map(([x, y]): Span => {
        const middle = (l + r) / 2;

        return [middle + (x - middle) * 1.34, y + 0.1];
      }),
      0.05,
      0.16
    );

    for (const at of [l - 0.12, r + 0.12])
      wall.block(around(at, 0.07), [spring + 0.02, spring + 0.12], 0.17);
  }

  b.use(TRIM);
  wall.block([u - 1.05, u + 1.05], [4.62, 4.74], 0.16);
  wall.block([u - 0.98, u + 0.98], [4.74, 4.8], 0.1);
  // The hood, on a bracket at each end.
  wall.moulding(
    [u - 1.2, u + 1.2],
    [
      [0, 6.76],
      [0.06, 6.78],
      [0.12, 6.86],
      [0.34, 6.92],
      [0.36, 7],
      [0, 7.06],
    ]
  );

  for (const at of [u - 1.02, u + 1.02])
    wall.block(around(at, 0.05), [6.5, 6.84], 0.2, 0, "hung");

  return holes;
}

function top(wall: Elevation) {
  const { b, length } = wall;
  const middle = length / 2;

  const line: Span[] = [
    [0.42, 7.8],
    [middle - 2.4, 7.8],
    [middle - 2.4, 8.02],
    [middle - 0.12, 8.9],
    [middle + 0.12, 8.9],
    [middle + 2.4, 8.02],
    [middle + 2.4, 7.8],
    [length - 0.42, 7.8],
  ];

  crown(wall, line, LEDGE, [-0.02, -0.24], {
    tone: shade(BOARDS, 0.96),
    cap: TRIM,
  });
  b.use(SHADOW);

  // Battens over the joints in the gable's sheets.
  for (const off of [-1.75, -0.9, 0, 0.9, 1.75])
    patch(
      wall,
      around(middle + off, 0.03),
      [LEDGE, 8.84 - Math.max(Math.abs(off) - 0.12, 0) * 0.386],
      0.002
    );

  for (const u of [0.22, length - 0.22]) {
    b.use(BOARDS);
    upstand(wall, around(u, 0.22), [LEDGE, 8.24], 0.04, -0.34);
    b.use(TRIM);
    wall.block(around(u, 0.28), [8.24, 8.33], 0.11, -0.4);
  }

  // The ledge under it, with its gutter.
  b.use(TRIM);
  wall.moulding(
    [-0.05, length + 0.05],
    [
      [0, LEDGE - 0.28],
      [0.07, LEDGE - 0.26],
      [0.1, LEDGE - 0.14],
      [0.28, LEDGE - 0.08],
      [0.33, LEDGE + 0.04],
      [0, LEDGE + 0.08],
    ]
  );
}

/** The verandah, and the two boards along its edge. */
function verandah(wall: Elevation) {
  const { b, length } = wall;
  lean(wall, [0, length], {
    high: 4.24,
    low: 3.72,
    reach: EDGE,
    paint: 0x747474,
    gutter: 0xb0b0b0,
    beam: 0x565656,
    deep: 0.1,
  });

  const v = EDGE + 0.12;
  const [near, split] = [3.9, 6.75];
  const middle = (near + split) / 2;
  signboard(wall, [near, split], [2.96, 3.84], v + 0.04, SIGN);
  signboard(wall, [split, length - 0.05], [3.04, 3.66], v, SIGN);

  // The nearer board has a low white gable on it.
  b.use(TRIM);
  sheet(
    wall,
    [
      [near, 3.84],
      [split, 3.84],
      [middle, 4.16],
    ],
    v + 0.03
  );
  b.use(shade(TRIM, 1.1));
  wall.band(
    [
      [near, 3.84],
      [middle, 4.16],
      [split, 3.84],
    ],
    0.08,
    v + 0.08,
    v - 0.06
  );
  b.use(0x5c5c5c);
  wall.face(
    [
      [near, 3.84, v - 0.03],
      [split, 3.84, v - 0.03],
      [middle, 4.16, v - 0.03],
    ],
    [0, 0, -1]
  );

  b.use(0x585858);
  posts(wall, [0.12, 3.3, 6.4, length - 0.12], EDGE - 0.08, ground, 3.55);
  lamps(wall, [0.4, length - 0.4], 3.55, 1.1, 2.5);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, START, END);
  const { length } = wall;
  const pairs = [2.35, length - 2.35];

  const holes = pairs.flatMap((u, i) => pair(wall, glass, u, 21 + i * 11));
  b.use(BOARDS);
  wall.skin([0, length], [4.1, LEDGE], 0, holes, -0.17);
  boards(wall, [4.1, LEDGE - 0.28], () => [0.16, length - 0.16], {
    paint: shade(BOARDS, 0.74),
    every: 0.21,
    skip: [
      ...pairs.map((u): Opening => ({ u: around(u, 0.96), y: [4.6, 6.72] })),
      ...pairs.map((u): Opening => ({ u: around(u, 1.2), y: [6.7, 7.1] })),
    ],
  });
  returns(wall, BOARDS, [-1.1, LEDGE + 0.06]);
  b.use(TRIM);

  for (const u of [0.08, length - 0.08])
    wall.block(around(u, 0.08), [4.1, LEDGE - 0.26], 0.04, 0, "upright");
  // The downpipe between the pairs.
  wall.block(around(4.62, 0.05), [4.1, LEDGE - 0.2], 0.11, 0, "upright");

  // A round sign, square to the street.
  b.use(0x5c5c5c);
  wall.block(around(5.05, 0.02), around(5.75, 0.02), 0.5);

  const face = new Elevation(b, wall.place(5.11, 1.1), wall.place(5.11, 0.2));
  const back = new Elevation(b, wall.place(4.99, 0.2), wall.place(4.99, 1.1));

  for (const each of [face, back]) {
    b.use(0x6a6a6a);
    each.disc(0.45, 5.75, 0.42, 0, { sides: 16, back: -0.12 });
    b.use(0xb8b8b8, 0x5a5a5a);
    each.disc(0.45, 5.75, 0.36, 0.01, { sides: 16 });
  }

  top(wall);
  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 2.9], across: 2, show: "tables" },
      { u: [3.15, 4.15], door: true, across: 1, over: 1 },
      { u: [4.45, 6.6], across: 2, show: "tables" },
      { u: [6.9, 7.9], door: true, across: 1, over: 1 },
      { u: [8.15, length - 0.35], show: "tables" },
    ],
    {
      foot: ground,
      top: 2.5,
      up: 4.1,
      line: 2,
      tone: 0xa6a6a6,
      frame: 0x484848,
      riser: 0.75,
      glow: 0x74,
      seed: 143,
    }
  );
  // A long framed board over the windows.
  b.use(TRIM);
  wall.block([1.3, length - 0.3], [2.6, 3.42], 0.04);
  b.use(SIGN);
  patch(wall, [1.4, length - 0.4], [2.68, 3.34], 0.045);
  verandah(wall);

  return { solid: b.build(), glass: glass.build() };
}

export const theOfficeNewtown: Civic = {
  id: "the-office-newtown",
  name: "The Office, Riddiford Street",
  osm: 561923565,
  site: [1748925.8, 5425037.8, 20.9],
  // Its verandah on Riddiford Street.
  gone: [
    {
      outline: footway(
        [
          [9.95, 4.2],
          [7.7, -6.4],
        ],
        3.2
      ),
      high: 4.1,
    },
  ],
  create,
};
