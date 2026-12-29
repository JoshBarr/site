import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Park Road Post Production in Miramar, where Peter Jackson's films are
// finished: from the street, a big prairie house. Dark boarded wings under
// wide flat eaves, strips of small lights, a pale tower and a porch between
// two white piers.
//
// The council's 2022 model has the outlines, but its roofs stop at the walls
// and its porch is one tall slot, which is left out and built again here. The
// front's off a photo on Eye of the Fish from 2010 or so, taken at dusk, with
// heights and widths checked against the council's aerial photos of 2022. Its
// strips of windows are read into the bake. The path and its urns are where
// the 2025 aerial photo has them.
//
// Guessed: the pattern in the lower lights, which is only a dark oval in the
// photo, the inside of the porch, and what's behind the big tree on the right.
// The studios behind are plain, and only have their windows.

const DARK = 0x505050;
const BOARD = 0x5c5c5c;
const SEAM = 0x424242;
const CEDAR = 0x868686;
const ROOF = 0x484848;
const FASCIA = 0x3e3e3e;
const WHITE = 0xc0c0c0;
const STONE = 0x727272;
const PALE = 0xacacac;
const LAMP_OFF = 0x808080;

const DEEP = -1.4;

/** Where the porch's floor is, over the ground as it's drawn. */
const FLOOR = -0.34;

/** Upstairs and downstairs lights, on both wings. */
const UPPER: Span = [4.15, 5.3];
const LOWER: Span = [1.05, 2.2];

/** Lines along a wall where one board meets the next. */
function seams(side: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const count = Math.round((high - low) / 0.32);
  side.b.use(SEAM);

  for (let i = 1; i < count; i++) {
    const y = low + ((high - low) * i) / count;
    side.face(
      [
        [l, y - 0.015, v],
        [r, y - 0.015, v],
        [r, y + 0.015, v],
        [l, y + 0.015, v],
      ],
      [0, 0, 1]
    );
  }
}

/** A dark boarded wall, seamed wherever there's no window. */
function boarded(
  side: Elevation,
  span: Span,
  rise: Span,
  v: number,
  holes: Opening[] = [],
  clear: Span[] = holes.length ? [] : [rise]
) {
  side.b.use(DARK);
  side.skin(span, rise, v, holes, v - 0.1);

  for (const part of clear) seams(side, span, part, v + 0.01);
}

/** A wide flat eave: what the council's roof lacks beyond the wall. */
function eave(
  side: Elevation,
  [l, r]: Span,
  [back, front]: Span,
  y: number,
  thick = 0.2
) {
  const { b } = side;
  b.use(FASCIA);
  side.block([l, r], [y, y + thick], front, back);

  // It rises a little from the edge.
  b.use(ROOF);
  const inner = Math.min(0.9, (r - l) / 2 - 0.1);

  b.loft([
    [
      side.at([l, y + thick, front]),
      side.at([r, y + thick, front]),
      side.at([r, y + thick, back]),
      side.at([l, y + thick, back]),
    ],
    [
      side.at([l + inner, y + thick + 0.18, front - 0.9]),
      side.at([r - inner, y + thick + 0.18, front - 0.9]),
      side.at([r - inner, y + thick + 0.18, back]),
      side.at([l + inner, y + thick + 0.18, back]),
    ],
  ]);
}

/** Cedar round a strip of lights, and between them. */
function strip(
  side: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  count: number,
  v: number,
  patterned = false
) {
  const { b } = side;
  b.use(CEDAR, 0x101010);
  side.block([l - 0.12, r + 0.12], [high, high + 0.1], v + 0.07, v - 0.12);
  side.block([l - 0.2, r + 0.2], [low - 0.1, low], v + 0.13, v - 0.12);

  const wide = (r - l) / count;

  for (let i = 0; i <= count; i++) {
    const u = l + wide * i;
    const half = i && i < count ? 0.045 : 0.08;
    side.block([u - half, u + half], [low, high], v + 0.05, v - 0.12);
  }

  if (!patterned) return;

  // Coloured glass in the middle of each.
  const middle = (low + high) / 2;
  b.use(0x606060, 0x4a4a4a);

  for (let i = 0; i < count; i++) {
    const u = l + wide * (i + 0.5);

    side.face(
      Array.from({ length: 8 }, (_, k): [number, number, number] => {
        const angle = ((k + 0.5) / 8) * Math.PI * 2;

        return [
          u + Math.cos(angle) * 0.17,
          middle + Math.sin(angle) * 0.36,
          v - 0.03,
        ];
      }),
      [0, 0, 1]
    );
  }
}

