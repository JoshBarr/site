import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { panes, patch, slope } from "./southParts";
import type { Civic } from "./types";

// The infectious diseases hospital that Crichton and McKay drew, open from 1920
// and the SPCA's since 2014: brick and roughcast under half timbered gables,
// with two long wards out from it that have glass verandahs, and brick towers
// beside them that stand on arches.
//
// The front, the west end and the ward beside it are off Heritage New Zealand's
// two photos and its old one from the air. The rest is off the council's
// aerial photos of 2022, where trees hide the south ward: it's drawn as the
// north one is. The roofs, and the newer building behind, are the council's.
//
// Guessed: the windows of the west end's south side, and the left of the front,
// which the covered way hides.

const BRICK = 0x5c5c5c;
const CAST = 0xa8a8a8;
const BAND = 0x929292;
const GREEN = 0x464646;
const WHITE = 0xb4b4b4;
const BOARDS = 0xa0a0a0;
const IRON = 0x5e5e5e;
const RIB = 0x545454;
const DARK = 0x3e3e3e;
const FOOT = -5.5;
const EAVES = 4.85;

const around = (at: number, half: number): Span => [at - half, at + half];

/** A tall sash on a wall, dark green, with a fan of bricks over it. */
function light(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  { across = 1, bricks = true, up = [0.6] } = {}
) {
  const { b } = e;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  panes(e, glass, hole, {
    paint: GREEN,
    across,
    up,
    v: 0.11,
    frame: 0.08,
    thin: 0.06,
    lit: 0.4,
    seed: Math.round(l * 23 + low * 7 + e.length * 11),
  });

  if (!bricks) return;

  b.use(BRICK);
  e.shape(
    [
      [l - 0.04, high],
      [r + 0.04, high],
      [r + 0.16, high + 0.46],
      [l - 0.16, high + 0.46],
    ],
    0.12,
    0.03
  );
}

/** Brick to partway up its windows, a pale course, and roughcast over that. */
function wall(e: Elevation, u: Span, course = 3.05) {
  const { b } = e;
  b.use(BRICK);
  patch(e, u, [FOOT, course], 0.04);
  b.use(CAST);
  patch(e, u, [course, EAVES + 0.1], 0.04);
  b.use(BAND);
  e.block(u, [course - 0.1, course + 0.1], 0.09, 0.03);
  e.block(u, [0.95, 1.2], 0.12, 0.03);
}

/** Rafters' ends under the eaves. */
const rafters = (e: Elevation, [l, r]: Span) => {
  e.b.use(GREEN);
  e.row([l, r], [EAVES - 0.16, EAVES + 0.02], 0.4, 0.62, 0.07, 0.04);
  e.block([l, r], [EAVES - 0.02, EAVES + 0.14], 0.5, 0.36);
};

/** A gable of roughcast and dark timbers, with wide boards along its slopes. */
function gable(e: Elevation, [l, r]: Span, [low, peak]: Span, posts: number) {
  const { b } = e;
  const middle = (l + r) / 2;
  const pitch = (peak - low) / (middle - l);
  b.use(CAST);
  e.face(
    [
      [l, low, 0.05],
      [r, low, 0.05],
      [middle, peak, 0.05],
    ],
    [0, 0, 1]
  );
  b.use(GREEN);
  e.block([l, r], [low - 0.08, low + 0.14], 0.14, 0.04);

  for (let i = 1; i < posts; i++) {
    const u = l + ((r - l) * i) / posts;
    const top = peak - Math.abs(u - middle) * pitch;

    if (top > low + 0.3) patch(e, around(u, 0.055), [low + 0.1, top], 0.075);
  }

  e.band(
    [
      [l - 0.45, low - 0.45 * pitch + 0.02],
      [middle, peak + 0.02],
      [r + 0.45, low - 0.45 * pitch + 0.02],
    ],
    0.24,
    0.52,
    0
  );
}

