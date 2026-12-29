import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import {
  arc,
  box,
  casement,
  darker,
  type Frame,
  frame,
  level,
  patch,
  post,
  ribbon,
  type Window,
} from "./orientalParts";
import { PaneBuilder } from "./shapes";
import { run } from "./southParts";
import type { Civic } from "./types";

// Elliott House, 43 Kent Terrace: a doctor's house and rooms of 1913, two
// floors of red brick with white sash windows, a hooded door on scrolled
// brackets, deep eaves on blocks, and dormers in its tiled roof.
//
// Its front and its north side are off Tom Ackroyd's photos of 2020 and
// Schwede66's of 2024 on Wikimedia Commons, measured against the council's
// blocks. Its other two sides are off the council's side photos of 2022. The
// roof and the low wing at the back are the council's blocks.
//
// Guessed: how deep the dormers' chimneys go, what's under the balcony at the
// back, which stands in shade, and the hedge's height, which changes.

const WHITE = 0xc0c0c0;
const SASHES = 0xb0b0b0;
const BRICK = 0x6a6a6a;
const IRON = 0x404040;
const TILE = 0x747474;

interface Kit {
  b: ModelBuilder;
  f: Frame;
  glass: PaneBuilder;
}

/** Twelve small panes: two sashes, three by two in each. */
const SASH: Window = {
  paint: SASHES,
  trim: WHITE,
  bars: [0.333, 0.667],
  rails: [0.25, 0.5, 0.75],
  wide: 0,
  sill: 0,
  thin: 0.032,
};

/** Heights both floors share: a window's own board, and its glass. */
const UP: Span = [4.46, 6.3];
const DOWN: Span = [1.27, 3.25];

/** A square window upstairs, in a wide white board over a brick sill. */
function square(
  { b, glass }: Kit,
  e: Elevation,
  u: number,
  { half = 0.55, y = UP, bars = SASH.bars }: SquareLook = {}
) {
  b.use(WHITE);
  e.block([u - half, u + half], y, 0.05, 0);
  casement(
    e,
    glass,
    { u: [u - half + 0.14, u + half - 0.14], y: [y[0] + 0.12, y[1] - 0.12] },
    { ...SASH, bars, v: 0.05 }
  );
  b.use(darker(BRICK, 0.8));
  e.block([u - half, u + half], [y[0] - 0.13, y[0]], 0.06, 0);
}

interface SquareLook {
  half?: number;
  y?: Span;
  bars?: readonly number[];
}

/** One downstairs, whose board is arched under a fan of bricks. */
function arched({ b, glass }: Kit, e: Elevation, u: number) {
  const half = 0.57;
  const [low, high] = DOWN;
  const spring = high - 0.2;
  const line = arc([u, spring], [half, 0.2], [0, 180], 6);
  b.use(WHITE);
  e.shape([[u - half, low], [u + half, low], ...line], 0.05);
  casement(
    e,
    glass,
    { u: [u - 0.41, u + 0.41], y: [low + 0.13, high - 0.3] },
    { ...SASH, v: 0.05 }
  );

  b.use(darker(BRICK, 0.8));

  const brick = (grow: number) =>
    arc([u, spring], [half + grow, 0.2 + grow], [168, 12], 9);

  const [inner, outer] = [brick(0.01), brick(0.27)];

  for (let i = 1; i < inner.length; i++)
    e.face(
      [
        [...inner[i - 1], 0.03],
        [...inner[i], 0.03],
        [...outer[i], 0.03],
        [...outer[i - 1], 0.03],
      ],
      [0, 0, 1]
    );

  b.use(0x949494);

  for (let i = 0; i < inner.length; i++)
    ribbon(e, [inner[i], outer[i]], 0.02, 0.034);
}

/** A wall of bricks: its face, and every fourth course a little darker. */
function bricks(e: Elevation, high = 6.33) {
  e.b.use(BRICK);
  patch(e, [0, e.length], [-0.5, high], 0.015);
  e.b.use(0x626262);

  for (let y = -0.2; y < high - 0.1; y += 0.34)
    patch(e, [0, e.length], [y - 0.012, y + 0.012], 0.019);
}