/** A window of coloured glass in a pale frame. */
function leaded(side: Elevation, { u, y }: Opening, v = 0.05) {
  const { b } = side;
  b.use(CEDAR, 0x101010);
  side.surround({ u, y }, 0.12, v + 0.06, v - 0.1);
  side.block([u[0] - 0.2, u[1] + 0.2], [y[0] - 0.12, y[0]], v + 0.1, v - 0.1);

  const [mu, my] = [(u[0] + u[1]) / 2, (y[0] + y[1]) / 2];
  b.use(0x6a6a6a, 0x585858);
  side.face(
    [
      [mu - 0.4, my, v],
      [mu, my - 0.28, v],
      [mu + 0.4, my, v],
      [mu, my + 0.28, v],
    ],
    [0, 0, 1]
  );
}

/** The bay on a corner: three or four sides, under a roof of its own. */
function bay(
  b: ModelBuilder,
  glass: PaneBuilder,
  corners: Place[],
  /** Which side has the windows that the bake makes, and which has ours. */
  { read, own }: { read: number; own: number },
  middle: Place
) {
  for (let i = 1; i < corners.length; i++) {
    const side = new Elevation(b, corners[i - 1], corners[i]);
    const { length } = side;
    const half = i - 1 === read ? 0.75 : 0.6;
    const span: Span = [length / 2 - half, length / 2 + half];

    const holes: Opening[] =
      i - 1 === read || i - 1 === own
        ? [
            { u: span, y: [1.45, 2.38] },
            { u: span, y: [4.42, 5.5] },
          ]
        : [];

    boarded(
      side,
      [0, length],
      [DEEP, 5.95],
      0.05,
      holes,
      holes.length
        ? [
            [-0.4, 1.3],
            [2.55, 4.25],
          ]
        : [[-0.4, 5.9]]
    );

    for (const hole of holes) {
      if (i - 1 === own)
        side.glaze(glass, hole, { v: 0.03, across: 2, lit: 1, glow: 0x98 });

      leaded(side, hole);
    }
  }

  // The eave goes round with it, and up to a point.
  const spread = (k: number) =>
    corners.map(([x, z]): Place => {
      const [dx, dz] = [x - middle[0], z - middle[1]];
      const long = Math.hypot(dx, dz);

      return [middle[0] + dx * (1 + k / long), middle[1] + dz * (1 + k / long)];
    });

  const ring = (k: number, y: number) =>
    spread(k).map(([x, z]): Vec => [x, y, z]);

  b.use(FASCIA);
  b.loft([ring(0.85, 5.92), ring(0.85, 6.12)]);
  b.use(ROOF);
  b.loft([ring(0.85, 6.12), ring(-0.6, 6.45)]);
}

