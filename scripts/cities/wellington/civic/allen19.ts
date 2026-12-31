import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { sashed } from "./lowerCubaParts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { DOWN, leads, narrowLetters } from "./wakefieldParts";
import { hangingSign, ledge } from "./warehouseParts";

// The Exchange's long front at 19 to 23 Allen Street, of 1905: two produce
// merchants' stores as one, white with grey bands, their windows in moulded
// frames and pilasters of banded stone between them. Fry and Company's name
// and George Thomas and Company's still stand over the cornice. An arcade
// runs through it to Blair Street, where its back half is blair26.ts.
//
// The council's block has the walls and roof, all but the first metre or so at
// the left, which is open in the block and filled in here. The front was
// measured off an agent's photo taken square on (Colliers, December 2024), and
// the council's from the air (2022).
//
// Guessed: how far things stand out, and what's behind the glass. A bar at the
// left closed in September 2026, so its signs are blank, and so are the
// shops' other signs, but for the gallery Ora's, there in October 2025.

const WHITE = 0xc0c0c0;
const LEDGE = 0xc8c8c8;
const GREY = 0x888888;
const BAND = 0x7e7e7e;
const LEFT = 0x767676;
const RIGHT = 0x6c6c6c;
const FRAME = 0x505050;
const DARK = 0x464646;
const TIMBER = 0x7e7e7e;
const RED = 0x585858;

const GLASS = 0.08;
const FACE = 0.28;
const PIER = 0.44;

/** The left end stands clear of the block, up to the building next door. */
const SPAN: Span = [-1.36, 32.25];

/** Where the grey half of the street floor stops and the blue half begins. */
const JOIN = 19.62;

const UPPER: Span = [6.06, 8.46];

/** Windows upstairs, and the lights in each. */
const WINDOWS: readonly (readonly [span: Span, lights: number])[] = [
  [[0.12, 1.1], 1],
  [[3.28, 4.25], 1],
  [[5.45, 7.5], 3],
  [[8.7, 9.68], 1],
  [[11.88, 12.85], 1],
  [[14.12, 15.12], 1],
  [[15.42, 16.4], 1],
  [[17.58, 18.58], 1],
  [[20.77, 21.75], 1],
  [[22.95, 25.0], 3],
  [[26.12, 27.1], 1],
  [[29.32, 30.3], 1],
];

const PILASTERS: readonly Span[] = [
  [-1.34, -0.8],
  [1.68, 2.42],
  [10.05, 10.75],
  [19.55, 20.25],
  [27.82, 28.52],
  [31.45, 32.2],
];

