import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { tiled } from "./shopParts";
import { barred, parts } from "./taranakiParts";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// The old men's toilets on the island in Courtenay Place (1911), a kiosk since
// Athfield Architects gave them a zinc top, a zinc box to serve food from, and
// a slatted canopy (2012).
//
// It's off Athfield Architects' photos (2013, on the Institute of Architects'
// page), Wei-Hang Chua's panorama of 2012 (Wikimedia Commons) and the council's
// aerial photo of 2025. The canopy and the brick block are where the council's
// survey of 2022 has them. All of both is drawn here.
//
// Guessed: how far the zinc box comes out under the canopy, how high the
// canopy's corners are, and who's serving: its signs are left plain.

const BRICK = 0x5e5e5e;
const STONE = 0xa0a0a0;
const ZINC = 0x424242;
const SEAM = 0x525252;
const STEEL = 0x484848;
const IRON = 0x3c3c3c;
const TILE = 0xb4b4b4;
const BATTEN = 0x787878;
const SHEET = 0x9a9a9a;

const GROUND = -0.6;
const COPING = 2.36;
const TOP = 3.45;
/** The zinc box: along, and out from the brick. */

const BOX: Span = [4.4, 8.93];
const OUT = 1.8;
/** Where food's served, from the paving up. */

const SERVED: Span = [GROUND + 0.1, 2.45];

/**
 * Along the old south-west wall from its west end, up, and out from it: all
 * of it is square to that wall.
 */
const plan = (b: ModelBuilder) => new Elevation(b, [-3.9, -2], [4.2, 1.7]);

type Spot = readonly [along: number, out: number];

/** A wall between two places, from its left end as it's seen. */
const between = (from: Elevation, p: Spot, q: Spot) =>
  new Elevation(from.b, from.place(...p), from.place(...q));

/** Zinc sheets with standing seams, that stop over an opening. */
function zinc(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  { v = 0, hole }: { v?: number; hole?: Opening } = {}
) {
  const { b } = wall;
  b.use(ZINC);
  wall.skin([l, r], [low, high], v, hole ? [hole] : [], v - 0.12);
  b.use(SEAM);
  const count = Math.max(1, Math.round((r - l) / 0.44));

  for (let i = 1; i < count; i++) {
    const u = l + ((r - l) * i) / count;
    const over = hole && u > hole.u[0] && u < hole.u[1];
    patch(wall, around(u, 0.014), [over ? hole.y[1] : low, high], v + 0.012);
  }
}

/** The old brick, a white band round it, a stone coping, and zinc over that. */
function brick(wall: Elevation, holes: readonly Opening[] = []) {
  const { b, length } = wall;
  b.use(BRICK);
  wall.skin([0, length], [GROUND, COPING], 0, [...holes], -0.2);
  b.use(STONE);
  let from = 0;

  for (const [l, r] of [
    ...holes.flatMap((hole) => (hole.y[0] < 1.5 ? [hole.u] : [])),
    [length, length] as const,
  ]) {
    if (l > from) bar(wall, [from, l], [1.44, 1.62], 0.015);
    from = r;
  }

  wall.moulding(
    [0, length],
    [
      [0, COPING - 0.12],
      [0.09, COPING - 0.08],
      [0.09, COPING],
      [-0.06, COPING + 0.07],
    ]
  );
  zinc(wall, [0, length], [COPING + 0.05, TOP], { v: -0.04 });
}

/** A tiled counter with glass over it, bright inside, and a leaf each side. */
function servery(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  leaf: number
) {
  const { b } = wall;
  tiled(wall, [l, r], [GROUND + 0.1, 0.62], -0.06, {
    paint: TILE,
    joint: 0x8c8c8c,
    size: [0.3, 0.17],
  });
  b.use(0x606060);
  patch(wall, [l, r], [-0.28, -0.12], -0.05);
  barred(
    wall,
    glass,
    { u: [l, r], y: [0.62, SERVED[1]] },
    {
      v: -0.06,
      paint: IRON,
      posts: parts(Math.round((r - l) / 0.9)),
      half: 0.02,
      frame: 0.05,
      lit: 1,
      glow: 0xb0,
      seed: l,
    }
  );
  b.use(0x909090);
  wall.block([l, r], [0.6, 0.68], 0.12, -0.06);

  for (const u of [
    [l - leaf, l - 0.03],
    [r + 0.03, r + leaf],
  ] satisfies Span[]) {
    b.use(0x4e4e4e);
    wall.block(u, [GROUND + 0.08, 2.45], 0.06);
    b.use(0x3a3a3a);
    patch(wall, [u[0] + 0.1, u[1] - 0.1], [GROUND + 0.25, 2.3], 0.065);
  }

  // The board over it, with nobody's name on.
  b.use(0x585858);
  patch(wall, [l, r], [2.6, 3.2], 0.02);
}

