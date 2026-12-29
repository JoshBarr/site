import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { bar, strip } from "./chapelParts";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// St Andrew's, Newlands: a square plastered church whose roof folds up from low
// corners to a glazed lantern, with broad flat piers at its corners and thirds.
// Its last service was in 2023, but it's there in the council's aerial photos
// of 2025.
//
// There's no picture of it from the street to be had. All of this is off those
// aerial photos and the council's slanted ones of 2022: the piers, the band
// between them, the edge of the roof, and the lantern's glass and bars.
//
// Guessed: how far the piers and the band stand out. If there's a cross or a
// name on it, no picture shows it.

const PIER = 0xa4a4a4;
const EDGE = 0xb4b4b4;
const GLASS = 0x424242;
const BAR = 0xb0b0b0;
const SHEET = 0x6c6c6c;

/** Its four sides, each left to right as it's seen from outside. */
const CORNERS: [Place, Place][] = [
  [
    [15, -10.81],
    [-1.87, 0.04],
  ],
  [
    [-1.87, 0.04],
    [8.85, 16.73],
  ],
  [
    [8.85, 16.73],
    [25.73, 5.88],
  ],
  [
    [25.73, 5.88],
    [15, -10.81],
  ],
];

/** The eaves' height at the corners, and between the piers. */
const LOW = 6.12;
const HIGH = 8.4;
const FOOT = -1.4;

/** Along a side, where its eaves stop climbing and start to fall. */
const RISE = 5.75;
const FALL = 14.35;

/** The height of the eaves along a side. */
const eaves = (u: number, whole: number) =>
  u < RISE
    ? LOW + ((HIGH - LOW) * u) / RISE
    : u > FALL
      ? HIGH - ((HIGH - LOW) * (u - FALL)) / (whole - FALL)
      : HIGH;

function side(e: Elevation) {
  const { b } = e;
  const whole = e.length;
  const deep = 0.38;

  const piers: Span[] = [
    [0, 0.65],
    [RISE - 0.42, RISE + 0.42],
    [FALL - 0.42, FALL + 0.42],
    [whole - 0.65, whole],
  ];

  b.use(PIER);

  for (const [l, r] of piers) {
    const top = Math.min(eaves(l, whole), eaves(r, whole)) - deep * 0.5;
    e.block([l, r], [FOOT, top], 0.28, 0, "upright");
  }

  for (let i = 1; i < piers.length; i++)
    e.block([piers[i - 1][1], piers[i][0]], [4.15, 4.5], 0.16);

  // The deep edge of the roof, down to each corner.
  b.use(EDGE);

  for (const [l, r] of [
    [-0.3, RISE],
    [RISE, FALL],
    [FALL, whole + 0.3],
  ]) {
    const [p, q] = [eaves(l, whole), eaves(r, whole)];

    e.face(
      [
        [l, p - deep, 0.42],
        [r, q - deep, 0.42],
        [r, q + 0.06, 0.42],
        [l, p + 0.06, 0.42],
      ],
      [0, 0, 1]
    );
    e.face(
      [
        [l, p - deep, 0.42],
        [r, q - deep, 0.42],
        [r, q - deep, 0.02],
        [l, p - deep, 0.02],
      ],
      [0, -1, 0]
    );
  }
}

/** The glass on top: four slopes, with bars up them and along where they meet. */
function lantern(b: ModelBuilder) {
  const top: Vec = [12, 14.54, 3.24];

  const rim: Vec[] = [
    [9.76, 13.98, -0.02],
    [15.28, 13.98, 1.02],
    [14.22, 13.98, 6.52],
    [8.62, 13.98, 5.46],
  ];

  const mix = (p: Vec, q: Vec, t: number, up = 0): Vec => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t + up,
    p[2] + (q[2] - p[2]) * t,
  ];

  const under: Vec = [top[0], 10, top[2]];

  for (const [i, p] of rim.entries()) {
    const q = rim[(i + 1) % 4];
    b.use(GLASS, 0x6c6c6c);
    b.polygon(under, [
      mix(p, p, 0, 0.05),
      mix(q, q, 0, 0.05),
      mix(top, top, 0, 0.05),
    ]);
    b.use(BAR);
    bar(b, mix(p, q, 0, 0.06), mix(p, q, 1, 0.06), 0.07, [1, 0]);
    bar(b, mix(p, top, 0, 0.09), mix(p, top, 1, 0.09), 0.06, [1, 0]);

    // Up the slope from the rim to where it meets the next one.
    const middle = mix(p, q, 0.5);

    for (let k = 1; k < 10; k++) {
      const t = k / 10;
      const foot = mix(p, q, t);
      const reach = 1 - Math.abs(t - 0.5) * 2;

      const head: Vec = [
        foot[0] + (top[0] - middle[0]) * reach,
        foot[1] + (top[1] - middle[1]) * reach + 0.09,
        foot[2] + (top[2] - middle[2]) * reach,
      ];

      bar(b, mix(foot, foot, 0, 0.09), head, 0.035, [1, 0]);
    }
  }

  bar(b, [top[0], 14.5, top[2]], [top[0], 14.85, top[2]], 0.11, [1, 0]);
}

/** Strips of clear sheet let into the roofs, at a place and as far down them. */
function sheets(b: ModelBuilder) {
  b.use(SHEET, 0x202020);

  for (const { from, to, wide, at } of [
    {
      from: [13.75, -2],
      to: [14.62, -6.9],
      wide: 0.42,
      at: (x: number, z: number) => 12.89 - 0.079 * x + 0.469 * z,
    },
  ]) {
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(dx, dz);
    const [sx, sz] = [(-dz / length) * wide, (dx / length) * wide];

    const corners = [
      [from[0] - sx, from[1] - sz],
      [from[0] + sx, from[1] + sz],
      [to[0] + sx, to[1] + sz],
      [to[0] - sx, to[1] - sz],
    ].map(([x, z]): Vec => [x, at(x, z) + 0.05, z]);

    b.polygon([from[0], 0, from[1]], corners);
  }
}

/** The front of the porch on its south-east side. */
function porch(b: ModelBuilder) {
  const e = new Elevation(b, [17.68, 14.49], [20.18, 12.88]);
  const [l, r] = [0.22, e.length - 0.22];
  b.use(GLASS, 0x343434);
  strip(e, [l, r], [0.1, 2.9], 0.04);
  b.use(EDGE);

  for (const u of [l, l + (r - l) / 3, l + ((r - l) * 2) / 3, r])
    e.block([u - 0.04, u + 0.04], [0.1, 2.9], 0.09, 0.03, "upright");

  for (const y of [1, 2.2, 2.9])
    e.block([l - 0.04, r + 0.04], [y - 0.04, y + 0.04], 0.09, 0.03);

  e.block([-0.1, e.length + 0.1], [3.28, 3.62], 0.12, -0.02);
}

function create() {
  const b = new ModelBuilder();

  for (const wall of CORNERS) side(new Elevation(b, ...wall));

  lantern(b);
  sheets(b);
  porch(b);

  return { solid: b.build() };
}

export const stAndrewsNewlands: Civic = {
  id: "stAndrewsNewlands",
  name: "St Andrew’s Catholic Church, Newlands",
  osm: 401567366,
  site: [1752617, 5435078.2, 212.7],
  create,
};
