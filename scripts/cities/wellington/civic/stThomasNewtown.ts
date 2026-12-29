import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { timber } from "./allSaintsHataitai";
import { Elevation, type Span } from "./elevation";
import { flat, type Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// St Thomas's Anglican Church on Riddiford Street, Newtown: William
// Alington's chapel of 1982, a square of concrete block under a tiled roof
// folded into four gables, whose valleys come down to a post at each corner.
//
// The sides to the street and the car park, the cross and the hall's sign are
// off David Unwin's photo for The Post of 2025, as printed in the parish's own
// papers; the sizes and the way through to the hall, off the council's aerial
// photos of 2022 and 2025.
//
// The chapel's modelled whole, as the block has it as walls up to its roof's
// edge: `gone` leaves that part out, and the hall behind stays.
//
// Guessed: the side to the south, which is taken to be the same as the one
// across from it, and the wall by the way through.

const BLOCK = 0x747474;
const JOINT = 0x5e5e5e;
const TILES = 0x505050;
const COURSE = 0x404040;
const TRIM = 0x949494;
const SOFFIT = 0x4a4a4a;
const FRAME = 0x7a7a7a;
const LEAD = 0x424242;
const WHITE = 0xb8b8b8;
const SIGN = 0x424242;

const DIM = { tone: 0.05, day: 0.66, night: 0.26, mesh: 0 };

/** The roof's corners, round from its south-east: the street's side is first. */
const ROOF: Place[] = [
  [12.85, 1.65],
  [11, -7.3],
  [2, -5.45],
  [3.85, 3.5],
];

const CORNER = 3.05;
const PEAK = 7.3;

/** How far in from the roof's edge the windows are, and from its corners. */
const BACK = -0.55;
const ARM = 2.4;

/** The middle of the chapel, where the four ridges and the valleys meet. */
const CENTRE: Place = [
  ROOF.reduce((sum, p) => sum + p[0] / 4, 0),
  ROOF.reduce((sum, p) => sum + p[1] / 4, 0),
];

/** A wall of blocks and the lines between its courses, `slope` over its top. */
function blocks(
  e: Elevation,
  [l, r]: Span,
  low: number,
  [left, right]: Span,
  v: number
) {
  e.b.use(BLOCK);
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, right, v],
      [l, left, v],
    ],
    [0, 0, 1]
  );
  e.b.use(JOINT);

  for (
    let y = Math.max(low, 0) + 0.2;
    y < Math.max(left, right) - 0.05;
    y += 0.2
  ) {
    // Each course stops where the roof cuts it off.
    const cut = left === right ? 1 : (y - left) / (right - left);
    const at = l + (r - l) * Math.min(Math.max(cut, 0), 1);

    const [p, q] =
      left < right ? [y > left ? at : l, r] : [l, y > right ? at : r];

    if (q - p < 0.08) continue;

    e.face(
      [
        [p, y, v + 0.006],
        [q, y, v + 0.006],
        [q, y + 0.018, v + 0.006],
        [p, y + 0.018, v + 0.006],
      ],
      [0, 0, 1]
    );
  }
}

