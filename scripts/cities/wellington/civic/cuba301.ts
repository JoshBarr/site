import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { pediment, pilaster, sashes } from "./cubaParts";
import { type Elevation, type Opening, type Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { slab } from "./southCubaParts";
import { lamps } from "./upperCubaParts";
import type { Civic } from "./types";
import {
  bow,
  climbing,
  level,
  porchLamp,
  quoins,
  step,
  turning,
} from "./webbCubaParts";

// 301 to 303 Cuba Street: three storeys on a narrow front, from 1907, in pale
// lilac and white with dark stones at its corners. There's an iron balcony
// that bows out from the middle window of each floor, and a curved gable stands
// on top. The Cuba St Superette is downstairs, under 295's verandah.
//
// The council's block is behind it, without its front wall. It's off Anika
// Klee's photo for Heritage New Zealand (2009), and what can be seen of it
// along the street in a letting agent's photos (2022).
//
// Guessed: the pattern of the balconies' iron, and the shop as it is now. The
// stone over the pointed gable has a date that can't be read, so it's blank.

const LILAC = 0x9a9a9a;
const WHITE = 0xb4b4b4;
const MAUVE = 0x868686;
const DARK = 0x5a5a5a;
const IRON = 0x8c8c8c;
const BLACK = 0x424242;

const LINE: Place[] = [
  [-9.32, -7.35],
  [-11.81, -1.82],
];

/** How far along the street from 295's north end it starts. */
const FROM = 11.7;

const MIDDLE = 3.03;
const SIDES = [1.18, 4.88];
const FIRST: Span = [5.25, 6.9];
const SECOND: Span = [8.62, 10.42];
const CORNICE = 11.32;
const TOP = 12.82;

const ground = (u: number) => 0.18 + u * 0.075;

const windows = (y: Span): Opening[] =>
  [SIDES[0], MIDDLE, SIDES[1]].map((u) => ({ u: around(u, 0.5), y }));

/** A ledge along the front: `out` m, and as deep as its two heights. */
function string(wall: Elevation, [low, high]: Span, out: number) {
  wall.moulding(
    [-0.02, wall.length + 0.02],
    [
      [0, low],
      [out * 0.5, low + (high - low) * 0.25],
      [out, low + (high - low) * 0.6],
      [out, high - 0.02],
      [0, high + 0.03],
    ]
  );
}

function storeys(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];
  const holes = [...windows(FIRST), ...windows(SECOND)];
  b.use(LILAC);
  wall.skin(all, [4, CORNICE + 0.2], 0, holes, -0.22);
  ends(wall, all, [-1.2, TOP], 0, -0.6);

  for (const [i, hole] of holes.entries()) {
    const middle = i % 3 === 1;
    sashes(wall, glass, hole, {
      v: -0.15,
      paint: middle ? MAUVE : WHITE,
      lit: 0.6,
      frame: 0.07,
    });
    b.use(middle ? MAUVE : WHITE);
    wall.surround(hole, middle ? 0.24 : 0.18, 0.05);
  }

  // The middle windows are in one strip of mauve, up to the cornice.
  b.use(MAUVE);

  for (const y of [
    [4.4, FIRST[0]],
    [7.66, SECOND[0]],
    [SECOND[1] + 0.24, CORNICE],
  ] satisfies Span[])
    wall.block(around(MIDDLE, 0.74), y, 0.045);

  b.use(WHITE);
  string(wall, [FIRST[0] - 0.24, FIRST[0] - 0.06], 0.13);
  string(wall, [7.42, 7.62], 0.22);
  string(wall, [SECOND[0] - 0.24, SECOND[0] - 0.06], 0.16);
  string(wall, [CORNICE, CORNICE + 0.24], 0.28);
  // The first floor's string goes up over the middle window.
  const curve = bow(MIDDLE, 0.92, 7.56, 0.36);
  b.use(LILAC);
  wall.shape(curve, 0.08);
  b.use(WHITE);
  wall.band(curve, 0.13, 0.24);
  // And the cornice goes up to a point over the top one.
  b.use(DARK);
  wall.block(around(MIDDLE, 1.36), [CORNICE - 0.06, CORNICE + 0.06], 0.34);
  pediment(wall, around(MIDDLE, 1.42), [CORNICE + 0.22, CORNICE + 1.1], {
    v: 0.16,
    back: 0,
    out: 0.24,
    thick: 0.24,
    tone: WHITE,
    field: MAUVE,
  });

  for (const u of [0.22, length - 0.22]) {
    quoins(wall, around(u, 0.22), [4.3, 7.42], 0.07, 8, [DARK, 0x7a7a7a]);
    b.use(DARK);
    wall.block(around(u, 0.22), [7.66, SECOND[0] - 0.26], 0.07);
    pilaster(wall, u, 0.2, [SECOND[0] - 0.02, CORNICE], 0.09, {
      tone: LILAC,
      grooves: 4,
    });
  }

  // The dark band over the verandah.
  b.use(BLACK);
  wall.moulding(all, [
    [0, 4],
    [0.1, 4.04],
    [0.22, 4.2],
    [0.22, 4.3],
    [0, 4.36],
  ]);
}