/** Its front to Kent Terrace, five windows wide. */
function front(kit: Kit) {
  const { b, f } = kit;
  const wall = f.wall([-5.49, 18.26], [4.87, 18.37]);
  const at = (u: number) => u + 5.49;
  bricks(wall);

  for (const u of [-3.85, -2.05, -0.3, 1.4, 3.2]) square(kit, wall, at(u));

  for (const u of [-3.85, -2.05, 1.4, 3.2]) arched(kit, wall, at(u));

  door(kit, wall, at(-0.31));

  // Downpipes from the gutter, each with a box at its head.
  b.use(IRON);

  for (const u of [-2.96, 2.32]) {
    wall.block(
      [at(u) - 0.045, at(u) + 0.045],
      [-0.2, 5.75],
      0.12,
      0.02,
      "upright"
    );
    wall.block([at(u) - 0.17, at(u) + 0.17], [5.7, 5.95], 0.2, 0);
  }

  b.use(WHITE);

  for (const u of [-2.96, 2.32])
    wall.face(
      [
        [at(u) - 0.04, 5.95, 0.12],
        [at(u) + 0.04, 5.95, 0.12],
        [at(u) + 0.04, 6.4, 0.42],
        [at(u) - 0.04, 6.4, 0.42],
      ],
      [0, -0.6, 1]
    );
}

/** The door: pilasters, scrolled brackets, and a round pediment on them. */
function door({ b, glass }: Kit, e: Elevation, u: number) {
  const floor = 0.3;
  b.use(WHITE);

  // What it's set in, and the door with its window like a ship's.
  patch(e, [u - 0.72, u + 0.72], [floor, 3.5], 0.03);
  b.use(0xa4a4a4);
  patch(e, [u - 0.47, u + 0.47], [floor + 0.12, 2.36], 0.04);
  b.use(0x8a8a8a);

  for (const x of [-0.24, 0, 0.24])
    patch(e, [u + x - 0.01, u + x + 0.01], [0.6, 1.4], 0.046);

  b.use(WHITE);
  e.disc(u, 1.88, 0.35, 0.046, { sides: 14 });
  b.use(0x363636, 0x70);
  e.disc(u, 1.88, 0.31, 0.052, { sides: 14 });
  b.use(WHITE);

  for (const x of [-0.11, 0.11]) {
    patch(e, [u + x - 0.013, u + x + 0.013], [1.6, 2.16], 0.058);
    patch(e, [u - 0.28, u + 0.28], [1.88 + x - 0.013, 1.88 + x + 0.013], 0.058);
  }

  casement(
    e,
    glass,
    { u: [u - 0.44, u + 0.44], y: [2.46, 2.86] },
    { ...SASH, bars: [], rails: [], v: 0.04, lit: 1, glow: 0xa8 }
  );

  for (const x of [-0.22, 0.22])
    for (const way of [-1, 1])
      ribbon(
        e,
        [
          [u + x - 0.22, 2.66 - way * 0.18],
          [u + x + 0.22, 2.66 + way * 0.18],
        ],
        0.03,
        0.12
      );

  for (const side of [-1, 1]) {
    const x = u + side * 0.8;
    b.use(WHITE);
    e.block([x - 0.15, x + 0.15], [floor, 2.8], 0.16, 0, "upright");
    e.block([x - 0.19, x + 0.19], [floor, 0.72], 0.22, 0);
    b.use(0x9a9a9a);
    patch(e, [x - 0.08, x + 0.08], [0.85, 2.7], 0.166);

    // Each bracket swells out in two curls to carry the cornice.
    b.use(WHITE);
    e.moulding(
      [x - 0.13, x + 0.13],
      [
        [0, 2.76],
        [0.16, 2.78],
        [0.24, 2.86],
        [0.25, 2.98],
        [0.2, 3.08],
        [0.3, 3.16],
        [0.5, 3.24],
        [0.6, 3.34],
        [0.6, 3.46],
        [0, 3.5],
      ]
    );
    b.use(0x9a9a9a);

    for (const k of [-0.045, 0.045])
      e.face(
        [
          [x + k - 0.012, 3.17, 0.32],
          [x + k + 0.012, 3.17, 0.32],
          [x + k + 0.012, 3.34, 0.61],
          [x + k - 0.012, 3.34, 0.61],
        ],
        [0, -0.5, 1]
      );

    b.use(WHITE);
    e.moulding(
      [x - 0.3 - (side < 0 ? 0.12 : 0), x + 0.3 + (side > 0 ? 0.12 : 0)],
      [
        [0, 3.46],
        [0.62, 3.48],
        [0.66, 3.58],
        [0.78, 3.66],
        [0.8, 3.74],
        [0, 3.76],
      ]
    );
  }

  // The round pediment, under a barrel of painted tin.
  const line = (grow: number) =>
    arc([u, 3.7], [0.9 + grow, 0.52 + grow], [180, 0], 10);

  b.use(0x969696);
  e.shape([...line(-0.1)], 0.12);
  b.use(WHITE);
  e.band(line(-0.1), 0.12, 0.6);
  e.band(line(0), 0.1, 0.76);
  b.use(TILE);

  line(0.055)
    .slice(1)
    .forEach((q, i) => {
      const p = line(0.055)[i];
      e.face(
        [
          [p[0], p[1], 0],
          [q[0], q[1], 0],
          [q[0], q[1], 0.77],
          [p[0], p[1], 0.77],
        ],
        [(p[0] + q[0]) / 2 - u, 0.6, 0]
      );
    });

  b.use(0x909090);
  e.block([u - 1.18, u + 1.18], [-0.5, floor], 0.75, 0);
  e.block([u - 1.18, u + 1.18], [-0.5, 0.08], 1.1, 0.75);
  b.use(BRICK);
  patch(e, [u - 1.18, u + 1.18], [0.09, 0.24], 0.756);
}

