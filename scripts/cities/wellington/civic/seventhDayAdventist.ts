import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { type Gable, slopeAt, strip } from "./chapelParts";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wellington Seventh-day Adventist Church, Tasman Street: a broad low gable
// closed with tall white fins each side of a pier and with brick at its ends,
// over a low entrance whose roof folds up in the middle, glazed in narrow
// white-framed panes beside the church's name.
//
// All of that is off KartaView's street photos of February to April 2019, from
// the north, and measured off them against the council's block. The piers down
// both long sides and the windows between them are off the council's aerial
// photos of 2022.
//
// The block has the gable's wall flush with the roof's edge: `gone` leaves it
// out, for the one here that's set back under it.
//
// Guessed: the gable's far half, which is a copy of the near one.

const WALL = 0x8c8c8c;
const WHITE = 0xbcbcbc;
const FIN = 0xb0b0b0;
const SOFFIT = 0x989898;
const BRICK = 0x565656;
const DOOR = 0x4c4c4c;
const DARK = 0x3a3a3a;
const STEP = 0x808080;
const INK = 0x3c3c3c;

/** The big gable's wall, the front of the low entrance, and its porch. */
const HIGH: [Place, Place] = [
  [-3.61, -12.16],
  [-9, -0.6],
];

const FRONT: [Place, Place] = [
  [-8.52, -11.09],
  [-11.79, -4.06],
];

const PORCH: [Place, Place] = [
  [-11.79, -4.06],
  [-15.1, -5.5],
];

const STREET: [Place, Place] = [
  [-15.1, -5.5],
  [-16.46, 0],
];

const roof: Gable = {
  middle: 6.25,
  top: 9.74,
  pitch: 0.533,
  reach: 6.85,
  out: 0.49,
};

const UNDER = 0.3;

/** The gable: fins before dark glass, a pier up its middle, brick beside. */
function gable(b: ModelBuilder) {
  const e = new Elevation(b, ...HIGH);
  const { middle, reach, out } = roof;
  const low = 4;
  // The brick's seen down to the ground beside the entrance.
  const ground = -1.5;
  const under = (u: number) => slopeAt(roof, u) - UNDER;
  const edge = 2.72;

  for (const side of [-1, 1]) {
    const at = (from: number) => middle + side * from;

    b.use(DARK, 0x565656);
    e.face(
      [
        [at(0), low, 0.02],
        [at(edge), low, 0.02],
        [at(edge), under(at(edge)), 0.02],
        [at(0), under(at(0)), 0.02],
      ],
      [0, 0, 1]
    );
    b.use(BRICK);
    e.face(
      [
        [at(edge), ground, 0.1],
        [at(6.2), ground, 0.1],
        [at(6.2), under(at(6.2)), 0.1],
        [at(edge), under(at(edge)), 0.1],
      ],
      [0, 0, 1]
    );

    b.use(FIN);

    for (let i = 0; i < 11; i++) {
      const u = at(0.4 + i * 0.226);

      e.block([u - 0.035, u + 0.035], [low, under(u)], 0.3, 0.03, "upright");
    }

    const rail: Span = side > 0 ? [at(0.2), at(edge)] : [at(edge), at(0.2)];
    e.block(rail, [6.28, 6.36], 0.22, 0.03);

    // The underside of the roof out to its edge, and the deep board along it.
    b.use(SOFFIT);
    const foot = at(reach);

    const point = (u: number, down: number, v: number): Vec => [
      u,
      slopeAt(roof, u) - down,
      v,
    ];

    e.face(
      [
        point(middle, UNDER, out),
        point(foot, UNDER, out),
        point(foot, UNDER, 0),
        point(middle, UNDER, 0),
      ],
      [-side, -1, 0]
    );
    b.use(WHITE);
    e.face(
      [
        point(middle, -0.03, out + 0.04),
        point(foot, -0.03, out + 0.04),
        point(foot, 0.42, out + 0.04),
        point(middle, 0.42, out + 0.04),
      ],
      [0, 0, 1]
    );

    for (const [down, way] of [
      [-0.03, 1],
      [0.42, -1],
    ])
      e.face(
        [
          point(middle, down, out + 0.04),
          point(foot, down, out + 0.04),
          point(foot, down, out - 0.06),
          point(middle, down, out - 0.06),
        ],
        [side * way, way, 0]
      );
  }

  // The pier, and the end of the ridge beam that comes out over it.
  b.use(WHITE);
  e.block(
    [middle - 0.2, middle + 0.2],
    [low, under(middle)],
    0.36,
    0,
    "upright"
  );
  e.moulding(
    [middle - 0.24, middle + 0.24],
    [
      [0.3, 9],
      [out + 0.06, 9.08],
      [out + 0.06, 9.4],
    ]
  );
}

