import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boards } from "./chapelParts";
import { flank } from "./courtenayParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { sashed } from "./lowerCubaParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { crown } from "./riddifordMiddle";
import { PaneBuilder } from "./shapes";
import { shade } from "./upperCubaParts";
import type { Civic } from "./types";

// Seven Shops and Houses, 1905: a wooden terrace, each house in its own paint,
// with a pair of sashes upstairs and a boxed shop window under them.
//
// The council's block is the roofs, the sides and the backs. The front's off
// a rental listing's photo of 262B (realestate.co.nz, 2025) and the council's
// aerial photos (2022), which gave the sizes.
//
// Guessed: which side of the shop window some doors are, as parked cars hide
// them, and how far back the ground floor is.

/** The front's two ends, from the south, and one house's width. */
const SOUTH: Place = [16.8, 20.8];
const NORTH: Place = [12.5, -19.7];
const WIDE = 40.73 / 7;

const TRIM = 0xc4c4c4;
const CREAM = 0xb4b4b4;
const PALE = 0xa6a6a6;

/** Up from the footpath: the shop windows' heads, the upper wall, and the top. */
const SOFFIT = 3.62;
const EAVES = 7.5;
const TOP = 9.55;
const BACK = -0.7;

interface House {
  paint: number;
  /** Its door: on the left of its window or on the right, dark or pale. */
  right?: boolean;
  door: number;
}

const HOUSES: readonly House[] = [
  { paint: CREAM, door: 0x484848 },
  { paint: 0x646464, right: true, door: 0xb8b8b8 },
  { paint: PALE, door: 0x9a9a9a },
  { paint: 0x8a8a8a, door: 0x565656 },
  { paint: CREAM, door: 0x505050 },
  { paint: 0x929292, door: 0xb0b0b0 },
  { paint: CREAM, right: true, door: 0x5a5a5a },
];

const ground = (u: number) => 0.42 - 0.034 * u;

/** Two sashes side by side in one white frame. */
function pair(
  wall: Elevation,
  glass: PaneBuilder,
  middle: number,
  y: Span,
  {
    half,
    v,
    seed,
    small,
  }: { half: number; v: number; seed: number; small?: Span }
) {
  const lights: Opening[] = [
    { u: [middle - half, middle - 0.07], y },
    { u: [middle + 0.07, middle + half], y },
  ];

  lights.forEach((hole, i) =>
    sashed(wall, glass, hole, { v, paint: TRIM, small, seed: seed + i })
  );

  return lights;
}

function upstairs(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  { paint }: House,
  seed: number
) {
  const { b } = wall;
  const middle = l + WIDE * 0.53;
  const y: Span = [5.05, 7.2];
  const lights = pair(wall, glass, middle, y, { half: 0.92, v: -0.1, seed });
  b.use(paint);
  wall.skin([l, r], [SOFFIT, EAVES], 0, lights, -0.12);
  boards(wall, [SOFFIT, EAVES], () => [l, r], {
    paint: shade(paint, 0.72),
    every: 0.3,
    skip: [{ u: around(middle, 1.02), y }],
  });
  b.use(TRIM);
  wall.surround({ u: around(middle, 0.92), y }, 0.13, 0.05);
  wall.block(around(middle, 0.07), y, 0.04, -0.1, "upright");
  wall.block(around(middle, 1.12), [y[0] - 0.11, y[0]], 0.12);

  // The cornice, on small brackets.
  wall.moulding(
    [l, r],
    [
      [0, EAVES],
      [0.26, EAVES + 0.04],
      [0.3, EAVES + 0.16],
      [0, EAVES + 0.24],
    ],
    false
  );
  wall.row(
    [l + 0.3, r - 0.3],
    [EAVES - 0.22, EAVES + 0.02],
    0.2,
    0.66,
    0.09,
    0
  );

  crown(
    wall,
    [
      [l, TOP],
      [r, TOP],
    ],
    EAVES + 0.2,
    [0.02, -0.95],
    { tone: paint, cap: TRIM, lip: 0.05 }
  );
  boards(wall, [EAVES + 0.24, TOP], () => [l, r], {
    paint: shade(paint, 0.76),
    every: 0.3,
    v: 0.028,
  });
}