const PIERS: readonly Span[] = [
  [-1.34, -0.78],
  [1.7, 2.3],
  [4.05, 4.52],
  [7.7, 8.2],
  [10.1, 10.7],
  [13.65, 14.22],
  [16.02, 16.6],
  [19.62, 20.25],
  [22.0, 22.58],
  [25.68, 26.18],
  [27.95, 28.55],
  [31.5, 32.15],
];

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const holes = WINDOWS.map(([u]): Opening => ({ u, y: UPPER }));

  b.use(WHITE);
  wall.skin(SPAN, [5.62, 9.0], FACE, holes, 0.02);
  b.use(GREY);
  patch(wall, SPAN, [4.4, 5.62], FACE + 0.03);
  bar(wall, SPAN, [5.58, 5.66], FACE + 0.06, FACE);

  for (const [i, hole] of holes.entries()) {
    const [l, r] = hole.u;
    const lights = WINDOWS[i][1];

    sashed(wall, glass, hole, {
      v: GLASS,
      paint: FRAME,
      meet: 0,
      frame: 0.08,
      lit: 0.4,
    });
    leads(wall, hole, {
      v: GLASS + 0.035,
      up: lights > 1 ? [0.27, 0.73] : [],
      across: [[7.86], [6.6]],
      wide: 0.06,
    });

    // Its frame: jambs with ears at the head, a key, and a sill on brackets.
    b.use(LEDGE);
    wall.surround(hole, 0.17, FACE + 0.06, FACE);

    for (const side of [-1, 1]) {
      const edge = side < 0 ? l : r;
      wall.block(
        around(edge + side * 0.26, 0.1),
        [6.25, 8.52],
        FACE + 0.03,
        FACE
      );
      wall.block(
        around(edge + side * 0.27, 0.13),
        [8.3, 8.68],
        FACE + 0.09,
        FACE
      );
      wall.block(
        around(edge + side * 0.27, 0.08),
        [6.02, 6.3],
        FACE + 0.1,
        FACE
      );
    }

    ledge(wall, [l - 0.42, r + 0.42], [8.62, 8.8], FACE + 0.16, FACE);
    wall.shape(
      [
        [(l + r) / 2 - 0.08, 8.46],
        [(l + r) / 2 + 0.08, 8.46],
        [(l + r) / 2 + 0.13, 8.88],
        [(l + r) / 2 - 0.13, 8.88],
      ],
      FACE + 0.2,
      FACE
    );
    ledge(wall, [l - 0.42, r + 0.42], [5.8, 6.0], FACE + 0.17, 0.1);
  }

  for (const [l, r] of PILASTERS) {
    b.use(BAND);
    wall.block([l, r], [4.72, 9.0], PIER - 0.05, FACE, "upright");
    b.use(GREY);

    for (let i = 0; i < 6; i++)
      wall.block(
        [l - 0.02, r + 0.02],
        [5.86 + i * 0.52, 6.14 + i * 0.52],
        PIER + 0.05,
        FACE
      );
    wall.block([l - 0.06, r + 0.06], [4.72, 5.5], PIER + 0.03, FACE);
  }
}

/** The cornices: one over the shops, one over the windows, and the parapet. */
function courses(wall: Elevation) {
  const { b } = wall;
  b.use(LEDGE);
  ledge(wall, SPAN, [8.96, 9.26], FACE + 0.36, 0.05);
  b.use(GREY);
  wall.block(SPAN, [9.2, 9.82], FACE + 0.05, -0.3);
  b.use(LEDGE);
  ledge(wall, SPAN, [9.76, 10.06], FACE + 0.3, 0.05);
  b.use(WHITE);
  wall.block(SPAN, [10.0, 10.36], FACE + 0.1, -0.3);
  b.use(LEDGE);
  wall.block([SPAN[0], SPAN[1] + 0.05], [10.32, 10.54], FACE + 0.17, -0.34);
  b.use(BAND);
  ledge(wall, SPAN, [4.42, 4.74], FACE + 0.42, 0.05);

  // The merchants' names, each letter as thick as it stands off the wall.
  b.use(0x969696);
  narrowLetters(wall, "FRY & CO. LTD", [6.75, 4.76, FACE + 0.12], {
    size: 0.33,
    squeeze: 1.12,
    weight: 0.24,
    depth: 0.12,
  });
  narrowLetters(wall, "GEORGE THOMAS & CO", [24.2, 4.76, FACE + 0.12], {
    size: 0.33,
    squeeze: 1.12,
    weight: 0.24,
    depth: 0.12,
  });
}

/** A pier of the street floor: a panelled head, bands, and a pedestal. */
function pier(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const [tone, light] = l < JOIN - 0.1 ? [LEFT, GREY] : [RIGHT, 0x7c7c7c];

  b.use(tone);
  wall.block([l + 0.04, r - 0.04], [DOWN, 4.45], PIER - 0.06, FACE, "upright");
  b.use(light);
  wall.block([l, r], [3.68, 4.38], PIER, FACE);
  wall.block([l - 0.05, r + 0.05], [3.54, 3.68], PIER + 0.05, FACE);
  wall.block([l - 0.05, r + 0.05], [4.3, 4.44], PIER + 0.07, FACE);
  b.use(tone);
  patch(wall, [l + 0.13, r - 0.13], [3.8, 4.22], PIER + 0.012);
  b.use(light);

  for (let i = 0; i < 7; i++)
    wall.block(
      [l, r],
      [0.32 + i * 0.45, 0.62 + i * 0.45],
      PIER,
      FACE,
      "upright"
    );
  wall.block([l - 0.05, r + 0.05], [DOWN, 0.16], PIER + 0.07, FACE);
}

