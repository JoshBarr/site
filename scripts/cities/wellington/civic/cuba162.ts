import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { fronts, PROUD } from "./ghuzneeParts";
import { around, bar, ends, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 162 to 166 Cuba Street, built in the 1870s for a cordial maker: a long low
// timber front that's behind corrugated iron now, with three pairs of sashes
// cut in it, and three shops set back under it with no verandah.
//
// The council's block is behind it. The front is off Ewan Munro's photo of
// 2012, on Wikimedia Commons, with an estate agent's of 2018 and Tom
// Ackroyd's of March 2023 for the paint and the sign. The sizes are from the
// council's aerial photos (2022).
//
// Guessed: the shopfronts, which have changed since 2012. The shop at the
// north end has a plain board.

const LINE: Place[] = [
  [5.573, 12.993],
  [12.379, -2.236],
];

const PAINT = 0x949494;
const VALLEY = 0x747474;
const WHITE = 0xb8b8b8;
const DARK = 0x444444;

/** The iron: how far out from the block it is, its foot and its top. */
const OUT = 0.42;
const FOOT = 2.98;
const TOP = 7.98;

const PAIRS: Span[] = [
  [1.92, 2.68],
  [3.9, 4.66],
  [6.86, 7.62],
  [8.84, 9.6],
  [12.3, 13.06],
  [14.7, 15.46],
];

const WINDOWS = PAIRS.map((u): Opening => ({ u, y: [4.75, 6.62], rise: 0.13 }));

/** How far each window's flat white surround goes past its opening. */
const ROUND = 0.2;

const ground = (u: number) => -0.1 - u * 0.025;

/** Upright corrugated iron: its ridges, and the shade between them. */
function sheets(wall: Elevation) {
  const { b, length } = wall;
  b.use(PAINT);
  wall.skin(
    [0, length],
    [FOOT, TOP],
    0,
    WINDOWS.map(({ u: [l, r], y: [low, high] }) => ({
      u: [l - ROUND, r + ROUND],
      y: [low - 0.12, high + ROUND],
    })),
    -0.04
  );

  const every = 0.13;
  const many = Math.floor(length / every);
  b.use(VALLEY);

  for (let i = 0; i < many; i++) {
    const u = around((i + 0.5) * (length / many), 0.03);

    const cut = WINDOWS.find(
      (hole) => hole.u[0] - ROUND < u[1] && hole.u[1] + ROUND > u[0]
    );

    if (!cut) {
      patch(wall, u, [FOOT, TOP], 0.008);
      continue;
    }

    patch(wall, u, [FOOT, cut.y[0] - 0.12], 0.008);
    patch(wall, u, [cut.y[1] + ROUND, TOP], 0.008);
  }

  // Where one sheet laps the next, and the flashing along its top.
  b.use(0x808080);
  wall.block([0, length], [3.93, 3.97], 0.03, 0, "hung");
  b.use(WHITE);
  wall.block([-0.02, length + 0.02], [TOP - 0.13, TOP + 0.05], 0.06, -0.34);
}

function windows(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const hole of WINDOWS) {
    const [l, r] = hole.u;
    const [low, high] = hole.y;
    b.use(WHITE);
    wall.skin(
      [l - ROUND, r + ROUND],
      [low - 0.12, high + ROUND],
      0.03,
      [hole],
      -0.17
    );

    // The boards round it stand out, over its shallow arch as well.
    rim(wall, head(hole), 0.13, 0.05);
    wall.block(
      [l - ROUND - 0.03, r + ROUND + 0.03],
      [low - 0.2, low - 0.08],
      0.13
    );
    b.use(0x9a9a9a);

    for (const u of [l - ROUND, r + ROUND])
      bar(wall, around(u, 0.018), [low - 0.08, high + ROUND], 0.045);

    sashes(wall, glass, hole, {
      v: -0.13,
      paint: 0xb0b0b0,
      meet: 0.5,
      lit: 0.5,
      glow: 0x78,
      seed: l * 3 + 162,
    });
  }
}

