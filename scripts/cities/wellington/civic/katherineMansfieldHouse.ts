import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Katherine Mansfield House, 25 Tinakori Road, where she was born: a plain
// timber house of 1888, two floors under a low hipped roof, that looks
// north-west over its lawn to the street.
//
// The council's 2022 model has the house, its porch, its chimney and its
// roofs, and its windows are read off their aerial photos. What photos show
// besides is here: the boards at its corners and between its floors, the
// frames and mouldings round the windows, the gutters, the front door in the
// porch and the chimney's cap. They're from Schwede66's photos (2014) and
// Lanma726's (2007), on Wikimedia Commons, with sizes off the council's. The
// back and the side away from the porch are only seen from the air: their
// windows have plain frames, which is a guess.

const PAINT = 0xcacaca;
const LINE = 0x9c9c9c;
const SILL = 0xbcbcbc;
const DOOR = 0x444444;
const PANEL = 0x565656;
const POT = 0x606060;
const LAMP = 0xffffff;

/** Each side as its photo has it: from its left end, and out from the middle. */
const SIDES = {
  front: [
    [3.02, -3.27],
    [-0.6778, 0.7352],
  ],
  porch: [
    [5.09, 4.71],
    [-0.7342, -0.6789],
  ],
  far: [
    [-6.86, -6.33],
    [0.7353, 0.6777],
  ],
} satisfies Record<string, [Place, Place]>;

function facing(b: ModelBuilder, side: keyof typeof SIDES) {
  const [[x, z], [dx, dz]] = SIDES[side];

  return new Elevation(b, [x, z], [x + dx * 10, z + dz * 10]);
}

/** Corner boards, and the two that run between the floors. */
function boards(wall: Elevation, [l, r]: Span, v: number, uprights: number[]) {
  const { b } = wall;
  b.use(PAINT);

  for (const u of [l, r - 0.24, ...uprights])
    wall.block([u, u + 0.24], [-0.4, 7.36], v + 0.05, v, "upright");

  for (const y of [4.1, 4.46])
    wall.moulding(
      [l, r],
      [
        [v, y],
        [v + 0.06, y + 0.02],
        [v + 0.1, y + 0.08],
        [v, y + 0.12],
      ],
      false
    );

  // Under the eaves, a deep plain board.
  wall.block([l, r], [7.08, 7.38], v + 0.06, v, "hung");
}

/**
 * The frame round a window, or a pair of them: its shoulders are cut off, and
 * a moulding over it turns down at the ends.
 */
function frame(
  wall: Elevation,
  lights: Span[],
  [sill, top]: Span,
  v: number,
  peak = 0
) {
  const { b } = wall;
  const [l, r] = [lights[0][0], lights[lights.length - 1][1]];
  const middle = (l + r) / 2;

  b.use(PAINT);

  for (const [p, q] of lights) {
    wall.block([p - 0.09, p], [sill, top], v + 0.09, v, "upright");
    wall.block([q, q + 0.09], [sill, top], v + 0.09, v, "upright");
    wall.block([p - 0.09, q + 0.09], [top, top + 0.1], v + 0.09, v, "hung");

    for (const [corner, side] of [
      [p, 1],
      [q, -1],
    ])
      wall.face(
        [
          [corner, top, v + 0.07],
          [corner + side * 0.16, top, v + 0.07],
          [corner, top - 0.2, v + 0.07],
        ],
        [0, 0, 1]
      );
  }

  const high = top + 0.3;
  wall.band(
    [
      [l - 0.3, high - 0.04],
      [middle, high + peak],
      [r + 0.3, high - 0.04],
    ],
    0.09,
    v + 0.16,
    v
  );

  // The scrolls the moulding ends on.
  for (const u of [l - 0.22, r + 0.22])
    wall.shape(
      [
        [u - 0.06, high - 0.42],
        [u + 0.06, high - 0.42],
        [u + 0.08, high - 0.06],
        [u - 0.08, high - 0.06],
      ],
      v + 0.11,
      v
    );

  b.use(SILL);
  wall.block([l - 0.2, r + 0.2], [sill - 0.12, sill], v + 0.17, v);

  for (const u of [l - 0.06, r + 0.06])
    wall.block([u - 0.05, u + 0.05], [sill - 0.28, sill - 0.12], v + 0.1, v);
}

/** The gutter along an eave of the block's, and the white of its soffit. */
function eave(
  wall: Elevation,
  [l, r]: Span,
  y: number,
  edge: number,
  v: number
) {
  const { b } = wall;
  b.use(PAINT);
  wall.moulding(
    [l, r],
    [
      [v, y - 0.03],
      [edge + 0.02, y - 0.03],
      [edge + 0.02, y + 0.1],
      [edge + 0.12, y + 0.16],
      [edge + 0.12, y + 0.28],
      [edge - 0.02, y + 0.29],
    ]
  );
}

