import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Thomas King Observatory (1912), behind the Dominion Observatory: a white
// hut with dark green battens over its joints, and a silver eight-sided dome
// that turns on its north end.
//
// Off the two photos of it on Heritage New Zealand's list (no. 9024), of the
// east and north sides and of the west. The south end is off the council's own
// photos of 2022, and so are its size and where everything is along it.
//
// Guessed: which way the dome is turned, as its slit is to the south in one
// photo and to the north in the other.

const WHITE = 0xd8d8d8;
const GREEN = 0x424242;
const SILVER = 0xb0b0b0;
const SKIRT = 0x868686;
const ROOF = 0x7c7c7c;
const DARK = 0x3a3a3a;

// Heights: the plinth's foot and top, the rail, and under the eaves.
const GROUND = -1.2;
const FOOT = 0.92;
const RAIL = 2.55;
const EAVES = 3.42;

const WIDE = 0.12;

interface Wall {
  from: Place;
  to: Place;
  /** Battens from top to bottom, and ones that stop at the rail. */
  full?: number[];
  half?: number[];
  windows?: Span[];
  door?: Span;
  top?: number;
}

const WALLS: Wall[] = [
  // West, north, east and south.
  {
    from: [-2.35, -8.88],
    to: [-4.62, 3.05],
    full: [3.6, 7.47],
    half: [0.62, 1.86, 3, 4.2, 6.8, 8.14, 9.65, 10.97],
    windows: [
      [1.28, 2.32],
      [9.05, 10.2],
    ],
    door: [5.07, 5.95],
  },
  {
    from: [2.24, -7.92],
    to: [-2.35, -8.88],
    full: [1.5, 2.95],
    half: [0.78, 2.22, 3.68],
  },
  {
    from: [0.32, 1.35],
    to: [2.24, -7.92],
    full: [1.05, 4.75, 5.95, 7.15],
    half: [0.45, 1.68, 2.95, 4.15, 5.35, 6.55, 7.95],
    windows: [[2.42, 3.45]],
  },
  {
    from: [-4.62, 3.02],
    to: [-0.18, 3.98],
    full: [1.5, 2.95],
    half: [0.78, 2.22, 3.68],
  },
  { from: [-0.18, 3.98], to: [0.12, 2.6] },
];

/** The dome's middle, and its outline as distances out and heights. */
const DOME: Place = [-0.62, -5.9];

const PROFILE: Span[] = Array.from({ length: 11 }, (_, k) => {
  const angle = (k / 10) * (Math.PI / 2);

  return [2.34 * Math.cos(angle) ** 0.86, 3.84 + 1.72 * Math.sin(angle)];
});

const SIDES = 8;

function batten(e: Elevation, u: number, [low, high]: Span, wide = WIDE) {
  e.block([u - wide / 2, u + wide / 2], [low, high], 0.07, 0.03, "upright");
}