/** The narrow panes of the entrance, up to its folded roof. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...FRONT);
  const [l, r] = [3.12, 7.68];
  const foot = 1.75;

  /** The underside of the roof along it. */
  const top = (u: number) => 3.98 + u * 0.174;

  b.use(DARK, 0x565656);
  e.face(
    [
      [l, foot, 0.03],
      [r, foot, 0.03],
      [r, top(r), 0.03],
      [l, top(l), 0.03],
    ],
    [0, 0, 1]
  );
  e.glaze(
    glass,
    { u: [l, r], y: [foot, 4] },
    { v: 0.09, across: 3, lit: 1, glow: 0x84 }
  );

  b.use(WHITE);
  const every = (r - l) / 9;

  for (let i = 0; i <= 9; i++) {
    const u = l + every * i;
    const [half, out] = i % 3 ? [0.04, 0.17] : [0.07, 0.22];

    e.block([u - half, u + half], [foot, top(u)], out, 0.04, "upright");
  }

  for (const y of [foot, 2.92, 4])
    e.block([l, r], [y - 0.045, y + 0.045], 0.15, 0.04);

  // The sill of one light in three is lower: a short rail in the panes above.
  for (let i = 0; i < 3; i++) {
    const u = l + every * (3 * i + 1);
    e.block([u, u + every], [3.86, 3.92], 0.14, 0.04);
  }

  // The church's name on the wall beside them.
  b.use(INK);
  e.letters("SEVENTH-DAY", [1.62, 3.12, 0.02], 0.27, {
    weight: 0.19,
    depth: 0.06,
  });
  e.letters("ADVENTIST CHURCH", [1.6, 2.72, 0.02], 0.27, {
    weight: 0.19,
    depth: 0.06,
  });

  porch(b, glass);
}

/** The corner porch: doors, a brick wall, steps, and posts to the street. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...PORCH);
  const floor = 1.45;

  b.use(DOOR);
  strip(e, [0.08, 0.84], [floor, 3.5], 0.04);
  e.glaze(
    glass,
    { u: [0.08, 0.84], y: [3.56, 4.9] },
    { v: 0.08, across: 2, lit: 1 }
  );
  e.glaze(
    glass,
    { u: [0.9, 1.2], y: [floor, 4.9] },
    { v: 0.08, across: 1, rise: 0.7, lit: 1 }
  );
  b.use(WHITE);

  for (const u of [0.05, 0.46, 0.87, 1.22])
    e.block([u - 0.035, u + 0.035], [u === 0.46 ? 3.5 : floor, 4.95], 0.13);

  e.block([0.05, 1.22], [3.48, 3.56], 0.12);
  b.use(BRICK);
  e.block([1.26, 3.6], [floor - 0.1, 4.42], 0.05);

  b.use(STEP);

  for (let i = 0; i < 4; i++)
    e.block([0, 3.75], [-0.8, floor - i * 0.17], 0.95 + i * 0.32, 0);

  const street = new Elevation(b, ...STREET);
  b.use(WHITE);

  for (const u of [0.1, 0.5, 0.9, 1.3, 1.7, 2.1]) {
    const high = 4.92 - u * 0.18;

    street.block([u - 0.05, u + 0.05], [0.2, high], 0.2, 0.06, "upright");
  }

  // Boards that stand proud down the pale wall beyond them.
  b.use(WALL);

  for (const u of [2.55, 3.3, 4.05, 4.8, 5.5])
    street.block(
      [u - 0.05, u + 0.05],
      [-0.6, 4.75 - u * 0.17],
      0.08,
      0,
      "upright"
    );
}

/** The white boards along the edges of the entrance's folded roof. */
function eaves(b: ModelBuilder) {
  b.use(WHITE);

  // Round it from the north corner: x, how high, and z.
  const line: Vec[] = [
    [-4.72, 4.24, -9.95],
    [-8.74, 4.24, -11.74],
    [-11.72, 5.5, -5.32],
    [-12.1, 5.38, -5.36],
    [-15.46, 5.3, -6.13],
    [-17.02, 4.2, 0.22],
    [-8.75, 4.2, 4.14],
  ];

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const length = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const out: Place = [-(q[2] - p[2]) / length, (q[0] - p[0]) / length];

    const at = ([x, y, z]: Vec, down: number): Vec => [
      x + out[0] * 0.02,
      y - down,
      z + out[1] * 0.02,
    ];

    b.slab(
      [at(p, -0.03), at(q, -0.03), at(q, 0.27), at(p, 0.27)],
      [out[0] * 0.06, 0, out[1] * 0.06]
    );
  }
}

/** The piers down the long sides, that hold the big roof up. */
function piers(b: ModelBuilder) {
  b.use(WALL);

  for (const [start, end, spots] of [
    [
      [13.8, -4.1],
      [-3.61, -12.16],
      [0.55, 4.25, 7.9, 11.65, 15.25, 18.95],
    ],
    [
      [-7.46, 0.11],
      [8.42, 7.51],
      [2.4, 6.1, 9.8, 13.5, 17.25],
    ],
  ] satisfies [Place, Place, number[]][]) {
    const e = new Elevation(b, start, end);

    for (const u of spots)
      e.moulding(
        [u - 0.2, u + 0.2],
        [
          [0.34, -5.6],
          [0.3, 4.7],
          [0, 5.3],
        ]
      );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  gable(b);
  entrance(b, glass);
  eaves(b);
  piers(b);

  return { solid: b.build(), glass: glass.build() };
}

export const seventhDayAdventist: Civic = {
  id: "seventhDayAdventist",
  name: "Wellington Seventh-day Adventist Church",
  osm: 256810892,
  site: [1748873.2, 5426413.6, 17.8],
  gone: [
    {
      outline: [
        [-3.61, -12.79],
        [-3.97, -12.96],
        [-9.81, -0.38],
        [-9.45, -0.21],
      ],
      high: 11,
    },
  ],
  create,
};
