import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { pediment, scroll, shops, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { hood, pierced, sashed } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Kennedy Buildings, 33 to 39 Cuba Street (James O'Dea, 1905): three storeys
// of arched windows over shops, cream plaster with blue pilasters and dark red
// trimmings, a little pediment in the middle and its name along the parapet.
//
// The council's block is behind it, with its roof and party walls. The front
// is set out from Paora's photo of May 2026 and Tony Hisgett's of 2016 on
// Wikimedia Commons, and Itineris55's of November 2022 for how far things
// stand out. Heights are off the council's block and aerial photos (2022).
//
// Guessed: how the shops are divided, since trees and cars hide some of them.
// The initials on the parapet's two raised blocks are left off.

const CREAM = 0xb0b0b0;
const WALL = 0xa2a2a2;
const BLUE = 0x7a7a7a;
const SHADED = 0x5e5e5e;
const RED = 0x464646;
const METAL = 0x8e8e8e;

const FACE = 0.3;
const GLASS = 0.1;
const LENGTH = 19.5;
const MIDDLE = 9.75;

/** Over the footpath: the ledges, the cornice and the parapet. */
const SOFFIT = 3.3;
const LEDGES = [5.0, 8.95, 13.05];
const CORNICE = 17.42;
const PARAPET = 17.96;
const TOP = 19.03;

/** The five bays, from the middle: how far off and how wide each way. */
const PILASTERS = [-9.42, -5.39, -1.33, 1.33, 5.39, 9.42];
const HALF = 0.25;

const foot = (u: number) => -0.45 + 0.023 * u;
const at = (off: number) => MIDDLE + off;

/** The middle of each outer bay. */
const BAYS = [-7.4, -3.36, 3.36, 7.4];

/** The windows of a storey, as offs from the building's middle. */
const PAIRS = [...BAYS.flatMap((bay) => [bay - 0.82, bay + 0.82]), 0];

const FIRST = PAIRS.map((off): Opening => ({
  u: around(at(off), 0.43),
  y: [5.66, 7.95],
  rise: 0.14,
}));

const SECOND = PAIRS.map((off): Opening => ({
  u: around(at(off), 0.43),
  y: [9.68, 11.95],
  rise: 0.43,
}));

const THIRD = [
  ...BAYS.flatMap((bay): Opening[] => [
    { u: around(at(bay - 1.16), 0.25), y: [13.68, 15.52], rise: 0.25 },
    { u: around(at(bay), 0.42), y: [13.68, 15.7], rise: 0.42 },
    { u: around(at(bay + 1.16), 0.25), y: [13.68, 15.52], rise: 0.25 },
  ]),
  { u: around(at(0), 0.47), y: [13.68, 15.72], rise: 0.47 } satisfies Opening,
];

/** The little blue pilasters between windows: off, and half as wide. */
const SMALL: Span[] = [
  ...BAYS.flatMap((bay): Span[] => [
    [bay - 1.58, 0.13],
    [bay, 0.2],
    [bay + 1.58, 0.13],
  ]),
  [-0.74, 0.14],
  [0.74, 0.14],
];

const SMALLER: Span[] = [
  ...BAYS.flatMap((bay): Span[] => [
    [bay - 1.64, 0.12],
    [bay - 0.66, 0.13],
    [bay + 0.66, 0.13],
    [bay + 1.64, 0.12],
  ]),
  [-0.74, 0.14],
  [0.74, 0.14],
];

interface Storey {
  holes: readonly Opening[];
  posts: readonly Span[];
  sill: number;
  /** Where the arches spring from. */
  spring: number;
  /** Where the big pilasters stop. */
  head: number;
  key: number;
}

/** What stands on one ledge, up to the next. */
function storey(
  front: Elevation,
  glass: PaneBuilder,
  { holes, posts, sill, spring, head, key }: Storey
) {
  const { b } = front;

  for (const hole of holes) {
    const middle = (hole.u[0] + hole.u[1]) / 2;
    const wide = hole.u[1] - hole.u[0] > 0.6;

    sashed(front, glass, hole, { v: GLASS, paint: RED, meet: 0.42 });
    b.use(BLUE);
    hood(front, hole, {
      wide: wide ? 0.2 : 0.16,
      v: FACE + 0.07,
      back: FACE,
      gap: 0.09,
    });

    // A keystone that leans out, and goes up past the hood.
    b.use(RED);
    front.moulding(around(middle, wide ? 0.12 : 0.09), [
      [FACE, hole.y[1] - 0.1],
      [FACE + 0.1, hole.y[1] - 0.06],
      [FACE + 0.22, key - 0.1],
      [FACE + 0.22, key],
      [FACE, key],
    ]);
  }

  for (const [off, half] of posts) {
    b.use(BLUE);
    front.block(
      around(at(off), half),
      [sill, spring],
      FACE + 0.07,
      FACE,
      "upright"
    );
    b.use(RED);
    front.block(
      around(at(off), half + 0.04),
      [spring - 0.24, spring],
      FACE + 0.12,
      FACE
    );
    front.block(
      around(at(off), half + 0.02),
      [sill, sill + 0.16],
      FACE + 0.1,
      FACE
    );
  }

  for (const off of PILASTERS) {
    const u = around(at(off), HALF);
    b.use(CREAM);
    front.block(u, [sill, head], FACE + 0.13, FACE, "upright");
    b.use(RED);
    front.moulding(
      around(at(off), HALF + 0.06),
      [
        [FACE, head - 0.24],
        [FACE + 0.16, head - 0.22],
        [FACE + 0.24, head - 0.06],
        [FACE + 0.24, head],
        [FACE, head],
      ],
      true
    );
    front.block(
      around(at(off), HALF + 0.03),
      [sill - 0.16, sill + 0.06],
      FACE + 0.17,
      FACE
    );
  }

  b.use(CREAM);
  bar(front, [0, LENGTH], [sill - 0.12, sill], FACE + 0.1, GLASS - 0.02);
}

/** A ledge right across, dark under it, with a pair of brackets at each end. */
function ledge(front: Elevation, y: number, paired: readonly number[]) {
  const { b } = front;
  b.use(SHADED);
  patch(front, [0, LENGTH], [y - 0.55, y], FACE + 0.02);
  b.use(RED);
  bar(front, [0, LENGTH], [y - 0.62, y - 0.54], FACE + 0.08, FACE);
  b.use(CREAM);
  front.moulding(
    [-0.12, LENGTH + 0.12],
    [
      [FACE, y - 0.08],
      [FACE + 0.34, y],
      [FACE + 0.4, y + 0.12],
      [FACE + 0.5, y + 0.34],
      [FACE + 0.5, y + 0.42],
      [FACE, y + 0.48],
    ]
  );
  b.use(RED);

  for (const off of paired)
    for (const side of [-0.12, 0.12])
      scroll(front, at(off + side), [y - 0.52, y + 0.02], 0.09, 0.32, FACE);
}

function crown(front: Elevation) {
  const { b } = front;
  b.use(BLUE);
  patch(front, [0, LENGTH], [16.36, 17.02], FACE + 0.02);
  b.use(RED);
  bar(front, [0, LENGTH], [16.22, 16.36], FACE + 0.08, FACE);
  bar(front, [0, LENGTH], [17.0, 17.08], FACE + 0.07, FACE);
  b.use(CREAM);
  front.moulding(
    [-0.12, LENGTH + 0.12],
    [
      [FACE, CORNICE - 0.04],
      [FACE + 0.62, CORNICE],
      [FACE + 0.66, CORNICE + 0.16],
      [FACE + 0.8, CORNICE + 0.42],
      [FACE + 0.8, PARAPET - 0.04],
      [FACE, PARAPET + 0.02],
    ]
  );
  b.use(RED);

  for (const off of PILASTERS)
    for (const side of [-0.13, 0.13])
      scroll(front, at(off + side), [16.4, CORNICE], 0.1, 0.5, FACE);

  // Little blocks under the cornice, five or so to a bay.
  PILASTERS.slice(1).forEach((off, i) => {
    const [l, r] = [PILASTERS[i] + 0.55, off - 0.55];
    front.row(
      [at(l), at(r)],
      [17.12, CORNICE],
      FACE + 0.44,
      r - l > 2 ? 0.7 : 0.6,
      0.2,
      FACE
    );
  });

  b.use(CREAM);
  front.skin([0, LENGTH], [PARAPET, TOP], FACE, []);
  b.use(RED);
  front.block([-0.05, LENGTH + 0.05], [18.78, 18.92], FACE + 0.12, -0.4);
  b.use(CREAM);
  front.block([0, LENGTH], [18.92, TOP], FACE + 0.02, -0.4);

  for (const off of [-9.42, -6.42, -4.04, -1.33, 1.33, 4.04, 6.42, 9.42]) {
    const raised = Math.abs(off) > 4 && Math.abs(off) < 7;
    const u = around(at(off), 0.17);
    b.use(CREAM);
    front.block(u, [PARAPET, raised ? 19.45 : 18.8], FACE + 0.09, FACE);
    b.use(RED);
    front.block(
      around(at(off), 0.19),
      [PARAPET, PARAPET + 0.14],
      FACE + 0.13,
      FACE
    );
    front.block(
      around(at(off), 0.22),
      raised ? [19.42, 19.54] : [18.74, 18.96],
      FACE + 0.16,
      -0.42
    );
  }

  // The raised blocks: a plaque between blue panels, and a shell over it.
  for (const off of [-5.23, 5.23]) {
    const u = at(off);
    b.use(CREAM);
    front.block(around(u, 1.19), [TOP - 0.02, 19.5], FACE, -0.4);
    b.use(BLUE);
    patch(front, around(u, 1.02), [18.06, 18.78], FACE + 0.015);
    b.use(RED);
    front.block(around(u, 0.46), [18.02, 18.7], FACE + 0.05, FACE);
    front.disc(u, 18.92, 0.42, FACE + 0.14, { sides: 14, back: FACE });
    b.use(CREAM);
    patch(front, around(u, 0.38), [18.1, 18.62], FACE + 0.06);
    b.use(BLUE);
    front.disc(u, 18.92, 0.31, FACE + 0.15, { sides: 14 });
    b.use(CREAM);
    patch(front, around(u, 0.44), [18.6, 18.78], FACE + 0.16);
  }

  b.use(RED);

  for (const [text, off] of [
    ["KENNEDY", -2.96],
    ["BUILDINGS", 2.96],
  ] as const)
    front.letters(text, [at(off), 18.27, FACE], 0.26, {
      weight: 0.2,
      depth: 0.05,
      flat: true,
    });

  // The pediment, with palm leaves in it and on its point.
  pediment(front, around(at(0), 2.02), [PARAPET - 0.04, 18.84], {
    v: FACE + 0.5,
    back: FACE,
    out: 0.32,
    thick: 0.2,
    tone: CREAM,
    field: BLUE,
  });
  b.use(RED);
  front.shape(
    [
      [at(-1.15), PARAPET + 0.02],
      [at(1.15), PARAPET + 0.02],
      [at(0), 18.46],
    ],
    FACE + 0.56,
    FACE + 0.5
  );
  front.shape(
    [
      [at(-0.24), 18.78],
      [at(0.24), 18.78],
      [at(0.17), 19.1],
      [at(0), 19.34],
      [at(-0.17), 19.1],
    ],
    FACE + 0.56,
    FACE + 0.4
  );
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  shops(
    front,
    glass,
    [
      { span: [0.45, 4.55], door: [3.45, 4.4], over: 4, seed: 4 },
      { span: [4.95, 8.85], door: [5.1, 6.05], over: 4, seed: 9 },
      { span: [9.25, 10.35], door: [9.25, 10.35], seed: 1 },
      { span: [10.75, 14.55], door: [13.4, 14.4], over: 4, seed: 12 },
      { span: [14.95, 17.9], door: [15.1, 16.05], over: 3, seed: 17 },
      { span: [18.25, 19.2], door: [18.25, 19.2], seed: 2 },
    ],
    { foot, top: 2.75, v: FACE, tone: 0x5c5c5c, riser: 0.35, frame: 0x4a4a4a }
  );

  // Between the verandah and the first ledge, a strip of old shop lights.
  b.use(WALL);
  patch(front, [0, LENGTH], [3.05, 5.05], FACE);
  b.use(0x484848, 0x181818);
  patch(front, [0.5, LENGTH - 0.5], [3.92, 4.4], FACE + 0.01);
  b.use(CREAM);
  front.row([0.5, LENGTH - 0.5], [3.92, 4.4], FACE + 0.02, 0.72, 0.05);

  verandah(front, [0.02, LENGTH + 0.05], {
    out: 2.85,
    edge: [SOFFIT - 0.05, 3.86],
    soffit: SOFFIT,
    from: FACE,
    board: METAL,
    under: 0x8a8a8a,
    rods: PILASTERS.map((off) => [at(off), 4.95] as const),
    lamps: [2.4, 6.9, MIDDLE, 12.6, 16.4],
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [-2.44, -12.04], [-10.26, 5.82]);

  b.use(WALL);
  pierced(
    front,
    [0, LENGTH],
    [5, PARAPET],
    FACE,
    [...FIRST, ...SECOND, ...THIRD],
    GLASS
  );
  ends(front, [0, LENGTH], [-1, TOP], FACE);

  storey(front, glass, {
    holes: FIRST,
    posts: SMALL,
    sill: 5.66,
    spring: 7.62,
    head: 8.44,
    key: 8.36,
  });
  storey(front, glass, {
    holes: SECOND,
    posts: SMALL,
    sill: 9.68,
    spring: 11.52,
    head: 12.46,
    key: 12.42,
  });
  storey(front, glass, {
    holes: THIRD,
    posts: SMALLER,
    sill: 13.68,
    spring: 15.28,
    head: 16.36,
    key: 16.2,
  });

  ledge(front, LEDGES[0], []);
  ledge(front, LEDGES[1], [-9.42, 9.42]);
  ledge(front, LEDGES[2], PILASTERS);
  crown(front);
  street(front, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const kennedyBuilding: Civic = {
  id: "kennedy-building",
  name: "Kennedy Building, 33 to 39 Cuba Street",
  osm: 1152668271,
  site: [1748838.8, 5427477.7, 2.5],
  // The council's verandah, a slab that runs in under the front.
  gone: [
    {
      outline: [
        [-0.9, -11.7],
        [-9.4, 7.3],
        [-13.6, 5.5],
        [-5.1, -13.5],
      ],
      high: 4.1,
    },
  ],
  create,
};