function wall(
  b: ModelBuilder,
  glass: PaneBuilder,
  { from, to, full = [], half = [], windows = [], door, top = EAVES }: Wall,
  seed: number
) {
  const e = new Elevation(b, from, to);
  const all: Span = [0, e.length];
  const holes = windows.map((u) => ({ u, y: [1.98, 3.16] }) as const);

  b.use(WHITE);
  e.skin(all, [FOOT, top], 0.03, holes, -0.03);
  b.use(GREEN);
  e.block([-0.05, e.length + 0.05], [GROUND, FOOT - 0.06], 0.07);
  b.use(WHITE);
  e.block([-0.07, e.length + 0.07], [FOOT - 0.06, FOOT], 0.1);

  // The frames of the windows and the door break the rail.
  const gaps = [...windows, ...(door ? [door] : [])]
    .map(([l, r]): Span => [l - 0.14, r + 0.14])
    .toSorted((p, q) => p[0] - q[0]);

  b.use(GREEN);

  let last = 0;

  for (const [l, r] of [...gaps, [e.length, e.length]]) {
    if (l - last > 0.05)
      e.block([last, l], [RAIL - 0.05, RAIL + 0.05], 0.06, 0.03);
    last = r;
  }

  e.block(all, [top - 0.12, top], 0.06, 0.03, "hung");

  for (const u of full) batten(e, u, [FOOT, top]);

  for (const u of half) {
    const over = windows.some(([l, r]) => u > l && u < r);
    batten(e, u, [FOOT, over ? 1.86 : RAIL], 0.09);
  }

  batten(e, 0.05, [FOOT, top], 0.2);
  batten(e, e.length - 0.05, [FOOT, top], 0.2);

  windows.forEach((u, i) => {
    const [l, r] = u;
    const hole = { u, y: [1.98, 3.16] } as const;

    e.glaze(glass, hole, {
      v: 0.02,
      across: 1,
      seed: seed + i,
      lit: 0,
      behind: 0x3a,
    });
    b.use(WHITE);

    for (const k of [1, 2])
      e.face(
        [
          [l + ((r - l) * k) / 3 - 0.03, 1.98, 0.03],
          [l + ((r - l) * k) / 3 + 0.03, 1.98, 0.03],
          [l + ((r - l) * k) / 3 + 0.03, 3.16, 0.03],
          [l + ((r - l) * k) / 3 - 0.03, 3.16, 0.03],
        ],
        [0, 0, 1]
      );
    e.block([l, r], [1.98, 2.06], 0.05, 0);
    b.use(GREEN);

    for (const v of [l - 0.07, r + 0.07]) batten(e, v, [FOOT, top], 0.14);
    e.block([l - 0.1, r + 0.1], [3.16, 3.3], 0.07, 0.03);
    e.block([l - 0.26, r + 0.26], [1.84, 1.98], 0.16, 0.03);
  });

  if (!door) return;
  const [l, r] = door;

  b.use(GREEN);

  for (const u of [l - 0.07, r + 0.07]) batten(e, u, [FOOT, top], 0.14);
  e.block([l, r], [3.1, top], 0.07, 0.03);
  b.use(0xc4c4c4);
  e.face(
    [
      [l, FOOT, 0.036],
      [r, FOOT, 0.036],
      [r, 3.1, 0.036],
      [l, 3.1, 0.036],
    ],
    [0, 0, 1]
  );
  b.use(0x9a9a9a);

  // Its panels, by the lines round them.
  for (const [low, high] of [
    [1.06, 1.75],
    [1.9, 2.5],
    [2.6, 2.96],
  ])
    for (const [p, q] of [
      [l + 0.1, l + 0.4],
      [l + 0.48, r - 0.1],
    ])
      e.face(
        [
          [p, low, 0.04],
          [q, low, 0.04],
          [q, high, 0.04],
          [p, high, 0.04],
        ],
        [0, 0, 1]
      );
}

