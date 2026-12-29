import type { BufferGeometry } from "three/webgpu";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { balustrade, pediment, pilaster, scroll, turned } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { facing, hooded, pedestal, spot, wire } from "./teAroParts";
import type { Civic } from "./types";

// The Albemarle at 59 Ghuznee Street, a private hotel that James Bennie drew
// in 1905: three tall floors of plaster on brick, two bays wide, with a copper
// dome over the one that has the door.
//
// All of it is modelled, as the council's block is of 2022, when the hotel was
// in scaffolding: too wide, too high and plain. The front is measured off
// Russell Kleyn's photo of 2019 and Alison Dangerfield's and Andre Goble's on
// Heritage New Zealand's list, and checked against the architect's drawing. Its
// white paint, new copper and the side to the park are from photos on the Eye
// of the Fish of May 2025, and the roof and the deck from an aerial of 2025.
//
// Guessed: the ground floor's glass and door, as there was a hoarding across
// them in 2025, the end wall over the deck, and the walls to the south.

const WALL = 0xb6b6b6;
const TRIM = 0xc6c6c6;
const LEAF = 0xbababa;
const SIDE = 0xa2a2a2;
const BARE = 0x828282;
const FRAME = 0x484848;
const SHADE = 0x6a6a6a;
const COPPER = 0x666666;
const GUTTER = 0x828282;
const IRON = 0x444444;

/** The way the front faces, and up Ghuznee Street from it. */
const FRONT: Place = [0.4123, -0.911];
const EAST: Place = [0.911, 0.4123];
const WEST: Place = [-0.911, -0.4123];
const BACK: Place = [-0.4123, 0.911];

const FACE = 9.1;
const REAR = 13.8;
const LEFT = -3.8;
const RIGHT = 5.15;
const LOW = -1.4;

/**
 * It's laid out as if its front were the 30 feet of its section of land, and
 * then brought down to this much of that, about the foot of its left corner.
 */
const SIZE = 0.912;

/** Its pilasters, and its windows: four to the left bay, two to the right. */
const PIERS = [-3.42, 2.01, 4.86];
const HALF = 0.29;

const WINDOWS: Span[] = [
  [-2.5, 0.42],
  [-1.4, 0.42],
  [-0.3, 0.42],
  [0.81, 0.42],
  [2.98, 0.33],
  [3.93, 0.33],
];

const BAYS: Span[] = [
  [PIERS[0] + HALF, PIERS[1] - HALF],
  [PIERS[1] + HALF, PIERS[2] - HALF],
];

/** Both upper floors, from the sill to the ledge over the keystones. */
const FLOORS = [
  { sill: 5.13, cap: 6.7, crown: 7.08, string: 7.44 },
  { sill: 8.78, cap: 10.33, crown: 10.74, string: 11.05 },
];

const SHOPS: Opening[] = [-1.9, 0.22].map((u) => ({
  u: around(u, 0.84),
  y: [0.95, 3.43],
  rise: 0.84,
}));

const DOOR: Opening = { u: around(3.44, 0.78), y: [-0.35, 3.4], rise: 0.78 };

/** A ledge from one pilaster to the next, from [out, up]s. */
function ledges(e: Elevation, outline: readonly Span[], paint = TRIM) {
  e.b.use(paint);

  for (const bay of BAYS) e.moulding(bay, [...outline], false);
}

