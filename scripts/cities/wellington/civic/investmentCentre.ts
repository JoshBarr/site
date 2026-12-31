import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course, moved } from "./cubaParts";
import { Elevation, type Span } from "./elevation";
import { ruled } from "./featherstonParts";
import { around, patch } from "./officeFronts";
import { flat, type Place, wall as upright } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Investment Centre, 20 Ballance Street: a concrete tower whose windows
// sit deep behind hanging sills, with a white box on every storey of every
// side, over two decks of parking and a skirt of sloping glass. There's
// nothing older behind or under it, though it's across the street from the
// Dominion Farmers' Institute, which is. The tower's all modelled, in place of
// the council's, which is flat; the decks and the ramp are the council's, with
// their fronts put on. From photos on Wikimedia Commons by Ballofstring (2016)
// and Panamitsu (2026) and an agent's from the south, with every size off the
// council's pictures from the air (2022). How deep the windows are and the
// shops' own fronts are guessed. The boards on it are left plain.

const CONCRETE = 0x74;
const PALE = 0x7e;
const DEEP = 0x46;
const WHITE = 0xb8;
const FASCIA = 0x4c;

const grey = (tone: number) => tone * 0x010101;

/** Its middle, and the ways of its sides: toward the south and the east. */
const MIDDLE: Place = [-1, -0.85];
const SOUTH: Place = [0.559, 0.829];
const EAST: Place = [0.829, -0.559];

/** Half its size each way, to the sills' faces, and the notch at its corners. */
const HALF: Span = [14.4, 13.1];
const NOTCH = 1.5;

/** Its windows' sills from the top storey down, and how deep they are. */
const SILL = 45.98;
const PITCH = 3.13;
const STOREYS = 11;
const DEPTH = 0.95;

/** The parking decks' street walls, from the west round to the north. */
const DECKS: Place[] = [
  [-19.4, -3.5],
  [-1.1, 23.3],
  [0.3, 23.6],
  [11.7, 15.8],
  [27.8, -19.8],
];

/** And the canopy's edge, a corner more to each of theirs. */
const CANOPY: Place[] = [
  [-21.1, -2.4],
  [-3.6, 23.4],
  [-0.8, 25.5],
  [2.6, 24.6],
  [12.1, 18.1],
  [13.6, 16.4],
  [31.5, -22.4],
];

const at = (south: number, east: number): Place => [
  MIDDLE[0] + SOUTH[0] * south + EAST[0] * east,
  MIDDLE[1] + SOUTH[1] * south + EAST[1] * east,
];

/** Round the tower the way the street sees it, with its corners cut in. */
function ring(notch: number): Place[] {
  const [s, e] = HALF;

  const corners: [Place, Place, Place][] = [
    [
      [-s, -e + notch],
      [-s + notch, -e + notch],
      [-s + notch, -e],
    ],
    [
      [s - notch, -e],
      [s - notch, -e + notch],
      [s, -e + notch],
    ],
    [
      [s, e - notch],
      [s - notch, e - notch],
      [s - notch, e],
    ],
    [
      [-s + notch, e],
      [-s + notch, e - notch],
      [-s, e - notch],
    ],
  ];

  // From the middle of one side round to it again, so that every corner turns.
  return [
    at(-s, 0),
    ...corners.flat().map(([south, east]) => at(south, east)),
    at(-s, 0),
  ];
}

/** An upright of four sides, square to the tower. */
function pillar(
  b: ModelBuilder,
  [s, e]: Span,
  half: number,
  [low, high]: Span
) {
  b.loft(
    [low, high].map((y) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([p, q]): Vec => {
        const [x, z] = at(s + p * half, e + q * half);

        return [x, y, z];
      })
    ),
    { caps: false }
  );
}