function kiosk(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const road = between(front, [6.95, -5.1], [-1.57, -5.1]);
  const door: Opening = { u: [1.15, 1.75], y: [GROUND, 1.88] };

  const grilles = [3, 4.1].map((u): Opening => ({
    u: around(u, 0.23),
    y: [1.7, 2.16],
  }));

  brick(road, [door, ...grilles]);
  b.use(0x4a4a4a);
  patch(road, door.u, door.y, -0.12);
  b.use(0x3a3a3a);

  for (const { u, y } of grilles) patch(road, u, y, -0.15);
  b.use(0x5c5c5c);

  for (const { u, y } of grilles)
    for (const share of parts(5)) {
      patch(road, around(u[0] + 0.46 * share, 0.012), y, -0.05);
      patch(road, u, around(y[0] + 0.46 * share, 0.012), -0.045);
    }

  // The west end: a lit way in, set back in the corner.
  brick(between(front, [-1.57, -5.1], [-1.57, -2.45]));
  const porch = between(front, [-1.57, -2.45], [0, -2.45]);
  const way: Opening = { u: [0.3, 1.35], y: [GROUND, 1.95] };
  brick(porch, [way]);
  porch.glaze(glass, way, { v: -0.12, across: 1, lit: 1, glow: 0x9c, seed: 5 });
  brick(between(front, [0, -2.45], [0, 0]));

  const old = between(front, [0, 0], [BOX[0], 0]);
  const wide: Opening = { u: [0.75, 3.75], y: [1.1, 2.24] };
  brick(old, [wide]);
  barred(old, glass, wide, {
    v: -0.12,
    paint: IRON,
    posts: parts(3),
    lit: 1,
    glow: 0x70,
    seed: 9,
  });
  b.use(IRON);
  old.block([0.7, 3.8], [1.02, 1.1], 0.08);

  // The box: a shelf on its side, and two ways to be served.
  const side = between(front, [BOX[0], 0], [BOX[0], OUT]);
  zinc(side, [0, OUT], [GROUND, TOP]);
  b.use(0x949494);
  side.block([0.25, OUT - 0.2], [0.5, 0.56], 0.3);

  const face = between(front, [BOX[0], OUT], [BOX[1], OUT]);
  const wideOne: Span = [0.85, 3.7];
  zinc(face, [0, face.length], [GROUND, TOP], {
    hole: { u: wideOne, y: SERVED },
  });
  servery(face, glass, wideOne, 0.72);

  const end = between(front, [BOX[1], OUT], [BOX[1], -2.1]);
  const narrow: Span = [0.75, 2.75];
  zinc(end, [0, end.length], [GROUND, TOP], {
    hole: { u: narrow, y: SERVED },
  });
  servery(end, glass, narrow, 0.65);
  zinc(between(front, [BOX[1], -2.1], [6.95, -2.1]), [0, 1.98], [GROUND, TOP]);
  brick(between(front, [6.95, -2.1], [6.95, -5.1]));
}

