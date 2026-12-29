import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { cross } from "./allSaintsHataitai";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// St Anne's, Newtown: a tent of a church, all roof, with white walls set back
// under its eaves between thin white fins. Its hall's along the south side.
//
// The north-west side, the west end and the peak are off Heidi Meudt's photo
// of 2024 and one of the parish's from 2019. Where the fins are is off the
// council's aerial photos of 2025. The sheets that let light in under the
// ridge are off those too.
//
// The bank and its trees hide the north-east and the east from every photo, so
// they've only the gutter. The leaded doors' pattern is only like theirs.

const WHITE = 0x9a9a9a;
const GUTTER = 0xb4b4b4;
const DARK = 0x3a3a3a;
const DOOR = 0x444444;
const TILES = 0x6e6e6e;
const SHEET = 0x909090;
const IRON = 0x505050;

/** How far out the fins come: nearly to the edge of the eaves. */
const FIN = 0.5;
const FOOT = -0.5;
const EAVES = 2.44;

function fin(e: Elevation, u: number, wide = 0.2) {
  e.b.use(WHITE);
  e.block([u, u + wide], [FOOT, EAVES], FIN, 0, "upright");
}

function dark(e: Elevation, [l, r]: Span) {
  e.b.use(DARK);
  e.block([l, r], [FOOT, EAVES], 0.03, 0, "upright");
}

/** Doors of thick coloured glass, set in dark panels: some panes are paler. */
function leaded(e: Elevation, leaves: Span[]) {
  for (const [n, [l, r]] of leaves.entries()) {
    e.b.use(DOOR);
    e.block([l, r], [0.02, 2.3], 0.06, 0, "hung");

    const columns = Math.round((r - l) / 0.28);
    const wide = (r - l - 0.12) / columns;

    for (let i = 0; i < columns; i++)
      for (let j = 0; j < 7; j++) {
        const shade = (i * 5 + j * 3 + n * 4 + ((i * j) % 3)) % 7;

        if (shade < 2) continue;

        const low = 0.12 + j * 0.31;
        const u = l + 0.06 + i * wide;

        e.b.use(0x4a4a4a + shade * 0x080808, 0x282828 + shade * 0x0a0a0a);
        e.face(
          [
            [u + 0.03, low, 0.07],
            [u + wide - 0.03, low, 0.07],
            [u + wide - 0.03, low + (shade % 2 ? 0.27 : 0.2), 0.07],
            [u + 0.03, low + (shade % 2 ? 0.27 : 0.2), 0.07],
          ],
          [0, 0, 1]
        );
      }
  }
}

function church(b: ModelBuilder) {
  const front = new Elevation(b, [-10, -11.92], [-16.44, -1.92]);

  fin(front, 0, 1);
  dark(front, [1, 1.75]);

  for (const u of [1.75, 4.42, 7.05, 9.6]) fin(front, u);

  dark(front, [7.25, 9.6]);
  leaded(front, [
    [7.7, 8.4],
    [8.45, 9.15],
  ]);
  dark(front, [9.8, 10.8]);
  fin(front, 10.8, 1.09);

  const west = new Elevation(b, [-16.5, -1.93], [-15.32, 2.4]);

  dark(west, [0, 3.45]);
  leaded(west, [
    [0.35, 1.65],
    [1.75, 3.05],
  ]);
  fin(west, 3.45, 1.02);

  const south = new Elevation(b, [-15.9, 2.1], [-12.1, 4.5]);

  fin(south, 0.05, 1.05);
  fin(south, 1.64);

  const north = new Elevation(b, [-0.5, -14.02], [-10, -11.92]);

  for (const u of [3.25, 6.45]) fin(north, u);
}

