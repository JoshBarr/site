import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { column, pilaster, sashes, shops, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, ends, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Berry and Co's building in Cuba Street (William Crichton, 1900), where they
// took a great many of the city's portraits: white plaster, two wide arches,
// and over them two sets of three windows, with the firm's name along the top.
//
// The council's block is behind it, with its gable, which gets its windows
// here. The front is off Tom Ackroyd's photo of April 2020 and Siobhan
// Leachman's of that November, on Wikimedia Commons, and its sizes are from
// the council's aerial photos (2022).
//
// Guessed: the shops, which change hands. No shop's name is on it. The leaves
// over the arches are only their outlines.

const PAINT = 0x9c9c9c;
const TRIM = 0xb0b0b0;
const WORN = 0x8a8a8a;
const BLUE = 0x747474;
const SASH = 0xa8a8a8;
const DARK = 0x4a4a4a;

const FACE = 0.42;
const LENGTH = 10.2;
const MIDDLE = 5.1;
const SIDES = [-1, 1];

/** From the middle to that of either half. */
const WING = 2.86;

const TOP = 13.12;
const STRING = 9.3;
const IMPOST = 7.5;
const SILL = 5.98;
const LEDGE = 4.32;

const about = (off: number, half: number) => around(MIDDLE + off, half);

const ARCHES = SIDES.map((side): Opening => ({
  u: about(side * WING, 1.18),
  y: [6.14, 8.42],
  rise: 0.92,
}));

const UPPER = SIDES.flatMap((side) =>
  [-1.13, 0, 1.13].map((off): Opening => ({
    u: about(side * WING + off, 0.38),
    y: [10.02, 11.86],
  }))
);

/** Three sashes with little columns between them, and the name over them. */
function studio(front: Elevation, glass: PaneBuilder, side: number) {
  const { b } = front;
  const at = MIDDLE + side * WING;

  for (const off of [-0.565, 0.565]) {
    b.use(PAINT);
    front.block(around(at + off, 0.16), [9.42, 10.02], FACE + 0.2, FACE);
    column(front, at + off, [10.02, 11.9], {
      tone: TRIM,
      radius: 0.12,
      v: FACE + 0.06,
      fluted: false,
      order: "scrolls",
    });
  }

  for (const off of [-1.72, 1.72]) {
    b.use(PAINT);
    front.block(around(at + off, 0.17), [STRING, 10.02], FACE + 0.16, FACE);
    pilaster(front, at + off, 0.15, [10.02, 11.9], FACE + 0.12, {
      tone: TRIM,
      back: FACE,
      order: "scrolls",
    });
  }

  b.use(TRIM);
  front.block(around(at, 1.92), [9.9, 10.02], FACE + 0.24, FACE);
  front.moulding(around(at, 1.94), [
    [FACE, 11.9],
    [FACE + 0.2, 11.92],
    [FACE + 0.2, 12.12],
    [FACE + 0.3, 12.2],
    [FACE + 0.36, 12.32],
    [FACE, 12.36],
  ]);

  for (const hole of UPPER.filter(
    ({ u }) => Math.abs((u[0] + u[1]) / 2 - at) < 1.5
  ))
    sashes(front, glass, hole, {
      v: FACE - 0.18,
      paint: SASH,
      meet: 0.56,
      small: [4, 3],
      frame: 0.05,
    });
}

/** Leaves that trail away from the keystone, down to where the arch springs. */
function leaves(front: Elevation, at: number) {
  const { b } = front;
  b.use(WORN);

  for (const side of SIDES) {
    front.band(
      [
        [0.32, 9],
        [0.62, 8.86],
        [0.9, 8.96],
        [1.16, 8.82],
        [1.36, 8.54],
        [1.42, 8.1],
      ].map(([off, y]): Span => [at + side * off, y]),
      0.07,
      FACE + 0.06,
      FACE
    );

    for (const [off, y, r] of [
      [0.62, 9.02, 0.09],
      [0.92, 8.84, 0.08],
      [1.2, 8.98, 0.11],
      [1.42, 8.72, 0.12],
      [1.26, 8.56, 0.08],
      [1.46, 8.3, 0.08],
    ])
      front.disc(at + side * off, y, r, FACE + 0.08, { sides: 6, back: FACE });
  }
}

/** A wide arch, its window in three with coloured glass at the top. */
function arch(front: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = front;
  const at = (hole.u[0] + hole.u[1]) / 2;
  const [low, high] = hole.y;
  const v = FACE - 0.26;
  sashes(front, glass, hole, { v, paint: SASH, meet: 0, frame: 0.1, lit: 0.7 });
  b.use(SASH);
  front.block(hole.u, [IMPOST - 0.05, IMPOST + 0.05], v + 0.08, v);

  for (const off of [-0.4, 0.4])
    front.block(around(at + off, 0.045), [low, high - 0.08], v + 0.07, v);

  // The leads, a small diamond pattern as far as it shows from the street.
  b.use(DARK);

  for (let i = 0; i < 9; i++) {
    const u = at - 1 + i * 0.25;

    const top =
      high - 0.92 * (1 - Math.sqrt(1 - Math.min(1, ((u - at) / 1.2) ** 2)));

    patch(front, around(u, 0.01), [IMPOST + 0.05, top - 0.05], v + 0.02);
  }

  b.use(TRIM);
  front.surround(hole, 0.1, FACE + 0.05, FACE - 0.1);

  const line = (more: number) =>
    Array.from({ length: 15 }, (_, i): Span => {
      const angle = (Math.PI * i) / 14;

      return [
        at - Math.cos(angle) * (1.18 + more),
        IMPOST + Math.sin(angle) * (0.92 + more),
      ];
    });

  front.band(line(0.12), 0.13, FACE + 0.12, FACE);
  front.band(line(0.27), 0.1, FACE + 0.2, FACE);
  front.shape(
    [
      [at - 0.11, high + 0.02],
      [at + 0.11, high + 0.02],
      [at + 0.18, high + 0.56],
      [at - 0.18, high + 0.56],
    ],
    FACE + 0.3,
    FACE
  );
  leaves(front, at);
}

function bands(front: Elevation) {
  const { b } = front;
  const inner = WING - 1.72;
  b.use(TRIM);

  // Piers at both ends and beside the plain bay in the middle.
  for (const side of SIDES)
    for (const off of [side * inner, side * (WING + 1.72)])
      front.block(
        about(off, 0.18),
        [LEDGE, STRING],
        FACE + 0.1,
        FACE,
        "upright"
      );

  const course = (span: Span, low: number, tall: number, out: number) =>
    front.moulding(span, [
      [FACE, low],
      [FACE + out * 0.5, low + tall * 0.12],
      [FACE + out, low + tall * 0.55],
      [FACE + out, low + tall * 0.88],
      [FACE, low + tall],
    ]);

  course([0.25, LENGTH - 0.25], STRING, 0.26, 0.24);
  course(about(0, inner + 0.2), IMPOST - 0.1, 0.24, 0.18);
  course([0.25, LENGTH - 0.25], SILL - 0.06, 0.2, 0.18);
  course(about(0, inner - 0.18), 9.86, 0.16, 0.12);

  for (const side of SIDES)
    course(about(side * (WING + 1.62), 0.32), IMPOST - 0.1, 0.24, 0.18);

  // The deep ledge over the verandah.
  front.moulding(
    [-0.04, LENGTH + 0.04],
    [
      [FACE, LEDGE],
      [FACE + 0.1, LEDGE + 0.04],
      [FACE + 0.16, LEDGE + 0.2],
      [FACE + 0.42, LEDGE + 0.28],
      [FACE + 0.5, LEDGE + 0.44],
      [FACE, LEDGE + 0.52],
    ]
  );
}

/** The year it was built, on a tablet with a gable. */
function tablet(front: Elevation) {
  const { b } = front;
  b.use(TRIM);
  front.block(about(0, 0.42), [10.72, 11.12], FACE + 0.05, FACE);
  front.block(about(0, 0.54), [10.6, 10.72], FACE + 0.14, FACE);
  front.shape(
    [
      [MIDDLE - 0.58, 11.12],
      [MIDDLE + 0.58, 11.12],
      [MIDDLE, 11.52],
    ],
    FACE + 0.14,
    FACE
  );
  front.shape(
    [
      [MIDDLE - 0.34, 10.6],
      [MIDDLE, 10.42],
      [MIDDLE + 0.34, 10.6],
    ],
    FACE + 0.1,
    FACE
  );
  b.use(PAINT);
  sheet(
    front,
    [
      [MIDDLE - 0.34, 11.18],
      [MIDDLE + 0.34, 11.18],
      [MIDDLE, 11.42],
    ],
    FACE + 0.145
  );
  b.use(BLUE);
  front.letters("1900", [MIDDLE, 10.79, FACE + 0.055], 0.26, {
    depth: 0.03,
    weight: 0.2,
    flat: true,
  });
}

/** The parapet, a little higher over the middle, and the firm's name. */
function crown(front: Elevation) {
  const { b } = front;
  b.use(PAINT);
  front.block([0, LENGTH], [12.6, TOP - 0.12], FACE, -0.3);
  front.block(
    [0.5, LENGTH - 0.5],
    [TOP - 0.14, TOP + 0.02],
    FACE + 0.02,
    -0.32
  );
  b.use(TRIM);
  front.block([0.4, LENGTH - 0.4], [TOP + 0.02, TOP + 0.1], FACE + 0.08, -0.36);

  for (const span of [
    [-0.02, 0.42],
    [LENGTH - 0.42, LENGTH + 0.02],
  ] satisfies Span[])
    front.block(span, [TOP - 0.12, TOP - 0.04], FACE + 0.06, -0.34);
  b.use(BLUE);

  for (const [text, side, size] of [
    ["BERRY & Co", -1, 0.36],
    ["PHOTOGRAPHERS", 1, 0.36],
  ] as const)
    front.letters(text, [MIDDLE + side * WING, 12.46, FACE + 0.04], size, {
      depth: 0.05,
      weight: 0.22,
    });
}

/** The gable behind the parapet, with the attic's windows. */
function attic(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-6.2, -8.8], [-10.1, 0]);
  const v = 0.05;
  b.use(TRIM);
  wall.block([3.5, 6.05], [13.3, 14.45], v, -0.1);

  for (const u of [3.95, 4.8, 5.62])
    sashes(
      wall,
      glass,
      { u: around(u, 0.33), y: [13.45, 14.32] },
      {
        v: v + 0.06,
        paint: SASH,
        meet: 0,
      }
    );
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const ground = 0.15;
  const gate: Span = [4.6, 5.65];

  shops(
    front,
    glass,
    [
      { span: [0.45, 4.25], door: [2.6, 3.5], seed: 51 },
      { span: [5.95, 9.35], door: [8.35, 9.25], seed: 57 },
    ],
    {
      foot: (u) => 0.1 + (0.28 * u) / LENGTH,
      top: 2.75,
      v: FACE,
      tone: WORN,
      frame: 0x5c5c5c,
    }
  );

  // The gate to the floors above, white ironwork with squares down it.
  b.use(DARK);
  patch(front, gate, [ground, 2.7], FACE + 0.015);
  b.use(TRIM);

  for (let i = 0; i <= 6; i++)
    patch(
      front,
      around(gate[0] + 0.05 + i * 0.158, 0.012),
      [ground + 0.05, 2.2],
      FACE + 0.04
    );

  for (const y of [ground + 0.05, 1.2, 2.2])
    patch(front, gate, [y, y + 0.04], FACE + 0.045);

  for (let i = 0; i < 5; i++)
    for (const u of [gate[0] + 0.21, gate[1] - 0.21])
      patch(front, around(u, 0.09), around(0.5 + i * 0.36, 0.09), FACE + 0.05);

  verandah(front, [0, LENGTH], {
    out: 2.75,
    edge: [3.28, 3.92],
    soffit: 3.4,
    from: FACE - 0.05,
    board: 0x626262,
    under: 0x9a9a9a,
    rods: [1.2, 3.8, 6.4, 9].map((u) => [u, 4.3] as const),
    lamps: [2.2, 5.1, 7.8],
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [-9.3, -10.4], [-13.3, -1.02]);
  b.use(PAINT);
  front.skin(
    [0, LENGTH],
    [3.05, 12.6],
    FACE,
    [...ARCHES, ...UPPER],
    FACE - 0.3
  );
  ends(front, [0, LENGTH], [-0.6, 12.6], FACE);

  for (const side of SIDES) studio(front, glass, side);

  for (const hole of ARCHES) arch(front, glass, hole);
  bands(front);
  tablet(front);
  crown(front);
  street(front, glass);
  attic(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const berryBuilding: Civic = {
  id: "berry-building",
  name: "Berry and Co Photographers' Building",
  osm: 289830392,
  site: [1748689.8, 5427136.6, 9.7],
  // The council's verandah.
  gone: [
    {
      outline: [
        [-9.3, -10.6],
        [-13.5, -0.8],
        [-17, -2.3],
        [-12.8, -12.2],
      ],
      high: 4.8,
    },
    // Something small on the wall where the next building starts.
    {
      outline: [
        [-13.05, -1.3],
        [-13.25, -0.85],
        [-14, -1.2],
        [-13.8, -1.65],
      ],
      high: 9.2,
    },
  ],
  create,
};
