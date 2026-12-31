import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boards } from "./chapelParts";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import { shopFronts, without } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { cheek, iron } from "./shopParts";
import { lamps, posts, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";
import { ledge } from "./warehouseParts";

// Viva Mexico, a restaurant at 161 Riddiford Street in Newtown, on the corner of
// Wilson Street: a timber shop of cream boards with a bracketed cornice, and an
// iron verandah round the corner with a deep yellow board along its edge.
//
// The council's block is behind it, less its verandah. The front's off Alixun's
// photos of April 2025 on Panoramax and the council's aerial photos (2022).
//
// Guessed: the windows on Wilson Street and the shop's front, behind trees and
// tables in every photo. The painting on the side wall is left out.

const CREAM = 0xb4b4b4;
const WHITE = 0xc6c6c6;
const YELLOW = 0xa0a0a0;
const GREY = 0x888888;
const RED = 0x5c5c5c;

const OUT = 9.96;
const LONG: Span = [-4.76, 2.12];
const MIDDLE = -1.3;
/** Where the verandah's iron meets the wall, and its edge. */

const [HIGH, LOW] = [5.22, 4];
const FASCIA: Span = [3.14, 4.02];
/** The verandah's corners, along and out from the front: it's cut across. */

const FIRST: Span = [1.98, 2.1];
const SECOND: Span = [4.14, -0.04];
/** How far it goes along Wilson Street, and the two-storeyed part. */

const ALONG = 5.8;
const DEEP = 12.1;

const ground = () => 0.14;

/** A tall sash with a hood over it on two brackets, and a sill. */
function window(
  wall: Elevation,
  glass: PaneBuilder,
  u: number,
  v: number,
  seed: number
) {
  const { b } = wall;
  const hole: Opening = { u: around(u, 0.4), y: [5.7, 7.36] };
  sashes(wall, glass, hole, { v, paint: WHITE, glow: 0x74, lit: 1, seed });
  b.use(WHITE);
  wall.surround(hole, 0.16, 0.06);
  b.use(GREY);
  ledge(wall, around(u, 0.7), [7.56, 7.82], 0.26);

  for (const way of [-1, 1])
    wall.block(around(u + way * 0.48, 0.05), [7.3, 7.58], 0.14);
  wall.block(around(u, 0.64), [5.56, 5.7], 0.14, Math.min(v, 0));

  return hole;
}

function upstairs(wall: Elevation, side: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const holes = [-2.85, 0.24].map((u, i) => window(wall, glass, u, -0.16, i));
  b.use(CREAM);
  wall.skin(LONG, [3, 8.5], 0, holes, -0.2);

  const skip = (some: readonly Opening[]) =>
    some.map(({ u, y }) => ({
      u: [u[0] - 0.2, u[1] + 0.2] as const,
      y: [y[0] - 0.14, y[1] + 0.46] as const,
    }));

  const lines = { paint: shade(CREAM, 0.74), every: 0.27 };
  boards(wall, [5.2, 7.9], () => LONG, { ...lines, skip: skip(holes) });

  // Round on Wilson Street, straight on the block's own wall.
  b.use(CREAM);
  side.skin([0, DEEP], [3, 7.62], 0, []);

  const [left, right] = [3.2, 8.4].map((u, i) =>
    window(side, glass, u, 0.07, i + 4)
  );

  boards(side, [5.2, 7.5], () => [0, DEEP], {
    ...lines,
    skip: skip([left, right]),
  });
  b.use(GREY);
  side.block([0.3, DEEP + 0.1], [7.6, 7.76], 0.22);

  b.use(WHITE);

  for (const u of [LONG[0] + 0.13, LONG[1] - 0.13])
    wall.block(around(u, 0.13), [5, 7.9], 0.04);
  side.block([0, 0.24], [5, 7.6], 0.04);

  // The cornice on its brackets, over a plain frieze.
  b.use(GREY);
  patch(wall, LONG, [7.9, 8.16], 0.02);
  ledge(wall, LONG, [7.84, 7.94], 0.08);
  wall.moulding(
    [LONG[0] - 0.05, LONG[1] + 0.12],
    [
      [0, 8.14],
      [0.3, 8.18],
      [0.34, 8.32],
      [0.42, 8.36],
      [0.42, 8.44],
      [0, 8.56],
    ]
  );
  b.use(0x505050);

  for (let i = 0; i < 5; i++)
    wall.block(
      around(LONG[0] + 0.2 + ((LONG[1] - LONG[0] - 0.4) * i) / 4, 0.07),
      [7.94, 8.16],
      0.24
    );

  crown(
    wall,
    [
      [LONG[0], 8.8],
      [MIDDLE - 1.05, 8.8],
      [MIDDLE - 1.05, 9.12],
      [MIDDLE, 9.38],
      [MIDDLE + 1.05, 9.12],
      [MIDDLE + 1.05, 8.8],
      [LONG[1], 8.8],
    ],
    8.46,
    [0, -0.66],
    { tone: CREAM, cap: WHITE, lip: 0.04 }
  );
}

/** The slope over the corner, between the verandah's two straight sides. */
function hip(wall: Elevation) {
  const { b } = wall;
  const top = [LONG[1], HIGH, 0] as const;
  const [p, q] = [FIRST, SECOND].map(([u, v]) => [u, LOW, v] as const);
  const way = [1, 1.2, 1] as const;
  b.use(0x9a9a9a);
  wall.face([p, q, top], way);

  // What's left over at the end of the front's own iron.
  wall.face([[FIRST[0], HIGH, 0], p, top], [0, 1, 0.6]);
  b.use(shade(0x9a9a9a, 0.86));
  const n = 13;

  for (let i = 1; i < n; i++) {
    const t = i / n;
    const share = 1 - Math.abs(t * 2 - 1);

    const at = (along: number, up: number) =>
      [
        p[0] + (q[0] - p[0]) * along + (top[0] - (p[0] + q[0]) / 2) * up,
        LOW + (HIGH - LOW) * up + 0.014,
        p[2] + (q[2] - p[2]) * along + (0 - (p[2] + q[2]) / 2) * up,
      ] as const;

    wall.face(
      [
        at(t - 0.014, 0),
        at(t + 0.014, 0),
        at(t + 0.014, share),
        at(t - 0.014, share),
      ],
      way
    );
  }
}

function verandah(wall: Elevation, side: Elevation) {
  const { b } = wall;
  const paint = { paint: 0x9a9a9a, rib: 0x868686, under: 0x606060, every: 0.2 };

  const slope = (reach: number): Span[] => [
    [0, HIGH],
    [reach, LOW],
  ];

  const ledges = [FIRST[1], SECOND[0] - LONG[1]];
  iron(wall, [LONG[0], FIRST[0]], slope(ledges[0]), paint);
  iron(side, [-SECOND[1], ALONG], slope(ledges[1]), paint);
  hip(wall);
  b.use(YELLOW);
  cheek(wall, LONG[0], slope(ledges[0]), FASCIA[0], -1);
  cheek(side, ALONG, slope(ledges[1]), FASCIA[0], 1);

  // The deep yellow board round it, in three straight runs.
  const [first, second] = [FIRST, SECOND].map(([u, v]) => wall.place(u, v));

  const runs = [
    new Elevation(b, wall.place(LONG[0], FIRST[1]), first),
    new Elevation(b, first, second),
    new Elevation(b, second, side.place(ALONG, ledges[1])),
  ];

  for (const run of runs)
    signboard(run, [-0.02, run.length + 0.02], FASCIA, 0.05, YELLOW, 0.05);
  b.use(0x606060);

  for (const points of [
    [[LONG[0], 0], [LONG[1], 0], FIRST, [LONG[0], FIRST[1]]],
    [[LONG[1], 0], SECOND, FIRST],
    [[LONG[1], 0], [LONG[1], -ALONG], [SECOND[0], -ALONG], SECOND],
  ] satisfies (readonly Span[])[])
    wall.face(
      points.map(([u, v]) => [u, FASCIA[0] + 0.06, v] as const),
      [0, -1, 0]
    );

  // The sign over the corner: a round head on the board, and a ribbon.
  const [, corner] = runs;
  const middle = corner.length / 2;

  const round = (wide: number, tall: number, y: number) =>
    Array.from({ length: 13 }, (_, i): Span => {
      const angle = (Math.PI * i) / 12;

      return [middle + Math.cos(angle) * wide, y + Math.sin(angle) * tall];
    });

  b.use(YELLOW);
  corner.shape(round(0.62, 0.42, FASCIA[1] - 0.02), 0.06, 0);
  corner.face(
    round(0.62, 0.42, FASCIA[1] - 0.02).map(([u, y]) => [u, y, 0] as const),
    [0, 0, -1]
  );
  b.use(RED);
  corner.block(around(middle, 0.66), [3.3, 3.52], 0.08, 0.05);

  // And a long dark one under it.
  signboard(corner, around(middle, 1.35), [2.72, 3.1], -0.06, 0x424242);

  b.use(0x8c8c8c);
  posts(
    wall,
    [LONG[0] + 0.1, -1.4, FIRST[0] - 0.1],
    FIRST[1] - 0.1,
    ground,
    3.2
  );
  b.use(RED);
  posts(wall, [SECOND[0] - 0.08], SECOND[1] - 0.1, ground, 3.2);
  posts(side, [ALONG - 0.1], ledges[1] - 0.08, ground, 3.2);
  lamps(wall, LONG, 3.2, 1.1, 2.3);
  lamps(side, [0.2, ALONG], 3.2, 0.9, 2.6);
}

/** Wilson Street's side: painted boards, notices in frames and a side door. */
function sideStreet(side: Elevation, glass: PaneBuilder) {
  const { b } = side;
  const end = 20.02;
  b.use(YELLOW);
  side.skin([0, DEEP], [-0.4, 3], 0, []);
  b.use(shade(CREAM, 0.94));
  side.skin([DEEP, end], [-0.4, 4.36], 0, []);
  boards(side, [0.2, 4.3], () => [DEEP, end], {
    paint: shade(CREAM, 0.72),
    every: 0.27,
  });

  for (const u of [2.1, 6.9]) {
    const hole: Opening = { u: around(u, 0.95), y: [1.1, 2.5] };
    sashes(side, glass, hole, {
      v: 0.07,
      paint: 0x565656,
      meet: 0.72,
      across: 2,
      lit: 1,
      glow: 0x80,
      seed: 30 + u,
    });
    b.use(0x565656);
    side.surround(hole, 0.07, 0.11);
    side.block(around(u, 1.08), [1, 1.1], 0.14);
  }

  for (const [u, tone] of [
    [4.4, RED],
    [10.4, 0x6c6c6c],
    [16.4, 0x6c6c6c],
  ]) {
    b.use(shade(WHITE, 0.8));
    side.surround({ u: around(u, 0.45), y: [0.2, 2.3] }, 0.09, 0.06);
    b.use(tone);
    patch(side, around(u, 0.45), [0.2, 2.3], 0.03);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front, right } = shopFronts(b, "east", LONG, OUT);

  shopRow(
    front,
    glass,
    [
      { u: [-4.4, -2.3], across: 2, over: 2, show: "tables" },
      { u: [-2, -0.9], door: true, across: 2, over: 1 },
      { u: [-0.6, 1.7], across: 2, over: 2, show: "tables" },
    ],
    {
      foot: ground,
      top: 2.75,
      up: 3,
      line: 2.15,
      tone: YELLOW,
      frame: RED,
      riser: 0.7,
      glow: 0x84,
      seed: 161,
      along: LONG,
    }
  );
  upstairs(front, right, glass);
  returns(front, CREAM, [-0.4, 8.5], LONG);
  sideStreet(right, glass);
  verandah(front, right);

  return { solid: b.build(), glass: glass.build() };
}

export const vivaMexico: Civic = {
  id: "viva-mexico",
  name: "Viva Mexico, 161 Riddiford Street",
  osm: 553203128,
  site: [1748977.7, 5424981.8, 21.2],
  // Its verandah, along the front and round the corner.
  gone: [
    { outline: without("east", [-5, 1.95], [10, 12]), high: 3.8 },
    { outline: without("east", [2.4, 4.2], [4.1, 12]), high: 3.8 },
    { outline: without("east", [-5, 4.2], [10, 12]), high: 3.8 },
  ],
  create,
};