/** One of the upper floors' windows, and the small piers they stand between. */
function floor(
  e: Elevation,
  glass: PaneBuilder,
  { sill, cap, crown, string }: (typeof FLOORS)[number]
) {
  const { b } = e;

  for (const [u, half] of WINDOWS) {
    const hole: Opening = { u: around(u, half), y: [sill, crown], rise: 0.17 };

    hooded(e, glass, hole, {
      deep: 0.3,
      tone: TRIM,
      jambs: false,
      wide: 0,
      sill: 0,
      paint: FRAME,
      key: string,
      meet: 0.47,
    });
    b.use(TRIM);
    e.surround({ ...hole, y: [cap - 0.02, crown] }, 0.13, 0.08);
  }

  const gaps = WINDOWS.flatMap(([u, half], i): Span[] => {
    const next = WINDOWS[i + 1];

    return i !== 3 && next ? [[u + half - 0.03, next[0] - next[1] + 0.03]] : [];
  });

  for (const [l, r] of [
    [BAYS[0][0], WINDOWS[0][0] - 0.39],
    ...gaps,
    [WINDOWS[3][0] + 0.39, BAYS[0][1]],
    [BAYS[1][0], WINDOWS[4][0] - 0.3],
    [WINDOWS[5][0] + 0.3, BAYS[1][1]],
  ]) {
    b.use(TRIM);
    e.block([l, r], [sill, cap - 0.22], 0.12, 0, "upright");
    e.block([l - 0.05, r + 0.05], [sill, sill + 0.3], 0.16);
    e.block([l - 0.03, r + 0.03], [cap - 0.36, cap - 0.31], 0.15);
    e.moulding(
      [l - 0.07, r + 0.07],
      [
        [0, cap - 0.2],
        [0.14, cap - 0.2],
        [0.22, cap - 0.08],
        [0.22, cap],
        [0, cap],
      ]
    );
  }

  ledges(e, [
    [0, sill - 0.2],
    [0.06, sill - 0.18],
    [0.1, sill - 0.1],
    [0.18, sill - 0.08],
    [0.18, sill],
    [-0.3, sill],
  ]);
  ledges(e, [
    [0, string - 0.02],
    [0.08, string],
    [0.08, string + 0.07],
    [0, string + 0.09],
  ]);
}

/** A pier's corbel under a round-topped block: there's one on each floor. */
function corbel(
  e: Elevation,
  u: number,
  y: Span,
  block: Span,
  carved: boolean
) {
  const { b } = e;
  b.use(TRIM);
  e.moulding(around(u, HALF + 0.02), [
    [0.2, y[0]],
    [0.24, y[0]],
    [0.42, y[1]],
    [0.2, y[1]],
  ]);
  b.use(SHADE);

  for (let i = 0; i < 5; i++) {
    const at = u + (i - 2) * 0.115;

    e.face(
      [
        [at - 0.025, y[0] + 0.04, 0.262],
        [at + 0.025, y[0] + 0.04, 0.262],
        [at + 0.025, y[1] - 0.05, 0.416],
        [at - 0.025, y[1] - 0.05, 0.416],
      ],
      [0, -0.3, 1]
    );
  }

  const spring = block[1] - 0.26;
  const wide = HALF + 0.06;

  const line = [0, 1, 2, 3, 4, 5, 6].map((i): Span => {
    const angle = Math.PI * (1 - i / 6);

    return [u + Math.cos(angle) * wide, spring + Math.sin(angle) * 0.26];
  });

  b.use(TRIM);
  e.shape([[u - wide, block[0]], ...line, [u + wide, block[0]]], 0.44, 0.1);

  const inner = line.map(([p, q]): Span => [
    u + (p - u) * 0.68,
    spring + (q - spring) * 0.68,
  ]);

  b.use(carved ? 0x8c8c8c : WALL);
  sheet(
    e,
    [
      [u - wide * 0.68, block[0] + 0.1],
      ...inner,
      [u + wide * 0.68, block[0] + 0.1],
    ],
    0.446
  );

  if (!carved) return;

  // Leaves that open out from its foot.
  b.use(TRIM);
  const foot = block[0] + 0.12;

  for (let i = 0; i < 5; i++) {
    const angle = Math.PI * (0.14 + 0.18 * i);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const tall = 0.2 + 0.13 * sin;

    sheet(
      e,
      [
        [u, foot],
        [
          u + cos * tall * 0.7 + sin * 0.05,
          foot + sin * tall * 0.7 - cos * 0.05,
        ],
        [u + cos * tall, foot + sin * tall],
        [
          u + cos * tall * 0.7 - sin * 0.05,
          foot + sin * tall * 0.7 + cos * 0.05,
        ],
      ],
      0.46
    );
  }
}

/** The first floor's columns, which swell and are covered in leaves. */
function leafy(e: Elevation, u: number, [foot, top]: Span) {
  const { b } = e;
  const v = 0.08;
  const tall = top - foot;

  const swell = (share: number) =>
    0.23 +
    0.075 * Math.sin(Math.min(share * 1.35 + 0.25, 1.6) * Math.PI * 0.62);

  b.use(LEAF);
  turned(
    e,
    [u, v],
    [0, 0.08, 0.3, 0.6, 1].map((k): Span => [foot + k * tall, swell(k)])
  );

  // Its leaves in rows, each tipped out over the one above.
  for (let row = 0; row < 7; row++) {
    const low = foot + ((row + 0.15) / 7.4) * tall;
    const radius = swell((row + 0.5) / 7);
    const count = row % 2 ? 4 : 3;

    for (let i = 0; i < count; i++) {
      const angle = Math.PI * ((i + 0.5) / count);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

      const at = (reach: number, side: number, up: number) =>
        [
          u + cos * (radius + reach) - sin * side,
          low + up,
          v + sin * (radius + reach) + cos * side,
        ] as const;

      b.use(i % 2 === row % 2 ? 0xc8c8c8 : 0xa8a8a8);
      e.face(
        [
          at(0, 0, 0),
          at(0.01, 0.08, 0.1),
          at(0.07, 0, 0.27),
          at(0.01, -0.08, 0.1),
        ],
        [cos, -0.4, sin]
      );
    }
  }

  b.use(TRIM);
  turned(
    e,
    [u, v],
    [
      [foot - 0.06, 0.28],
      [foot, 0.28],
      [foot + 0.03, 0.24],
    ]
  );
}

