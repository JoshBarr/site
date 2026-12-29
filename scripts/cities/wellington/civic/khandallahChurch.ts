import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Elevation, Opening, Span } from "./elevation";
import { edging, headAt, leaded, wallAt } from "./stMarysKarori";
import type { Civic } from "./types";

// Khandallah Presbyterian Church, "the Village Church": brown brick with
// white joinery, a square tower and a tall window to Ganges Road.
//
// No photo of it from the street turned up that could be used, so all of this
// is off the council's aerial photos of 2022, which show every side, and one
// from above of 2025. How far the frames stand out is guessed.

const WHITE = 0xc8c8c8;
const PAINT = 0xbcbcbc;

const PANE = {
  wide: 0,
  across: 1,
  rise: 99,
  v: 0.025,
  day: 0x404040,
  night: 0x8a8a8a,
};

type Up = (down: number) => number;

/** White joinery on a wall, `v` m out, round panes one above the other. */
function joinery(
  side: Elevation,
  up: Up,
  [l, r]: Span,
  [top, foot]: Span,
  panes: readonly { u: Span; rows: readonly Span[] }[]
) {
  const holes = panes.flatMap(({ u, rows }) =>
    rows.map(([a, c]): Opening => ({ u, y: [up(c), up(a)] }))
  );

  for (const hole of holes) leaded(side, hole, PANE);
  side.b.use(WHITE);
  side.skin([l, r], [up(foot), up(top)], 0.1, holes);

  // Its edges, and the sill.
  for (const [from, to] of [
    [l - 0.01, l],
    [r, r + 0.01],
  ])
    side.block([from, to], [up(foot), up(top)], 0.1);

  side.block([l - 0.05, r + 0.05], [up(foot) - 0.08, up(foot)], 0.16);
  side.block([l - 0.03, r + 0.03], [up(top), up(top) + 0.05], 0.13);
}

function northWest(b: ModelBuilder) {
  const up: Up = (down) => 14.93 - down;
  const nave = wallAt(b, [-4.65, 0.66], [-15.99, 8.18], 12.7);

  for (const u of [13.62, 16.28, 19.03, 21.73])
    joinery(
      nave,
      up,
      [u - 0.55, u + 0.55],
      [5.95, 9.24],
      [
        {
          u: [u - 0.29, u + 0.29],
          rows: [
            [6.12, 6.62],
            [6.82, 8.4],
            [8.6, 9.1],
          ],
        },
      ]
    );

  // The bay by the tower, with its boards under the windows.
  const bay = wallAt(b, [0.07, -9.09], [-5.36, -5.49], 3.35);

  const rows: Span[] = [
    [6.28, 6.76],
    [6.98, 8.42],
  ];

  joinery(
    bay,
    up,
    [5, 8.55],
    [6.08, 10.02],
    [
      { u: [5.24, 5.76], rows },
      { u: [6.18, 7.16], rows },
      { u: [7.56, 8.08], rows },
    ]
  );

  b.use(0x9a9a9a);

  for (const u of [5.95, 7.35])
    bay.block([u - 0.015, u + 0.015], [up(10), up(8.5)], 0.115, 0.1);

  b.use(WHITE);
  bay.block([3.4, 9.6], [up(10.75), up(10.05)], 0.05);
  nave.block([12.75, 26.2], [up(6.05), up(5.8)], 0.2, 0, "hung");
}

function southEast(b: ModelBuilder) {
  const up: Up = (down) => 14.93 - down;
  const nave = wallAt(b, [-9.94, 16.91], [3.84, 7.77], 1.44);

  const rows: Span[] = [
    [6.68, 7.2],
    [7.42, 9],
    [9.32, 9.82],
  ];

  for (const u of [5.55, 8.3, 11, 13.76, 16.5])
    joinery(
      nave,
      up,
      [u - 0.6, u + 0.6],
      [6.5, 10.4],
      [{ u: [u - 0.29, u + 0.29], rows }]
    );

  const chancel = wallAt(b, [3.85, 8.4], [9.28, 4.8], 17.63);
  joinery(
    chancel,
    up,
    [19.85, 21.55],
    [6.4, 10.4],
    [{ u: [20.2, 21.2], rows }]
  );

  b.use(WHITE);

  for (const [side, l, r] of [
    [nave, 1.45, 17.9],
    [chancel, 17.7, 24.1],
  ] as const) {
    side.block([l, r], [up(10.62), up(10.46)], 0.1);
    b.use(PAINT);

    // The lowest storey's painted.
    side.face(
      [
        [l, -6.8, 0.025],
        [r, -6.8, 0.025],
        [r, up(13.5), 0.025],
        [l, up(13.5), 0.025],
      ],
      [0, 0, 1]
    );
    b.use(WHITE);
  }
}