interface Ward {
  /** The outer edge of its verandah, and how far in the ward's own wall is. */
  edge: readonly [Place, Place];
  deep: number;
  /** Its boards, up to the sills, and whether it's on piers under that. */
  apron: Span;
  piers?: boolean;
  /** How much of its roof is cut off at each end, where it turns a corner. */
  cut: Span;
  /** Parts of it that something else is in front of. */
  hidden?: Span;
}

const SILL = 1.7;
const LINTEL = 2.92;

/** A ward's long side: its glass verandah, and the small windows over that. */
function ward(b: ModelBuilder, glass: PaneBuilder, side: Ward) {
  const { edge, deep, apron, piers = false, cut, hidden = [-9, -9] } = side;
  const e = new Elevation(b, ...edge);
  const { length } = e;
  const all: Span = [0, length];
  const n = Math.max(3, Math.round(length / 2.7));

  // Its roof, under the ward's own.
  const [low, high] = [3.02, 3.42];

  const strip = ([p, q]: Span, lift: number) => {
    const at = (u: number, inner: boolean): Vec => {
      const turn = inner ? 1 : 0;

      const along = Math.min(
        Math.max(u, cut[0] * turn),
        length - cut[1] * turn
      );

      return e.at([along, (inner ? high : low) + lift, inner ? -deep : 0.3]);
    };

    slope(b, [at(p, false), at(q, false), at(q, true), at(p, true)]);
  };

  b.use(IRON);
  strip([-0.2, length + 0.2], 0);
  b.use(RIB);

  for (let u = cut[0] + 0.4; u < length - cut[1]; u += 1.1)
    strip(around(u, 0.03), 0.012);
  b.use(WHITE);
  e.block([-0.25, length + 0.25], [2.9, 3.04], 0.32, 0);

  for (let i = 0; i < n; i++) {
    const [l, r] = [i, i + 1].map((k) => (length * k) / n);

    if (l > hidden[0] && r < hidden[1]) continue;

    // Three lights to a bay, between posts.
    const hole: Opening = { u: [l, r], y: [SILL, LINTEL] };
    e.glaze(glass, hole, {
      v: 0,
      across: 1,
      lit: 0.4,
      seed: i * 7 + Math.round(length * 3),
      glow: 0x68,
    });
    b.use(WHITE);

    for (const share of [1 / 3, 2 / 3])
      patch(e, around(l + (r - l) * share, 0.035), hole.y, 0.015);
    patch(e, hole.u, [2.44, 2.49], 0.012);
    e.block(around(l, 0.07), [apron[0], 3], 0.05, 0, "upright");

    if (!piers) {
      // On the yard's side each bay has a curved head.
      for (const way of [-1, 1]) {
        const u = way < 0 ? l + 0.07 : r - 0.07;
        e.face(
          [
            [u, 2.95, 0.03],
            [u, 2.42, 0.03],
            [u - way * 0.14, 2.7, 0.03],
            [u - way * 0.62, 2.95, 0.03],
          ],
          [0, 0, 1]
        );
      }

      continue;
    }

    // Under the boards, brick piers with lattice between them.
    b.use(BRICK);
    e.block(around(l, 0.3), [FOOT, apron[0]], 0.02, -0.3, "upright");
    b.use(0x7e7e7e);
    patch(e, [l + 0.3, r - 0.3], [FOOT, apron[0]], -0.2);
  }

  b.use(BOARDS);
  patch(e, all, apron, 0);
  b.use(0x828282);

  for (let y = apron[0] + 0.22; y < apron[1] - 0.1; y += 0.22)
    patch(e, all, [y, y + 0.025], 0.006);
  b.use(WHITE);
  e.block(all, [SILL - 0.07, SILL], 0.08, 0);

  // Over it, the ward's own wall, and its windows by turns wide and narrow.
  const inner = new Elevation(
    b,
    e.place(cut[0], 0.05 - deep),
    e.place(length - cut[1], 0.05 - deep)
  );

  b.use(CAST);
  patch(inner, [0, inner.length], [3.2, EAVES], 0);
  const many = Math.round(inner.length / 2.75);

  for (let i = 0; i < many; i++) {
    const u = ((i + 0.5) * inner.length) / many;
    light(
      inner,
      glass,
      { u: around(u, i % 3 === 2 ? 0.28 : 0.52), y: [3.52, 4.6] },
      { across: i % 3 === 2 ? 1 : 2, bricks: false, up: [] }
    );
  }

  b.use(GREEN);
  inner.block([0, inner.length], [EAVES - 0.1, EAVES + 0.08], 0.42, 0.3);
}