/** The hall's side to the playground, with the way in at its south end. */
function hall(b: ModelBuilder) {
  const e = new Elevation(b, [-12.2, 4.3], [-9.75, 15.9]);

  b.use(DARK);
  e.block([5.4, 9.6], [FOOT, 2.35], 0.03, 0, "hung");
  b.use(DOOR);

  for (const u of [5.55, 6.9, 8.25])
    e.block([u, u + 1.2], [0.02, 2.15], 0.06, 0.02, "hung");

  // A white cross on the last door, its arms wider at their ends.
  const [u, y] = [8.85, 0.95];

  b.use(GUTTER);

  for (const [du, dy] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    const at = (far: number, side: number): Vec => [
      u + du * far - dy * side,
      y + dy * far + du * side,
      0.08,
    ];

    e.face([at(0, 0), at(0.34, -0.14), at(0.34, 0.14)], [0, 0, 1]);
  }

  b.use(WHITE);

  // The walls each side of it are out at the edge of the eaves.
  e.block([4.9, 5.4], [FOOT, 2.4], 0.3, 0, "upright");
  e.block([9.6, 11.7], [FOOT, 2.4], 0.3, 0, "upright");
  b.use(GUTTER);

  for (const at of [0.35, 2.65])
    e.block([at, at + 0.09], [FOOT, 2.4], 0.12, 0.02, "upright");
}

/** Along the eaves of the church, then of the hall. */
const GUTTER_LINE: Place[] = [
  [10.1, -8],
  [-0.4, -14.5],
  [-10.3, -12.33],
  [-16.9, -2.03],
  [-15.9, 2.1],
  [-12.7, 4.4],
  [-10.1, 16],
  [13.5, 10.9],
  [12.2, 4.8],
];

function gutters(b: ModelBuilder) {
  b.use(GUTTER);

  for (let i = 1; i < GUTTER_LINE.length; i++) {
    const e = new Elevation(b, GUTTER_LINE[i - 1], GUTTER_LINE[i]);

    e.block([-0.04, e.length + 0.04], [2.3, 2.52], 0.08, -0.05);
  }
}

/** The two slopes up to the ridge, as their feet and their tops. */
const PEAK: [Vec, Vec, Vec, Vec][] = [
  [
    [1.4, 11.55, -5.95],
    [-8.45, 11.45, -3.78],
    [-8, 14.42, -1.9],
    [1.8, 14.5, -4.1],
  ],
  [
    [-7.6, 11.38, -0.06],
    [2.22, 11.42, -2.28],
    [1.8, 14.5, -4.1],
    [-8, 14.42, -1.9],
  ],
];

const STRIPS = 15;

function peak(b: ModelBuilder) {
  // Sheets that let the light in, with the roof's rafters dark between them.
  for (const [i, [p, q, r, s]] of PEAK.entries()) {
    const side = i ? 0.05 : -0.05;

    const at = (u: number, y: number, lift: number): Vec => {
      const k = (n: number) => {
        const foot = p[n] + (q[n] - p[n]) * u;

        return foot + (s[n] + (r[n] - s[n]) * u - foot) * y;
      };

      return [k(0), k(1) + lift, k(2) + side * (lift / 0.04)];
    };

    const sheet = (from: number, to: number, y: Span, lift: number) =>
      b.polygon(
        [-3, 5, -3],
        [
          at(from, y[0], lift),
          at(to, y[0], lift),
          at(to, y[1], lift),
          at(from, y[1], lift),
        ]
      );

    b.use(IRON);
    sheet(0.01, 0.99, [0.02, 0.97], 0.04);
    b.use(SHEET);

    for (let n = 0; n < STRIPS; n++)
      sheet((n + 0.2) / STRIPS, (n + 0.8) / STRIPS, [0.03, 0.96], 0.07);
  }

  // Its two ends stand straight up, and the cross is on the west one.
  const west = new Elevation(b, [-8.47, -3.8], [-7.62, -0.05]);
  const east = new Elevation(b, [2.22, -2.25], [1.38, -6]);

  b.use(TILES);

  for (const e of [west, east])
    e.shape(
      [
        [-0.04, 11.4],
        [e.length + 0.04, 11.4],
        [e.length / 2, 14.52],
      ],
      0.07
    );

  const middle = west.length / 2;

  b.use(DARK);
  west.block([middle - 0.22, middle + 0.22], [11.6, 12], 0.1, 0.05);
  b.use(IRON);
  cross(west, [middle, 12.9], 3.35, {
    v: 0.17,
    back: 0.07,
    half: 0.05,
    arm: 0.58,
    up: 0.78,
  });
}

function create() {
  const b = new ModelBuilder();

  church(b);
  hall(b);
  gutters(b);
  peak(b);

  return { solid: b.build() };
}

export const stAnnesNewtown: Civic = {
  id: "stAnnesNewtown",
  name: "St Anne’s Catholic Church, Newtown",
  osm: 561923539,
  site: [1749111.6, 5425108, 20.8],
  create,
};
