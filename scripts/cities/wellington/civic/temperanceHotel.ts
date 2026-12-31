import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { balustrade, scroll } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, bar, ends, lights, patch, rim, sheet } from "./officeFronts";
import { coursed, wire } from "./teAroParts";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";
import { frontage, ledge, part, windows } from "./warehouseParts";

// The temperance hotel of 1904 at 8 Cambridge Terrace, offices to let now: a
// cream plaster front of five windows by three floors, with a balcony of iron
// lace over the footpath, a glass screen on top of that, and stone balusters
// along the parapet.
//
// The council's block has the walls and the roofs behind, with a plain slab for
// the balcony, which is left out here. The front is off Bayleys' photo of it,
// square on, for the lease (2026): its widths are the photo's, fitted to the
// council's aerial (2022).
//
// Guessed: how far things stand out, the pattern of the lace, and what the
// little plaque by the door says, which is left blank.

const CREAM = 0xaeaeae;
const TRIM = 0xc4c4c4;
const LINE = 0x4e4e4e;
const LACE = 0x565656;
const DOOR = 0x4a4a4a;
const SASH = 0xc0c0c0;

const DOWN = -1.3;
const TOP = 13.82;

/** The middles of the five windows on each floor. */
const FIVE = [2.43, 4.88, 7.34, 9.69, 12.13];

/** Its own front, a little short of the block's at both ends. */
const FRONT: Span = [0.3, 14.14];

/** A window on the top floor: jambs, dark imposts, and a low arch over them. */
function topWindow(wall: Elevation, u: number) {
  const { b } = wall;
  const spring = 10.34;
  b.use(TRIM);

  for (const side of [-1, 1])
    wall.block(around(u + side * 0.56, 0.12), [8.26, spring], 0.17, 0.05);
  wall.block(around(u, 0.72), [8.1, 8.28], 0.24, 0.05);
  wall.block(around(u, 0.46), [10.44, 10.57], 0.13, 0.05);

  const line = Array.from({ length: 7 }, (_, i): Span => {
    const s = i / 3 - 1;

    return [u + s * 0.66, 10.53 + 0.26 * (1 - s * s)];
  });

  wall.band(line, 0.13, 0.24, 0.05);
  wall.shape(
    [
      [u - 0.09, 10.55],
      [u + 0.09, 10.55],
      [u + 0.13, 11.02],
      [u - 0.13, 11.02],
    ],
    0.3,
    0.05
  );
  b.use(LINE);

  for (const side of [-1, 1])
    wall.block(around(u + side * 0.57, 0.17), [spring, 10.5], 0.23, 0.05);
}

/** One on the balcony, with a gable or a low arch for its head. */
function hood(wall: Elevation, u: number, round: boolean) {
  const { b } = wall;
  const [foot, half] = [7.3, 0.95];
  const rise = round ? 0.44 : 0.5;
  b.use(TRIM);

  for (const side of [-1, 1]) {
    wall.block(
      around(u + side * 0.58, 0.13),
      [round ? 3.6 : 4.76, 6.7],
      0.17,
      0.05
    );
    scroll(wall, u + side * 0.58, [6.57, 7.19], 0.11, 0.24, 0.05);
  }

  if (!round) wall.block(around(u, 0.74), [4.6, 4.78], 0.24, 0.05);

  wall.block(around(u, 0.72), [6.84, 7.17], 0.13, 0.05);
  bar(wall, around(u, half - 0.05), [7.17, foot], 0.36, 0.05);

  const line: Span[] = round
    ? Array.from({ length: 9 }, (_, i): Span => {
        const s = i / 4 - 1;

        return [u + s * half, foot + rise * (1 - s * s)];
      })
    : [
        [u - half, foot],
        [u, foot + rise],
        [u + half, foot],
      ];

  b.use(CREAM);
  sheet(wall, line, 0.2);
  b.use(LINE);
  wall.band(line, 0.11, 0.42, 0.05);
}

/** The parapet and its cornice, which has a bracket every half metre. */
function crown(wall: Elevation) {
  const { b } = wall;
  const [l, r] = FRONT;
  b.use(LINE);
  ledge(wall, FRONT, [11.12, 11.32], 0.18, 0.07);

  b.use(TRIM);
  // Out past the slab the council's block has for it.
  wall.moulding(
    [l - 0.7, r + 0.45],
    [
      [0.07, 11.52],
      [0.17, 11.56],
      [0.2, 11.8],
      [0.5, 11.84],
      [0.54, 12.04],
      [0.66, 12.28],
      [0.07, 12.4],
    ]
  );
  wall.row([l + 0.15, r - 0.15], [11.62, 11.84], 0.42, 0.46, 0.17, 0.17);
  b.use(CREAM);

  const posts: Span[] = [
    [l, l + 0.6],
    [5.32, 9.28],
    [r - 0.6, r],
  ];

  for (const [i, span] of posts.entries()) {
    const high = i === 1 ? TOP : TOP - 0.05;
    b.use(CREAM);
    wall.block(span, [12.3, high - 0.16], 0.14, -0.22);
    b.use(LINE);
    wall.block(
      [span[0] - 0.05, span[1] + 0.05],
      [high - 0.16, high],
      0.2,
      -0.27
    );
  }

  for (const span of [
    [posts[0][1], posts[1][0]],
    [posts[1][1], posts[2][0]],
  ] satisfies Span[]) {
    balustrade(wall, span, [12.42, 13.5], 0.08, {
      tone: TRIM,
      back: -0.16,
      every: 0.3,
      behind: 0x868686,
    });
    b.use(LINE);
    wall.block(span, [13.5, 13.63], 0.13, -0.2);
  }
}