/** The white box on a storey of one side, its left and its foot cut back. */
function box(side: Elevation, sill: number) {
  const { b } = side;
  const [far, l, r] = [7.75, 8.5, 10.6];
  const [low, high] = [sill - 1.4, sill + 1.05];
  const [front, back] = [0.5, -DEPTH];

  b.use(grey(WHITE));
  patch(side, [l, r], [low, high], front);
  side.face(
    [
      [far, sill - 0.3, back],
      [l, low, front],
      [l, high, front],
      [far, high, back],
    ],
    [-1, 0, 1]
  );
  side.face(
    [
      [r, low, back],
      [r, low, front],
      [r, high, front],
      [r, high, back],
    ],
    [1, 0, 0]
  );
  side.face(
    [
      [far, high, back],
      [l, high, front],
      [r, high, front],
      [r, high, back],
    ],
    [0, 1, 0]
  );
  b.use(grey(CONCRETE));
  side.face(
    [
      [far, sill - 0.3, back],
      [l, low, front],
      [r, low, front],
      [r, low - 0.4, -0.05],
      [l, low - 0.4, -0.05],
    ],
    [0, -1, 0]
  );
}

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const line = ring(NOTCH);
  const inner = moved(line, -DEPTH);
  const [s, e] = HALF;

  for (let k = 0; k < STOREYS; k++) {
    const sill = SILL - k * PITCH;

    // Each sill hangs in front of the head of the windows below it.
    b.use(grey(CONCRETE));
    course(
      b,
      line,
      [
        [-DEPTH, sill - PITCH + 1.95],
        [-0.16, sill - PITCH + 1.95],
        [-0.16, sill - PITCH + 1.1],
        [0, sill - PITCH + 1.1],
        [0, sill - PITCH + 1.95],
        [-DEPTH, sill],
      ],
      { caps: false }
    );

    for (let i = 1; i < inner.length; i++) {
      const side = new Elevation(b, inner[i - 1], inner[i]);
      const parts = Math.max(1, Math.round(side.length / 4.6));

      for (let j = 0; j < parts; j++)
        side.glaze(
          glass,
          {
            u: [(side.length * j) / parts, (side.length * (j + 1)) / parts],
            y: [sill, sill + 1.95],
          },
          {
            v: 0,
            across: Math.max(1, Math.round(side.length / parts / 0.62)),
            lit: 0.35,
            glow: 0x80,
            seed: k * 17.3 + i * 5.1 + j * 2.7,
          }
        );
    }
  }

  // Under the lowest sill it's open, back to a dark wall, over the decks.
  const [foot, first] = [SILL - (STOREYS - 1) * PITCH, SILL + 1.95];
  b.use(grey(DEEP));
  course(
    b,
    moved(line, -DEPTH),
    [
      [0, 11],
      [0, foot - 1.1],
    ],
    { caps: false }
  );

  // The columns in the notches go all the way up.
  b.use(grey(PALE));

  for (const [p, q] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    pillar(b, [p * (s - NOTCH - 0.02), q * (e - NOTCH - 0.02)], 0.4, [
      11,
      first + 0.2,
    ]);

  // The deep parapet stands out over everything, and the roof rises inside it.
  b.use(grey(PALE));
  course(
    b,
    line,
    [
      [-DEPTH, first],
      [0.1, first],
      [0.1, 47.05],
      [0.3, 47.05],
      [0.3, 48.7],
      [-0.1, 48.7],
      [-0.1, 48.2],
    ],
    { caps: false }
  );

  const sides = [
    [at(-s, e), at(-s, -e)],
    [at(-s, -e), at(s, -e)],
    [at(s, -e), at(s, e)],
    [at(s, e), at(-s, e)],
  ];

  for (const [p, q] of sides) {
    const side = new Elevation(b, p, q);

    for (let k = 0; k < STOREYS; k++) box(side, SILL - k * PITCH);
  }

  roof(b);
}