/** The left of the front: the corner block, a wing, and the block behind. */
function left(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  // The corner block, over its bay.
  const pair: Span = [12.5, 14.1];

  boarded(
    front,
    [11.5, 15.72],
    [DEEP, 7.6],
    0.85,
    [
      { u: pair, y: [0.8, 2.3] },
      { u: pair, y: [3.95, 5.6] },
      { u: pair, y: [5.95, 6.7] },
    ],
    [
      [-0.5, 0.6],
      [2.5, 3.8],
      [6.85, 7.6],
    ]
  );
  boarded(front, [8.78, 11.5], [5.9, 7.6], 0.85);

  for (const y of [
    [0.8, 2.3],
    [3.95, 5.6],
    [5.95, 6.7],
  ] as const)
    strip(front, pair, y, 2, 0.85);

  const facing = (u: number, from: number, to: number) =>
    new Elevation(b, front.place(u, from), front.place(u, to));

  boarded(facing(8.8, -3.3, 0.85), [0, 4.15], [5.9, 7.6], 0.04);
  boarded(facing(15.72, 0.85, -3.4), [0, 4.25], [6, 7.6], 0.03);
  boarded(facing(15.72, 0.85, 0.02), [0, 0.83], [DEEP, 6], 0.03);
  eave(front, [7.9, 16.5], [-3, 1.75], 7.58);
  bay(
    b,
    glass,
    [
      front.place(7.2, -2),
      front.place(7.2, 0),
      front.place(8.6, 1.5),
      front.place(10.7, 1.6),
      front.place(11.5, 0.8),
    ],
    { read: 2, own: 1 },
    front.place(9.3, -0.6)
  );

  // The wing, in two floors with a narrow roof between.
  b.use(STONE);
  front.block([15.72, 23.45], [DEEP, 0.82], 0.16);
  boarded(front, [15.72, 23.42], [0.8, 2.55], 0.04, [
    { u: [16, 23], y: LOWER },
  ]);
  boarded(
    front,
    [15.72, 25.62],
    [2.75, 5.85],
    0.04,
    [
      { u: [16.65, 19.85], y: UPPER },
      { u: [20.1, 23.3], y: UPPER },
    ],
    [[5.42, 5.85]]
  );
  boarded(front, [23.42, 25.62], [DEEP, 2.78], 0.04);
  b.use(BOARD);
  front.block([16.3, 23.5], [2.85, 3.95], 0.14);
  seams(front, [16.3, 23.5], [2.85, 3.95], 0.15);
  strip(front, [16.65, 19.85], UPPER, 4, 0.04);
  strip(front, [20.1, 23.3], UPPER, 4, 0.04);
  strip(front, [16, 23], LOWER, 8, 0.04, true);
  eave(front, [14.9, 23.75], [0, 1.05], 2.52, 0.16);
  eave(front, [14.75, 26.6], [-1.6, 0.95], 5.84);
  boarded(facing(25.6, 0.04, -3.2), [0, 3.2], [DEEP, 5.85], 0.04);

  // What stands up behind it.
  boarded(
    front,
    [19.5, 27.1],
    [6, 9.05],
    -3.14,
    [
      { u: [20.5, 21.8], y: [7.6, 8.55] },
      { u: [24.8, 26.1], y: [7.6, 8.55] },
    ],
    [
      [6, 7.4],
      [8.7, 9.05],
    ]
  );
  boarded(
    front,
    [25.64, 27.8],
    [2.6, 6],
    -3.08,
    [{ u: [25.65, 26.7], y: [4.5, 5.55] }],
    [[2.6, 4.3]]
  );

  for (const [span, y] of [
    [
      [20.5, 21.8],
      [7.6, 8.55],
    ],
    [
      [24.8, 26.1],
      [7.6, 8.55],
    ],
    [
      [25.65, 26.7],
      [4.5, 5.55],
    ],
  ] as const)
    strip(front, span, y, 1, -3.1);

  boarded(facing(19.5, -7.5, -3.14), [0, 4.36], [6.6, 9.05], 0.05);
  eave(front, [18.5, 28.4], [-7.6, -2.1], 9.02);

  // The small way in, in the corner by the tower.
  eave(front, [25.4, 28.35], [-1.5, 0.05], 2.6, 0.16);
  front.glaze(
    glass,
    { u: [25.95, 27.6], y: [-0.4, 2.2] },
    { v: -0.8, across: 3, lit: 1, glow: 0x80 }
  );
  b.use(CEDAR, 0x101010);

  for (const u of [25.9, 26.5, 27.05, 27.65])
    front.block([u - 0.06, u + 0.06], [-0.5, 2.6], -0.7, -0.9);
}