/** The two long sides, and the balcony at the back. */
function sides(kit: Kit) {
  const { b, f, glass } = kit;
  const north = f.wall([-5.31, -0.1], [-5.51, 18.24]);
  bricks(north);

  for (const v of [1.4, 4.5, 6.3, 8.1, 9.9, 16.7]) square(kit, north, v);

  for (const v of [6.3, 8.1, 9.9]) arched(kit, north, v);

  // The stairs' window is as wide as two.
  square(kit, north, 13.2, {
    half: 1.12,
    y: [4.05, 6.3],
    bars: [0.12, 0.24, 0.41, 0.59, 0.76, 0.88],
  });
  b.use(WHITE);

  for (const u of [12.78, 13.62])
    patch(north, [u - 0.05, u + 0.05], [4.1, 6.25], 0.13);

  // The rooms' own door, under a flat hood.
  const u = 12.4;
  patch(north, [u - 0.62, u + 0.62], [0.1, 2.75], 0.03);
  b.use(0x9a9a9a);
  patch(north, [u - 0.42, u + 0.42], [0.15, 2.35], 0.036);
  b.use(WHITE);

  for (const side of [-1, 1]) {
    const x = u + side * 0.6;
    north.block([x - 0.12, x + 0.12], [0.1, 2.4], 0.1, 0, "upright");
    north.moulding(
      [x - 0.1, x + 0.1],
      [
        [0, 2.3],
        [0.14, 2.36],
        [0.18, 2.5],
        [0.42, 2.66],
        [0.44, 2.8],
        [0, 2.82],
      ]
    );
  }

  north.moulding(
    [u - 0.95, u + 0.95],
    [
      [0, 2.78],
      [0.46, 2.8],
      [0.56, 2.92],
      [0.58, 3.02],
      [0, 3.08],
    ]
  );

  // The oval beside it.
  const oval = (grow: number, v: number) =>
    north.face(
      arc([14.2, 2.05], [0.32 + grow, 0.46 + grow], [0, 338], 15).map(
        ([p, y]) => [p, y, v]
      ),
      [0, 0, 1]
    );

  b.use(darker(BRICK, 0.8));
  oval(0.3, 0.02);
  b.use(WHITE);
  oval(0.12, 0.05);
  b.use(0x363636, 0x60);
  oval(0, 0.056);
  b.use(WHITE);

  for (const k of [-0.1, 0.1]) {
    patch(north, [14.2 + k - 0.015, 14.2 + k + 0.015], [1.63, 2.47], 0.062);
    patch(
      north,
      [13.9, 14.5],
      [2.05 + k * 1.4 - 0.015, 2.05 + k * 1.4 + 0.015],
      0.062
    );
  }

  b.use(IRON);
  north.block([5.15, 5.24], [-0.2, 6.2], 0.11, 0.02, "upright");

  // The other side, to the car park.
  const south = f.wall([4.9, 18.35], [5.08, 0]);
  bricks(south);

  for (const x of [6.05, 9.5, 11.3, 13.3]) square(kit, south, x);

  square(kit, south, 7.7, { half: 0.34, y: [5.3, 6.3], bars: [0.5] });

  for (const [x, half] of [
    [5.95, 0.72],
    [9.05, 1.35],
    [14.5, 1.12],
  ]) {
    const lights = half < 1 ? 2 : 3;
    const y: Span = [1.3, 3.2];
    b.use(WHITE);
    south.block([x - half, x + half], y, 0.05, 0);

    for (let i = 0; i < lights; i++) {
      const wide = (half * 2 - 0.16) / lights;
      const l = x - half + 0.08 + wide * i;
      casement(
        south,
        glass,
        { u: [l + 0.06, l + wide - 0.06], y: [y[0] + 0.1, y[1] - 0.12] },
        { ...SASH, bars: [], rails: [0.5], v: 0.05, seed: x }
      );
    }
  }

  b.use(WHITE);
  south.block([12.15, 12.24], [-0.2, 6.2], 0.11, 0.02, "upright");

  // The back: a window, and glass doors to a balcony on a white porch.
  const back = f.wall([4.95, -0.02], [-5.29, -0.12]);
  bricks(back);
  square(kit, back, 3.05);
  casement(
    back,
    glass,
    { u: [6.9, 8.05], y: [4.2, 6.2] },
    {
      ...SASH,
      bars: [0.25, 0.5, 0.75],
      rails: [0.33, 0.66],
      wide: 0.1,
      v: 0.02,
    }
  );

  const porch = f.wall([-0.64, -1.03], [-4.06, -1.02]);
  const deck: Span = [3.55, 3.78];
  b.use(WHITE);

  for (const e of [porch, f.right(-0.63), f.wall([-4.06, -1], [-4.05, -0.1])]) {
    const span: Span =
      e === porch
        ? [0, porch.length]
        : e.length > 0.95
          ? [0.08, 1.01]
          : [0, e.length];

    patch(e, span, [-0.4, 4.46], 0.01);
    e.block(span, deck, 0.09, 0);
  }

  // Crossed bars along its rail.
  b.use(0x6a6a6a);
  patch(porch, [0.08, porch.length - 0.08], [3.86, 4.36], 0.014);
  b.use(WHITE);

  for (let i = 0; i < 6; i++) {
    const wide = porch.length / 6;
    const l = wide * i;

    for (const [p, q] of [
      [3.86, 4.36],
      [4.36, 3.86],
    ])
      ribbon(
        porch,
        [
          [l, p],
          [l + wide, q],
        ],
        0.05,
        0.02
      );

    patch(porch, [l - 0.03, l + 0.03], [3.8, 4.46], 0.022);
  }

  casement(
    porch,
    glass,
    { u: [1.15, 2.3], y: [0.55, 2.95] },
    {
      ...SASH,
      bars: [0.25, 0.5, 0.75],
      rails: [0.2, 0.4, 0.6, 0.8],
      wide: 0.06,
      v: 0.02,
    }
  );

  for (const x of [
    [0.25, 0.9],
    [2.55, 3.2],
  ] satisfies Span[])
    casement(
      porch,
      glass,
      { u: x, y: [1.5, 2.95] },
      { ...SASH, bars: [], rails: [0.5], v: 0.02 }
    );
}

