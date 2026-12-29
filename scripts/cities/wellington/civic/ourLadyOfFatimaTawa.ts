import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { bar, strip } from "./chapelParts";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Our Lady of Fatima, Tawa: a tall flat-roofed concrete hall whose sides are
// folded between slits of patterned glass, with a big cross in the plaster of
// each end, a low block porch with sloping windows, and a tower that's two thin
// slabs crossed, open at the top round its bell.
//
// The south front, the porch, the tower and its cross are off KartaView's
// street photos of 2018 and 2019, measured off them against the council's
// block. The long sides and the north end are off the council's aerial photos
// of 2022.
//
// The block has both ends flush with the roof's edge, and the tower solid to
// its top: `gone` leaves them out, for the ones here.
//
// Guessed: how deep the folds down the sides are, which are only seen square on
// or at a slant, and the bars in the slits on the west, which are as those on
// the east.

const PLASTER = 0x949494;
const FOLD = 0x8a8a8a;
const WHITE = 0xb0b0b0;
const FIN = 0x5e5e5e;
const CROSS = 0x545454;
const BLOCKS = 0x565656;
const COURSE = 0x484848;
const PALE = 0x828282;
const SHADE = 0x464646;
const RIB = 0x6e6e6e;
const SLAT = 0x3e3e3e;
const METAL = 0x5a5a5a;

const SOUTH: [Place, Place] = [
  [2.51, 11.9],
  [17.07, 13.36],
];

const NORTH: [Place, Place] = [
  [19.81, -13.85],
  [5.24, -15.31],
];

const EAST: [Place, Place] = [
  [17.07, 13.36],
  [19.81, -13.85],
];

const WEST: [Place, Place] = [
  [5.24, -15.31],
  [2.51, 11.9],
];

/** The hall's top, the foot of the band round it, and of its folds. */
const TOP = 9.1;
const BAND = 8.72;
const SILL = 3.42;

/** How far back the ends' corners are from their middles. */
const DEEP = -1.2;

/** An upright face between two places along and out from a wall. */
const between = (e: Elevation, p: Place, q: Place, [low, high]: Span) =>
  e.face(
    [
      [p[0], low, p[1]],
      [q[0], low, q[1]],
      [q[0], high, q[1]],
      [p[0], high, p[1]],
    ],
    // Square to it, on the side the street's on or what's left of that.
    [p[1] - q[1], 0, q[0] - p[0]]
  );

/** The deep corners each side of an end's plain middle, under the roof. */
function corners(e: Elevation, [p, q]: Span, sill: Span) {
  const { b } = e;
  const whole = e.length;
  const height: Span = [sill[0], BAND];
  const [near, far] = [1.35, whole - 1.2];

  b.use(FOLD);
  between(e, [0, 0], [near, DEEP], height);
  between(e, [far, DEEP], [whole, 0], height);
  b.use(PLASTER);
  between(e, [near, DEEP], [p, DEEP], height);
  between(e, [q, DEEP], [far, DEEP], height);
  between(e, [p, DEEP], [p, 0], height);
  between(e, [q, 0], [q, DEEP], height);

  for (const [l, r, inL, inR] of [
    [0, p, near, p],
    [q, whole, q, far],
  ]) {
    b.use(WHITE);
    e.face(
      [
        [l, BAND, 0],
        [r, BAND, 0],
        [inR, BAND, DEEP],
        [inL, BAND, DEEP],
      ],
      [0, -1, 0]
    );
    b.use(PLASTER);
    e.face(
      [
        [l, sill[0], 0],
        [r, sill[0], 0],
        [inR, sill[1], DEEP],
        [inL, sill[1], DEEP],
      ],
      [0, 1, 1]
    );
  }

  // The roof's edge, and the dark fins at the hall's corners.
  b.use(WHITE);
  e.block([-0.05, whole + 0.05], [BAND, TOP + 0.03], 0.06, -0.05);
  b.use(FIN);

  for (const u of [0, whole - 0.14])
    e.block([u, u + 0.14], [sill[0], BAND], 0.04, -0.1, "upright");
}