function parapet(wall: Elevation) {
  const { b, length } = wall;
  const back = -0.3;
  b.use(LILAC);
  slab(wall, [0, length], [CORNICE + 0.2, TOP - 0.06], [back, 0.01]);
  b.use(WHITE);
  slab(wall, [0, length], [TOP - 0.1, TOP], [back - 0.05, 0.09]);

  for (const u of [0.24, length - 0.24]) {
    b.use(LILAC);
    slab(
      wall,
      around(u, 0.22),
      [CORNICE + 0.25, TOP + 0.1],
      [back - 0.04, 0.1]
    );
    b.use(0x7c7c7c);
    wall.row(around(u, 0.15), [CORNICE + 0.5, TOP - 0.02], 0.11, 0.085, 0.035);
    b.use(WHITE);
    slab(wall, around(u, 0.29), [TOP + 0.1, TOP + 0.22], [back - 0.1, 0.17]);
  }

  for (const side of [-1, 1])
    pilaster(
      wall,
      MIDDLE + side * 0.98,
      0.19,
      [CORNICE + 0.25, TOP + 0.02],
      0.09,
      { tone: 0xa8a8a8, grooves: 3 }
    );

  b.use(0xaeaeae);
  wall.block(around(MIDDLE, 0.52), [CORNICE + 0.98, TOP - 0.12], 0.05);
  b.use(WHITE);
  slab(wall, around(MIDDLE, 1.36), [TOP, TOP + 0.12], [back - 0.05, 0.2]);

  const curve = bow(MIDDLE, 1.18, TOP + 0.12, 0.58);

  b.use(LILAC);

  for (const [v, way] of [
    [0.05, 1],
    [back, -1],
  ])
    wall.face(
      curve.map(([u, y]) => [u, y, v] as const),
      [0, 0, way]
    );
  b.use(WHITE);
  wall.band(curve, 0.16, 0.22, back - 0.05);
}

/** An iron balcony that bows out from a window, its bars rounder at the foot. */
function bowed(wall: Elevation, foot: number) {
  const { b } = wall;
  const steps = 14;
  const [wide, deep, high] = [1.02, 0.52, 1.02];

  const at = (i: number, share: number, y: number) => {
    const angle = (Math.PI * i) / steps;

    return [
      MIDDLE - Math.cos(angle) * wide * share,
      foot + y,
      0.04 + Math.sin(angle) * deep * share,
    ] as const;
  };

  const plate = Array.from({ length: steps + 1 }, (_, i) => at(i, 0.82, 0));
  b.use(0x747474);
  wall.face(plate, [0, 1, 0]);
  wall.face(
    plate.map(([u, y, v]) => [u, y - 0.05, v] as const),
    [0, -1, 0]
  );
  b.use(IRON);

  for (let i = 0; i <= steps; i++) {
    const [s, c] = [
      Math.sin((Math.PI * i) / steps),
      Math.cos((Math.PI * i) / steps),
    ];

    // Out at the foot, in at the waist, and out again to the rail.
    for (const [p, q, low, up] of [
      [0.82, 1.04, 0, 0.2],
      [1.04, 0.95, 0.2, 0.55],
      [0.95, 1, 0.55, high],
    ]) {
      const [near, far] = [at(i, p, low), at(i, q, up)];
      const [du, dv] = [s * 0.014, c * 0.014];

      for (const way of [1, -1])
        wall.face(
          [
            [near[0] - du, near[1], near[2] - dv],
            [near[0] + du, near[1], near[2] + dv],
            [far[0] + du, far[1], far[2] + dv],
            [far[0] - du, far[1], far[2] - dv],
          ],
          [-c * way, 0, (s + 0.01) * way]
        );
    }

    if (!i) continue;

    for (const [share, low, up] of [
      [0.82, -0.05, 0.03],
      [1.04, 0.18, 0.22],
      [1, high - 0.03, high + 0.03],
    ])
      for (const way of [1, -1])
        wall.face(
          [
            at(i - 1, share, low),
            at(i, share, low),
            at(i, share, up),
            at(i - 1, share, up),
          ],
          [-Math.cos((Math.PI * (i - 0.5)) / steps) * way, 0, way]
        );
  }
}