function piers(e: Elevation) {
  const { b } = e;

  for (const u of PIERS) {
    // To the footpath, with a head of its own under the first cornice.
    b.use(TRIM);
    e.block(around(u, HALF), [LOW, 3.24], 0.22, 0, "upright");
    e.block(around(u, HALF + 0.05), [LOW, 0.5], 0.27);
    e.block(around(u, HALF + 0.05), [3.08, 3.14], 0.27);
    e.moulding(around(u, HALF + 0.12), [
      [0, 3.36],
      [0.26, 3.36],
      [0.38, 3.48],
      [0.38, 3.58],
      [0, 3.6],
    ]);
    e.block(around(u, HALF), [3.24, 3.86], 0.2, 0, "upright");
    b.use(SHADE);

    for (let i = 0; i < 4; i++)
      e.disc(u + (i - 1.5) * 0.15, 3.25, 0.03, 0.226, { sides: 6 });

    corbel(e, u, [3.84, 4.16], [4.18, 4.72], false);
    b.use(TRIM);
    e.block(around(u, HALF), [4.6, 5.02], 0.26);
    e.block(around(u, HALF + 0.08), [5.0, 5.14], 0.36);
    e.block(around(u, HALF - 0.01), [5.14, 5.46], 0.3);

    leafy(e, u, [5.5, 7.18]);
    b.use(TRIM);
    turned(
      e,
      [u, 0.08],
      [
        [7.18, 0.25],
        [7.26, 0.28],
        [7.44, 0.33],
        [7.5, 0.33],
      ]
    );
    e.block(around(u, HALF + 0.09), [7.5, 7.62], 0.44);

    pilaster(e, u, HALF, [7.62, 11.2], 0.2, { tone: TRIM, order: "leaves" });
    e.block(around(u, HALF), [11.2, 11.3], 0.24);
    corbel(e, u, [11.26, 11.66], [11.7, 12.34], true);

    // On the parapet, with what's called a pineapple.
    pedestal(e, u, HALF - 0.01, [11.9, 13.05], {
      v: 0.24,
      back: -0.36,
      tone: TRIM,
      top: "flat",
      over: 0.09,
    });
    b.use(WALL);
    patch(e, around(u, 0.17), [12.42, 12.82], 0.246);
    b.use(LEAF);
    knob(b, e.at([u, 13.05, -0.06]));
  }
}

/** The carved fruit on a pedestal. */
function knob(b: ModelBuilder, [x, y, z]: Vec) {
  b.loft(
    [
      [0, 0.13],
      [0.05, 0.13],
      [0.08, 0.08],
      [0.16, 0.16],
      [0.28, 0.15],
      [0.4, 0.02],
    ].map(([up, radius]) =>
      Array.from({ length: 7 }, (_, i): Vec => {
        const angle = (i / 7) * Math.PI * 2;

        return [
          x + Math.cos(angle) * radius,
          y + up,
          z + Math.sin(angle) * radius,
        ];
      })
    ),
    { caps: false }
  );
}