/** A cross with bars across its ends, and a small one in each of its corners. */
function jerusalem(e: Elevation, u: number, y: number, v: number) {
  const reach = 0.93;
  const half = 0.1;
  const cap = 0.36;
  e.b.use(CROSS);
  strip(e, [u - reach, u + reach], [y - half, y + half], v);

  for (const side of [-1, 1]) {
    const [near, far] = side > 0 ? [half, reach] : [-reach, -half];
    strip(e, [u - half, u + half], [y + near, y + far], v);

    const [low, high] =
      side > 0 ? [reach - 0.19, reach] : [-reach, 0.19 - reach];

    for (const s of [-1, 1]) {
      const [l, r] = s > 0 ? [half, cap] : [-cap, -half];
      strip(e, [u + l, u + r], [y + low, y + high], v);
      strip(e, [u + low, u + high], [y + l, y + r], v);

      const [x, z] = [u + side * 0.44, y + s * 0.47];
      strip(e, [x - 0.14, x + 0.14], [z - 0.025, z + 0.025], v);
      strip(e, [x - 0.025, x + 0.025], [z - 0.14, z + 0.14], v);
    }
  }
}

function ends(b: ModelBuilder) {
  const south = new Elevation(b, ...SOUTH);
  const middle: Span = [4.1, 10.35];
  corners(south, middle, [3.02, 3.9]);
  b.use(PLASTER);
  strip(south, middle, [3.02, BAND], 0);
  jerusalem(south, 7.2, 6.65, 0.03);

  // Small square windows up the side of the middle, over each other.
  b.use(SHADE, 0x5c5c5c);

  for (const y of [3.95, 5.1, 6.25, 7.4])
    south.face(
      [
        [middle[1] + 0.02, y, -0.35],
        [middle[1] + 0.02, y, -0.85],
        [middle[1] + 0.02, y + 0.55, -0.85],
        [middle[1] + 0.02, y + 0.55, -0.35],
      ],
      [1, 0, 0]
    );

  const north = new Elevation(b, ...NORTH);
  corners(north, [4.6, 10.22], [3.4, 4.6]);
  jerusalem(north, 7.4, 6.28, 0.55);
  b.use(PALE);

  for (const span of [
    [0, 4.6],
    [10.22, north.length],
  ] as const)
    strip(north, span, [-0.8, 3.4], 0);
}

/** The hall's long sides: folds between uprights, and barred slits. */
function side(e: Elevation, slits: readonly number[], foot: number) {
  const { b } = e;
  const wide = 0.95;
  const [post, out] = [0.13, 0.22];
  const height: Span = [SILL, BAND];

  b.use(WHITE);
  e.block([0, e.length], [BAND, TOP + 0.03], out + 0.05);
  b.use(PALE);
  e.block([0, e.length], [SILL - 0.28, SILL], out + 0.03);

  if (foot < SILL) {
    b.use(PALE);
    strip(e, [0, e.length], [foot, SILL - 0.28], 0.03);
    b.use(RIB);

    for (let y = SILL - 0.7; y > 0; y -= 0.42)
      strip(e, [0, e.length], [y, y + 0.02], 0.035);
  }

  // Each fold's from one upright in to its middle, and out to the next.
  const edges = [0, ...slits.flatMap((u) => [u, u + wide]), e.length];

  for (let i = 0; i < edges.length; i += 2) {
    const [l, r] = [edges[i], edges[i + 1]];
    const m = (l + r) / 2;
    b.use(PLASTER);
    between(e, [l, out], [m, 0.03], height);
    b.use(FOLD);
    between(e, [m, 0.03], [r, out], height);
  }

  for (const u of slits) {
    b.use(WHITE);

    for (const [l, r] of [
      [u, u + post],
      [u + wide - post, u + wide],
    ])
      e.block([l, r], height, out + 0.02, 0, "upright");

    const inner: Span = [u + post, u + wide - post];

    for (const y of [7.95, 7.15, 6.05, 5.25, 4.4])
      e.block(inner, [y - 0.06, y + 0.06], 0.12, 0.02);

    for (const [low, high] of [
      [7.15, 7.95],
      [5.25, 6.05],
    ])
      e.block(
        [u + wide / 2 - 0.06, u + wide / 2 + 0.06],
        [low + 0.06, high - 0.06],
        0.12,
        0.02,
        "upright"
      );
  }
}

/** The porch's front, seen from the street, and its side under the canopy. */
const PORCH: [Place, Place] = [
  [3.7, 17.12],
  [14.84, 18.22],
];

const ENTRY: [Place, Place] = [
  [14.84, 18.22],
  [17.05, 13.6],
];