/** The odd-shaped board of the middle shop, which hangs over the footpath. */
function spacesuit(wall: Elevation) {
  const { b } = wall;
  const u = 5.25;
  b.use(0x4a4a4a);
  wall.block(around(u, 0.03), [4.22, 4.28], 1.95, 0);
  wall.block(around(u, 0.03), [3.36, 3.42], 0.5, 0);

  const outline: Span[] = [
    [0.05, 3.72],
    [0.38, 3.3],
    [1.02, 3.2],
    [1.5, 3.42],
    [1.72, 3.86],
    [1.95, 4.26],
    [0.9, 4.18],
    [0.12, 4.24],
  ];

  for (const side of [-1, 1]) {
    const [near, far] = [
      wall.place(u + side * 0.05, 0.12),
      wall.place(u + side * 0.05, 2.2),
    ];

    const face =
      side < 0 ? new Elevation(b, near, far) : new Elevation(b, far, near);

    const across = (v: number) => (side < 0 ? v : face.length - v);
    b.use(DARK);
    sheet(
      face,
      outline.map(([v, y]) => [across(v), y]),
      0
    );
    b.use(0xb8b8b8, 0x101010);
    sheet(
      face,
      outline.map(([v, y]) => [
        across(1 + (v - 1) * 0.92),
        3.75 + (y - 3.75) * 0.86,
      ]),
      0.006
    );
  }

  b.use(DARK);
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];
    wall.face(
      [
        [u - 0.05, p[1], 0.12 + p[0]],
        [u + 0.05, p[1], 0.12 + p[0]],
        [u + 0.05, q[1], 0.12 + q[0]],
        [u - 0.05, q[1], 0.12 + q[0]],
      ],
      [0, (p[1] + q[1]) / 2 - 3.75, (p[0] + q[0]) / 2 - 1]
    );
  });
}

function shops(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  // They're behind the iron, under its soffit.
  const [back] = fronts(b, LINE);
  b.use(0x8a8a8a);
  wall.face(
    [
      [0, FOOT, 0],
      [length, FOOT, 0],
      [length, FOOT, PROUD - OUT],
      [0, FOOT, PROUD - OUT],
    ],
    [0, -1, 0]
  );
  b.use(WHITE);
  wall.block([0, length], [FOOT - 0.05, FOOT + 0.09], 0.13, 0);

  shopRow(
    back,
    glass,
    [
      { u: [0.35, 3.1], across: 2 },
      { u: [3.3, 4.3], door: true },
      { u: [5.05, 6.4], across: 1 },
      { u: [6.6, 7.7], door: true },
      { u: [7.9, 10.4], across: 2 },
      { u: [11.05, 13.2], across: 2 },
      { u: [13.4, 14.4], door: true },
      { u: [14.6, 16.35], across: 1 },
    ],
    {
      foot: ground,
      top: 2.2,
      up: FOOT,
      tone: 0x545454,
      frame: 0x3e3e3e,
      riser: 0.4,
      glow: 0x88,
      seed: 162,
    }
  );

  // A board over each shop, and the walls between them out to the iron.
  for (const [i, [l, r]] of (
    [
      [0.3, 4.6],
      [5, 10.5],
      [11, 16.4],
    ] satisfies Span[]
  ).entries()) {
    b.use([0xb0b0b0, 0x3e3e3e, 0x6c6c6c][i]);
    back.block([l, r], [2.3, 2.86], 0.07);
  }

  b.use(PAINT);

  for (const u of [
    [0, 0.2],
    [4.68, 4.92],
    [10.58, 10.92],
    [length - 0.2, length],
  ] satisfies Span[])
    wall.block(u, [ground(u[0]) - 0.5, FOOT], 0, PROUD - OUT, "upright");

  returns(back, PAINT, [-1, FOOT]);
  lamps(back, [0.6, length - 0.6], 2.28, 0.2, 2.6);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, OUT);
  sheets(wall);
  windows(wall, glass);
  shops(wall, glass);
  spacesuit(wall);
  b.use(PAINT);
  ends(wall, [0, wall.length], [FOOT, TOP], 0, -OUT);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba162: Civic = {
  id: "cuba-162",
  name: "162 to 166 Cuba Street",
  osm: 640473157,
  site: [1748614.3, 5427061.5, 12.4],
  create,
};