/** A flat black roof with a kerb round it, and what comes up through it. */
function roof(front: Elevation) {
  const { b } = front;

  const pieces: [Span, Span][] = [
    [
      [-1.57, 6.95],
      [-5.1, -2.45],
    ],
    [
      [0, 6.95],
      [-2.45, 0],
    ],
    [
      [BOX[0], BOX[1]],
      [0, OUT],
    ],
    [
      [6.95, BOX[1]],
      [-2.1, 0],
    ],
  ];

  const lay = ([l, r]: Span, [near, far]: Span, y: number) =>
    front.face(
      [
        [l, y, near],
        [r, y, near],
        [r, y, far],
        [l, y, far],
      ],
      [0, 1, 0]
    );

  b.use(0x464646);

  for (const [u, v] of pieces) lay(u, v, TOP - 0.2);

  const ring: Spot[] = [
    [-1.57, -5.1],
    [-1.57, -2.45],
    [0, -2.45],
    [0, 0],
    [BOX[0], 0],
    [BOX[0], OUT],
    [BOX[1], OUT],
    [BOX[1], -2.1],
    [6.95, -2.1],
    [6.95, -5.1],
    [-1.57, -5.1],
  ];

  b.use(SEAM);

  for (let i = 1; i < ring.length; i++) {
    const wall = between(front, ring[i - 1], ring[i]);
    wall.moulding(
      [0, wall.length],
      [
        [0.02, TOP - 0.07],
        [0.02, TOP],
        [-0.18, TOP],
        [-0.18, TOP - 0.2],
      ],
      false
    );
  }

  for (const [u, v, radius, high] of [
    [0.6, -3.8, 0.13, 0.35],
    [3.4, -3.3, 0.36, 0.42],
    [3.4, -3.3, 0.26, 0.55],
    [5.6, -3.7, 0.13, 0.4],
  ]) {
    b.use(0x5a5a5a);
    b.cylinder(
      front.at([u, TOP - 0.2, v]),
      front.at([u, TOP - 0.2 + high, v]),
      radius
    );
  }
}

/** The canopy's corners: along, up, and out. */
const CORNERS: Record<"a" | "b" | "c" | "d" | "e" | "f", Vec> = {
  a: [-3.2, 4.4, -2.17],
  b: [-3.2, 4.72, 4.67],
  c: [12.17, 4.72, 4.67],
  d: [12.17, 4.4, -2.17],
  e: [9.42, 4.02, -0.56],
  f: [-0.25, 4.02, -0.56],
};

const mix = (p: Vec, q: Vec, t: number, up = 0): Vec => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t + up,
  p[2] + (q[2] - p[2]) * t,
];

/** Corrugated sheet on steel over the paving, with timber slats under it. */
function canopy(front: Elevation) {
  const { b } = front;
  const { a, b: w, c, d, e, f } = CORNERS;

  const flat = (points: Vec[], up: 1 | -1) => front.face(points, [0, up, 0]);

  const raised = (points: Vec[], up: number) =>
    points.map((p) => mix(p, p, 0, up));

  /** Strips from one edge to another, `share` of the way along each. */
  const strips = (
    [p, q]: readonly [Vec, Vec],
    [r, s]: readonly [Vec, Vec],
    count: number,
    wide: number,
    up: number,
    way: 1 | -1
  ) => {
    const half = wide / 2;

    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      flat(
        [
          mix(p, q, t - half, up),
          mix(p, q, t + half, up),
          mix(r, s, t + half, up),
          mix(r, s, t - half, up),
        ],
        way
      );
    }
  };

  const planes: Vec[][] = [
    [f, e, c, w],
    [a, f, w],
    [e, d, c],
  ];

  for (const plane of planes) {
    b.use(SHEET);
    flat(raised(plane, 0.2), 1);
    // By night it's lit from under.
    b.use(0x8c8c8c, 0x202020);
    flat(raised(plane, 0.17), -1);
  }

  // The sheet's ribs, as lines, and the steel that shows through it.
  b.use(0x808080);
  strips([w, c], [f, e], 26, 0.008, 0.21, 1);
  strips([a, w], [f, w], 7, 0.02, 0.21, 1);
  strips([d, c], [e, c], 7, 0.02, 0.21, 1);
  b.use(0xb0b0b0);

  for (const [p, q] of [
    [f, w],
    [e, c],
  ])
    flat(
      [
        [p[0] - 0.08, p[1] + 0.23, p[2]],
        [p[0] + 0.08, p[1] + 0.23, p[2]],
        [q[0] + 0.08, q[1] + 0.23, q[2]],
        [q[0] - 0.08, q[1] + 0.23, q[2]],
      ],
      1
    );

  // Slats, across it in the middle and along it at the ends.
  b.use(BATTEN, 0x1c1c1c);
  strips([w, c], [f, e], 44, 0.011, 0.04, -1);
  strips([a, w], [f, w], 20, 0.024, 0.04, -1);
  strips([d, c], [e, c], 20, 0.024, 0.04, -1);

  // The steel round its edge.
  const ring = [a, w, c, d, e, f, a];
  b.use(STEEL);

  for (let i = 1; i < ring.length; i++) {
    const [p, q] = [ring[i - 1], ring[i]];
    const long = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const way: Vec = [-(q[2] - p[2]) / long, 0, (q[0] - p[0]) / long];

    const at = (from: Vec, up: number, out: number): Vec => [
      from[0] + way[0] * out,
      from[1] + up,
      from[2] + way[2] * out,
    ];

    for (const [out, side] of [
      [0.04, 1],
      [-0.04, -1],
    ])
      front.face(
        [at(p, 0, out), at(q, 0, out), at(q, 0.22, out), at(p, 0.22, out)],
        [way[0] * side, 0, way[2] * side]
      );
    flat(
      [at(p, 0, 0.04), at(q, 0, 0.04), at(q, 0, -0.04), at(p, 0, -0.04)],
      -1
    );
  }

  // Posts, and struts from the kiosk's roof.
  for (const [u, v] of [
    [-1.9, 2.7],
    [2.2, 2.7],
    [6.6, 2.7],
    [10.8, 2.7],
    [-1.9, -0.9],
    [10.8, -0.9],
  ]) {
    const high = 4.02 + 0.7 * Math.min(1, (v + 0.56) / 5.23);
    wire(b, front.at([u, GROUND, v]), front.at([u, high + 0.1, v]), 0.055);
  }

  for (const [u, v, to] of [
    [1.2, -1.6, 0.3],
    [4.4, -0.7, 4.4],
    [7.9, -1.6, 8.8],
  ])
    wire(b, front.at([u, TOP - 0.2, v]), front.at([to, 4.06, -0.5]), 0.05);

  b.use(0x909090, 0xf0f0f0);

  for (const [u, v] of [
    [0.4, 2.5],
    [4.6, 3.2],
    [9.8, 2.2],
  ])
    front.block([u - 0.5, u + 0.5], [3.72, 3.78], v + 0.06, v - 0.06);
}