/** The pale tower, with light under its flat cap. */
function tower(front: Elevation) {
  const { b } = front;
  const [l, r] = [27.1, 30.62];
  const [near, far] = [-3.7, -7.1];

  const slab = (out: number, y: number): Vec[] => [
    front.at([l - out, y, near + out]),
    front.at([r + out, y, near + out]),
    front.at([r + out, y, far - out]),
    front.at([l - out, y, far - out]),
  ];

  b.use(FASCIA);
  b.loft([slab(1.05, 11.8), slab(1.05, 12)]);
  b.use(ROOF);
  b.loft([slab(1.05, 12), slab(-1.2, 12.6)]);
  b.use(0x747474, 0x242424);
  b.loft([slab(0.04, 11.62), slab(1, 11.79)], { caps: false });

  // The slot under it, on all four sides.
  b.use(LAMP_OFF, 0x7c7c7c);
  b.loft([slab(0.03, 11.12), slab(0.03, 11.5)], { caps: false });

  // White like the porch, and lit from below after dark as that is.
  b.use(WHITE, 0x202020);
  b.loft([slab(0.04, 5), slab(0.04, 11)], { caps: false });

  for (const [u, v] of [
    [l, near],
    [r, near],
    [r, far],
    [l, far],
  ])
    front.block([u - 0.3, u + 0.3], [11.1, 11.64], v + 0.3, v - 0.3);

  b.use(PALE);
  b.loft([slab(0.08, 11), slab(0.08, 11.12)]);
}

/** The way in: two white piers, a balcony between and doors under it. */
function porch(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const [l, r] = [32.5, 37.55];
  const [near, far] = [-1.15, -5.4];

  eave(front, [28.6, 41.3], [-4, 0], 5.78, 0.22);

  for (const [from, to, gap] of [
    [29.75, l, [30.6, 31.75]],
    [r, 40.25, [38.3, 39.45]],
  ] as const) {
    b.use(WHITE, 0x282828);
    front.skin(
      [from, to],
      [4.75, 5.8],
      -0.94,
      [{ u: gap, y: [4.85, 5.66] }],
      -1.2
    );
    front.block([from, to], [DEEP, 4.75], -0.86, -1.2);
    front.block([from, to], [5.66, 5.8], -0.94, -1.2, "upright");
    b.use(0x3a3a3a);
    front.face(
      [
        [gap[0], 4.85, -1.14],
        [gap[1], 4.85, -1.14],
        [gap[1], 5.66, -1.14],
        [gap[0], 5.66, -1.14],
      ],
      [0, 0, 1]
    );
    b.use(STONE);
    front.block([from - 0.1, to + 0.1], [DEEP, 1.45], -0.66, -1.2);
    b.use(PALE);
    front.block([from - 0.16, to + 0.16], [1.45, 1.56], -0.6, -1.2);
  }

  // Stone at the tower's foot.
  b.use(STONE);
  front.block([28.36, 29.75], [DEEP, 2.9], -1.1, -1.3);
  b.use(WHITE, 0x202020);
  front.block([28.36, 29.75], [2.9, 5.8], -1.13, -1.3);

  b.use(0x484848);
  front.letters("PARK ROAD", [31.13, 2.95, -0.84], 0.36, {
    flat: true,
    weight: 0.15,
  });
  front.letters("POST PRODUCTION", [31.13, 2.68, -0.84], 0.13, {
    flat: true,
    weight: 0.15,
  });

  // Inside: the back wall, both sides, the balcony and the two ceilings.
  b.use(PALE, 0x242424);
  front.skin([l, r], [DEEP, 5.8], far, [], far - 0.1);

  for (const [from, to, u] of [
    [near, far, l],
    [far, near, r],
  ]) {
    const side = new Elevation(b, front.place(u, from), front.place(u, to));
    side.skin([0, side.length], [DEEP, 5.8], 0.02, [], 0);
  }

  const cover = (v: Span, y: number, up: boolean) =>
    flat(
      b,
      [
        front.place(l, v[0]),
        front.place(r, v[0]),
        front.place(r, v[1]),
        front.place(l, v[1]),
      ],
      y,
      up
    );

  b.use(WHITE, 0x1c1c1c);
  front.block([l, r], [2.9, 3.62], near + 0.05, far);
  b.use(0x747474, 0x202020);
  cover([far, near], 5.7, false);
  b.use(0x808080, 0x101010);
  front.block([29.4, 40.6], [DEEP, FLOOR], 0.4, far);

  b.use(WHITE, 0x1c1c1c);
  front.block([l, r], [5.6, 5.8], near, near - 0.3);

  // Three framed panels to lean on.
  const each = (r - l) / 3;

  for (let i = 0; i < 3; i++) {
    const [from, to] = [l + each * i + 0.04, l + each * (i + 1) - 0.04];
    b.use(CEDAR, 0x1c1c1c);
    front.block([from, to], [3.62, 4.72], near - 0.1, near - 0.18);
    b.use(0x969696, 0x303030);
    front.block(
      [from + 0.14, to - 0.14],
      [3.78, 4.58],
      near - 0.08,
      near - 0.1
    );
    b.use(CEDAR, 0x1c1c1c);
    front.block([from, to], [4.7, 4.8], near - 0.02, near - 0.24);

    front.glaze(
      glass,
      { u: [from + 0.12, to - 0.12], y: [3.66, 5.35] },
      { v: far + 0.12, across: 2, rise: 0.85, lit: 1, glow: 0xb8 }
    );
    front.surround(
      { u: [from + 0.12, to - 0.12], y: [3.66, 5.35] },
      0.1,
      far + 0.16,
      far
    );
  }

  // Timber doors, with a dark window and a lamp each side.
  const middle = (l + r) / 2;
  b.use(CEDAR, 0x181818);
  front.block([middle - 1.12, middle + 1.12], [FLOOR, 2.25], far + 0.08, far);

  for (const side of [-1, 1]) {
    const at = (from: number, to: number): Span =>
      side < 0 ? [middle - to, middle - from] : [middle + from, middle + to];

    b.use(0x545454, 0x141414);
    front.block(at(0.02, 0.98), [FLOOR + 0.03, 2.12], far + 0.13, far);
    b.use(0x484848, 0x0e0e0e);

    for (let k = 0; k < 4; k++)
      front.block(
        at(0.16, 0.84),
        [FLOOR + 0.18 + k * 0.58, FLOOR + 0.6 + k * 0.58],
        far + 0.15,
        far + 0.1
      );

    front.glaze(
      glass,
      { u: at(1.6, 2.45), y: [0.95, 2] },
      { v: far + 0.1, across: 1, lit: 0 }
    );
    b.use(WHITE, 0x1c1c1c);
    front.block(at(1.45, 2.5), [FLOOR, 0.62], far + 0.55, far);
    front.block(at(1.4, 2.5), [0.62, 0.72], far + 0.62, far);
    b.use(LAMP_OFF, 0xffffff);
    front.block(at(1.24, 1.38), [1.6, 1.9], far + 0.2, far + 0.06);
  }

  b.use(LAMP_OFF, 0xe0e0e0);

  for (const u of [l + 1.2, middle, r - 1.2])
    for (const [y, v] of [
      [2.88, -3.2],
      [5.68, -2.6],
    ])
      front.block([u - 0.1, u + 0.1], [y - 0.02, y], v, v - 0.2);
}