/** Four slopes up to a well for the plant, with a wall round it. */
function roof(b: ModelBuilder) {
  const [p, q] = [5.3, 4.1];

  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];

  // Its eaves follow the parapet in round each notch.
  const eaves = moved(ring(NOTCH), -0.05)
    .slice(1, -1)
    .map(([x, z]): Vec => [x, 48.2, z]);

  const under: Vec = [MIDDLE[0], 40, MIDDLE[1]];

  corners.forEach(([i, j], k) => {
    const [m, n] = corners[(k + 1) % 4];
    const [d, f] = [at(m * p, n * q), at(i * p, j * q)];
    const [high, next]: Vec[] = [f, d].map(([x, z]) => [x, 52.5, z]);

    b.use(grey(0x68));
    b.triangle(under, eaves[k * 3], eaves[k * 3 + 1], high);
    b.triangle(under, eaves[k * 3 + 1], eaves[k * 3 + 2], high);
    b.quad(under, eaves[k * 3 + 2], eaves[(k * 3 + 3) % 12], next, high);

    b.use(grey(PALE));
    upright(b, f, d, 52.4, 57.3, MIDDLE);
    b.use(grey(0x5c));
    // Its inside, which shows over the far wall from the air.

    const [g, h] = [f, d].map(([x, z]): Place => [
      MIDDLE[0] + (x - MIDDLE[0]) * 0.94,
      MIDDLE[1] + (z - MIDDLE[1]) * 0.94,
    ]);

    const out: Place = [g[0] * 3 - MIDDLE[0] * 2, g[1] * 3 - MIDDLE[1] * 2];
    upright(b, g, h, 54.2, 57.3, out);
    b.use(grey(PALE));
    flat(b, [f, d, h, g], 57.3);
  });

  b.use(grey(0x5c));
  flat(
    b,
    corners.map(([i, j]) => at(i * p * 0.94, j * q * 0.94)),
    54.2
  );

  // The plant itself.
  b.use(grey(0x8c));
  pillar(b, [2.4, 0.4], 1.3, [54.2, 56.4]);
  pillar(b, [-2.2, -0.6], 0.9, [54.2, 55.6]);
  flat(b, [at(1.1, -0.9), at(3.7, -0.9), at(3.7, 1.7), at(1.1, 1.7)], 56.4);
  flat(b, [at(-3.1, -1.5), at(-1.3, -1.5), at(-1.3, 0.3), at(-3.1, 0.3)], 55.6);
}

/** What's sloping between the canopy's edge and the deck over it. */
const SKIRT: Span = [4.02, 6.3];

