import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { round } from "./abelSmithParts";
import { sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { bars, footway, fronts } from "./ghuzneeParts";
import { around, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { posts } from "./upperCubaParts";
import type { Civic } from "./types";
import { level, porchLamp } from "./webbCubaParts";

// 280 Cuba Street: a white plastered house from 1924, wall to wall with the
// Moran Building. Its parapet goes up in a curve in the middle, and there's a
// balcony on top of its verandah with an iron rail round it.
//
// The council's block is behind it, without its front wall and its eaves. The
// front is off the edges of two photos of its neighbours: Quilt Phase's of the
// Moran Building on Wikimedia Commons, and Chris Horwell's of Lampard Flats for
// Heritage New Zealand (2018). The balcony's depth is off the council's survey.
//
// Guessed: the exact places of the door and the two windows downstairs.

const WHITE = 0xa2a2a2;
const TRIM = 0xb0b0b0;
const DARK = 0x4a4a4a;
const RAIL = 0x424242;

const LINE: Place[] = [
  [6.6, 5.68],
  [8.73, 0.64],
];

const REACH = 2.4;
const DECK = 3.78;
const CORNICE = 5.86;
const TOP = 6.66;

const UP: Opening[] = [1.28, 4.2].map((u) => ({
  u: around(u, 0.46),
  y: [4.02, 5.3],
}));

const DOWN: Opening[] = [
  { u: [0.95, 1.75], y: [0.55, 2.3] },
  { u: [3.95, 4.75], y: [0.5, 2.25] },
];

const DOOR: Opening = { u: [2.3, 3.25], y: [-0.55, 2.15] };

const ground = (u: number) => -0.62 - u * 0.07;

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];
  b.use(WHITE);
  wall.skin(all, [-1.8, CORNICE], 0, [...UP, ...DOWN, DOOR], -0.2);
  ends(wall, all, [-1.8, TOP], 0, -0.6);

  for (const hole of UP) {
    const middle = (hole.u[0] + hole.u[1]) / 2;
    // Two casements, with leaded lights over them.
    sashes(wall, glass, hole, {
      v: -0.13,
      paint: TRIM,
      meet: 0.64,
      across: 2,
      small: [4, 2],
      lit: 1,
      frame: 0.08,
    });
    b.use(TRIM);
    wall.surround(hole, 0.13, 0.04);
    wall.block(around(middle, 0.66), [hole.y[0] - 0.1, hole.y[0]], 0.12);

    for (const off of [-0.45, 0, 0.45])
      wall.block(
        around(middle + off, 0.1),
        [hole.y[1], hole.y[1] + (off ? 0.27 : 0.32)],
        0.1
      );
  }

  for (const u of [2.15, 2.72, 3.29])
    for (const off of [-0.08, 0.08])
      wall.disc(u + off, 5.42, 0.045, 0.02, { sides: 6 });

  for (const hole of DOWN) {
    sashes(wall, glass, hole, { v: -0.13, paint: DARK, lit: 1, frame: 0.06 });
    b.use(TRIM);
    wall.block(
      [hole.u[0] - 0.12, hole.u[1] + 0.12],
      [hole.y[0] - 0.1, hole.y[0]],
      0.1
    );
  }

  // The door has four panels, and a step.
  b.use(DARK);
  patch(wall, DOOR.u, DOOR.y, -0.16);
  b.use(0x5a5a5a);

  for (const side of [-1, 1])
    for (const y of [
      [-0.35, 0.35],
      [0.6, 1.95],
    ] satisfies Span[])
      patch(wall, around(2.775 + side * 0.21, 0.14), y, -0.15);

  b.use(TRIM);
  wall.block([2.1, 3.45], [-1.6, -0.55], 0.24);

  // Frames for posters, a row each side of the door.
  for (const from of [0.35, 3.6])
    for (let i = 0; i < 3; i++) {
      const u: Span = [from + i * 0.58, from + i * 0.58 + 0.48];
      b.use(DARK);
      wall.block(u, [-0.35, 0.28], 0.04);
      b.use(i % 2 ? 0x8a8a8a : 0x767676);
      patch(wall, [u[0] + 0.06, u[1] - 0.06], [-0.29, 0.22], 0.05);
    }
}