/** A low brick wall along the road, with pale pads in it and railings on it. */
function railings(front: Elevation) {
  const { b } = front;
  const wall = between(front, [7.6, -6.1], [-2.2, -6.1]);
  const high = -0.05;
  b.use(BRICK);
  wall.block([0, wall.length], [GROUND - 0.2, high], 0, -0.24);
  b.use(STONE);

  for (const u of [0.1, 2.5, 4.9, 7.3, wall.length - 0.1])
    wall.block(around(u, 0.13), [GROUND - 0.2, high + 0.03], 0.03, -0.27);
  b.use(IRON);

  for (const y of [high + 0.15, high + 0.82])
    bar(wall, [0, wall.length], around(y, 0.02), -0.1, -0.14);

  const count = Math.round(wall.length / 0.15);

  for (let i = 0; i <= count; i++) {
    const u = (wall.length * i) / count;
    const tall = high + (i % 13 ? 1 : 1.12);
    const half = i % 13 ? 0.012 : 0.03;

    for (const way of [1, -1])
      wall.face(
        [
          [u - half, high, -0.12],
          [u + half, high, -0.12],
          [u + half, tall - 0.1, -0.12],
          [u, tall, -0.12],
          [u - half, tall - 0.1, -0.12],
        ],
        [0, 0, way]
      );
  }

  // Low plants behind them.
  b.use(0x4e4e4e);
  const places = [1.3, 2.1, 3.4, 4.5, 5.6, 6.6, 7.4, 8.5];

  for (const [i, u] of places.entries())
    wall.block(
      around(u, 0.25 + (i % 3) * 0.06),
      [GROUND, GROUND + 0.5 + (i % 2) * 0.16],
      -0.35,
      -0.75
    );
}

export const courtenayToilets: Civic = {
  id: "courtenay-toilets",
  name: "Kiosk, the old Courtenay Place toilets",
  osm: 916181723,
  site: [1748955.8, 5427225.7, 4.3],
  instead: "building",
  // The brick block's a building of its own in the council's survey, and the
  // glass shelter by it a solid block.
  gone: [
    {
      outline: [
        [-3.3, -7.9],
        [5.2, -4],
        [6, -0.4],
        [4.6, 2.6],
        [-4.6, -1.7],
        [-5, -5],
      ],
      high: 4,
    },
    {
      outline: [
        [-7.35, -10.5],
        [-9, -6.45],
        [-6.8, -5.5],
        [-5.1, -9.6],
      ],
      high: 3.4,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = plan(b);
    kiosk(front, glass);
    roof(front);
    canopy(front);
    railings(front);

    return { solid: b.build(), glass: glass.build() };
  },
};