/** White eaves on blocks, all the way round. */
function eaves({ b, f }: Kit) {
  const edge = (
    [
      [-5.73, -0.55],
      [-5.95, 18.7],
      [5.31, 18.8],
      [5.5, -0.44],
    ] satisfies Span[]
  ).map(([u, v]) => f.place(u, v));

  b.use(WHITE);
  run(b, edge, [
    [-0.5, 6.34],
    [0.01, 6.34],
    [0.05, 6.37],
    [0.1, 6.5],
    [0.1, 6.57],
    [-0.02, 6.59],
  ]);

  for (const [from, to, step] of [
    [[-5.31, -0.1], [-5.51, 18.24], 0.46],
    [[-5.49, 18.26], [4.87, 18.37], 0.43],
    [[4.9, 18.35], [5.08, 0], 0.46],
  ] satisfies [Span, Span, number][]) {
    const e = f.wall(from, to);
    const n = Math.round(e.length / step);

    for (let i = 0; i <= n; i++) {
      const u = 0.06 + ((e.length - 0.12) * i) / n;
      e.block([u - 0.06, u + 0.06], [6.2, 6.33], 0.36, 0, "hung");
    }

    patch(e, [0, e.length], [6.28, 6.34], 0.02);
  }
}

/** White dormers with dark boarded cheeks, and the chimneys by them. */
function roof({ b, f, glass }: Kit) {
  const dormers: readonly {
    /** Its face, left to right, how far back it goes, and its lights. */
    from: Span;
    to: Span;
    low: number;
    deep: number;
    lights: number;
    top?: number;
  }[] = [
    {
      from: [-1.66, 17.77],
      to: [1.08, 17.87],
      low: 7.42,
      deep: 1.6,
      lights: 4,
      top: 8.87,
    },
    {
      from: [-5.53, 11.73],
      to: [-5.53, 14.57],
      low: 6.9,
      deep: 2.5,
      lights: 4,
    },
    { from: [-4.79, 8.7], to: [-4.79, 10.69], low: 7.46, deep: 1.8, lights: 2 },
    { from: [-4.65, 5.92], to: [-4.65, 7.91], low: 7.54, deep: 1.7, lights: 2 },
    { from: [-4.78, 3.67], to: [-4.78, 5.65], low: 7.42, deep: 1.8, lights: 2 },
    { from: [4.31, 13.64], to: [4.31, 11.61], low: 7.54, deep: 1.9, lights: 2 },
    { from: [4.2, 11.24], to: [4.2, 9.26], low: 7.66, deep: 1.7, lights: 2 },
    { from: [4.18, 8.7], to: [4.18, 6.64], low: 7.7, deep: 1.7, lights: 2 },
    { from: [4.44, 4.8], to: [4.43, 2.71], low: 7.5, deep: 1.9, lights: 2 },
    {
      from: [1.97, 0.47],
      to: [-2.25, 0.43],
      low: 7.5,
      deep: 1.3,
      lights: 4,
      top: 8.86,
    },
  ];

  for (const { from, to, low, deep, lights, top = 9.32 } of dormers) {
    const e = f.wall(from, to);
    const r = e.length;
    b.use(WHITE);
    patch(e, [0, r], [low, top], 0);

    const wide = (r - 0.16) / lights;

    for (let i = 0; i < lights; i++) {
      const l = 0.08 + wide * i;
      casement(
        e,
        glass,
        { u: [l + 0.05, l + wide - 0.05], y: [low + 0.16, top - 0.22] },
        {
          ...SASH,
          bars: [0.5],
          rails: [0.25, 0.5, 0.75],
          v: 0,
          seed: low + r,
        }
      );
    }

    // Its flat roof's edge, and its cheeks in the tiles' shade.
    b.use(WHITE);
    e.block([-0.14, r + 0.14], [top - 0.12, top + 0.08], 0.2, -deep);
    b.use(0x4c4c4c);

    for (const [u, way] of [
      [-0.02, -1],
      [r + 0.02, 1],
    ])
      e.face(
        [
          [u, low, 0],
          [u, top - 0.1, 0],
          [u, top - 0.1, -deep],
        ],
        [way, 0, 0]
      );
  }

  // Two chimneys on the north side that the council's block leaves out.
  for (const [u, v, top] of [
    [-4.75, 15.15, 8.95],
    [-4.45, 11.2, 9.1],
  ]) {
    b.use(BRICK);
    box(b, f, [u - 0.36, u + 0.36], [6.7, top], [v - 0.24, v + 0.24]);
    box(b, f, [u - 0.42, u + 0.42], [top - 0.14, top], [v - 0.3, v + 0.3]);
    b.use(TILE);

    for (const k of [-0.17, 0.17])
      b.cylinder(f.at(u + k, top, v), f.at(u + k, top + 0.42, v), 0.11);
  }

  b.use(IRON);
  b.cylinder(f.at(-0.2, 7.1, 18.15), f.at(-0.2, 11.2, 18.15), 0.035);
}

