import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { backed, bars, between, leaves, walls } from "./courtenayEast";
import { awning, clearOf, edged, flank, SUNK } from "./courtenayParts";
import { moved, pilaster, sashes, turned } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 28 Courtenay Place, 1906: a little white front with everything on it picked
// out in dark grey. Three arches between pairs of leafy pilasters, a curved
// pediment with scrolls in it, shells on its corners and an urn on top, and a
// deck on its verandah.
//
// All of it is off two agents' photos: Bayleys' of 2024 for the front, the
// deck and the shop, and CBRE's from the air for the parapet and the tables.
// Its widths are off the council's textured survey. The council's block stops
// at 8.9 m, so the parapet's top, the pedestal and the urn are built here.
//
// The bar that was here has gone and it was to let, so its board's plain.
// Guessed: how high the urn is, from how it lines up with next door.

const WHITE = 0xbcbcbc;
const DARK = 0x4a4a4a;
const FRAME = 0x505050;

const START: Place = [-9.71, 12.69];
const END: Place = [-2, 14.86];

const EDGE: readonly Place[] = [
  [-10.5, 16.16],
  [-2.9, 18.08],
];

const DECK = 4.34;
const COPING = 9.12;

const SMALL: readonly Opening[] = [
  { u: [1.02, 2.12], y: [4.95, 7.1], rise: 0.55 },
  { u: [6.08, 7.18], y: [4.95, 7.1], rise: 0.55 },
];

const MIDDLE: Opening = { u: [3.02, 5.18], y: [DECK, 7.12], rise: 1.08 };

/** The four pairs of pilasters. */
const PAIRS = [0.42, 2.52, 5.68, 7.58];

/** The mouldings round an arch: a dark one over a pale one, and its key. */
function arch(front: Elevation, hole: Opening, impost: number) {
  const { b } = front;
  const line = head(hole);
  const [l, r] = hole.u;
  const middle = (l + r) / 2;
  const spring = line[0][1];
  const top = hole.y[1];

  b.use(WHITE);
  front.band(line, 0.09, 0.05);
  b.use(DARK);
  const wider = { u: [l - 0.09, r + 0.09], rise: (hole.rise ?? 0) + 0.09 };
  front.band(
    head({ u: [wider.u[0], wider.u[1]], y: [0, top + 0.09], rise: wider.rise }),
    0.13,
    0.13
  );
  front.shape(
    [
      [middle - 0.08, top - 0.02],
      [middle + 0.08, top - 0.02],
      [middle + 0.15, top + 0.38],
      [middle - 0.15, top + 0.38],
    ],
    0.22
  );

  for (const u of [l - 0.15, r + 0.15])
    pilaster(front, u, impost, [spring - impost * 2.2, spring], 0.09, {
      tone: DARK,
      order: "leaves",
    });
}

/** Scrolls and leaves in relief, either way from a boss in the middle. */
function scrollwork(front: Elevation, [u, y]: Span, wide: number, v: number) {
  front.disc(u, y + 0.07, 0.15, v + 0.09, { sides: 8, back: v });

  for (const side of [-1, 1])
    for (const [k, [out, up, size]] of [
      [0.2, 0.03, 0.1],
      [0.42, -0.03, 0.12],
      [0.66, -0.07, 0.09],
      [0.86, -0.1, 0.06],
    ].entries()) {
      const at = u + side * out * wide;
      front.shape(
        [
          [at - size * 1.5, y + up],
          [at, y + up - size * 0.8],
          [at + size * 1.5, y + up + size * 0.2],
          [at + side * size * 0.4, y + up + size],
        ],
        v + (k % 2 ? 0.04 : 0.065),
        v
      );
    }
}