interface Pane {
  hole: Opening;
  parts?: number;
  bars?: readonly number[];
  frame?: number;
}

function streetFloor(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const doorsLeft: Opening = { u: [-0.24, 1.6], y: [0.6, 3.22] };
  const doorRight: Opening = { u: [2.92, 4.0], y: [0.6, 3.22] };
  const stair: Opening = { u: [14.3, 15.95], y: [DOWN, 3.4] };

  const panes: Pane[] = [
    { hole: { u: [5.24, 6.42], y: [-1.0, 1.95] }, parts: 2 },
    { hole: { u: [6.55, 7.66], y: [0.12, 3.36] } },
    { hole: { u: [8.45, 10.0], y: [-1.05, 3.36] }, parts: 2, bars: [2.05] },
    {
      hole: { u: [10.84, 13.58], y: [-1.05, 3.36] },
      parts: 4,
      bars: [2.05, 0.1],
    },
    {
      hole: { u: [16.72, 19.5], y: [-1.05, 3.44] },
      parts: 4,
      bars: [2.05],
    },
    { hole: { u: [20.36, 21.9], y: [0.56, 3.36] } },
    { hole: { u: [22.7, 25.6], y: [-1.05, 3.36] }, parts: 4, bars: [2.05] },
    { hole: { u: [26.4, 27.8], y: [0.56, 3.36] } },
    { hole: { u: [28.8, 31.25], y: [0.56, 3.36] }, parts: 2 },
  ];

  const holes = [...panes.map(({ hole }) => hole), doorsLeft, doorRight, stair];

  const half = (side: number) =>
    holes.filter(({ u }) => (u[0] < JOIN ? -1 : 1) === side);

  b.use(LEFT);
  wall.skin([SPAN[0], JOIN], [DOWN, 4.5], FACE, half(-1), 0.02);
  b.use(RIGHT);
  wall.skin([JOIN, SPAN[1]], [DOWN, 4.5], FACE, half(1), 0.02);

  for (const [i, { hole, parts = 1, bars = [] }] of panes.entries()) {
    sashed(wall, glass, hole, {
      v: GLASS,
      paint: hole.u[0] < JOIN ? DARK : 0x5a5a5a,
      meet: 0,
      frame: 0.08,
      lit: 1,
      glow: i % 3 === 1 ? 0x90 : 0x76,
      seed: i + 5,
    });
    leads(wall, hole, {
      v: GLASS + 0.035,
      up: Array.from({ length: parts - 1 }, (_, k) => (k + 1) / parts),
      across: bars.map((y) => [y] as const),
      wide: 0.07,
    });
  }

  // Louvres over two of the shops.
  for (const u of [
    [16.7, 19.5],
    [20.36, 21.9],
  ] satisfies Span[]) {
    b.use(0x4c4c4c);
    patch(wall, u, [3.56, 4.32], FACE + 0.012);
    b.use(0x6c6c6c);

    for (let y = 3.6; y < 4.3; y += 0.14)
      patch(wall, u, [y, y + 0.05], FACE + 0.03);
  }

  // The terrace: folding timber doors behind a red rail.
  for (const [hole, leaves] of [
    [doorsLeft, 4],
    [doorRight, 2],
  ] satisfies [Opening, number][]) {
    sashed(wall, glass, hole, {
      v: GLASS,
      paint: TIMBER,
      meet: 0,
      frame: 0.1,
      lit: 1,
      glow: 0x7a,
    });
    leads(wall, hole, {
      v: GLASS + 0.035,
      up: Array.from({ length: leaves - 1 }, (_, k) => (k + 1) / leaves),
      across: [[1.2]],
      wide: 0.13,
    });
  }

  const front = 1.5;
  b.use(LEFT);
  wall.block([-1.32, 4.45], [DOWN, 0.6], front, FACE);
  b.use(GREY);
  wall.block([-1.35, 4.48], [0.5, 0.62], front + 0.05, FACE);
  b.use(RED);

  for (let i = 0; i <= 40; i++)
    patch(wall, around(-1.25 + i * 0.141, 0.014), [0.62, 1.6], front - 0.02);
  wall.block([-1.3, 4.42], [1.55, 1.62], front + 0.01, front - 0.05);
  wall.block([-1.3, 4.42], [0.72, 0.77], front, front - 0.04);

  for (const u of [-1.3, 4.38])
    wall.block([u, u + 0.05], [1.55, 1.62], front, FACE);

  // The stair up to the first floor between red doors, number 21.
  b.use(0x3e3e3e, 0x1a1a1a);
  patch(wall, stair.u, [DOWN, 3.4], 0.04);

  for (let i = 0; i < 11; i++) {
    b.use(0x787878, 0x2c2c2c);
    patch(wall, [15.1, 15.85], [0.1 + i * 0.27, 0.16 + i * 0.27], 0.05);
  }

  b.use(RED);
  wall.block([14.32, 15.08], [0.02, 3.36], 0.16, 0.02);
  wall.block([15.82, 15.94], [0.02, 3.36], 0.16, 0.02);

  for (let i = 0; i < 3; i++) {
    b.use(i % 2 ? 0x868686 : 0x767676);
    wall.block(stair.u, [DOWN, -0.72 + i * 0.34], PIER + 0.2 - i * 0.2, 0.02);
  }

  b.use(DARK);
  patch(wall, [14.26, 15.98], [3.52, 4.3], FACE + 0.012);
  b.use(0x969696);
  wall.letters("21", [15.12, 3.72, FACE + 0.012], 0.42, {
    flat: true,
    weight: 0.13,
  });

  // Names over the arcade and the gallery, and the others' boards, blank.
  b.use(0xb6b6b6, 0x2c2c2c);
  wall.letters("THE EXCHANGE", [18.1, 2.72, GLASS + 0.05], 0.27, {
    flat: true,
    weight: 0.17,
  });
  b.use(0x484848);
  patch(wall, [22.8, 25.5], [2.16, 3.28], GLASS + 0.05);
  b.use(DARK);
  wall.block([4.7, 6.45], [2.2, 2.62], FACE + 0.7, FACE);
  b.use(0x929292);
  patch(wall, [8.6, 9.9], [2.5, 3.05], GLASS + 0.05);

  hangingSign(wall, [4.3, 3.5], {
    from: PIER + 0.1,
    wide: 0.95,
    tall: 1.3,
    board: 0x9c9c9c,
  });

  for (const [u, board] of [
    [22.3, 0x565656],
    [25.92, 0xb8b8b8],
    [28.25, 0x565656],
  ])
    hangingSign(wall, [u, 2.5], {
      from: PIER + 0.12,
      wide: 0.6,
      tall: 1.75,
      board,
    });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, [1.69, -16.29], [-11.88, 12.97]);

  upstairs(wall, glass);
  courses(wall);
  streetFloor(wall, glass);

  for (const span of PIERS) pier(wall, span);

  // A lid over the gap the block leaves at the left end.
  b.use(0x7a7a7a);
  wall.face(
    [
      [SPAN[0], 9.7, 0],
      [0.05, 9.7, 0],
      [0.05, 9.7, -12],
      [SPAN[0], 9.7, -12],
    ],
    [0, 1, 0]
  );

  return { solid: b.build(), glass: glass.build() };
}

export const allen19: Civic = {
  id: "allen-19",
  name: "The Exchange, 19 to 23 Allen Street",
  osm: 293131764,
  site: [1749250.5, 5427164.2, 3.3],
  create,
};
