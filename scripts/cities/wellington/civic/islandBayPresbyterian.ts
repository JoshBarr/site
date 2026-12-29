import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { boards, cross, type Gable, slopeAt, strip } from "./chapelParts";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Island Bay Presbyterian Church, The Parade: a steep green-tiled roof that
// comes nearly to the ground, its boarded east gable set back under a deep
// pale soffit with a tall thin cross on it, and a low flat-roofed entrance
// across its foot, half of it glazed in odd white frames and half a covered
// way on thin posts.
//
// The gable, the cross and the entrance are off KartaView's street photos of
// December 2018 to April 2019, all from the south-east, and measured off them
// against the council's block. The white bands along the low roofs and the
// windows in the brick sides are off the council's aerial photos of 2022.
//
// The block has the gable flush with the roof's edge: `gone` leaves it out, for
// the one here that's set back. It has the entrance's roof with nothing under
// it.
//
// Guessed: where the bars run in each window, as they're too fine to follow,
// and the entrance's wall away from the street.

const BRICK = 0x626262;
const CREAM = 0x939393;
const JOINT = 0x747474;
const SOFFIT = 0xa2a2a2;
const EDGE = 0x5a5a5a;
const WHITE = 0xbcbcbc;
const CROSS = 0x444444;
const GILT = 0xaaaaaa;
const PANEL = 0x4a4a4a;
const CONCRETE = 0x868686;
const INK = 0x444444;

/** The roof's east edge, from its south eave to its north one. */
const EAST: [Place, Place] = [
  [5.94, 6.7],
  [6.91, -4.76],
];

/** The edges of the entrance's flat roof, to the street and to the south. */
const STREET: [Place, Place] = [
  [11.8, 7.8],
  [13.4, -10.6],
];

const SOUTH: [Place, Place] = [
  [5.3, 7.25],
  [11.8, 7.8],
];

const roof: Gable = {
  middle: 5.72,
  top: 13.4,
  pitch: 1.71,
  reach: 5.76,
  out: 0,
};

/** How far back the gable's wall is. */
const BACK = 1.05;

function gable(b: ModelBuilder) {
  const e = new Elevation(b, ...EAST);
  const { middle, top, reach } = roof;
  const low = 3.55;
  const under = 0.32;
  const wall: Gable = { ...roof, top: top - under };
  const half = (wall.top - low) / wall.pitch;

  b.use(CREAM);
  e.face(
    [
      [middle - half, low, -BACK],
      [middle + half, low, -BACK],
      [middle, wall.top, -BACK],
    ],
    [0, 0, 1]
  );
  boards(
    e,
    [low, wall.top - 0.5],
    (y) => {
      const wide = (wall.top - y) / wall.pitch;

      return [middle - wide, middle + wide];
    },
    { paint: JOINT, every: 0.3, v: -BACK + 0.012 }
  );

  // The undersides of the roof out from the wall, and the boards at its edge.
  for (const side of [-1, 1]) {
    const foot = middle + side * reach;

    const at = (u: number, down: number, v: number): Vec => [
      u,
      slopeAt(roof, u) - down,
      v,
    ];

    b.use(SOFFIT);
    e.face(
      [
        at(middle, under, 0),
        at(foot, under, 0),
        at(foot, under, -BACK),
        at(middle, under, -BACK),
      ],
      [-side, -1, 0]
    );
    b.use(EDGE);
    e.face(
      [
        at(middle, -0.02, 0.03),
        at(foot, -0.02, 0.03),
        at(foot, under + 0.1, 0.03),
        at(middle, under + 0.1, 0.03),
      ],
      [0, 0, 1]
    );
    e.face(
      [
        at(middle, -0.02, 0.03),
        at(foot, -0.02, 0.03),
        at(foot, -0.02, -0.3),
        at(middle, -0.02, -0.3),
      ],
      [side, 1, 0]
    );
    e.face(
      [
        at(middle, under + 0.1, 0.03),
        at(foot, under + 0.1, 0.03),
        at(foot, under + 0.1, -0.06),
        at(middle, under + 0.1, -0.06),
      ],
      [-side, -1, 0]
    );
  }

  // The cross stands off the wall, dark with a pale edge to its south side.
  const v = -BACK + 0.16;
  b.use(CROSS);
  cross(e, [middle + 0.1, 6.95, v], {
    high: 3.3,
    wide: 1.95,
    half: 0.085,
    arm: 0.7,
  });
  b.use(GILT);
  e.block([middle + 0.185, middle + 0.23], [6.95, 10.25], v + 0.08, v - 0.08);

  for (const [l, r] of [
    [-0.88, 0],
    [0.23, 1.07],
  ])
    e.block([middle + l, middle + r], [9.345, 9.39], v + 0.08, v - 0.08);
}