/** The front: an arched door under a small gable, between tall windows. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-21.8, 14.85], [-10.1, 24.35]);
  const middle = 7.55;
  const all: Span = [0, e.length];
  wall(e, all);
  rafters(e, [0, middle - 3.1]);
  rafters(e, [middle + 3.1, e.length]);

  const door: Opening = { u: around(middle, 0.95), y: [0.4, 4], rise: 0.95 };
  const arch = head(door);
  b.use(GREEN);
  e.face(
    [
      [door.u[0], 0.4, 0.07],
      [door.u[1], 0.4, 0.07],
      ...arch.toReversed().map(([u, y]) => [u, y, 0.07] as const),
    ],
    [0, 0, 1]
  );

  // Its two leaves, and the lights round and over them.
  b.use(0x585858);

  for (const side of [-0.31, 0.31])
    patch(e, around(middle + side, 0.29), [0.45, 2.7], 0.09);
  b.use(0x808080, 0x5a5a5a);

  for (const side of [-0.31, 0.31])
    patch(e, around(middle + side, 0.17), [1.5, 2.5], 0.1);

  for (const [u, half, top] of [
    [-0.62, 0.24, 3.4],
    [0, 0.32, 3.8],
    [0.62, 0.24, 3.4],
  ])
    patch(e, around(middle + u, half), [2.86, top], 0.09);
  b.use(BRICK);
  e.surround(door, 0.34, 0.16, 0.04);
  b.use(BAND);
  e.block(around(middle, 0.16), [3.98, 4.5], 0.24, 0.1);
  gable(e, around(middle, 2.95), [4.85, 6.75], 13);

  const tall: Span = [1.25, 3.85];
  light(e, glass, { u: around(middle + 3.15, 0.95), y: tall }, { across: 3 });
  light(e, glass, { u: around(middle - 3.15, 0.95), y: tall }, { across: 3 });
  light(e, glass, { u: around(middle + 5.95, 0.36), y: tall });
  light(e, glass, { u: around(middle - 5.95, 0.36), y: tall });

  // Notices by the door, steps up to it, and a lamp.
  b.use(WHITE);

  for (const side of [-1.72, 1.72])
    e.block(around(middle + side, 0.26), [1.6, 2.7], 0.1, 0.04);
  b.use(0x808080);

  for (const [out, y] of [
    [1, 0.4],
    [1.4, 0.24],
    [1.8, 0.08],
  ])
    e.block(around(middle, 1.5), [-0.8, y], out, 0.04);
  b.use(BRICK);

  for (const side of [-1.65, 1.65])
    e.block(around(middle + side, 0.15), [-0.8, 0.75], 1.9, 0.04);
  b.use(0x808080, 0xffffff);
  e.block(around(middle, 0.12), [4.55, 4.8], 0.42, 0.2);

  // The wide gable round the corner, on the car park.
  const south = new Elevation(b, [-10.05, 25.8], [-1.15, 23.42]);
  wall(south, [0, south.length]);
  gable(south, [-0.05, south.length + 0.05], [4.95, 7.55], 17);
  light(south, glass, { u: [1.45, 3.05], y: tall }, { across: 2 });
  light(south, glass, { u: [5.05, 7.35], y: tall }, { across: 3, up: [0.74] });

  const corner = new Elevation(b, [-10.12, 24.35], [-10.05, 25.8]);
  wall(corner, [0, corner.length]);
}

/** The west end: two floors of brick, where the ground falls away. */
function west(b: ModelBuilder, glass: PaneBuilder) {
  const end = new Elevation(b, [-34.32, 5.85], [-34.85, 14.25]);
  const north = new Elevation(b, [-21.6, 6.55], [-34.32, 5.85]);
  const south = new Elevation(b, [-34.85, 14.25], [-21.9, 14.95]);
  const upper: Span = [1.35, 4.15];
  const lower: Span = [-2.35, -0.25];

  for (const e of [end, north, south]) {
    wall(e, [0, e.length], 3.2);
    b.use(BAND);
    e.block([0, e.length], [0.72, 0.95], 0.1, 0.03);
  }

  for (const u of [1.95, 6.35])
    light(end, glass, { u: around(u, 0.5), y: upper });

  for (const u of [1.95, 4.4, 6.35])
    light(end, glass, { u: around(u, 0.45), y: lower });
  gable(end, [-0.1, end.length + 0.1], [4.95, 7.5], 15);

  for (const e of [north, south]) {
    const way = e === north ? 1 : -1;
    const at = (u: number) => (way > 0 ? u : e.length - u);
    rafters(e, [0, e.length]);

    for (const u of [4.6, 7.7, 11.1])
      light(e, glass, { u: around(at(u), 0.38), y: upper });

    for (const u of [7.7, 11.6])
      light(e, glass, { u: around(at(u), 0.38), y: lower });
  }

  // On the north side, a door by the foot of the white stairs down.
  b.use(0x5e5e5e);
  patch(north, [9.4, 10.4], [-2.75, -0.3], 0.07);
  b.use(DARK);
  patch(north, [0.5, 1.4], [1.1, 3.15], 0.07);
  b.use(0x8e8e8e);
  north.block([0.2, 1.8], [0.85, 1.05], 1.3, 0.04);

  for (let i = 0; i < 11; i++) {
    const [u, y] = [1.8 + i * 0.42, 0.85 - i * 0.31];
    north.block([u, u + 0.44], [y - 0.14, y], 1.3, 0.1);
  }

  b.use(WHITE);

  const [foot, drop] = [6.4, 3.42];

  for (const rise of [0.08, 0.5, 0.95])
    for (const facing of [1, -1])
      north.face(
        [
          [1.8, 1 + rise, 1.32],
          [foot, 1 + rise - drop, 1.32],
          [foot, 1.09 + rise - drop, 1.32],
          [1.8, 1.09 + rise, 1.32],
        ],
        [0, 0, facing]
      );

  for (const share of [0, 0.33, 0.67, 1]) {
    const y = 1 - share * drop;
    north.block(
      around(1.8 + (foot - 1.8) * share, 0.05),
      [y, y + 1.05],
      1.36,
      1.27
    );
  }
}