/** The two decks' parapets, open between, and the shops under the canopy. */
function decks(b: ModelBuilder, glass: PaneBuilder) {
  b.use(grey(DEEP));
  course(b, DECKS, [
    [0.06, 2.7],
    [0.06, 11],
  ]);

  // Each is of slabs that lean out a little toward the top.
  b.use(grey(CONCRETE));
  course(b, DECKS, [
    [0.06, 6.1],
    [0.55, 6.15],
    [0.68, 7.7],
    [0.4, 7.72],
    [0.06, 7.5],
  ]);
  course(b, DECKS, [
    [0.06, 9.3],
    [0.35, 9.35],
    [0.48, 10.95],
    [0.2, 10.97],
    [-0.25, 11.24],
  ]);

  // The skirt goes from the canopy's edge, which has a corner more at each of
  // the decks' own, up under the lower parapet.
  const over = moved(DECKS, 0.5);
  const tops = [0, 1, 1, 2, 3, 3, 4].map((i) => over[i]);

  const slope = (
    i: number,
    [from, to]: Span,
    lift = 0
  ): [Vec, Vec, Vec, Vec] => {
    const between = (p: Place, q: Place, t: number, y: number): Vec => [
      p[0] + (q[0] - p[0]) * t,
      y + lift,
      p[1] + (q[1] - p[1]) * t,
    ];

    return [
      between(CANOPY[i], CANOPY[i + 1], from, SKIRT[0]),
      between(CANOPY[i], CANOPY[i + 1], to, SKIRT[0]),
      between(tops[i], tops[i + 1], to, SKIRT[1]),
      between(tops[i], tops[i + 1], from, SKIRT[1]),
    ];
  };

  for (let i = 1; i < CANOPY.length; i++) {
    const long = Math.hypot(
      CANOPY[i][0] - CANOPY[i - 1][0],
      CANOPY[i][1] - CANOPY[i - 1][1]
    );

    const below: Vec = [MIDDLE[0], -40, MIDDLE[1]];

    b.use(grey(0x3a), 0x101010);
    b.quad(below, ...slope(i - 1, [0, 1]));

    // Its bars, and every so often a concrete rib.
    const bars = Math.max(2, Math.round(long / 1.15));

    for (let j = 0; j <= bars; j++) {
      const rib = j % 4 === 0 || j === bars;
      const half = (rib ? 0.16 : 0.04) / long;
      const middle = Math.min(Math.max(j / bars, half), 1 - half);

      b.use(grey(rib ? CONCRETE : 0x54));
      b.quad(
        below,
        ...slope(i - 1, [middle - half, middle + half], rib ? 0.12 : 0.05)
      );
    }
  }

  b.use(grey(FASCIA));
  course(b, CANOPY, [
    [-0.2, 2.68],
    [0.09, 2.68],
    [0.09, 4.03],
    [-0.1, 4.06],
  ]);

  DECKS.slice(1).forEach((end, i) => {
    const wall = ruled(b, DECKS[i], end, 0);

    if (wall.length < 3) return;

    // Columns and a few lamps show between the parapets.
    const bays = Math.round(wall.length / 5.6);
    const every = wall.length / bays;

    for (let k = 0; k <= bays; k++) {
      const u = Math.min(Math.max(k * every, 0.35), wall.length - 0.35);
      b.use(grey(CONCRETE));
      patch(wall, around(u, 0.3), [7.7, 9.35], 0.12);
      wall.block(around(u, 0.35), [-1.6, 2.7], 0.22, 0, "upright");

      if (k === bays) continue;

      if (k % 2) {
        b.use(0x808080, 0xb0b0b0);
        patch(wall, around(u + every / 2, 0.6), [9.05, 9.13], 0.1);
      }

      const shop: Span = [u + 0.4, (k + 1) * every - 0.45];

      if (shop[1] - shop[0] < 1) continue;

      wall.glaze(
        glass,
        { u: shop, y: [0.75, 2.65] },
        {
          v: 0.1,
          across: Math.round((shop[1] - shop[0]) / 1.25),
          lit: 0.85,
          glow: 0x98,
          seed: k * 3.7 + i,
        }
      );
      b.use(grey(PALE));
      wall.block(shop, [-1.6, 0.75], 0.16, 0, "hung");
    }
  });

  // Two hoardings at the far end, over the ramp's door.
  const street = ruled(b, DECKS[3], DECKS[4], 0);

  for (const [u, y] of [
    [
      [31.6, 33],
      [10.4, 16.6],
    ],
    [
      [33.4, 37.4],
      [10.2, 17],
    ],
  ] satisfies [Span, Span][]) {
    b.use(grey(0x58));
    street.block(u, y, 0.95, 0.75);
    b.use(grey(0x90));
    patch(street, [u[0] + 0.12, u[1] - 0.12], [y[0] + 0.12, y[1] - 0.12], 0.97);

    // They stand on posts behind.
    b.use(grey(DEEP));

    for (const end of u)
      street.block(
        around(end + (end === u[0] ? 0.4 : -0.4), 0.09),
        [9.5, y[1] - 0.4],
        0.74,
        0.55
      );
  }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [s, e] = HALF;

  tower(b, glass);

  // On the two sides with no decks its foot goes down to the ground.
  b.use(grey(CONCRETE));

  for (const [p, q] of [
    [at(-s, e), at(-s, -e)],
    [at(s, e), at(-s, e)],
  ])
    upright(b, p, q, -2.4, 12.6, MIDDLE);

  // Its other two, over the decks, are only a dark wall set back.
  b.use(grey(DEEP));

  for (const [p, q] of [
    [at(-s, -e + 0.9), at(s, -e + 0.9)],
    [at(s - 0.9, -e), at(s - 0.9, e)],
  ])
    upright(b, p, q, -2.4, 12.6, MIDDLE);

  decks(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

/** What the tower stands in the place of: the decks' own corners are outside. */
const STOOD: Place[] = [
  at(-15.5, 14.1),
  at(-15.5, -14.2),
  at(15, -14.2),
  at(15, 14.1),
];

/** And a scrap of awning that would poke up through the skirt. */
const AWNING: Place[] = [
  [13.5, 11.5],
  [15.45, 12.25],
  [16.25, 10.5],
  [14.4, 9.6],
];

export const investmentCentre: Civic = {
  id: "investment-centre",
  name: "Investment Centre",
  osm: 918554238,
  site: [1748883, 5428492.1, 1.8],
  joined: true,
  gone: [
    { outline: STOOD, high: 60 },
    { outline: AWNING, high: 6.6 },
  ],
  create: build,
};