/** Where the bars across each light of the windows are, from foot to head. */
const RUNGS = [
  [0.62],
  [0.3, 0.74],
  [0.52],
  [0.34, 0.9],
  [0.66],
  [0.22, 0.58],
  [0.46, 0.82],
];

/** White bars over glass: even uprights, with crosspieces at odd heights. */
function lattice(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  {
    across,
    v,
    wide = 0.055,
    from = 0,
  }: {
    across: number;
    v: number;
    wide?: number;
    from?: number;
  }
) {
  e.b.use(WHITE);
  const step = (r - l) / across;
  const half = wide / 2;

  for (let i = 0; i <= across; i++)
    e.block(
      [l + step * i - half, l + step * i + half],
      [low, high],
      v,
      v - 0.05,
      "upright"
    );

  for (let i = 0; i < across; i++)
    for (const rung of RUNGS[(i + from) % RUNGS.length]) {
      const y = low + (high - low) * rung;

      e.block(
        [l + step * i + half, l + step * (i + 1) - half],
        [y - half, y + half],
        v,
        v - 0.05
      );
    }

  for (const y of [low, high])
    e.block([l - half, r + half], [y - half, y + half], v, v - 0.05);
}

/** The glazed half of the entrance, and the covered way beside it. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const street = new Elevation(b, ...STREET);
  const south = new Elevation(b, ...SOUTH);
  const under = 3.44;
  const floor = 0.7;

  // The edges of its roof.
  b.use(WHITE);
  const north = new Elevation(b, STREET[1], [6.5, -11.2]);
  street.block([-0.04, street.length + 0.04], [3.4, 3.66], 0.05);
  south.block([-0.2, south.length + 0.04], [3.4, 3.66], 0.05);
  north.block([-0.04, north.length + 0.04], [3.4, 3.66], 0.05);

  // The deeper band under it, round the porch at the corner.
  south.block([3.7, south.length - 0.4], [2.92, 3.3], -0.3, -0.36);
  street.block([0.35, 5.1], [2.92, 3.3], -0.35, -0.41);

  // Brick at the south, back to where the porch is let in.
  b.use(BRICK);
  south.block([-0.1, 3.7], [-1.1, under], -0.3, -2.4, "upright");

  // The panes that face south and the street.
  const inner = new Elevation(
    b,
    south.place(3.7, -2.1),
    south.place(5.5, -2.1)
  );

  const long = new Elevation(
    b,
    street.place(2.1, -1.2),
    street.place(7.2, -1.2)
  );

  for (const [e, across, from] of [
    [inner, 4, 3],
    [long, 9, 0],
  ] as const) {
    const u: Span = [0, e.length];
    e.glaze(
      glass,
      { u, y: [floor, 3.3] },
      { v: 0.04, across: 1, lit: 1, glow: 0x7c }
    );
    lattice(e, u, [floor + 0.04, 3.28], { across, v: 0.1, from });
    b.use(PANEL);
    strip(e, u, [3.3, under], 0.02);
  }

  // The brick pier at its north end, and the wall back from it.
  b.use(BRICK);
  street.block([7.2, 8.6], [-1.1, under], -1.05, -6.2);
  street.face(
    [
      [8.6, -1.1, -1.05],
      [8.6, under, -1.05],
      [8.6, under, -6.4],
      [8.6, -1.1, -6.4],
    ],
    [1, 0, 0]
  );

  // The platform it stands on.
  b.use(CONCRETE);
  street.block([-0.05, 5.4], [-1.6, floor], -0.12, -3.4);
  street.block([5.4, 7.2], [-1.6, floor - 0.02], -1.1, -3.4);

  // The posts along the street and down the covered way's far end.
  b.use(WHITE);

  for (const [u, foot] of [
    [0.2, floor],
    [5, floor],
    [7.15, -1.6],
    [9.8, -1.6],
    [12.4, -1.6],
    [14.5, -1.6],
    [18.2, -1.6],
  ])
    for (const v of u > 9 ? [-0.18, -5.6] : [-0.18])
      street.block(
        [u - 0.045, u + 0.045],
        [foot, under],
        v,
        v - 0.09,
        "upright"
      );

  notice(b);
}

/** The board by the path, across it, that's read from the south. */
function notice(b: ModelBuilder) {
  const e = new Elevation(b, [14.6, -8.2], [16.3, -8.05]);
  b.use(WHITE);
  e.block([0, e.length], [0.1, 1.45], 0.04, -0.04);

  for (const u of [0.1, e.length - 0.18])
    e.block([u, u + 0.08], [-1.6, 0.1], 0.03, -0.03, "upright");

  b.use(INK);
  const middle = e.length / 2;

  for (const [text, y] of [
    ["Island Bay", 1.16],
    ["Presbyterian Church", 0.95],
  ] as const)
    e.letters(text, [middle, y, 0.045], 0.12, {
      flat: true,
      depth: 0.004,
      weight: 0.18,
    });

  for (const [y, r] of [
    [0.72, 0.8],
    [0.6, 0.62],
    [0.42, 0.7],
    [0.3, 0.54],
  ])
    strip(e, [0.14, 0.14 + r], [y, y + 0.045], 0.044);
}