/** The tall window over the road, of three lights under a low arch. */
function southWest(b: ModelBuilder) {
  const up: Up = (down) => 14.92 - down;
  const front = wallAt(b, [-16.27, 9.97], [-11.91, 16.54], 9.96);

  const window: Opening = {
    u: [11.98, 15.32],
    y: [up(12.35), up(5.68)],
    rise: 0.36,
  };

  leaded(front, window, { ...PANE, night: 0xa0a0a0 });

  // Boards under the panes.
  b.use(0xacacac);
  front.block([12, 15.3], [up(12.35), up(10.5)], 0.07);
  b.use(WHITE);

  for (const [l, r] of [
    [11.98, 12.1],
    [12.66, 13.02],
    [14.06, 14.42],
    [15.1, 15.32],
  ])
    front.block([l, r], [up(12.35), headAt(window, (l + r) / 2)], 0.2);

  for (const y of [7.2, 8.75, 10.48])
    front.block([12.05, 15.25], [up(y + 0.06), up(y - 0.06)], 0.12);

  front.surround(window, 0.12, 0.22);
  front.block([11.8, 15.5], [up(12.5), up(12.35)], 0.28);

  // White courses either side, and on the wings.
  front.block([10, 11.86], [up(10.02), up(9.84)], 0.1);
  front.block([15.44, 17.8], [up(10.02), up(9.84)], 0.1);
  const left = wallAt(b, [-16.24, 7.8], [-15.03, 9.65], 8.24);
  left.block([8.24, 10.44], [up(10.72), up(10.5)], 0.1);
  const right = wallAt(b, [-10.7, 15.09], [-9.57, 16.66], 17.39);
  right.block([17.39, 19.32], [up(10.62), up(10.46)], 0.1);

  // The porch's deep white fascia.
  const porch = wallAt(b, [-17.9, 4.7], [-15.68, 7.98], 4.75);
  porch.block([4.72, 8.3], [up(10.95), up(10.3)], 0.25);
  b.use(PAINT);
  porch.block([4.75, 5.15], [-6.8, up(10.95)], 0.06);
  porch.block([8, 8.3], [-6.8, up(10.95)], 0.06);
}

function northEast(b: ModelBuilder) {
  const up: Up = (down) => 14.96 - down;
  const hall = wallAt(b, [11.41, 0.34], [4.04, -10.61], 1.97);
  b.use(PAINT);

  for (const [l, r, top] of [
    [1.97, 8.45, 12.78],
    [8.45, 15.15, 13.35],
  ])
    hall.face(
      [
        [l, -6.8, 0.025],
        [r, -6.8, 0.025],
        [r, up(top), 0.025],
        [l, up(top), 0.025],
      ],
      [0, 0, 1]
    );

  b.use(WHITE);
  hall.block([8.6, 15.15], [up(10.6), up(10.2)], 0.16);
}

/** White shutters with two slits, high on each side of the tower. */
function tower(b: ModelBuilder) {
  for (const [start, end, from, middle] of [
    [[-4.01, -4.44], [-6.82, -2.52], 9.33, 10.8],
    [[-1.48, -0.73], [-4.01, -4.44], 10.07, 12.33],
    [[-4.28, 1.19], [-1.11, -0.99], 14.88, 16.48],
    [[-7.08, -2.89], [-4.29, 1.2], 5.04, 7.34],
  ] as const) {
    const side = wallAt(b, start, end, from);
    const up: Up = (down) => 14.94 - down;
    b.use(0x3a3a3a);

    side.face(
      [
        [middle - 0.6, up(2.1), 0.02],
        [middle + 0.6, up(2.1), 0.02],
        [middle + 0.6, up(0.4), 0.02],
        [middle - 0.6, up(0.4), 0.02],
      ],
      [0, 0, 1]
    );

    b.use(WHITE);

    for (const [l, r] of [
      [-0.88, -0.42],
      [-0.17, 0.17],
      [0.42, 0.88],
    ])
      side.block([middle + l, middle + r], [up(2.15), up(0.35)], 0.1);

    side.block([middle - 0.94, middle + 0.94], [up(2.38), up(2.1)], 0.16);
    side.block([middle - 0.94, middle + 0.94], [up(0.42), up(0.22)], 0.14);
  }
}

/** White gutters and boards, from the left as they're seen from outside. */
const EDGES: [Vec, Vec, number][] = [
  [[-9.68, 9.08, 17.27], [4.09, 9.08, 8.14], 0.36],
  [[4.1, 9.09, 8.77], [6.86, 9.82, 6.94], 0.22],
  [[6.86, 9.82, 6.94], [9.53, 9.09, 5.17], 0.22],
  [[0.2, 8.99, -9.71], [-2.84, 9.82, -7.69], 0.22],
  [[-2.84, 9.82, -7.69], [-5.97, 8.99, -5.61], 0.22],
  [[-16.61, 9.16, 8.05], [-15.64, 9.49, 9.54], 0.3],
  [[-10.8, 9.44, 15.72], [-9.94, 9.16, 16.9], 0.3],
  [[11.02, 9.55, 0.53], [9.14, 10.19, -2.32], 0.22],
  [[9.14, 10.19, -2.32], [7.02, 9.48, -5.52], 0.22],
  [[-9.27, 5.78, -7.44], [-20.16, 5.82, -0.12], 0.26],
  [[-20.16, 5.82, -0.12], [-16.07, 4.64, 4], 0.26],
  [[-4.4, 14.82, 1.82], [-0.85, 14.82, -0.61], 0.16],
  [[-7.45, 14.84, -2.63], [-4.4, 14.84, 1.82], 0.16],
  [[-3.9, 14.96, -5.07], [-7.08, 14.96, -2.89], 0.16],
  [[-1.11, 14.96, -0.98], [-3.9, 14.96, -5.07], 0.16],
];

export const khandallahChurch: Civic = {
  id: "khandallahChurch",
  name: "Khandallah Presbyterian Church",
  osm: 397041961,
  site: [1750149.7, 5432246, 153.7],
  create: () => {
    const b = new ModelBuilder();
    northWest(b);
    southEast(b);
    southWest(b);
    northEast(b);
    tower(b);

    b.use(WHITE);

    for (const [p, q, deep] of EDGES) edging(b, p, q, deep, 0.05);

    return { solid: b.build() };
  },
};