/** The ground floor: two arched windows, and the door in a third arch. */
function ground(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  b.use(WALL);
  e.skin([LEFT, PIERS[1]], [LOW, 4.4], 0, SHOPS, -0.35);
  e.skin([PIERS[1], RIGHT], [LOW, 4.4], 0, [DOOR], -0.9);

  for (const hole of SHOPS)
    hooded(e, glass, hole, {
      deep: 0.35,
      tone: TRIM,
      wide: 0.22,
      out: 0.08,
      jambs: false,
      key: 3.74,
      sill: 0,
      paint: FRAME,
      across: 2,
      meet: 0.65,
      lit: 1,
      glow: 0x78,
    });

  // The piers that the arches spring from.
  for (const [l, r, foot] of [
    [BAYS[0][0], SHOPS[0].u[0], 0.95],
    [SHOPS[0].u[1], SHOPS[1].u[0], 0.95],
    [SHOPS[1].u[1], BAYS[0][1], 0.95],
    [BAYS[1][0], DOOR.u[0], LOW],
    [DOOR.u[1], BAYS[1][1], LOW],
  ]) {
    b.use(TRIM);
    e.block([l, r], [foot, 2.4], 0.12, -0.02, "upright");
    e.block([l - 0.03, r + 0.03], [foot, foot < 0 ? 0.3 : 1.2], 0.16);
    e.block([l - 0.02, r + 0.02], [2.26, 2.3], 0.15);
    e.block([l - 0.06, r + 0.06], [2.46, 2.58], 0.21);
  }

  b.use(TRIM);
  e.moulding(
    BAYS[0],
    [
      [0.06, 0.7],
      [0.14, 0.78],
      [0.2, 0.84],
      [0.2, 0.95],
      [-0.35, 0.95],
    ],
    false
  );
  e.block(BAYS[0], [LOW, 0.3], 0.1);

  door(e, glass);

  ledges(e, [
    [0, 3.72],
    [0.08, 3.74],
    [0.08, 3.84],
    [0, 3.86],
  ]);
  ledges(e, [
    [0, 4.08],
    [0.1, 4.12],
    [0.14, 4.22],
    [0.4, 4.27],
    [0.46, 4.38],
    [0.46, 4.46],
    [0, 4.5],
  ]);

  // The ends of the rods that tie the front to its floors.
  b.use(0x5a5a5a);

  for (const u of [-1.56, 1.23, 4.19])
    e.shape(
      [
        [u - 0.12, 3.98],
        [u, 3.86],
        [u + 0.12, 3.98],
        [u, 4.1],
      ],
      0.04
    );
}

/** The door, back in its arch, with a round pediment on the ledge above. */
function door(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [l, r] = DOOR.u;
  const middle = (l + r) / 2;
  const back = -0.9;
  const line = head(DOOR);

  b.use(TRIM);
  e.band(line, 0.22, 0.08, 0, false);
  scroll(e, middle, [3.36, 3.74], 0.12, 0.22);
  b.use(0x747474);
  e.block([l, r], [LOW, -0.2], 0.05, back);
  e.block([l, r], [-0.2, -0.02], -0.4, back);
  b.use(FRAME);
  patch(e, [l, r], [-0.02, 3.4], back + 0.01);
  e.glaze(
    glass,
    { u: [l + 0.12, r - 0.12], y: [2.42, 3.2] },
    { v: back + 0.08, across: 1, lit: 1, glow: 0x90, seed: 3 }
  );

  for (const side of [-1, 1]) {
    const leaf = around(middle + side * 0.33, 0.3);
    b.use(0x545454);
    e.block(leaf, [0, 2.3], back + 0.08, back);
    b.use(0x646464);
    patch(e, [leaf[0] + 0.1, leaf[1] - 0.1], [0.2, 0.9], back + 0.086);
    e.glaze(
      glass,
      { u: [leaf[0] + 0.1, leaf[1] - 0.1], y: [1.05, 2.15] },
      { v: back + 0.14, across: 1, lit: 1, glow: 0x80, seed: 5 + side }
    );
  }

  b.use(0x808080, 0xffffff);
  e.disc(middle, 3.02, 0.09, -0.4, { sides: 8, back: -0.5 });

  const arch = head({ u: around(3.44, 0.96), y: [0, 4.88], rise: 0.4 });
  b.use(WALL);
  sheet(e, arch, 0.12);
  b.use(TRIM);
  e.band(arch, 0.07, 0.3, 0);
  e.band(
    arch.map(([u, y]) => [3.44 + (u - 3.44) * 1.05, y + 0.06]),
    0.08,
    0.4,
    0
  );
}