/** The low brick wall along the footpath, its iron rail and its hedge. */
function garden({ b, f }: Kit) {
  const v = 19.5;
  const e = f.front(v);

  for (const [l, r] of [
    [-5.75, -1.6],
    [1, 5.1],
  ]) {
    b.use(BRICK);
    box(b, f, [l, r], [-0.7, 0.18], [v - 0.24, v]);
    b.use(IRON);

    for (const y of [0.3, 0.95])
      e.block([l, r], [y, y + 0.04], -0.1, -0.14, "all");

    const n = Math.round((r - l) / 0.17);

    for (let i = 0; i <= n; i++) {
      const u = l + ((r - l) * i) / n;
      patch(e, [u - 0.012, u + 0.012], [0.18, 0.98], -0.1);
    }

    for (const u of [l + 0.03, r - 0.03])
      post(b, f, [u, v - 0.12], [0.18, 1.06], 0.03);

    // Two long bends that cross make each gilt oval.
    b.use(0x9a9a9a);
    const u = l < 0 ? r - 0.28 : l + 0.28;

    for (const side of [-1, 1])
      ribbon(
        e,
        [
          [u - side * 0.05, 0.36],
          [u + side * 0.09, 0.5],
          [u + side * 0.11, 0.64],
          [u + side * 0.09, 0.78],
          [u - side * 0.05, 0.92],
        ],
        0.03,
        -0.09
      );

    b.use(0x565656);
    box(b, f, [l + 0.25, r - 0.6], [-0.4, 0.92], [18.6, v - 0.35]);
  }

  b.use(0x8c8c8c);
  level(
    b,
    f,
    [
      [-1.5, 19.4],
      [0.9, 19.4],
      [0.9, v],
      [-1.5, v],
    ],
    -0.1
  );
}

/** Brick quoins up its front corners, proud of the wall in long and short. */
function quoins({ b, f }: Kit) {
  b.use(0x747474);

  for (const [e, end] of [
    [f.wall([-5.49, 18.26], [4.87, 18.37]), 0],
    [f.wall([-5.49, 18.26], [4.87, 18.37]), 1],
    [f.wall([-5.31, -0.1], [-5.51, 18.24]), 1],
    [f.wall([4.9, 18.35], [5.08, 0]), 0],
  ] as const)
    for (let i = 0; i < 13; i++) {
      const y = -0.2 + i * 0.5;
      const long = i % 2 ? 0.34 : 0.5;
      e.block(
        end ? [e.length - long, e.length + 0.045] : [-0.02, long],
        [y, y + 0.4],
        0.035,
        0
      );
    }
}

export const elliottHouse: Civic = {
  id: "elliott-house",
  name: "Elliott House",
  osm: 645135361,
  site: [1749263.4, 5426748.5, 4.8],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const kit = { b, f: frame(b, -156.2), glass };

    front(kit);
    sides(kit);
    eaves(kit);
    roof(kit);
    quoins(kit);
    garden(kit);

    return { solid: b.build(), glass: glass.build() };
  },
};