function porch(b: ModelBuilder) {
  const face = facing(b, "front");
  const V = 5.27;
  const U = 0.98;

  const way: Opening = { u: [U - 0.5, U + 0.5], y: [0.3, 2.75], rise: 0.4 };
  b.use(PAINT);
  face.block([-0.02, 0.18], [-0.4, 3.4], V + 0.05, V, "upright");
  face.block([1.7, 1.88], [-0.4, 3.4], V + 0.05, V, "upright");
  face.block([-0.02, 1.88], [3.2, 3.5], V + 0.05, V, "hung");
  face.surround(way, 0.12, V + 0.1, V);

  b.use(DOOR);
  face.face(
    [
      [way.u[0], way.y[0], V + 0.03],
      [way.u[1], way.y[0], V + 0.03],
      ...head(way)
        .toReversed()
        .map(([u, y]) => [u, y, V + 0.03] as const),
    ],
    [0, 0, 1]
  );
  b.use(PANEL);

  for (const [low, high] of [
    [0.45, 1.05],
    [1.2, 2.3],
  ])
    for (const side of [-1, 1])
      face.block(
        side < 0 ? [U - 0.36, U - 0.06] : [U + 0.06, U + 0.36],
        [low, high],
        V + 0.05,
        V + 0.02,
        "hung"
      );

  // Steps down to the drive between two low white walls.
  b.use(0x5c5c5c);

  for (let i = 0; i < 4; i++)
    face.block(
      [U - 0.62, U + 0.62],
      [-0.8, 0.28 - i * 0.2],
      V + 0.4 + i * 0.3,
      V
    );

  b.use(PAINT);

  for (const u of [U - 0.7, U + 0.7])
    face.shape(
      [
        [u - 0.05, -0.8],
        [u + 0.05, -0.8],
        [u + 0.05, 0.75],
        [u - 0.05, 0.75],
      ],
      V + 0.12,
      V
    );

  eave(face, [-0.45, 1.88], 3.52, V + 0.45, V);
  eave(facing(b, "porch"), [9.86, 12.62], 3.52, 4.88, 4.45);

  // The lamp by the door, under the eave.
  b.use(0xa0a0a0, LAMP);
  face.block([1.48, 1.62], [2.82, 3], V + 0.32, V + 0.18);
}

function chimney(b: ModelBuilder) {
  const face = facing(b, "front");

  // It's narrow to the street, and twice as deep.
  b.use(PAINT);

  for (const [low, high, more] of [
    [8.4, 8.95, 0.05],
    [10.02, 10.14, 0.06],
    [10.14, 10.3, 0.12],
    [10.3, 10.44, 0.18],
  ]) {
    const [p, q] = [
      face.place(6.29 - more, 7.85 + more),
      face.place(7.05 + more, 6.38 - more),
    ];

    const [s, t] = [
      face.place(7.05 + more, 7.85 + more),
      face.place(6.29 - more, 6.38 - more),
    ];

    const ring = (y: number) =>
      [p, s, q, t].map(([x, z]): [number, number, number] => [x, y, z]);

    b.loft([ring(low), ring(high)]);
  }

  b.use(POT);

  for (const v of [6.75, 7.45])
    b.cylinder(face.at([6.67, 10.4, v]), face.at([6.67, 10.78, v]), 0.14);
}

function create() {
  const b = new ModelBuilder();

  const [front, side, far] = [
    facing(b, "front"),
    facing(b, "porch"),
    facing(b, "far"),
  ];

  boards(front, [1.88, 10.88], 9.34, [6.22]);
  boards(side, [4.49, 16.26], 2.6, []);
  boards(far, [0.01, 12.17], 6.44, []);

  frame(front, [[3.6, 4.6]], [5.2, 7], 9.34);
  frame(front, [[8.1, 9]], [5.2, 7], 9.34);
  frame(
    front,
    [
      [3.3, 4],
      [4.2, 4.9],
    ],
    [1.7, 3.6],
    9.34,
    0.18
  );
  frame(
    front,
    [
      [7.7, 8.4],
      [8.6, 9.3],
    ],
    [1.7, 3.6],
    9.34,
    0.18
  );

  // Fine lines of shade at the edges of the boards.
  b.use(LINE);

  for (const u of [2.12, 6.2, 6.46, 10.62])
    front.block([u, u + 0.025], [0, 7.08], 9.36, 9.34, "upright");

  frame(side, [[5.8, 6.8]], [5.68, 6.98], 2.6);
  frame(side, [[9.6, 10.5]], [5.18, 6.98], 2.6);
  frame(side, [[5.9, 6.8]], [1.78, 3.38], 2.6);
  frame(side, [[8, 8.9]], [1.78, 3.38], 2.6);
  frame(far, [[6.4, 7.4]], [5, 6.8], 6.44);
  frame(far, [[6.4, 7.3]], [1.8, 2.8], 6.44);

  eave(front, [1.28, 11.48], 7.39, 9.92, 9.33);
  eave(side, [3.51, 16.86], 7.39, 3.18, 2.58);
  eave(far, [-0.59, 12.77], 7.39, 7.02, 6.43);

  porch(b);
  chimney(b);

  return { solid: b.build() };
}

export const katherineMansfieldHouse: Civic = {
  id: "katherineMansfieldHouse",
  name: "Katherine Mansfield House and Garden",
  osm: 343355722,
  site: [1749081.2, 5429723.7, 16.7],
  create,
};