/** A brick tower of washrooms beside a ward, on low arches. */
function tower(b: ModelBuilder, glass: PaneBuilder, corners: readonly Place[]) {
  for (let i = 1; i < corners.length; i++) {
    const e = new Elevation(b, corners[i - 1], corners[i]);
    const all: Span = [-0.04, e.length + 0.04];
    const middle = e.length / 2;
    b.use(BRICK);
    patch(e, all, [FOOT, 4.85], 0.05);
    b.use(BAND);
    e.block(all, [4.32, 4.52], 0.12, 0.04);
    e.block(all, [0.85, 1.08], 0.12, 0.04);
    b.use(0x747474);
    e.block(all, [4.8, 4.92], 0.13, -0.3);

    for (const side of [-0.95, 0.95])
      light(
        e,
        glass,
        { u: around(middle + side, 0.27), y: [2, 3.35] },
        { bricks: false }
      );

    const arch: Opening = {
      u: around(middle, 1.05),
      y: [FOOT, -0.35],
      rise: 0.8,
    };

    b.use(DARK);
    e.face(
      [
        [arch.u[0], FOOT, 0.06],
        [arch.u[1], FOOT, 0.06],
        ...head(arch)
          .toReversed()
          .map(([u, y]) => [u, y, 0.06] as const),
      ],
      [0, 0, 1]
    );
    b.use(0x6c6c6c);
    e.band(head(arch), 0.24, 0.09, 0.05);
  }
}