/** What's between the piers from floor to floor, up to the parapet. */
function upper(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const holes = FLOORS.map(({ sill, crown }) =>
    WINDOWS.map(([u, half]): Opening => ({
      u: around(u, half),
      y: [sill, crown],
      rise: 0.17,
    }))
  );

  b.use(WALL);
  e.skin([LEFT, RIGHT], [4.4, 7.9], 0, holes[0], -0.3);
  e.skin([LEFT, RIGHT], [7.9, 12], 0, holes[1], -0.3);

  for (const each of FLOORS) floor(e, glass, each);

  // Raised letters in the wall's own white, each over its shadow.
  for (const [paint, off, out] of [
    [SHADE, 0.022, 0.012],
    [0xd4d4d4, 0, 0.05],
  ]) {
    b.use(paint);
    e.letters("THE   ALBEMARLE", [-0.98 + off, 7.58 - off, 0], 0.24, {
      depth: out,
      weight: 0.2,
      flat: true,
    });
  }

  ledges(e, [
    [0, 7.86],
    [0.2, 7.9],
    [0.2, 8],
    [0.08, 8.02],
    [0.08, 8.24],
    [0.16, 8.27],
    [0.16, 8.33],
    [0, 8.35],
  ]);

  for (const [l, r] of BAYS)
    e.row([l + 0.04, r - 0.04], [8.05, 8.2], 0.15, 0.22, 0.12, 0.08);

  // Its cornice, with brackets in pairs under one part and fruit under the
  // other.
  ledges(e, [
    [0, 11.66],
    [0.1, 11.7],
    [0.13, 11.76],
    [0.42, 11.8],
    [0.5, 11.92],
    [0.5, 12.02],
    [-0.3, 12.06],
  ]);
  b.use(TRIM);

  for (const u of [-2.4, -2.01, -1.08, -0.69, 0.24, 0.61])
    scroll(e, u, [11.13, 11.74], 0.075, 0.34);

  b.use(LEAF);

  for (let i = 0; i < 11; i++) {
    const t = i / 5 - 1;
    e.disc(
      3.45 + t * 0.72,
      11.3 + t * t * 0.14 + (i % 2) * 0.05,
      i % 2 ? 0.055 : 0.08,
      0.06,
      { sides: 6, back: 0 }
    );
  }

  pediment(e, [BAYS[1][0] + 0.05, BAYS[1][1] - 0.05], [12.02, 12.7], {
    v: 0.12,
    back: -0.05,
    out: 0.3,
    thick: 0.22,
    tone: TRIM,
    field: WALL,
  });

  for (const span of [
    [BAYS[0][0], -2.04],
    [0.6, BAYS[0][1]],
    BAYS[1],
  ] satisfies Span[])
    balustrade(e, span, [12.04, 12.94], 0.08, {
      tone: TRIM,
      every: 0.19,
      behind: 0x5c5c5c,
    });

  b.use(TRIM);
  e.block([-2.04, 0.6], [12.04, 12.92], 0.14, -0.2);
  e.block([-2.0, 0.56], [12.92, 13.12], 0.08, -0.2);
  b.use(WALL);
  patch(e, [-1.88, 0.44], [12.2, 12.74], 0.146);
  b.use(SHADE);
  patch(e, [-1.88, 0.44], [12.72, 12.745], 0.15);

  // The back of all that, from the deck.
  b.use(SIDE);
  e.face(
    [
      [LEFT, DECK, -0.36],
      [RIGHT, DECK, -0.36],
      [RIGHT, 12.94, -0.36],
      [LEFT, 12.94, -0.36],
    ],
    [0, 0, -1]
  );
}

const DECK = 11.6;
const HUB = { u: 3.12, out: 6.8 };

/** Round the dome's middle, `apart` from it to each of its eight sides. */
const ring = (apart: number): Place[] =>
  Array.from({ length: 8 }, (_, i) => {
    const angle = Math.PI * (i * 0.25 - 0.125);
    const radius = apart / Math.cos(Math.PI / 8);

    return spot(
      FRONT,
      HUB.u - Math.cos(angle) * radius,
      HUB.out + Math.sin(angle) * radius
    );
  });

const wound = (b: ModelBuilder, outline: readonly Span[]) =>
  b.loft(
    outline.map(([apart, y]) => ring(apart).map(([x, z]): Vec => [x, y, z])),
    { caps: false }
  );