/** The low sides: the white bands over them, and the windows in the brick. */
function sides(b: ModelBuilder) {
  const south = new Elevation(b, [-7.25, 7.47], [5.26, 8.56]);
  const north = new Elevation(b, [6.13, -6.65], [-11.11, -8.26]);
  const west = new Elevation(b, [-11.11, -8.26], [-12.27, 5.29]);

  b.use(CREAM);
  west.skin([-0.02, west.length], [-1, 3.6], 0.02, []);
  b.use(WHITE);
  south.block([-0.05, south.length + 0.05], [2.86, 3.68], 0.1);
  north.block([-0.05, north.length + 0.05], [3.1, 3.66], 0.1);
  west.block([-0.1, west.length + 0.05], [3.28, 3.66], 0.12);

  for (const [e, u, y, across, from] of [
    [south, [2.64, 6.34], [0.99, 2.79], 6, 0],
    [south, [6.74, 9.64], [0.99, 2.79], 5, 2],
    [north, [6.96, 9.36], [1.2, 3], 4, 1],
    [north, [12.06, 15.56], [1.2, 3], 6, 3],
  ] satisfies [Elevation, Span, Span, number, number][])
    lattice(e, u, y, { across, from, v: 0.09, wide: 0.075 });

  // The pale panels under the southern ones.
  b.use(WHITE);
  south.block([2.6, 9.68], [0.6, 0.96], 0.05);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  gable(b);
  entrance(b, glass);
  sides(b);

  return { solid: b.build(), glass: glass.build() };
}

export const islandBayPresbyterian: Civic = {
  id: "islandBayPresbyterian",
  name: "Island Bay Presbyterian Church",
  osm: 326832755,
  site: [1748389.1, 5422815.8, 7.9],
  gone: [
    {
      outline: [
        [5.79, 6.85],
        [6.16, 6.85],
        [7.11, -4.95],
        [6.74, -4.95],
      ],
      high: 14,
    },
  ],
  create,
};