function shop(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const up = 3.9;

  const kind = {
    foot: ground,
    top: 2.75,
    up: 3,
    stall: 0.45,
    tone: 0x9c9c9c,
    frame: 0x8c8c8c,
    stallTone: 0x8c8c8c,
    glow: 0xb0,
  } as const;

  turning(wall, glass, [1.72, 0], [2.75, 0], kind, { seed: 301 });
  turning(wall, glass, [2.75, -0.5], [3.75, -0.5], kind, {
    door: true,
    seed: 303,
  });
  turning(wall, glass, [3.75, 0], [5.5, 0], kind, { sheets: 2, seed: 305 });
  b.use(0x9c9c9c);

  for (const [u, way] of [
    [2.75, 1],
    [3.75, -1],
  ])
    wall.face(
      [
        [u, -0.5, -0.5],
        [u, -0.5, 0],
        [u, 3, 0],
        [u, 3, -0.5],
      ],
      [way, 0, 0]
    );

  level(wall, [2.75, 3.75], 2.9, [-0.5, 0], -1);
  porchLamp(wall, 3.25, 2.9, -0.25);
  b.use(0x606060);
  step(wall, [2.75, 3.75], ground(3.2) + 0.06, [-0.5, 0]);
  b.use(0xa8a8a8);
  patch(wall, [0, length], [3, up], 0);
  patch(wall, [0, 1.72], [-1, 3], 0);
  b.use(BLACK);
  patch(wall, [5.5, length], [-1, up], 0.02);
  patch(wall, [0, 0.2], [-1, up], 0.02);

  // The door to upstairs, with a light over it.
  b.use(0xb4b4b4);
  wall.surround({ u: [0.42, 1.42], y: [0.28, 2.35] }, 0.08, 0.05);
  patch(wall, [0.42, 1.42], [0.28, 2.35], 0.015);
  b.use(0x8a8a8a);

  for (const u of [0.68, 1.16])
    patch(wall, around(u, 0.15), [0.45, 1.25], 0.025);

  b.use(0x404040, 0x707070);
  patch(wall, [0.58, 1.26], [1.62, 2.12], 0.025);
  patch(wall, [0.42, 1.42], [2.52, 3.1], 0.025);

  // The shop's board, on the wall over the window.
  b.use(0xb0b0b0, 0x303030);
  wall.block([1.85, 5.4], [2.95, 3.72], 0.06);

  climbing(wall, [-0.02, length], {
    from: FROM,
    stands: [0.45, 3.1, length - 0.3],
    foot: ground,
    tone: WHITE,
    last: true,
  });

  lamps(wall, [0.6, length - 0.6], 3.8, 1.2, 2.6);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, 0.05);

  storeys(wall, glass);
  parapet(wall);
  bowed(wall, 4.86);
  bowed(wall, 8.14);
  shop(wall, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba301: Civic = {
  id: "cuba-301",
  name: "301 to 303 Cuba Street",
  osm: 825064627,
  site: [1748491.9, 5426695.9, 19.4],
  gone: [{ outline: footway(LINE, 2.8), high: 12.9 }],
  create,
};