function upper(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;
  b.use(WHITE);
  front.skin([0, length], [3.4, 8.7], 0, [...SMALL, MIDDLE], SUNK - 0.06);

  for (const hole of SMALL) {
    sashes(front, glass, hole, { v: SUNK, paint: FRAME, lit: 0.5, seed: 28 });
    arch(front, hole, 0.1);
    b.use(WHITE);
    front.block([hole.u[0] - 0.08, hole.u[1] + 0.08], [4.83, 4.95], 0.09);
  }

  // The middle one has a door between two lights, whose sills are solid.
  sashes(front, glass, MIDDLE, {
    v: SUNK,
    paint: FRAME,
    meet: 0,
    lit: 0.5,
    seed: 28,
  });

  for (const u of [3.62, 4.58])
    front.block(around(u, 0.06), [DECK, 6.95], SUNK + 0.08, SUNK, "upright");
  bar(front, MIDDLE.u, [6.28, 6.38], SUNK + 0.08, SUNK);
  patch(front, [3.68, 4.52], [DECK, 4.95], SUNK + 0.04);
  arch(front, MIDDLE, 0.12);
  b.use(WHITE);

  for (const u of [
    [3.02, 3.56],
    [4.64, 5.18],
  ] satisfies Span[])
    front.block(u, [DECK, 5], 0.05, SUNK);

  // Leaves in the corners over the arch, in dark frames.
  b.use(DARK);

  for (const side of [-1, 1]) {
    const at = (out: number): number => 4.1 + side * out;
    front.shape(
      [
        [at(1.16), 7.34],
        [at(1.16), 6.98],
        [at(0.66), 7.34],
      ],
      0.05
    );
    front.disc(at(1.02), 7.24, 0.08, 0.1, { sides: 6, back: 0.05 });
  }

  for (const u of PAIRS) {
    b.use(WHITE);
    front.block(around(u, 0.33), [DECK, 7.1], 0.06, 0, "upright");
    front.block(around(u, 0.38), [DECK, 4.62], 0.12);

    for (const side of [-1, 1]) {
      b.use(WHITE);
      front.block(
        around(u + side * 0.17, 0.12),
        [4.62, 7.14],
        0.12,
        0.06,
        "upright"
      );
      pilaster(front, u + side * 0.17, 0.15, [7.12, 7.46], 0.11, {
        tone: DARK,
        order: "leaves",
      });
    }
  }
}

/** What's over the pilasters: ledges, the curved pediment and the parapet. */
function parapet(front: Elevation) {
  const { b, length } = front;
  const all: Span = [-0.02, length + 0.02];

  b.use(DARK);
  front.moulding(all, [
    [0, 7.46],
    [0.13, 7.46],
    [0.17, 7.6],
    [0, 7.6],
  ]);

  for (const u of PAIRS) {
    b.use(WHITE);
    front.block(around(u, 0.38), [7.6, 7.95], 0.16);
    b.use(DARK);
    front.row(around(u, 0.3), [7.66, 7.9], 0.166, 0.12, 0.055);
  }

  front.moulding(all, [
    [0, 7.95],
    [0.2, 7.95],
    [0.24, 8.02],
    [0.34, 8.08],
    [0.34, 8.15],
    [0, 8.15],
  ]);

  // The pediment's curve, with a pale strip between its two dark ones.
  const curve = Array.from({ length: 11 }, (_, i): Span => {
    const t = i / 5 - 1;

    return [4.1 + 1.8 * t, 8.15 + 0.51 * (1 - t * t)];
  });

  b.use(0x9c9c9c);
  front.shape([...curve].reverse(), 0.05);
  b.use(DARK);
  front.band(curve, 0.07, 0.2);
  b.use(WHITE);
  front.band(
    curve.map(([u, y]) => [u, y + 0.07]),
    0.07,
    0.26,
    0,
    false
  );
  b.use(DARK);
  front.band(
    curve.map(([u, y]) => [u, y + 0.14]),
    0.08,
    0.34
  );
  scrollwork(front, [4.1, 8.33], 1.15, 0.05);

  b.use(DARK);

  for (const span of [
    [0, 2.2],
    [6, length],
  ] satisfies Span[])
    front.block(span, [8.52, 8.58], 0.06);

  // The parapet itself, which the council's block hasn't got.
  b.use(WHITE);
  front.block([0, length], [8.7, COPING - 0.12], 0, -0.4, "upright");
  backed(front, [0, length], [8.6, COPING], -0.4);
  b.use(DARK);
  front.block(all, [COPING - 0.12, COPING], 0.12, -0.44);

  // Its ends come forward a little, each with a shell in a half-round top.
  for (const u of [0.42, length - 0.42]) {
    b.use(WHITE);
    front.block(around(u, 0.4), [8.15, COPING - 0.12], 0.08);

    const shell = head({
      u: [u - 0.36, u + 0.36],
      y: [0, COPING + 0.36],
      rise: 0.36,
    });

    front.shape([...shell].reverse(), 0.1, -0.4);
    backed(front, around(u, 0.36), [COPING, COPING + 0.02], -0.4);
    front.b.use(WHITE);
    front.face(
      shell.map(([p, y]) => [p, y, -0.4] as const),
      [0, 0, -1]
    );
    b.use(DARK);

    // Its ribs spread from the middle of its foot.
    for (let i = 0; i < 5; i++) {
      const [p, q] = [i + 0.12, i + 0.88].map((n) => (Math.PI * n) / 5);
      front.shape(
        [
          [u, COPING + 0.03],
          [u + Math.cos(p) * 0.27, COPING + 0.03 + Math.sin(p) * 0.27],
          [u + Math.cos(q) * 0.27, COPING + 0.03 + Math.sin(q) * 0.27],
        ],
        0.13,
        0.1
      );
    }
  }
}