const N_WEST: Place = [-20.45, -39.9];
const N_EAST: Place = [-7.65, -39.2];
const E_NORTH: Place = [39.05, -2.5];
const E_SOUTH: Place = [42.75, 10.45];

const WARDS: Ward[] = [
  {
    edge: [N_WEST, [-22.95, 5.7]],
    deep: 1.25,
    apron: [0.85, SILL],
    piers: true,
    cut: [2.6, 0],
    hidden: [17.6, 24.6],
  },
  { edge: [N_EAST, N_WEST], deep: 2.5, apron: [0.2, SILL], cut: [2.5, 1.2] },
  {
    edge: [[-9.95, 4.1], N_EAST],
    deep: 2.5,
    apron: [-0.6, SILL],
    cut: [0, 2.6],
  },
  {
    edge: [E_NORTH, [-2, 10.15]],
    deep: 2.6,
    apron: [-0.6, SILL],
    cut: [2.8, 0],
  },
  {
    edge: [E_SOUTH, E_NORTH],
    deep: 2.85,
    apron: [0.4, SILL],
    piers: true,
    cut: [1.2, 2.6],
  },
  {
    edge: [[0.2, 22.1], E_SOUTH],
    deep: 1.25,
    apron: [0.85, SILL],
    piers: true,
    cut: [0, 2.8],
  },
];

export const feverHospital: Civic = {
  id: "fever-hospital",
  name: "Old Fever Hospital",
  osm: 968944142,
  site: [1749583.4, 5425661.7, 88.6],
  // The wards' verandahs, which are plain walls and too high in the council's
  // block, and a stray slope beside the front. The roofs over them stay.
  gone: [
    {
      outline: [
        [-24, 6.1],
        [-21.2, -40.7],
        [-6.9, -40],
        [-9.2, 4.6],
        [-13, 5.4],
      ],
      high: 4.45,
    },
    {
      outline: [
        [-2.9, 9.5],
        [39.5, -3.3],
        [43.7, 11],
        [0, 22.9],
        [-2.6, 13],
      ],
      high: 4.45,
    },
    {
      outline: [
        [-0.9, 21.4],
        [6.4, 23.4],
        [5.8, 26],
        [-0.8, 24.2],
      ],
      high: 4.6,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const side of WARDS) ward(b, glass, side);

    // The gables at the wards' far ends, over their verandahs.
    gable(
      new Elevation(b, [-10.1, -36.95], [-19.4, -37.4]),
      [0, 9.3],
      [4.95, 7.55],
      14
    );
    gable(
      new Elevation(b, [39.7, 9.55], [37.2, 0.9]),
      [0, 9],
      [4.95, 7.55],
      14
    );

    front(b, glass);
    west(b, glass);
    tower(b, glass, [
      [-22.2, -20.1],
      [-25.15, -23.4],
      [-29.55, -19.4],
      [-25.65, -15.05],
      [-22.3, -18.1],
    ]);
    tower(b, glass, [
      [10.9, 19.85],
      [8.8, 23.9],
      [13.4, 26.35],
      [16.05, 21.2],
      [12.5, 19.5],
    ]);
    tower(b, glass, [
      [30.2, 13.9],
      [28.6, 17.1],
      [32.7, 19.25],
      [34.35, 16],
      [31.6, 14.6],
    ]);

    return { solid: b.build(), glass: glass.build() };
  },
};