/** The right: a chimney, the other wing and its corner bay. */
function right(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  // Set back behind the big tree.
  const strait: Span = [40.95, 43.5];
  boarded(front, [40.65, 44.15], [DEEP, 6.6], -5.2, [
    { u: strait, y: [3.95, 5.1] },
  ]);
  front.glaze(
    glass,
    { u: strait, y: [3.95, 5.1] },
    { v: -5.22, across: 4, lit: 1, glow: 0x98 }
  );
  strip(front, strait, [3.95, 5.1], 4, -5.2);
  eave(front, [40.3, 44.6], [-6, -4.3], 6.55);

  // One chimney goes down to the ground.
  b.use(WHITE);
  front.block([44.2, 45.85], [DEEP, 6.1], -1.9, -2.2);
  front.block([44.4, 45.82], [6.1, 8.4], -3.6, -3.8);
  front.block([44.3, 45.9], [8.35, 8.5], -3.55, -6.6);
  front.block([51.9, 54.1], [6.2, 7.3], -5.4, -6.4);
  front.block([51.8, 54.2], [7.25, 7.4], -5.3, -6.5);
  b.use(0x6c6c6c);

  for (const [u, y, v] of [
    [44.9, 8.5, -4.4],
    [45.3, 8.5, -4.9],
    [52.7, 7.4, -5.9],
    [53.2, 7.4, -5.9],
  ])
    b.cylinder(front.at([u, y, v]), front.at([u, y + 0.4, v]), 0.13);

  const lower = new Elevation(
    b,
    front.place(45.9, -1.39),
    front.place(54.6, -1.21)
  );

  const upper = new Elevation(
    b,
    front.place(45.9, -2.11),
    front.place(54.35, -1.97)
  );

  b.use(STONE);
  lower.block([0, 8.7], [DEEP, 0.82], 0.16);
  boarded(lower, [0, 8.7], [0.8, 3], 0.05, [{ u: [1.75, 7.45], y: LOWER }]);
  boarded(
    upper,
    [0, 8.45],
    [2.9, 5.9],
    0.05,
    [
      { u: [1.35, 4.15], y: UPPER },
      { u: [4.5, 7.25], y: UPPER },
    ],
    [[5.42, 5.9]]
  );
  b.use(BOARD);
  upper.block([1.2, 8.4], [2.95, 3.95], 0.15);
  seams(upper, [1.2, 8.4], [2.95, 3.95], 0.16);
  strip(upper, [1.35, 4.15], UPPER, 4, 0.05);
  strip(upper, [4.5, 7.25], UPPER, 4, 0.05);
  strip(lower, [1.75, 7.45], LOWER, 8, 0.05, true);
  eave(lower, [1.2, 8.9], [-0.5, 0.95], 2.86, 0.16);
  eave(upper, [-0.9, 9], [-1.8, 0.95], 5.9);
  bay(
    b,
    glass,
    [
      front.place(54.6, -1.3),
      front.place(55.8, -0.2),
      front.place(57.8, -0.1),
      front.place(59.2, -1.5),
      front.place(59.2, -3.6),
      front.place(57.9, -4.9),
    ],
    { read: 1, own: 2 },
    front.place(57, -2.6)
  );
}