/** The pedestal in the middle, its scrolls and shells, and its urn. */
function crown(front: Elevation) {
  const { b } = front;
  const foot = COPING;
  b.use(WHITE);
  front.block([3.35, 4.85], [foot, 9.72], 0.08, -0.45);
  backed(front, [3.35, 4.85], [foot, 9.72], -0.45);
  b.use(DARK);

  for (const y of [foot + 0.1, 9.6])
    patch(front, [3.5, 4.7], around(y, 0.02), 0.086);

  for (const u of [3.52, 4.68])
    patch(front, around(u, 0.02), [foot + 0.1, 9.6], 0.086);
  front.block([3.27, 4.93], [9.72, 9.8], 0.18, -0.5);
  backed(front, [3.27, 4.93], [9.72, 9.8], -0.5);
  b.use(WHITE);
  front.block([3.68, 4.52], [9.8, 10.1], 0.04, -0.4);
  backed(front, [3.68, 4.52], [9.8, 10.1], -0.4);
  front.block([3.86, 4.34], [10.1, 10.18], 0, -0.36);
  b.use(DARK);

  for (const side of [-1, 1]) {
    const at = (out: number): number => 4.1 + side * out;
    // A carved scroll that sweeps down to the coping.
    front.shape(
      [
        [at(0.75), foot],
        [at(1.65), foot],
        [at(1.5), foot + 0.14],
        [at(1.2), foot + 0.24],
        [at(0.95), foot + 0.46],
        [at(0.75), foot + 0.56],
      ],
      0.02,
      -0.2
    );
    front.disc(at(1.4), foot + 0.1, 0.11, 0.07, { sides: 7, back: 0.02 });
    front.disc(at(0.95), foot + 0.24, 0.15, 0.08, { sides: 8, back: 0.02 });
    // And half a shell on the shoulder.
    front.shape(
      [
        [at(0.42), 9.8],
        [at(0.76), 9.8],
        [at(0.72), 9.95],
        [at(0.6), 10.07],
        [at(0.42), 10.12],
      ],
      0.02,
      -0.3
    );
  }

  const behind = walls(b, [front.place(8, -0.2), front.place(0, -0.2)])[0];
  b.use(0x5a5a5a);

  for (const [wall, u, v] of [
    [front, 4.1, -0.2],
    [behind, 3.9, 0],
  ] as const)
    turned(
      wall,
      [u, v],
      [
        [10.18, 0.15],
        [10.24, 0.06],
        [10.34, 0.08],
        [10.46, 0.2],
        [10.66, 0.25],
        [10.7, 0.2],
        [10.76, 0.22],
        [10.84, 0.12],
        [10.94, 0.02],
      ]
    );

  for (const side of [-1, 1])
    front.block(around(4.1 + side * 0.26, 0.03), [10.56, 10.74], -0.17, -0.23);
}