/** One side: its gable, the window in it and the walls at its corners. */
function side(b: ModelBuilder, glass: PaneBuilder, i: number) {
  const e = new Elevation(b, ROOF[i], ROOF[(i + 1) % 4]);
  const long = e.length;
  const middle = long / 2;

  /** The roof's underside over a place along the side. */
  const under = (u: number) =>
    CORNER -
    0.22 +
    ((PEAK - CORNER) * (middle - Math.abs(u - middle))) / middle;

  const [l, r] = [ARM, long - ARM];
  const jamb = 0.56;

  // A strip of wall each side of the window, and the walls that go back from
  // it to the corner's.
  for (const [from, to] of [
    [l, l + jamb],
    [r - jamb, r],
  ] satisfies Span[])
    blocks(e, [from, to], -0.7, [under(from), under(to)], BACK);

  for (const [u, facing] of [
    [l, -1],
    [r, 1],
  ]) {
    const wall =
      facing < 0
        ? new Elevation(b, e.place(u, -ARM), e.place(u, BACK))
        : new Elevation(b, e.place(u, BACK), e.place(u, -ARM));

    // Under the valley the roof falls to the corner, and this wall with it.
    const deep = under(u) - 0.02;

    blocks(wall, [0, wall.length], -0.7, [deep, deep], 0);
  }

  // The window's three lights. The street's goes down nearly to the ground,
  // the way through to the hall is under the west one.
  const [from, to] = [l + jamb, r - jamb];
  const sill = [0.3, 2.35, 2.9, 2.35][i];
  const bars = [[1.35, 3.4], [3.7], [4.2], [3.7]][i];

  if (sill > 1) blocks(e, [from, to], -0.7, [sill, sill], BACK - 0.08);

  const top = (u: number) => under(u) - 0.05;

  b.use(0x3a3a3a, 0x585858);
  e.face(
    [
      [from, sill, BACK - 0.22],
      [to, sill, BACK - 0.22],
      [to, top(to), BACK - 0.22],
      [middle, top(middle), BACK - 0.22],
      [from, top(from), BACK - 0.22],
    ],
    [0, 0, 1]
  );

  const edges = [from, middle - 0.55, middle, middle + 0.55, to];

  edges.slice(1).forEach((u, k) => {
    const [p, q] = straight(
      e.place(edges[k], BACK - 0.12),
      e.place(u, BACK - 0.12),
      1
    );

    glass.bay(p, q, {
      bay: 0.5,
      off: 0,
      foot: [sill, sill],
      head: [top(edges[k]), top(u)],
      lookAt: DIM,
    });
  });

  b.use(FRAME);

  for (const u of [from + 0.05, middle - 0.55, middle + 0.55, to - 0.05])
    e.block(
      [u - 0.06, u + 0.06],
      [sill, top(u)],
      BACK + 0.02,
      BACK - 0.2,
      "upright"
    );

  for (const y of [sill + 0.05, ...bars])
    e.block([from, to], [y - 0.05, y + 0.05], BACK, BACK - 0.18);

  // The roof's edge: a pale board, with a dark line of tile over it.
  for (const [wide, out, up, paint] of [
    [0.27, 0.03, -0.25, TRIM],
    [0.08, 0.06, 0.02, TILES],
  ]) {
    b.use(paint);
    e.band(
      [
        [0, CORNER + up],
        [middle, PEAK + up],
        [long, CORNER + up],
      ],
      wide,
      out,
      -0.08
    );
  }

  // The two slopes from its ridge to the valleys, and their undersides.
  const ridge = e.at([middle, PEAK, 0]);
  const hub: Vec = [CENTRE[0], PEAK + 0.05, CENTRE[1]];

  for (const u of [0, long]) {
    const low = e.at([u, CORNER, 0]);

    b.use(TILES);
    b.triangle([CENTRE[0], -20, CENTRE[1]], ridge, low, hub);
    b.use(SOFFIT);

    const drop = ([x, y, z]: Vec): Vec => [x, y - 0.2, z];

    b.triangle([CENTRE[0], 40, CENTRE[1]], drop(ridge), drop(low), drop(hub));
    b.use(COURSE);

    // Its courses of tiles, level from the gable's edge to the valley.
    for (let k = 1; k < 16; k++) {
      const strip = [k / 16, (k + 0.13) / 16].flatMap((t, end): Vec[] => {
        const mix = (p: Vec, q: Vec): Vec => [
          p[0] + (q[0] - p[0]) * t,
          p[1] + (q[1] - p[1]) * t + 0.015,
          p[2] + (q[2] - p[2]) * t,
        ];

        const pair = [mix(ridge, low), mix(hub, low)];

        return end ? pair.toReversed() : pair;
      });

      b.polygon([CENTRE[0], -20, CENTRE[1]], strip);
    }
  }

  // The post under the corner, on its block.
  b.use(FRAME);
  timber(b, e.at([0.12, 0, -0.12]), e.at([0.12, CORNER - 0.1, -0.12]), 0.06);
  b.use(BLOCK);
  timber(b, e.at([0.12, -0.7, -0.12]), e.at([0.12, 0.28, -0.12]), 0.2);
}