/** The room on the roof, its copper dome, and the iron crown on that. */
function dome(b: ModelBuilder, glass: PaneBuilder) {
  const wide = 1.92;
  const corners = ring(wide);
  b.use(TRIM);
  wound(b, [
    [wide, DECK],
    [wide, 14],
    [wide + 0.05, 14.02],
    [wide + 0.05, 14.08],
    [wide, 14.1],
    [wide, 14.36],
    [wide + 0.16, 14.38],
    [wide + 0.16, 14.44],
  ]);

  for (let i = 0; i < 8; i++) {
    const face = new Elevation(b, corners[i], corners[(i + 1) % 8]);
    b.use(TRIM);
    face.row([0.06, face.length - 0.06], [14.12, 14.36], 0.13, 0.2, 0.1, 0);

    // Low windows to the street and to the deck.
    if (i !== 2 && i !== 6) continue;

    const hole: Opening = {
      u: around(face.length / 2, 0.52),
      y: [13.3, 13.78],
    };

    face.glaze(glass, hole, {
      v: 0.07,
      across: 1,
      lit: 1,
      glow: 0x50,
      seed: i,
    });
    b.use(FRAME);
    face.surround(hole, 0.05, 0.09);
    b.use(TRIM);
    face.surround(
      { u: around(face.length / 2, 0.57), y: [13.25, 13.83] },
      0.12,
      0.06
    );
  }

  const profile: Span[] = [
    [2.1, 14.66],
    [2.08, 14.95],
    [1.98, 15.3],
    [1.78, 15.65],
    [1.5, 15.96],
    [1.18, 16.2],
    [0.86, 16.36],
  ];

  b.use(0x5a5a5a);
  wound(b, [
    [wide + 0.1, 14.44],
    [2.2, 14.46],
  ]);
  b.use(GUTTER);
  wound(b, [
    [2.2, 14.44],
    [2.28, 14.5],
    [2.28, 14.64],
    [2.06, 14.68],
  ]);
  b.use(COPPER);
  wound(b, profile);

  // Its tiles, course by course, and a roll of copper down each corner.
  b.use(0x545454);

  for (let i = 1; i < profile.length; i++)
    for (const t of [0.33, 0.83]) {
      const [[p, y], [q, z]] = [profile[i - 1], profile[i]];
      const apart = p + (q - p) * t + 0.012;
      const at = y + (z - y) * t;
      wound(b, [
        [apart, at - 0.012],
        [apart - 0.004, at + 0.012],
      ]);
    }

  b.use(GUTTER);

  for (let k = 0; k < 8; k++)
    for (let i = 1; i < profile.length; i++) {
      const [p, q] = [profile[i - 1], profile[i]].map(([apart, y]): Vec => {
        const [x, z] = ring(apart)[k];

        return [x, y, z];
      });

      wire(b, p, q, 0.045);
    }

  wound(b, [
    [0.8, 16.3],
    [0.84, 16.5],
    [1.02, 16.56],
    [1.02, 16.72],
    [0.7, 16.8],
    [0.02, 16.82],
  ]);

  // Eight uprights with a spear on each, curls between them, and a tall one.
  b.use(IRON);
  const [cx, cz] = spot(FRONT, HUB.u, HUB.out);
  const posts = ring(0.72);
  wire(b, [cx, 16.8, cz], [cx, 18.02, cz], 0.03);

  posts.forEach(([x, z], i) => {
    const tall = i % 2 ? 0.98 : 0.8;
    const [p, q] = posts[(i + 1) % 8];
    wire(b, [x, 16.7, z], [x, 16.76 + tall, z], 0.022);

    for (const y of [16.9, 17.3]) wire(b, [x, y, z], [p, y, q], 0.016);

    const face = new Elevation(b, [x, z], [p, q]);
    const middle = face.length / 2;

    for (const [dy, radius] of [
      [17.1, 0.16],
      [17.44, 0.12],
    ])
      hoop(face, [middle, dy], radius);
  });
}