/** The deck on the verandah: its rail, and tall white tables. */
function deck(front: Elevation) {
  const { b, length } = front;
  const [near, far] = moved(EDGE, -0.14);

  const rails = walls(b, [
    front.place(0.12, 0.05),
    near,
    far,
    front.place(length - 0.12, 0.05),
  ]);

  for (const rail of rails) {
    b.use(DARK);
    rail.block([0, rail.length], [5.28, 5.36], 0.04, -0.04);
    backed(rail, [0, rail.length], [5.28, 5.36], -0.04);
    bars(rail, [0.05, rail.length - 0.05], [4.42, 5.28], 0, 0.15, 0.04);
    bars(rail, [0.05, rail.length - 0.05], [DECK, 5.28], 0.012, 1.8, 0.1);
    rail.block([0, rail.length], [4.42, 4.47], 0.02, -0.02);
  }

  for (const [u, v] of [
    [1.5, 1.7],
    [3, 0.95],
    [6.3, 2.1],
  ]) {
    b.use(0xa8a8a8);
    front.block([u - 0.6, u + 0.6], [5.32, 5.38], v + 0.32, v - 0.32);

    for (const p of [u - 0.55, u + 0.49])
      for (const q of [v - 0.3, v + 0.24])
        front.block([p, p + 0.06], [DECK, 5.32], q + 0.06, q, "upright");
  }
}

function shop(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  const windows: readonly Opening[] = [
    { u: [1, 2.6], y: [0.62, 3.1] },
    { u: [4.25, 5.95], y: [0.62, 3.1] },
  ];

  const door: Opening = { u: [2.78, 4.07], y: [-0.08, 3.1] };
  const side: Opening = { u: [6.75, 7.55], y: [-0.08, 3], rise: 0.4 };
  b.use(WHITE);
  front.skin(
    [0, length],
    [-0.9, 3.4],
    0,
    [...windows, door, side],
    SUNK - 0.06
  );

  for (const hole of windows) {
    const [l, r] = hole.u;
    sashes(front, glass, hole, {
      v: SUNK,
      paint: FRAME,
      meet: 0.32,
      lit: 0.6,
      glow: 0x60,
      seed: 281,
      frame: 0.05,
    });

    for (const share of [1 / 3, 2 / 3])
      bar(
        front,
        around(l + (r - l) * share, 0.03),
        [1.42, 3.1],
        SUNK + 0.06,
        SUNK
      );
    // Frosted, in its lower light.
    b.use(0x868686);
    patch(front, [l + 0.05, r - 0.05], [0.72, 1.36], SUNK + 0.02);
    b.use(FRAME);
    front.surround(hole, 0.16, 0.05);
    front.block([l - 0.16, r + 0.16], [0.44, 0.62], 0.07);
  }

  leaves(front, glass, door, {
    count: 2,
    paint: FRAME,
    v: SUNK,
    panel: 0.3,
    over: 0.6,
    lit: 0.6,
    seed: 281,
  });
  b.use(0x8a8a8a);
  patch(front, side.u, [2.05, 3], SUNK);
  b.use(0x606060);
  front.block(side.u, [-0.08, 2.05], SUNK + 0.03, SUNK - 0.06);

  b.use(0x5a5a5a);

  for (const span of [
    [0, 2.78],
    [4.07, 6.75],
    [7.55, length],
  ] satisfies Span[])
    front.block(span, [-0.9, 0.1], 0.03, -0.02);
}

export const courtenay28: Civic = {
  id: "courtenay-28",
  name: "28 Courtenay Place",
  osm: 293131743,
  site: [1749256.1, 5427126.9, 3],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, START, END);
    const { length } = front;

    upper(front, glass);
    parapet(front);
    crown(front);
    shop(front, glass);
    b.use(WHITE);
    flank(front, 0, -1, [-0.9, COPING], 0, -0.4);
    flank(front, length, 1, [-0.9, COPING], 0, -0.4);

    const near = [front.place(0, 0), front.place(length, 0)];
    b.use(0x606060);
    between(b, near, EDGE, DECK);
    b.use(0x4c4c4c);
    between(b, near, EDGE, 4, false);
    edged(b, EDGE, [3.5, 4.38], 0x444444);
    deck(front);
    awning(front, [0, length], {
      slab: [4, DECK],
      out: 3.3,
      lamps: [1.8, 4.1, 6.4],
      stays: [
        [0.6, 6.9],
        [length - 0.6, 6.9],
      ],
      stay: 0x606060,
    });

    return { solid: b.build(), glass: glass.build() };
  },
};