function parapet(wall: Elevation) {
  const { b, length } = wall;
  const back = -0.2;
  const middle = length / 2;
  b.use(TRIM);
  wall.moulding(
    [0, length],
    [
      [0, CORNICE - 0.1],
      [0.1, CORNICE - 0.06],
      [0.18, CORNICE + 0.04],
      [0.18, CORNICE + 0.08],
      [0, CORNICE + 0.14],
    ]
  );

  const curve = head({
    u: around(middle, 1.42),
    y: [0, TOP + 0.8],
    rise: 0.68,
  });

  const [left, right] = [curve[0], curve[curve.length - 1]];
  b.use(WHITE);

  for (const [v, way] of [
    [0, 1],
    [back, -1],
  ]) {
    wall.face(
      [
        [0, CORNICE, v],
        [length, CORNICE, v],
        [length, TOP, v],
        [0, TOP, v],
      ],
      [0, 0, way]
    );
    wall.face(
      [[left[0], TOP] as const, ...curve, [right[0], TOP] as const].map(
        ([u, y]) => [u, y, v] as const
      ),
      [0, 0, way]
    );
  }

  // One dark capping, along, up and over.
  b.use(0x565656);
  wall.band(curve, 0.09, 0.07, back - 0.05);

  for (const span of [
    [-0.02, left[0]],
    [right[0], length + 0.02],
  ] satisfies Span[])
    wall.block(span, [TOP, TOP + 0.08], 0.07, back - 0.05);

  for (const u of [left[0], right[0]])
    wall.block(around(u, 0.1), [TOP + 0.04, TOP + 0.22], 0.08, back - 0.06);

  wall.block(around(middle, 0.12), [TOP + 0.84, TOP + 0.98], 0.05, back);
}

/** The verandah's flat top is the balcony's floor. */
function balcony(wall: Elevation) {
  const { b, length } = wall;
  const [l, r]: Span = [-0.02, length];
  b.use(0x747474);
  level(wall, [l, r], DECK, [0, REACH], 1);
  b.use(0x8a8a8a);
  level(wall, [l, r], DECK - 0.42, [0, REACH], -1);
  b.use(TRIM);
  wall.block([l, r], [DECK - 0.62, DECK + 0.02], REACH + 0.04, REACH - 0.04);

  for (const u of [l + 0.03, r - 0.03])
    wall.block(around(u, 0.03), [DECK - 0.62, DECK + 0.02], REACH, 0);

  posts(wall, [0.12, 2.75, r - 0.1], REACH - 0.06, ground, DECK - 0.6, 0.065);
  b.use(RAIL);
  const high = DECK + 0.98;

  const lengths = [
    wall,
    new Elevation(b, wall.place(l + 0.04, 0), wall.place(l + 0.04, REACH)),
    new Elevation(b, wall.place(r - 0.04, REACH), wall.place(r - 0.04, 0)),
  ];

  for (const [i, part] of lengths.entries())
    bars(
      part,
      i ? [0.05, REACH - 0.05] : [l + 0.04, r - 0.04],
      [DECK + 0.1, high - 0.1],
      i ? 0 : REACH - 0.04,
      { every: 0.15, wide: 0.026, rail: 0.035 }
    );

  // Taller posts with a spike on each, and a scrolled panel between.
  const stands = [l + 0.04, 1.36, 2.72, 4.08, r - 0.04];

  for (const [i, u] of stands.entries()) {
    round(
      wall,
      [u, REACH - 0.04],
      [
        [DECK, 0.03],
        [high, 0.03],
        [high + 0.06, 0.055],
        [high + 0.24, 0.005],
      ],
      4
    );

    if (!i) continue;
    const middle = (u + stands[i - 1]) / 2;

    for (const y of [0.3, 0.5, 0.7])
      sheet(
        wall,
        [
          [middle - 0.07, DECK + y],
          [middle, DECK + y - 0.1],
          [middle + 0.07, DECK + y],
          [middle, DECK + y + 0.1],
        ],
        REACH - 0.03
      );
  }

  porchLamp(wall, 2.78, DECK - 0.42, 0.9);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, 0.05);

  front(wall, glass);
  parapet(wall);
  balcony(wall);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba280: Civic = {
  id: "cuba-280",
  name: "280 Cuba Street",
  osm: 1082263017,
  site: [1748466.6, 5426725.6, 19.7],
  // From a little south of it, for the end of the eaves.
  gone: [{ outline: footway([[6.41, 6.14], LINE[1]], 2.6), high: 6.3 }],
  create,
};