/** The ground floor, set back between the houses' own ends. */
function shop(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  { paint, right, door }: House,
  seed: number
) {
  const { b } = wall;
  const foot = ground((l + r) / 2);

  /** The window's box, and the door, from the left end or the right. */
  const box: Span = right ? [l + 0.95, l + 3.6] : [r - 3.5, r - 0.85];
  const at = right ? r - 1.15 : l + 1.15;
  const way: Opening = { u: around(at, 0.45), y: [foot + 0.18, foot + 3] };

  b.use(shade(paint, 0.96));
  wall.skin([l, r], [foot - 0.7, SOFFIT], BACK, [way], BACK - 0.12);
  boards(wall, [foot, SOFFIT], () => [l, r], {
    paint: shade(paint, 0.7),
    every: 0.3,
    v: BACK + 0.008,
    skip: [way, { u: box, y: [foot - 1, SOFFIT] }],
  });

  // Its ceiling, which the upper floor stands out over.
  b.use(shade(TRIM, 0.8));
  wall.face(
    [
      [l, SOFFIT, BACK],
      [r, SOFFIT, BACK],
      [r, SOFFIT, 0],
      [l, SOFFIT, 0],
    ],
    [0, -1, 0]
  );

  // The door, with a light over it, and its step.
  const head = foot + 2.35;
  b.use(door);
  patch(wall, way.u, [way.y[0], head], BACK - 0.1);
  b.use(shade(door, 0.8));

  for (const u of [at - 0.2, at + 0.2])
    for (const y of [
      [0.35, 0.95],
      [1.15, 2],
    ])
      patch(wall, around(u, 0.13), [foot + y[0], foot + y[1]], BACK - 0.09);

  sashed(
    wall,
    glass,
    { u: way.u, y: [head, way.y[1]] },
    { v: BACK - 0.08, paint: TRIM, meet: 0, lit: 0.8, seed: seed + 5 }
  );
  b.use(TRIM);
  wall.surround(way, 0.11, BACK + 0.05, BACK);
  b.use(0x7a7a7a);
  wall.block(around(at, 0.62), [foot - 0.4, foot + 0.17], BACK + 0.35, BACK);

  // The boxed window: panels at its foot, and a flat lid.
  const out = 0.02;
  const middle = (box[0] + box[1]) / 2;
  const half = (box[1] - box[0]) / 2 - 0.12;
  const y: Span = [foot + 0.95, SOFFIT - 0.42];

  const lights = pair(wall, glass, middle, y, {
    half,
    v: out - 0.08,
    seed: seed + 9,
    small: [3, 2],
  });

  b.use(TRIM);
  wall.skin(box, [foot - 0.6, SOFFIT - 0.12], out, lights, out - 0.1);

  for (const [u, side] of [
    [box[0], -1],
    [box[1], 1],
  ])
    wall.face(
      [
        [u, foot - 0.6, BACK],
        [u, foot - 0.6, out],
        [u, SOFFIT - 0.12, out],
        [u, SOFFIT - 0.12, BACK],
      ],
      [side, 0, 0]
    );

  wall.block(
    [box[0] - 0.12, box[1] + 0.12],
    [SOFFIT - 0.14, SOFFIT],
    0.2,
    BACK
  );
  wall.block([box[0] - 0.05, box[1] + 0.05], [y[0] - 0.1, y[0]], out + 0.08);
  b.use(shade(TRIM, 0.82));

  for (const u of [middle - half / 2, middle + half / 2])
    patch(
      wall,
      around(u, half / 2 - 0.12),
      [foot + 0.2, foot + 0.75],
      out + 0.01
    );
}

/** A post between two houses, up through the cornice to a cap of its own. */
function party(wall: Elevation, u: number, wide = 0.17) {
  const { b } = wall;
  const foot = ground(u) - 0.7;
  const at = Math.min(Math.max(u, wide), 7 * WIDE - wide);
  const span = around(at, wide);

  // Under the upper floor it's the end of the wall between two shops.
  b.use(shade(TRIM, 0.95));
  wall.block(span, [foot, SOFFIT], 0.12, BACK, "upright");
  wall.block(span, [SOFFIT, TOP + 0.22], 0.12, 0, "upright");
  b.use(TRIM);
  wall.block(around(at, wide + 0.05), [EAVES - 0.1, EAVES + 0.28], 0.36);
  wall.block(around(at, wide + 0.05), [TOP + 0.22, TOP + 0.34], 0.18, -0.95);
  wall.face(
    [
      [span[0], TOP, -0.93],
      [span[1], TOP, -0.93],
      [span[1], TOP + 0.24, -0.93],
      [span[0], TOP + 0.24, -0.93],
    ],
    [0, 0, -1]
  );

  for (const [side, way] of [
    [span[0], -1],
    [span[1], 1],
  ])
    wall.face(
      [
        [side, TOP, -0.93],
        [side, TOP, 0],
        [side, TOP + 0.24, 0],
        [side, TOP + 0.24, -0.93],
      ],
      [way, 0, 0]
    );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, SOUTH, NORTH);

  HOUSES.forEach((house, i) => {
    const span: Span = [i * WIDE, (i + 1) * WIDE];
    upstairs(wall, glass, span, house, 260 + i * 11);
    shop(wall, glass, span, house, 1905 + i * 13);
  });

  for (let i = 0; i <= HOUSES.length; i++) party(wall, i * WIDE);

  // The two ends, back to the block's own sides.
  b.use(CREAM);
  flank(wall, -0.01, -1, [-0.5, TOP], 0, -0.96);
  flank(wall, wall.length + 0.01, 1, [-2, TOP], 0, -0.96);

  return { solid: b.build(), glass: glass.build() };
}

export const sevenShops: Civic = {
  id: "seven-shops",
  name: "Seven Shops and Houses, 250 to 262 Riddiford Street",
  osm: 553203755,
  site: [1749013, 5424579.4, 29],
  // The front wall, for a real ground floor set back under the upper one.
  gone: [
    {
      outline: [
        [17.6, 21.1],
        [15.75, 21.25],
        [11.45, -19.9],
        [13.3, -20.4],
      ],
      high: 9.9,
    },
  ],
  create,
};
