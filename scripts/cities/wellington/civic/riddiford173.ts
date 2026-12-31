import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { type Elevation, head, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { awning, timber } from "./newtownFronts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { crown } from "./riddifordMiddle";
import { overhead } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 173 Riddiford Street, a timber shop beside the park: three round-headed
// windows under a heavy cornice, and a tall parapet with a step in its middle.
//
// The council's block is behind it. The front's off the photos from when it
// was let and sold (2024 and 2025), and its sizes off the council's aerial
// photos (2022).
//
// The shoe shop that was here had left by then, so the verandah's board is
// plain. Guessed: what's in the shop now. The mural on the park's side is
// left out.

const BOARDS = 0x747474;
const TRIM = 0x4e4e4e;
const PANEL = 0x7c7c7c;
const WHITE = 0xb8b8b8;

const LINE: Place[] = [
  [-14.17, -1.01],
  [-12.63, 6.28],
];

const LENGTH = 7.45;
const MIDDLE = LENGTH / 2;

const CORNICE = 7.55;
const EAVES: Span = [8.66, 9.16];
const BOARD: Span = [2.6, 3.5];
const REACH = 2.87;

const foot = (u: number) => -1.3 + u * 0.027;

const windows = [-1.88, 0, 1.88].map((off) => ({
  hole: { u: around(MIDDLE + off, 0.4), y: [4.7, 6.72], rise: 0.4 } as const,
}));

function upper(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  timber(wall, glass, [0, LENGTH], [3.2, CORNICE - 0.4], {
    windows,
    paint: BOARDS,
    frame: WHITE,
    trim: TRIM,
    wide: 0.18,
    seed: 173,
  });
  b.use(TRIM);

  // Keystones, and the string course the arches spring from.
  for (const { hole } of windows)
    wall.shape(
      [
        [hole.u[0] + 0.33, 6.68],
        [hole.u[1] - 0.33, 6.68],
        [hole.u[1] - 0.29, 7],
        [hole.u[0] + 0.29, 7],
      ],
      0.1
    );

  const edges = [0, ...windows.flatMap(({ hole }) => hole.u), LENGTH];

  for (let i = 0; i < edges.length; i += 2)
    wall.block(
      [edges[i] + (i ? 0.18 : 0), edges[i + 1] - (i < 6 ? 0.18 : 0)],
      [6.24, 6.34],
      0.06
    );

  for (const u of [0.1, LENGTH - 0.1]) {
    wall.block(around(u, 0.1), [3.2, 7.15], 0.05, 0, "upright");
    wall.block(around(u, 0.13), [6.98, 7.15], 0.09);
  }

  wall.moulding(
    [-0.3, LENGTH + 0.3],
    [
      [-0.28, CORNICE - 0.42],
      [0.08, CORNICE - 0.42],
      [0.12, CORNICE - 0.26],
      [0.34, CORNICE - 0.12],
      [0.4, CORNICE],
      [-0.28, CORNICE + 0.05],
    ]
  );
}

/** Seven boarded panels under a dark rail that steps up over the middle. */
function parapet(wall: Elevation) {
  const { b } = wall;
  const [low, high] = EAVES;
  const [l, r] = around(MIDDLE, 1.06);

  crown(
    wall,
    [
      [0, low],
      [l, low],
      [l, high],
      [r, high],
      [r, low],
      [LENGTH, low],
    ],
    CORNICE,
    [0, -0.64],
    { tone: PANEL, cap: TRIM }
  );
  b.use(TRIM);

  for (let i = 0; i <= 7; i++) {
    const u = Math.min(Math.max((LENGTH * i) / 7, 0.06), LENGTH - 0.06);
    const top = i === 3 || i === 4 ? high : low;
    wall.block(around(u, 0.045), [CORNICE, top - 0.05], 0.04, 0, "upright");
  }

  for (const [along, top] of [
    [[0, l], low],
    [[l, r], high],
    [[r, LENGTH], low],
  ] satisfies [Span, number][])
    wall.block(along, [top - 0.2, top - 0.05], 0.045, 0, "hung");
}

/** The verandah, and the round-topped board that stands on its edge. */
function verandah(wall: Elevation) {
  const { b } = wall;
  awning(wall, [-0.15, LENGTH + 0.15], {
    edge: BOARD,
    reach: REACH,
    board: WHITE,
    beam: 0x6a6a6a,
    deep: 0.12,
    props: [0.05, MIDDLE + 0.1, LENGTH - 0.05],
    prop: 0x7a7a7a,
    foot,
  });

  const out = REACH + 0.04;
  b.use(WHITE);
  wall.block(
    around(MIDDLE, 1.05),
    [BOARD[1], BOARD[1] + 0.32],
    out,
    out - 0.06
  );

  const disc = head({
    u: around(MIDDLE, 0.62),
    y: [BOARD[1] + 0.32, BOARD[1] + 0.94],
    rise: 0.62,
  });

  wall.shape(disc, out, out - 0.06);
  b.use(0x606060);
  wall.face(
    disc.map(([u, y]) => [u, y, out - 0.06] as const),
    [0, 0, -1]
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  upper(wall, glass);
  parapet(wall);
  returns(wall, BOARDS, [-1.9, EAVES[0]]);
  shopRow(
    wall,
    glass,
    [
      { u: [0.25, 2.2], across: 1, show: "nothing" },
      { u: [2.28, 2.82], across: 1, show: "nothing" },
      { u: [2.95, 3.85], door: true, across: 1 },
      { u: [3.95, 6.45], across: 2, show: "nothing" },
    ],
    {
      foot,
      top: 1.45,
      up: 3.2,
      tone: BOARDS,
      frame: 0x505050,
      riser: 0.32,
      glow: 0x3c,
      seed: 173,
    }
  );

  // The rail across the wide window, with frosted glass below it.
  b.use(0x6c6c6c);
  wall.block([4, 6.4], [0.02, 0.12], -0.08, -0.13);
  b.use(0x5a5a5a, 0x1c1c1c);
  patch(wall, [4, 6.4], [-0.78, 0.02], -0.115);
  verandah(wall);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford173: Civic = {
  id: "riddiford-173",
  name: "173 Riddiford Street",
  osm: 553203606,
  site: [1748994.3, 5424921.4, 23.3],
  // The council's verandah.
  gone: [{ outline: overhead(LINE), high: 4.4, dark: true }],
  create,
};