/** The iron cross on the lead cap at the middle of the roof. */
function finial(b: ModelBuilder) {
  const [x, z] = CENTRE;
  const y = PEAK;

  b.use(LEAD);
  b.loft(
    [
      [y - 0.12, 0.42],
      [y + 0.28, 0.06],
    ].map(([up, reach]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = ((i + 0.5) / 8) * Math.PI * 2;

        return [x + Math.cos(angle) * reach, up, z + Math.sin(angle) * reach];
      })
    )
  );

  // Its arms are square to the corner of the street and the car park.
  const [dx, dz] = [0.66, 0.75];

  const at = (u: number, up: number): Vec => [x + dx * u, y + up, z + dz * u];
  const hub = 0.98;

  timber(b, at(0, 0.2), at(0, 1.62), 0.028);
  timber(b, at(-0.46, hub), at(0.46, hub), 0.028);

  for (const [u, up] of [
    [1, 1],
    [1, -1],
  ])
    timber(
      b,
      at(-0.26 * u, hub - 0.26 * up),
      at(0.26 * u, hub + 0.26 * up),
      0.02
    );

  // The points across its ends.
  for (const [u, up] of [
    [-0.36, 0],
    [0.36, 0],
    [0, -0.36],
    [0, 0.44],
  ])
    if (up) timber(b, at(-0.11, hub + up), at(0.11, hub + up), 0.024);
    else timber(b, at(u, hub - 0.11), at(u, hub + 0.11), 0.024);
}

/** The flat-roofed way through to the hall, and the sign on the hall. */
function link(b: ModelBuilder, glass: PaneBuilder) {
  const corners: Place[] = [
    [-0.1, -3.9],
    [3.1, -4.55],
    [4.6, 2.2],
    [1.3, 2.9],
  ];

  b.use(TRIM);
  flat(b, corners, 2.92);

  for (const [from, to] of [
    [corners[1], corners[0]],
    [corners[3], corners[2]],
  ] satisfies [Place, Place][]) {
    const e = new Elevation(b, from, to);
    const doors: Span = [e.length - 2.05, e.length - 0.45];

    b.use(TRIM);
    e.block([0, e.length], [2.55, 2.94], 0.08, -0.1);
    b.use(BLOCK);
    e.face(
      [
        [0, -0.7, 0],
        [e.length, -0.7, 0],
        [e.length, 2.6, 0],
        [0, 2.6, 0],
      ],
      [0, 0, 1]
    );

    // Two white doors with a tall pane in each.
    b.use(WHITE);
    e.block(doors, [-0.1, 2.12], 0.05);

    for (const u of [doors[0] + 0.12, doors[0] + 0.88])
      e.glaze(
        glass,
        { u: [u, u + 0.6], y: [0.55, 1.95] },
        { v: 0.12, across: 1, rise: 0.7, lit: 1, glow: 0x70, seed: 3 }
      );
  }

  const hall = new Elevation(b, [0.05, -3.9], [-0.8, -8.1]);

  b.use(TRIM);
  hall.block([0, hall.length + 0.1], [2.92, 3.24], 0.14);
  b.use(SIGN);
  hall.block([0.75, 3.25], [2.9, 3.26], 0.2, 0.1);
  b.use(WHITE);
  hall.letters("ST. THOMAS", [2.05, 2.99, 0.205], 0.19, {
    flat: true,
    depth: 0.01,
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  for (let i = 0; i < 4; i++) side(b, glass, i);
  finial(b);
  link(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const stThomasNewtown: Civic = {
  id: "stThomasNewtown",
  name: "St Thomas’ Anglican Church, Newtown",
  osm: 553203108,
  site: [1748970.5, 5424757.5, 24.7],
  gone: [
    {
      outline: [
        [1.5, -5.75],
        [11.3, -7.75],
        [13.3, 1.95],
        [3.5, 4],
      ],
      high: 9,
    },
  ],
  create,
};