/** The street floor: two bays of paired sashes, and doors between them. */
function foot(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const [l, r] of [
    [1.72, 4.72],
    [9.75, 12.78],
  ]) {
    const pair = lights([l + 0.2, r - 0.2], 2, 0.24).map((u): Opening => ({
      u,
      y: [0.3, 3.1],
    }));

    b.use(CREAM);
    wall.block([l - 0.2, r + 0.12], [DOWN, -0.1], 0.3);
    b.use(TRIM);
    wall.block([l - 0.24, r + 0.16], [-0.1, 0.08], 0.38);
    wall.skin([l, r], [0.08, 3.38], 0.24, pair, 0.05);
    ends(wall, [l, r], [0.08, 3.38], 0.24);
    windows(wall, glass, pair, {
      v: 0.12,
      paint: SASH,
      meet: 0.5,
      lit: 0.8,
      frame: 0.05,
    });
    wall.block([l - 0.08, r + 0.08], [3.27, 3.4], 0.34);
  }

  // The doors: panes at their sides, and a board where the fanlight was.
  const [l, r] = [5.92, 8.72];
  b.use(TRIM);

  for (const u of [l + 0.13, r - 0.13])
    wall.block(around(u, 0.13), [DOWN, 3.3], 0.26, 0, "upright");
  wall.block([l, r], [3.08, 3.34], 0.3);
  wall.block([l + 0.26, r - 0.26], [1.8, 1.99], 0.32);

  for (const u of [6.52, 8.14])
    wall.block(around(u, 0.09), [-0.62, 1.8], 0.24, 0, "upright");
  b.use(0x747474);
  patch(wall, [l + 0.26, r - 0.26], [1.99, 3.08], 0.12);
  b.use(DOOR);
  patch(wall, [l + 0.26, r - 0.26], [-0.62, 1.8], 0.06);

  const slits: Opening[] = [6.32, 8.33].map((u) => ({
    u: around(u, 0.1),
    y: [-0.5, 1.72],
  }));

  const leaves: Opening[] = lights([6.68, 7.98], 2, 0.22).map((u) => ({
    u,
    y: [0.15, 1.56],
  }));

  windows(wall, glass, [...slits, ...leaves], {
    v: 0.12,
    paint: DOOR,
    meet: 0,
    lit: 1,
    frame: 0.03,
  });
  b.use(0x8a8a8a);

  for (const [i, wide] of [2.1, 1.75].entries())
    wall.block(around(7.32, wide), [DOWN, -0.8 + i * 0.17], 0.95 - i * 0.35);
  b.use(DOOR);
  wall.block(around(12.35, 0.27), [-0.62, -0.24], 0.32, 0.29);

  // Blocks of plaster cut like stone up both ends.
  b.use(CREAM);

  for (const u of [FRONT[0] + 0.33, FRONT[1] - 0.33])
    wall.block(around(u, 0.33), [DOWN, 3.38], 0.16);

  for (const u of [FRONT[0] + 0.33, FRONT[1] - 0.33])
    coursed(wall, around(u, 0.33), [-0.8, 3.38], 0.16, {
      paint: 0x949494,
      every: 0.42,
      half: 0.02,
    });
}

/** A panel of iron lace between two posts, open to what's behind it. */
function lace(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  const { b } = wall;
  b.use(LACE);

  for (const u of [l, r])
    wall.block(around(u, 0.045), [low, high], 0.045, -0.045, "upright");

  const three = lights([l + 0.06, r - 0.06], 3, 0.1);
  const y = (low + high) / 2;
  const tall = (high - low) / 2;

  for (const [p, q] of three) {
    const u = (p + q) / 2;
    const half = (q - p) / 2;

    for (const s of [p, q]) patch(wall, around(s, 0.018), [low, high], 0.004);

    for (const [wide, up] of [
      [half, tall * 0.94],
      [half * 0.55, tall * 0.5],
    ])
      rim(
        wall,
        [
          [u, y - up],
          [u - wide, y],
          [u, y + up],
          [u + wide, y],
          [u, y - up],
        ],
        -0.045,
        0.003
      );

    for (const side of [-1, 1])
      for (const up of [-1, 1])
        wall.disc(u + side * half * 0.68, y + up * tall * 0.68, 0.075, 0.002, {
          sides: 5,
        });
    wall.disc(u, y, 0.07, 0.006, { sides: 6 });
  }
}