function porch(b: ModelBuilder) {
  const e = new Elevation(b, ...PORCH);
  const whole = e.length;
  const eave = 2.45;

  b.use(BLOCKS);
  strip(e, [0, whole], [-1.2, eave], 0.03);
  b.use(COURSE);

  for (let y = 0.1; y < eave; y += 0.21)
    strip(e, [0, whole], [y, y + 0.014], 0.034);

  for (const [l, r] of [
    [0.35, 2.15],
    [8.4, 10.5],
  ]) {
    b.use(PALE);
    strip(e, [l, r], [-0.1, eave - 0.03], 0.05);
    b.use(RIB);

    for (let y = 0.1; y < eave - 0.1; y += 0.21)
      strip(e, [l, r], [y, y + 0.014], 0.055);
  }

  b.use(PALE);
  e.block([5.38, 5.54], [0.5, 2.2], 0.1, 0.03);
  e.block([4.98, 5.94], [1.62, 1.78], 0.1, 0.03);

  // The boarded front of its roof, and the gutter that goes on from it.
  b.use(WHITE);
  strip(e, [0, whole], [eave, 3.03], 0.05);
  e.face(
    [
      [2.86, 3.03, 0.05],
      [8.62, 3.03, 0.05],
      [7.56, 4.82, 0.05],
      [3.72, 4.82, 0.05],
    ],
    [0, 0, 1]
  );
  b.use(RIB);

  for (let u = 0.3; u < whole; u += 0.3) {
    const slope = Math.min((u - 2.86) * 2.08, (8.62 - u) * 1.69, 1.79);
    strip(e, [u, u + 0.018], [eave, 3.03 + Math.max(slope, 0)], 0.056);
  }

  b.use(WHITE);
  e.block([whole - 0.12, whole - 0.02], [-0.3, 3], 0.14, 0.04, "upright");
  slope(b);

  // The entrance, dark under its canopy.
  const door = new Elevation(b, ...ENTRY);
  b.use(WHITE);
  door.block([-0.05, door.length], [2.58, 3.05], 0.12);
  b.use(SHADE, 0x181818);
  strip(door, [0.1, door.length - 0.6], [-1.2, 2.58], 0.03);
  b.use(PALE);
  door.block([door.length - 0.6, door.length], [-1.2, 2.58], 0.1);
  door.block([0.7, 3.3], [1.42, 1.78], 0.08);
  b.use(WHITE);
  door.letters("SUNDAY MASSES", [2.1, 2.02, 0.03], 0.24, {
    depth: 0.03,
    flat: true,
  });

  for (const u of [1.2, 2.9])
    door.block([u, u + 0.08], [-0.6, 1], 0.5, 0.42, "upright");
}

/** The porch roof's east slope: ribbed, with two long windows let into it. */
function slope(b: ModelBuilder) {
  const [front, back]: [Vec, Vec][] = [
    [
      [11.23, 4.82, 17.86],
      [12.27, 3.02, 17.95],
    ],
    [
      [11.63, 4.82, 12.81],
      [12.66, 3.02, 12.91],
    ],
  ];

  const way: Vec = [0.86, 0.5, 0.07];

  /** `s` back from the street and `t` down the slope, both 0 to 1. */
  const at = (s: number, t: number, out: number): Vec => {
    const k = (i: 0 | 1 | 2) =>
      (front[0][i] + (front[1][i] - front[0][i]) * t) * (1 - s) +
      (back[0][i] + (back[1][i] - back[0][i]) * t) * s +
      way[i] * out;

    return [k(0), k(1), k(2)];
  };

  const patch = ([s, e]: Span, [t, u]: Span, out: number) =>
    b.quad(
      at((s + e) / 2, (t + u) / 2, out - 1),
      at(s, t, out),
      at(e, t, out),
      at(e, u, out),
      at(s, u, out)
    );

  b.use(WHITE);
  patch([0, 1], [0, 1], 0.03);

  for (const pane of [
    [0.07, 0.5],
    [0.55, 0.93],
  ] as const) {
    b.use(SHADE, 0x787878);
    patch(pane, [0.29, 0.95], 0.05);
    b.use(SLAT);
    const n = Math.round((pane[1] - pane[0]) / 0.045);

    for (let i = 0; i < n; i++) {
      const s = pane[0] + ((pane[1] - pane[0]) * (i + 0.5)) / n;
      patch([s - 0.009, s + 0.009], [0.29, 0.95], 0.08);
    }
  }

  b.use(RIB);

  for (let s = 0.04; s < 1; s += 0.045)
    patch([s, s + 0.008], [0.01, 0.24], 0.05);
}

/** The tower's middle, and the ways its two slabs go from there. */
const MIDDLE: Place = [-0.74, 8.42];

const WAYS: Place[] = [
  [0.777, -0.629],
  [0.689, 0.725],
];

const REACH = 1.36;

