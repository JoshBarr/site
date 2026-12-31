import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import {
  flat,
  type Grid,
  lid,
  skylight,
  stand,
  walls,
  WHITE,
} from "./collegeRow";
import type { Elevation, Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The art block at Wellington College: one long timber building up the bank
// behind the library, with a verandah along its north side and round its ends.
//
// The boards, the verandah's posts and rails, its skirting and the steps at
// the north-east corner are off So technical restrictions' photo on Wikimedia
// Commons (2025). The plan, the roof, the posts' places and which bays are
// closed in were measured off the council's aerial photos and its 3D model
// (2022), and checked against its aerial photo of 2025.
//
// Guessed: the windows and doors under the verandah past the first few, and
// all of the south side, which is behind trees. The pictures on the walls and
// in the closed bays are left out, as plain panels.

const SITE = [1749195.1, 5425921.2, 37.6] as const;

const BOARDS = 0xa2a2a2;
const LINE = 0x848484;
const RAIL = 0x5e5e5e;
const BLANK = 0x6e6e6e;
const TIMBER = 0x7c7c7c;
const GUTTER = 0x505050;
const CLOTH = 0x949494;

const DOWN = -1.6;
const FLOOR = 0.72;

/** The rooms: along them from the west, and across from the north. */
const [WEST, EAST] = [-17.1, 17.4];
const [NORTH, SOUTH] = [-2.7, 3.75];

/** The roof's edges, where its slope eases, and its ridge. */
const [OUT, BACK] = [-4.65, 4.3];
const BREAK = -3;
const RIDGE = 0.5;
const ENDS: Span = [-19.75, 19.65];

const POST = -4.45;
const POSTS = Array.from({ length: 17 }, (_, i) => 18.95 - i * 2.38);

function roof(b: ModelBuilder, grid: Grid) {
  const up = (v: number) =>
    v < BREAK
      ? 3.05 + (v - OUT) * 0.345
      : v < RIDGE
        ? 3.62 + (v - BREAK) * 0.227
        : 4.41 - (v - RIDGE) * 0.242;

  const lines = [OUT, BREAK, RIDGE, BACK];

  for (let i = 1; i < lines.length; i++) {
    const [near, far] = [lines[i - 1], lines[i]];

    lid(
      b,
      grid,
      [
        [WEST - 0.25, near, up(near)],
        [EAST + 0.25, near, up(near)],
        [EAST + 0.25, far, up(far)],
        [WEST - 0.25, far, up(far)],
      ],
      0.14,
      { edge: i === 1 ? GUTTER : WHITE },
      [[2], [0, 2], [0]][i - 1]
    );
  }

  // Lower ones run round the two ends.
  for (const [wall, end] of [
    [WEST - 0.2, ENDS[0]],
    [EAST + 0.2, ENDS[1]],
  ] as const)
    lid(
      b,
      grid,
      [
        [wall, OUT, 3.08],
        [end, OUT, 3.05],
        [end, BACK, 3.08],
        [wall, BACK, 3.5],
        [wall, BREAK, 3.55],
      ],
      0.14,
      { edge: GUTTER }
    );

  // Clear sheets let some light in over the verandah.
  for (const [from, to] of [
    [-15.5, -8.1],
    [-3.5, -0.6],
    [4.1, 11.6],
  ] as const) {
    b.use(CLOTH);
    sheet(
      b,
      (
        [
          [from, OUT + 0.1],
          [to, OUT + 0.1],
          [to, BREAK - 0.05],
          [from, BREAK - 0.05],
        ] as const
      ).map(([u, v]) => grid.at(u, v, up(v) + 0.02))
    );
  }

  skylight(b, grid, [-2.5, -1.85], [-2.2, -1.65], (_, v) => up(v));
}

/** Upright boards: a wall with the lines between them. */
function boarded(wall: Elevation, y: Span) {
  const { b, length } = wall;
  b.use(BOARDS);
  patch(wall, [0, length], y, 0.02);
  b.use(LINE);
  const n = Math.round(length / 0.6);

  for (let i = 1; i < n; i++)
    patch(wall, around((length * i) / n, 0.012), y, 0.025);
}

function rails(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  b.use(RAIL);
  bar(wall, [l, r], [FLOOR + 0.95, FLOOR + 1.02], 0.03, -0.03);
  bar(wall, [l, r], [FLOOR + 0.1, FLOOR + 0.16], 0.03, -0.03);

  const n = Math.round((r - l) / 0.17);

  for (let i = 0; i <= n; i++)
    patch(
      wall,
      around(l + ((r - l) * i) / n, 0.014),
      [FLOOR + 0.12, FLOOR + 1],
      0
    );
}

function verandah(b: ModelBuilder, grid: Grid) {
  const [west, east] = [ENDS[0] + 0.35, ENDS[1] - 0.35];

  // Its floor, on a skirting of boards with gaps between them.
  lid(b, grid, flat([west, east], [POST - 0.1, NORTH], FLOOR), 0.16, {
    top: TIMBER,
    edge: TIMBER,
  });

  for (const [from, to] of [
    [west, WEST],
    [EAST, east],
  ] as const)
    lid(b, grid, flat([from, to], [NORTH, SOUTH], FLOOR), 0.16, {
      top: TIMBER,
      edge: TIMBER,
    });

  const front = grid.side(b, [east, POST], [west, POST]);
  const near = grid.side(b, [east, SOUTH], [east, POST]);
  const far = grid.side(b, [west, POST], [west, SOUTH]);

  for (const wall of [front, near, far]) {
    b.use(LINE);
    patch(wall, [0, wall.length], [DOWN, FLOOR - 0.16], -0.02);
    b.use(WHITE);

    for (let y = FLOOR - 0.3; y > DOWN; y -= 0.24)
      patch(wall, [0, wall.length], [y - 0.1, y + 0.08], 0.02);
  }

  b.use(TIMBER);

  for (const u of POSTS) stand(b, grid, [u, POST], [FLOOR, 3], 0.055);

  for (const u of [west + 0.05, east - 0.05])
    for (const v of [-1.9, 0.9, 3.6]) stand(b, grid, [u, v], [FLOOR, 3], 0.055);

  // Some bays are closed in with panels in tall frames; most have a rail.
  for (let i = 1; i < POSTS.length; i++) {
    const [l, r] = [POSTS[i - 1], POSTS[i]].map((u) => east - u);
    const closed = [2, 6, 8, 9, 14].includes(i);

    if (!closed) {
      rails(front, [l + 0.06, r - 0.06]);
      continue;
    }

    b.use(BLANK);
    patch(front, [l + 0.06, r - 0.06], [FLOOR + 0.05, 2.85], 0);
    b.use(RAIL);

    for (let k = 0; k <= 3; k++)
      bar(
        front,
        around(l + ((r - l) * k) / 3, 0.03),
        [FLOOR, 2.9],
        0.04,
        -0.02
      );
    bar(front, [l, r], [FLOOR + 1.02, FLOOR + 1.1], 0.04, -0.02);
  }

  rails(near, [0.1, 2.7]);
  rails(near, [2.9, 5.5]);
  rails(far, [0.1, 2.4]);
  rails(far, [2.6, 5.4]);

  // Five steps up to the corner, between two boards.
  for (let i = 1; i < 6; i++) {
    const y = FLOOR - i * 0.2;
    b.use(TIMBER);
    grid.block(
      b,
      [east + (i - 1) * 0.3, east + i * 0.3 + 0.03],
      [-4.4, -2.4],
      [y - 0.05, y]
    );
  }

  for (const v of [-4.45, -2.35])
    b.loft(
      [east, east + 1.7].map((u, i): Vec[] => {
        const y = i ? -0.42 : FLOOR;

        return [
          grid.at(u, v - 0.03, y - 0.28),
          grid.at(u, v + 0.03, y - 0.28),
          grid.at(u, v + 0.03, y + 0.02),
          grid.at(u, v - 0.03, y + 0.02),
        ];
      })
    );
}

/** A window of several lights in a white frame, with a bar across them. */
function lights(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  across: number,
  seed: number
) {
  wall.b.use(WHITE);
  patch(wall, [l - 0.08, r + 0.08], [low - 0.08, high + 0.08], 0.035);
  wall.glaze(
    glass,
    { u: [l, r], y: [low, high] },
    { v: 0.1, across, rise: (high - low) * 0.68, seed }
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const grid = axes(90 - 17.8);

  b.use(BOARDS);
  walls(
    b,
    grid,
    [
      [WEST, NORTH, 3.55],
      [WEST, RIDGE, 4.3],
      [WEST, SOUTH, 3.5],
      [EAST, SOUTH, 3.5],
      [EAST, RIDGE, 4.3],
      [EAST, NORTH, 3.55],
    ],
    DOWN
  );
  roof(b, grid);
  verandah(b, grid);

  const front = grid.side(b, [EAST, NORTH], [WEST, NORTH]);
  const near = grid.side(b, [EAST, SOUTH], [EAST, NORTH]);
  const back = grid.side(b, [WEST, SOUTH], [EAST, SOUTH]);
  boarded(front, [FLOOR, 3.35]);
  boarded(near, [FLOOR, 3.35]);
  boarded(back, [DOWN, 3.35]);

  // Three rooms, each with a door and two wide windows.
  for (let i = 0; i < 3; i++) {
    const u = 0.5 + i * 11.6;
    b.use(BLANK);
    patch(front, [u, u + 0.95], [FLOOR, 2.75], 0.04);
    lights(front, glass, [u + 0.12, u + 0.83], [1.75, 2.65], 1, 800 + i);

    for (const from of [2.4, 6.6])
      lights(
        front,
        glass,
        [u + from, u + from + 3.2],
        [1.55, 2.85],
        4,
        810 + i
      );
  }

  for (const [i, u] of [2, 8, 14.5, 20.5, 27].entries())
    lights(back, glass, [u, u + 3.6], [1.6, 2.9], 4, 820 + i);

  return { solid: b.build(), glass: glass.build() };
}

export const collegeArt: Civic = {
  id: "college-art",
  name: "Wellington College, Art Block",
  osm: 221801391,
  site: [...SITE],
  instead: "building",
  create,
};