/** The porch on the east side, under a roof of its own. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const top = 3;

  const corners: Place[] = [
    [0.1, 2.72],
    [0.72, 2.86],
    [0.98, 1.5],
    [0.3, 1.36],
  ];

  const e = new Elevation(b, corners[1], corners[2]);

  wall(b, glass, { from: corners[0], to: corners[1], top }, 90);
  wall(b, glass, { from: corners[1], to: corners[2], top }, 91);
  wall(b, glass, { from: corners[2], to: corners[3], top }, 92);
  b.use(0xc4c4c4);
  e.block([0.42, 1.26], [FOOT - 0.1, 2.85], 0.09, 0.03);
  b.use(GREEN);
  batten(e, 0.36, [FOOT, top], 0.14);
  b.use(WHITE);

  // The edge of its lean-to roof.
  const edge = new Elevation(b, [1.02, 3.32], [1.47, 1.12]);

  edge.block([-0.04, edge.length + 0.04], [2.94, 3.16], 0.05, -0.03);
}

/** The flat roof's edge, with its gutter. */
function eaves(b: ModelBuilder) {
  const corners: Place[] = [
    [-2.35, -8.88],
    [-4.62, 3.05],
    [-0.18, 3.98],
    [2.24, -7.92],
  ];

  corners.forEach((p, i) => {
    const e = new Elevation(b, p, corners[(i + 1) % corners.length]);
    const all: Span = [-0.3, e.length + 0.3];

    b.use(WHITE);
    e.moulding(all, [
      [0, EAVES],
      [0.2, EAVES + 0.02],
      [0.22, EAVES + 0.12],
      [0.32, EAVES + 0.14],
      [0.32, EAVES + 0.27],
    ]);
    b.use(ROOF);
    e.face(
      [
        [all[0], EAVES + 0.27, 0.32],
        [all[1], EAVES + 0.27, 0.32],
        [all[1] - 0.3, EAVES + 0.27, -0.1],
        [all[0] + 0.3, EAVES + 0.27, -0.1],
      ],
      [0, 1, 0]
    );
  });
}

function dome(b: ModelBuilder) {
  const [x, z] = DOME;

  const at = (angle: number, out: number, y: number): Vec => [
    x + Math.sin(angle) * out,
    y,
    z - Math.cos(angle) * out,
  ];

  const corner = (i: number) => ((i + 0.5) / SIDES) * Math.PI * 2 + 0.2;

  const ring = ([out, y]: Span) =>
    Array.from({ length: SIDES }, (_, i) => at(corner(i), out, y));

  // It turns on a wheel in the dark under its skirt.
  b.use(DARK);
  b.loft([ring([2.16, 3.55]), ring([2.16, 3.9])], { caps: false });
  b.use(SKIRT);
  b.loft([ring([2.38, 3.8]), ring([2.36, 4.02])], { caps: false });
  b.use(SILVER);

  for (let k = 1; k < PROFILE.length; k++)
    b.loft([ring(PROFILE[k - 1]), ring(PROFILE[k])], { caps: false });

  // The shutter over its slit: up from the skirt and just past the top.
  const half = 0.42;
  const facing = 0.2;
  const [sin, cos] = [Math.sin(facing), Math.cos(facing)];

  const over = (d: number, side: number, y: number): Vec => [
    x + sin * d + cos * side,
    y,
    z - cos * d + sin * side,
  ];

  const flat = Math.cos(Math.PI / SIDES);

  const line = [
    ...PROFILE.map(([out, y]): Span => [out * flat + 0.05, y + 0.07]),
    [-0.72, 5.52],
  ];

  b.use(0x9c9c9c);

  for (let k = 1; k < line.length; k++) {
    const [[d, y], [f, v]] = [line[k - 1], line[k]];
    b.loft(
      [
        [d, y],
        [f, v],
      ].map(([out, up]) => [
        over(out, -half, up),
        over(out, half, up),
        over(out - 0.02, half, up - 0.16),
        over(out - 0.02, -half, up - 0.16),
      ])
    );
  }

  b.use(SKIRT);

  for (const side of [-half, half])
    for (let k = 1; k < line.length; k++) {
      const [[d, y], [f, v]] = [line[k - 1], line[k]];
      b.loft(
        [
          [d, y],
          [f, v],
        ].map(([out, up]) => [
          over(out + 0.03, side - 0.04, up + 0.05),
          over(out + 0.03, side + 0.04, up + 0.05),
          over(out, side + 0.04, up - 0.06),
          over(out, side - 0.04, up - 0.06),
        ])
      );
    }
}

export const thomasKingObservatory: Civic = {
  id: "thomasKingObservatory",
  name: "Thomas King Observatory",
  osm: 225194959,
  site: [1748036.6, 5428139.9, 128],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    WALLS.forEach((one, i) => wall(b, glass, one, i * 5 + 3));
    porch(b, glass);
    eaves(b);
    dome(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