/** A thin ring of iron. */
function hoop(e: Elevation, [u, y]: Span, radius: number) {
  const points = [0, 1, 2, 3, 4, 5].map((i): Span => {
    const angle = (i / 6) * Math.PI * 2;

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

  points.forEach((p, i) => {
    const q = points[(i + 1) % 6];
    wire(e.b, e.at([p[0], p[1], 0]), e.at([q[0], q[1], 0]), 0.014);
  });
}

const TOP = 12.42;
const EAVE = 15.6;
const RIDGE = 16.6;

/** Where the floor over the back starts, out from the middle. */
const STAIR = -2.96;

/** How the side walls come down from the dome to the rest, as [back, up]s. */
const SWEEP: Span[] = [
  [3.5, 13.3],
  [3.56, 12.98],
  [3.68, 12.7],
  [3.86, 12.5],
  [4.1, TOP],
];

/** The side to the park, which was between shops until they came down. */
function west(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, WEST, RIGHT);
  /** From metres back along it as it stands. */
  const at = (back: number) => back / SIZE - FACE;

  const niches: Opening[] = [
    { u: [4.75, 5.5], y: [4.62, 7.42], rise: 0.3 },
    { u: [4.75, 5.5], y: [8.1, 11.2], rise: 0.3 },
  ];

  const windows: Opening[] = [
    [6.9, 7.65],
    [11.45, 12.2],
    [12.7, 13.45],
  ].flatMap((u): Opening[] => [
    { u: [u[0], u[1]], y: [5.1, 7.42], rise: 0.3 },
    { u: [u[0], u[1]], y: [8.6, 11.15], rise: 0.3 },
  ]);

  const shift = (hole: Opening): Opening => ({
    ...hole,
    u: [at(hole.u[0]), at(hole.u[1])],
  });

  const holes = [...niches, ...windows].map(shift);

  const small = [14.3, 16.1].map((u): Opening => ({
    u: [at(u), at(u + 0.85)],
    y: [12.85, 14.3],
  }));

  b.use(SIDE);
  e.skin([-FACE, REAR], [4.38, TOP], 0, holes, -0.22);
  e.skin([-STAIR, REAR], [TOP, EAVE], 0, small, -0.12);
  sweep(e, (back) => at(back), 1);
  b.use(BARE);
  patch(e, [-FACE, REAR], [LOW, 4.38], 0);
  b.use(SIDE);

  for (const hole of niches.map(shift)) {
    patch(e, hole.u, hole.y, -0.2);
  }

  for (const hole of windows.map(shift)) {
    hooded(e, glass, hole, {
      deep: 0.2,
      tone: SIDE,
      jambs: false,
      wide: 0,
      sill: 0.1,
      paint: FRAME,
      lit: 0.4,
    });
  }

  for (const hole of small) {
    e.glaze(glass, hole, { v: -0.05, across: 1, lit: 0.6, seed: hole.u[0] });
    b.use(FRAME);
    e.surround(hole, 0.05, 0.03, -0.05);
  }

  // Where it was bare brick until there's something against it again.
  b.use(0x747474);
  patch(e, [at(5.3), at(6.1)], [LOW, 1.9], 0.01);

  // Rain from the deck goes out through the wall to a box and down.
  b.use(IRON);
  e.block(around(at(4.8), 0.28), [11.5, 12.05], 0.36);
  b.sides = 6;

  for (const [p, q] of [
    [
      [4.8, 11.5],
      [4.8, 11.25],
    ],
    [
      [4.8, 11.25],
      [3.75, 10.55],
    ],
    [
      [3.75, 10.55],
      [3.75, 4.5],
    ],
  ])
    b.cylinder(
      e.at([at(p[0]), p[1], 0.12]),
      e.at([at(q[0]), q[1], 0.12]),
      0.07
    );
  b.sides = 8;
}

/** The top of a side wall by the front, and where it curves down to the deck. */
function sweep(e: Elevation, at: (back: number) => number, way: 1 | -1) {
  const line = SWEEP.map(([back, y]): Span => [at(back), y]);
  patch(e, way > 0 ? [at(0), at(3.5)] : [at(3.5), at(0)], [TOP, 13.3], 0);
  sheet(e, [[at(3.5), TOP], line[0], line[1]], 0);

  for (let i = 2; i < line.length; i++)
    sheet(e, [[at(3.5), TOP], line[i - 1], line[i]], 0);

  // Its edge, a brick thick, and its back to the deck.
  const edge: Span[] = [
    [at(0.36), 13.3],
    ...line,
    [at((FACE - STAIR) * SIZE), TOP],
  ];

  for (let i = 1; i < edge.length; i++) {
    const [p, q] = [edge[i - 1], edge[i]];
    e.face(
      [
        [p[0], p[1], 0.03],
        [q[0], q[1], 0.03],
        [q[0], q[1], -0.24],
        [p[0], p[1], -0.24],
      ],
      [way * (p[1] - q[1]), Math.abs(q[0] - p[0]), 0]
    );
    e.face(
      [
        [p[0], DECK, -0.24],
        [q[0], DECK, -0.24],
        [q[0], q[1], -0.24],
        [p[0], p[1], -0.24],
      ],
      [0, 0, -1]
    );
  }
}

/** The other side over the shops next door, the back, and the floor on top. */
function rest(b: ModelBuilder, glass: PaneBuilder) {
  const east = facing(b, EAST, -LEFT);
  b.use(SIDE);
  patch(east, [-REAR, FACE], [LOW, TOP], 0);
  patch(east, [-REAR, STAIR], [TOP, EAVE], 0);
  sweep(east, (back) => FACE - back / SIZE, -1);

  const back = facing(b, BACK, REAR);
  const inner = facing(b, FRONT, STAIR);
  const middle = (LEFT + RIGHT) / 2;

  const rear = [5.1, 8.6].flatMap((y) =>
    [-3.2, 1.7].map((u): Opening => ({ u: [u, u + 0.95], y: [y, y + 1.9] }))
  );

  b.use(SIDE);
  back.skin([-RIGHT, -LEFT], [LOW, EAVE], 0, rear, -0.15);
  sheet(
    back,
    [
      [-RIGHT, EAVE],
      [-LEFT, EAVE],
      [-middle, RIDGE - 0.04],
    ],
    0
  );

  for (const hole of rear)
    hooded(back, glass, hole, {
      deep: 0.15,
      tone: SIDE,
      jambs: false,
      wide: 0,
      sill: 0.08,
      paint: FRAME,
      lit: 0.4,
    });

  // Glass doors from the top floor to the deck.
  const doors: Opening = { u: [-2.6, 1.8], y: [DECK, 14] };
  b.use(SIDE);
  inner.skin([LEFT, RIGHT], [DECK, EAVE], 0, [doors], -0.12);
  sheet(
    inner,
    [
      [LEFT, EAVE],
      [RIGHT, EAVE],
      [middle, RIDGE - 0.04],
    ],
    0
  );
  inner.glaze(glass, doors, { v: -0.06, across: 4, lit: 1, glow: 0x70 });
  b.use(FRAME);

  for (let i = 0; i <= 4; i++)
    patch(inner, around(-2.55 + i * 1.075, 0.04), doors.y, -0.02);

  const at = (u: number, out: number, y: number): Vec => {
    const [x, z] = spot(FRONT, u, out);

    return [x, y, z];
  };

  for (const edge of [LEFT - 0.12, RIGHT + 0.12])
    roof(
      b,
      [
        at(middle, STAIR + 0.35, RIDGE),
        at(middle, -REAR - 0.1, RIDGE),
        at(edge, -REAR - 0.1, EAVE - 0.03),
        at(edge, STAIR + 0.35, EAVE - 0.03),
      ],
      { paint: 0x8c8c8c, line: 0x747474, ribs: 0.42, thick: 0.1 }
    );

  // The deck's boards.
  b.use(0x747474);
  b.quad(
    at(middle, 3, 0),
    at(LEFT, FACE - 0.3, DECK),
    at(RIGHT, FACE - 0.3, DECK),
    at(RIGHT, STAIR, DECK),
    at(LEFT, STAIR, DECK)
  );
  b.use(0x5e5e5e);

  for (let out = STAIR + 0.6; out < 8.4; out += 0.6)
    b.quad(
      at(middle, out, 0),
      at(LEFT + 0.24, out, DECK + 0.01),
      at(RIGHT - 0.24, out, DECK + 0.01),
      at(RIGHT - 0.24, out + 0.05, DECK + 0.01),
      at(LEFT + 0.24, out + 0.05, DECK + 0.01)
    );
}

/** Brought down to the size it is, where its left corner stays put. */
function fitted(geometry: BufferGeometry) {
  const [x, z] = spot(FRONT, LEFT, FACE);
  const sill = SHOPS[0].y[0];

  return geometry
    .translate(-x, -sill, -z)
    .scale(SIZE, SIZE, SIZE)
    .translate(x, sill, z);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const e = facing(b, FRONT, FACE);

  ground(e, glass);
  upper(e, glass);
  piers(e);
  dome(b, glass);
  west(b, glass);
  rest(b, glass);

  return { solid: fitted(b.build()), glass: fitted(glass.build()) };
}

export const albemarleHotel: Civic = {
  id: "albemarle-hotel",
  name: "Albemarle Hotel",
  osm: 289830387,
  site: [1748641.9, 5427165.5, 10.5],
  // The council has it in one block with the shops next door, which stay.
  instead: "building",
  joined: true,
  gone: [
    {
      outline: [
        spot(FRONT, -4.1, 10.8),
        spot(FRONT, 6.2, 10.8),
        spot(FRONT, 6.2, -14.5),
        spot(FRONT, -6.3, -14.5),
        spot(FRONT, -6.3, -1),
        spot(FRONT, -4.1, -1),
      ],
      high: 20,
      dark: true,
    },
  ],
  create,
};