/** The balcony over the footpath, on posts at the kerb. */
function balcony(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const span: Span = [0.12, 14.72];
  const [l, r] = span;
  const out = 3.25;
  const floor = 3.62;
  b.use(0x7a7a7a);

  const flat = (y: number, up: 1 | -1) =>
    wall.face(
      [
        [l, y, 0],
        [r, y, 0],
        [r, y, out],
        [l, y, out],
      ],
      [0, up, 0]
    );

  flat(floor, 1);
  b.use(0xa6a6a6);
  flat(3.42, -1);

  const front = part(wall, span, out);

  // Its ends, each as a front of its own, left to right from outside.
  const [left, right] = [
    frontage(b, wall.place(l, 0), way(wall, 1), out),
    frontage(b, wall.place(r, out), way(wall, -1), out),
  ];

  for (const side of [front, left, right]) {
    const wide = side.length;
    const panels = side === front ? 8 : 2;
    b.use(0x5e5e5e);
    side.block([-0.06, wide + 0.06], [3.04, 3.68], 0.05, -0.05);
    b.use(LACE);
    side.block([-0.06, wide + 0.06], [4.62, 4.71], 0.06, -0.06);
    side.block([0, wide], [3.72, 3.77], 0.03, -0.03);

    for (let i = 0; i < panels; i++)
      lace(
        side,
        [(wide * i) / panels, (wide * (i + 1)) / panels],
        [3.72, 4.62]
      );

    const stations = straight(side.place(0, 0), side.place(wide, 0), panels);

    for (let i = 1; i < stations.length; i++)
      glass.bay(stations[i - 1], stations[i], {
        bay: i,
        off: 0,
        foot: [4.73, 4.73],
        head: [5.62, 5.62],
        lookAt: { tone: 0.62, day: 0.42, night: 0.2, mesh: 0 },
      });
  }

  b.use(LACE);

  for (const u of [3.28, 5.98, 8.77, 11.55])
    wire(b, wall.at([u, DOWN, out - 0.1]), wall.at([u, 3.1, out - 0.1]), 0.055);
  b.use(0xb4b4b4);

  for (const u of [0.4, 14.45])
    wire(
      b,
      wall.at([u, DOWN, out - 0.12]),
      wall.at([u, 3.1, out - 0.12]),
      0.06
    );

  // Joists under it, and a lamp over the door.
  b.use(0x8e8e8e);

  for (const u of [1.6, 3.28, 5.98, 8.77, 11.55, 13.1])
    wall.block(around(u, 0.05), [3.3, 3.42], out - 0.05, 0.05);
  b.use(0x808080, 0xffffff);
  wall.block(around(7.32, 0.12), [3.3, 3.4], 1.2, 0.95);
}

/** Which way is out from a wall, or back to it. */
function way(wall: Elevation, sign: 1 | -1): readonly [number, number] {
  const [p, q] = [wall.place(0, 0), wall.place(0, 1)];

  return [(q[0] - p[0]) * sign, (q[1] - p[1]) * sign];
}

export const temperanceHotel: Civic = {
  id: "temperance-hotel",
  name: "Temperance Hotel",
  osm: 919975846,
  site: [1749352.4, 5427140.4, 2.8],
  gone: [
    {
      outline: [
        [15.75, -1.9],
        [19.4, -0.3],
        [13.3, 13.6],
        [9.75, 12.1],
      ],
      high: 4.8,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = frontage(b, [9.77, 11.52], [0.4081, -0.9129], 14.46);

    const upper = FIVE.map((u): Opening => ({
      u: around(u, 0.45),
      y: [8.32, 10.44],
    }));

    const lower = FIVE.map((u, i): Opening => ({
      u: around(u, 0.45),
      y: [i === 2 ? 3.6 : 4.82, 6.84],
    }));

    b.use(CREAM);
    wall.skin(FRONT, [DOWN, 11.6], 0.07, [...upper, ...lower], 0.02);
    ends(wall, FRONT, [DOWN, 11.6], 0.07);
    windows(wall, glass, [...upper, ...lower], {
      v: 0.085,
      paint: SASH,
      meet: 0.5,
      lit: 0.5,
      frame: 0.05,
    });

    for (const [i, u] of FIVE.entries()) {
      topWindow(wall, u);
      hood(wall, u, i === 2);
    }

    crown(wall);
    foot(wall, glass);
    balcony(wall, glass);

    // The plain strip beside it, back from the front.
    b.use(0xa4a4a4);
    patch(wall, [FRONT[1], wall.length], [DOWN, 11.6], 0.05);
    b.use(DOOR);
    patch(wall, [14.18, 14.42], [DOWN, 1.3], 0.06);

    return { solid: b.build(), glass: glass.build() };
  },
};