function tower(b: ModelBuilder) {
  const [x, z] = MIDDLE;

  for (const [dx, dz] of WAYS) {
    const e = new Elevation(
      b,
      [x - dx * REACH, z - dz * REACH],
      [x + dx * REACH, z + dz * REACH]
    );

    const half = 0.14;

    /** A flat piece of the slab, right through it. */
    const piece = (points: Span[]) => {
      e.shape(points, half, -half);
      e.face(
        points.map(([u, y]): Vec => [u, y, -half]),
        [0, 0, -1]
      );
    };

    b.use(PLASTER);
    piece([
      [0, -2],
      [REACH * 2, -2],
      [REACH * 2, 12.95],
      [REACH, 14.2],
      [0, 12.95],
    ]);
    piece([
      [REACH - 0.16, 14],
      [REACH + 0.16, 14],
      [REACH + 0.16, 19.4],
      [REACH - 0.16, 19.4],
    ]);

    for (const side of [-1, 1]) {
      const u = (t: number) => REACH + side * REACH * (1 - t);

      piece([
        [u(0), 12.9],
        [u(0.19), 12.9],
        [u(0.19), 18.3],
        [u(0), 18.3],
      ]);

      // Struts that zigzag up it, from the outside in and back.
      for (const [t, y, s, w] of [
        [0, 18.12, 1, 19.42],
        [0.1, 18.05, 1, 16.85],
        [1, 16.85, 0.1, 15.55],
        [0.1, 15.55, 1, 14.15],
      ])
        piece([
          [u(t), y - 0.18],
          [u(s), w - 0.18],
          [u(s), w + 0.18],
          [u(t), y + 0.18],
        ]);
    }

    b.use(METAL);
    bar(
      b,
      [x - dx * 0.6, 21.75, z - dz * 0.6],
      [x + dx * 0.6, 21.75, z + dz * 0.6],
      0.05,
      [1, 0]
    );
  }

  bar(b, [x, 19.3, z], [x, 22.7, z], 0.06, [1, 0]);

  // The bell, from a rail between the two western arms.
  const out = 0.66;

  const rail = WAYS.map(([dx, dz]): Vec => [x - dx * out, 18.55, z - dz * out]);

  bar(b, rail[0], rail[1], 0.05, [1, 0]);

  const [bx, bz] = [
    (rail[0][0] + rail[1][0]) / 2,
    (rail[0][2] + rail[1][2]) / 2,
  ];

  b.use(0x3c3c3c);
  b.loft(
    [
      [17.1, 0.44],
      [17.28, 0.34],
      [17.65, 0.25],
      [18.1, 0.21],
      [18.25, 0.08],
      [18.55, 0.05],
    ].map(([y, radius]) =>
      Array.from({ length: 10 }, (_, i): Vec => {
        const turn = (i / 10) * Math.PI * 2;

        return [bx + Math.cos(turn) * radius, y, bz + Math.sin(turn) * radius];
      })
    )
  );
}

/** The parish block's street end, with the church's name on it. */
function parish(b: ModelBuilder) {
  const e = new Elevation(b, [-14.52, 2.94], [-8.07, 3.56]);
  b.use(BLOCKS);
  strip(e, [0.35, 4.1], [-1, 3.4], 0.03);
  b.use(WHITE);
  e.block([0.15, 2.15], [3.42, 4.6], 0.06);
  b.use(SHADE);

  for (const [text, y] of [
    ["CATHOLIC CHURCH", 4.26],
    ["OF", 3.97],
    ["OUR LADY OF FATIMA", 3.68],
  ] as const)
    e.letters(text, [1.15, y, 0.06], 0.14, { depth: 0.01, flat: true });
}

function create() {
  const b = new ModelBuilder();

  ends(b);
  side(
    new Elevation(b, ...EAST),
    [2.65, 6.15, 9.65, 13.12, 16.62, 20.12, 23.62],
    -0.8
  );
  side(
    new Elevation(b, ...WEST),
    [2.72, 6.14, 9.6, 13.14, 16.64, 20.14, 23.64],
    SILL
  );
  porch(b);
  parish(b);
  tower(b);

  return { solid: b.build() };
}

export const ourLadyOfFatimaTawa: Civic = {
  id: "ourLadyOfFatimaTawa",
  name: "Our Lady of Fatima Catholic Church, Tawa",
  osm: 396336915,
  site: [1753042.9, 5440627.3, 28.8],
  gone: [
    {
      outline: [
        [2.53, 11.7],
        [17.09, 13.16],
        [17.1, 13.11],
        [2.54, 11.65],
      ],
      high: 9.1,
    },
    {
      outline: [
        [19.79, -13.65],
        [5.22, -15.11],
        [5.22, -15.06],
        [19.79, -13.6],
      ],
      high: 9.1,
    },
    {
      outline: [
        [-2.1, 7],
        [0.6, 7],
        [0.6, 9.8],
        [-2.1, 9.8],
      ],
      high: 23,
    },
  ],
  create,
};