/** The path from the street, with an urn on each side. */
function path(front: Elevation) {
  const { b } = front;
  const y = -0.36;

  b.use(0x929292);
  front.block([33, 37], [DEEP, y], 21, 9.6);

  for (const [u, along] of [
    [32.6, [28.4, 32.8]],
    [37.4, [37.2, 41.6]],
  ] as const) {
    // Low walls beside it, which turn away along the street.
    b.use(STONE);
    front.block([u - 0.22, u + 0.22], [DEEP, 0.05], 17.4, 11.4);
    front.block(along, [DEEP, 0.05], 17.84, 17.4);
    b.use(PALE);
    front.block([u - 0.32, u + 0.32], [0.05, 0.19], 17.3, 11.2);
    front.block([along[0] - 0.1, along[1] + 0.1], [0.05, 0.19], 17.94, 17.3);

    const lathe = (radius: number, up: number): Vec[] =>
      Array.from({ length: 10 }, (_, i) => {
        const angle = (i / 10) * Math.PI * 2;

        return front.at([
          u + Math.cos(angle) * radius,
          up,
          10.6 + Math.sin(angle) * radius,
        ]);
      });

    front.block([u - 0.42, u + 0.42], [DEEP, 0.12], 11.02, 10.18);
    b.loft([
      lathe(0.34, 0.12),
      lathe(0.18, 0.26),
      lathe(0.2, 0.4),
      lathe(0.62, 0.66),
      lathe(0.72, 0.8),
    ]);

    // Clipped round what grows in it.
    b.use(0x565656);
    b.loft([lathe(0.6, 0.8), lathe(0.56, 1), lathe(0.3, 1.18)]);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  // Along the street from the south, u is 62 m by the north end.
  const front = new Elevation(b, [17.57, 36.95], [37.35, -21.82]);

  left(front, glass);
  tower(front);
  porch(front, glass);
  right(front, glass);
  path(front);

  return { solid: b.build(), glass: glass.build() };
}

export const parkRoadPost: Civic = {
  id: "parkRoadPost",
  name: "Park Road Post Production",
  osm: -3954807,
  site: [1752458.5, 5425464.2, 4.6],
  // The porch, which is a plain slot under a wall there.
  gone: [
    {
      outline: [
        [22.56, 4.43],
        [26.97, 5.91],
        [28.67, 0.84],
        [24.26, -0.64],
      ],
      high: 6,
    },
  ],
  create,
};
