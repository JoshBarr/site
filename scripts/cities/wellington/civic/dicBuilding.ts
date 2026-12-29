import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { type Mitre, ledge } from "./ampBuilding";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch, post, rim, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The old DIC department store of 1929 on Lambton Quay, now the Harbour City
// Centre: tall fluted columns, dark metal panels between the floors, and a
// great cornice. The fronts on Brandon Street and Lambton Quay are from two
// photos on Heritage New Zealand's list, from the street and from above; the
// one on Panama Street, and where the windows are, from the council's aerial
// photos of 2022. Guessed: how far things stand out, the pattern on the metal
// panels, and the glass ends of the three arches over the canopy with the
// doors under them. The shops' names have changed since the photos and are
// left out.

const PAINT = 0x848484;
const PALE = 0x929292;
const FLUTE = 0x646464;
const METAL = 0x484848;
const BAND = 0x565656;
const EDGE = 0x5a5a5a;
const DARK = 0x3a3a3a;
const WHITE = 0xc0c0c0;

/** How far the columns stand out from the windows between them. */
const PIER = 0.42;

/** The windows between the columns, from the sill to the head. */
const FLOORS: Span[] = [
  [8.7, 11.6],
  [14, 15.5],
  [17.7, 19.2],
  [21.4, 22.9],
  [25, 26.4],
];

const FOOT = 8.25;
const HEAD = 27.2;

interface Front {
  wall: Elevation;
  mitre: Mitre;
  /** Middles of the bays, and how wide their windows are. */
  bays: number[];
  wide: number;
  /** Fluted columns, and the plain ones: middles and halves. */
  fluted: Span[];
  plain: Span[];
  /** Three narrow windows between two plain columns. */
  triple?: Span;
}

/** A flat column, with its base and its cap, up through five floors. */
function column(wall: Elevation, [u, half]: Span, fluted: boolean) {
  const { b } = wall;

  b.use(PAINT);
  wall.block(around(u, half), [FOOT, HEAD], PIER, 0, "upright");

  if (fluted) {
    b.use(FLUTE);
    const n = 6;

    for (let i = 0; i < n; i++)
      patch(
        wall,
        around(u - half + (2 * half * (i + 0.5)) / n, 0.045),
        [9.4, 25],
        PIER + 0.01
      );
  }

  b.use(PALE);
  ledge(wall, around(u, half + 0.06), [
    [PIER + 0.12, FOOT],
    [PIER + 0.12, 8.85],
    [PIER, 9.05],
  ]);
  ledge(wall, around(u, half + 0.1), [
    [PIER, 26.35],
    [PIER + 0.2, 26.62],
    [PIER + 0.2, 27.05],
    [0, HEAD],
  ]);

  if (!fluted) return;

  b.use(EDGE);
  patch(wall, around(u, half), [25.06, 25.16], PIER + 0.012);
}

/** Dark metal between the floors, a ring in its middle and a sill over it. */
function panels(wall: Elevation, [l, r]: Span, lap = 0.14) {
  const { b } = wall;
  const middle = (l + r) / 2;

  for (let i = 1; i < FLOORS.length; i++) {
    const [low, high] = [FLOORS[i - 1][1] - lap, FLOORS[i][0]];

    b.use(METAL);
    patch(wall, [l, r], [low, high], 0.06);
    b.use(BAND);
    wall.disc(middle, (low + high) / 2 - 0.05, 0.42, 0.08, { sides: 8 });
    b.use(METAL);
    wall.disc(middle, (low + high) / 2 - 0.05, 0.22, 0.09, { sides: 6 });
    b.use(EDGE);
    wall.moulding(
      [l, r],
      [
        [0.06, high - 0.2],
        [0.2, high - 0.12],
        [0.2, high],
        [0, high],
      ],
      false
    );
  }
}

/** Slim uprights between three windows in a row, and what's under each. */
function three(wall: Elevation, [middle, step]: Span) {
  const { b } = wall;

  b.use(PAINT);

  for (const side of [-0.5, 0.5])
    wall.block(
      around(middle + side * step, 0.17),
      [FOOT, HEAD],
      0.24,
      0,
      "upright"
    );

  for (let i = 1; i < FLOORS.length; i++) {
    const [low, high] = [FLOORS[i - 1][1] + 0.1, FLOORS[i][0] - 0.05];

    b.use(PALE);
    patch(wall, around(middle, step * 1.4), [low, high], 0.06);
    b.use(EDGE);
    patch(wall, around(middle, step * 1.4), [low + 0.5, low + 0.62], 0.07);
  }
}

/** The bands, the ledges and the cornice, all round. */
function lines({ wall, mitre }: Front) {
  const { b, length } = wall;
  const whole: Span = [0, length];

  const run = (hex: number, outline: Span[]) => {
    b.use(hex);
    ledge(wall, whole, outline, mitre);
  };

  // Over the mezzanine: a dark band, and the shelf the columns stand on.
  run(BAND, [
    [0.1, 6.95],
    [0.3, 7.05],
    [0.3, 7.4],
    [0.62, 7.6],
    [0.62, 7.86],
  ]);
  run(PALE, [
    [0.62, 7.86],
    [PIER + 0.12, FOOT],
    [0, FOOT + 0.02],
  ]);

  // Over the columns.
  run(BAND, [
    [0.2, HEAD - 0.1],
    [PIER + 0.12, HEAD - 0.06],
    [PIER + 0.12, 27.7],
    [PIER + 0.42, 27.95],
    [PIER + 0.42, 28.12],
  ]);
  run(PALE, [
    [PIER + 0.42, 28.12],
    [PIER, 28.36],
    [0, 28.4],
  ]);

  // The cornice, over the council's plain slab.
  run(PALE, [
    [0, 30.72],
    [0.14, 30.8],
    [0.2, 31.05],
    [0.3, 31.36],
    [1.12, 31.4],
    [1.14, 31.62],
    [1.3, 31.95],
    [1.3, 32.08],
    [0.4, 32.16],
  ]);

  const n = Math.round(length / 1.05);

  for (let i = 0; i < n; i++)
    wall.moulding(around((length * (i + 0.5)) / n, 0.17), [
      [0.22, 31.02],
      [1.02, 31.2],
      [1.02, 31.41],
    ]);
}

/** Under the band: windows with their heads' corners cut, and stays. */
function mezzanine(
  { wall, bays, wide, fluted, plain }: Front,
  stays: number[],
  reach: number
) {
  const { b, length } = wall;
  const half = wide * 0.4;

  for (const u of bays) {
    b.use(PAINT);

    for (const side of [-1, 1])
      sheet(
        wall,
        [
          [u + side * half, 6.95],
          [u + side * (half - 0.42), 6.95],
          [u + side * half, 6.5],
        ],
        0.05
      );

    b.use(PALE);
    wall.block(around(u, half + 0.12), [5.2, 5.36], 0.12);
  }

  // Joints in the stone between them.
  b.use(EDGE);

  for (const y of [3.95, 4.5, 5.05, 5.6, 6.15, 6.7])
    for (const [u, wing] of [...fluted, ...plain]) {
      const far = Math.min(wing + 0.1, u, length - u);

      patch(wall, around(u, far), [y, y + 0.045], 0.02);
    }

  // Each stay's like a ladder, from the wall down to the canopy's edge.
  b.use(WHITE);

  for (const u of stays) {
    const [top, foot]: [Span, Span] = [
      [0.12, 6.55],
      [reach, 3.5],
    ];

    const at = (t: number, off: number) =>
      [
        u + off,
        top[1] + (foot[1] - top[1]) * t,
        top[0] + (foot[0] - top[0]) * t,
      ] as const;

    for (const side of [-0.17, 0.17]) {
      wall.face(
        [
          at(0, side - 0.035),
          at(0, side + 0.035),
          at(1, side + 0.035),
          at(1, side - 0.035),
        ],
        [0, 1, 1]
      );

      for (const way of [-1, 1]) {
        const [[x, y, v], [, z, w]] = [
          at(0, side + way * 0.035),
          at(1, side + way * 0.035),
        ];

        wall.face(
          [
            [x, y, v],
            [x, z, w],
            [x, z - 0.09, w],
            [x, y - 0.09, v],
          ],
          [way, 0, 0]
        );
      }
    }

    for (let i = 0; i < 6; i++) {
      const t = 0.08 + i * 0.16;

      wall.face(
        [at(t, -0.15), at(t, 0.15), at(t + 0.025, 0.15), at(t + 0.025, -0.15)],
        [0, 1, 1]
      );
    }
  }
}

/** A half-round roof over a way in, `reach` m out, with glass in its end. */
function barrel(
  wall: Elevation,
  glass: PaneBuilder,
  middle: number,
  radius: number,
  reach: number,
  roofed = true
) {
  const { b } = wall;
  const [foot, steps] = [3.35, 10];

  const line = Array.from({ length: steps + 1 }, (_, i): Span => {
    const angle = Math.PI - (i / steps) * Math.PI;

    return [
      middle + Math.cos(angle) * radius,
      foot + Math.sin(angle) * radius * (roofed ? 1.05 : 1.13),
    ];
  });

  if (roofed) {
    b.use(PALE);

    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];

      wall.face(
        [
          [p[0], p[1], 0],
          [q[0], q[1], 0],
          [q[0], q[1], reach],
          [p[0], p[1], reach],
        ],
        [(p[0] + q[0]) / 2 - middle, (p[1] + q[1]) / 2 - foot, 0]
      );
    }
  }

  // The doors under it.
  wall.glaze(
    glass,
    { u: around(middle, radius * 0.86), y: [-0.3, 2.62] },
    { v: 0.1, across: 6, rise: 2.35, lit: 1, glow: 0xa0 }
  );

  b.use(DARK, 0x3c3c3c);
  sheet(wall, line, reach - 0.06);
  b.use(EDGE);
  rim(
    wall,
    line.map(([u, y]): Span => [
      middle + (u - middle) * 0.92,
      foot + (y - foot) * 0.92,
    ]),
    radius * 0.09,
    reach + 0.01
  );
  rim(
    wall,
    line.map(([u, y]): Span => [
      middle + (u - middle) * 0.45,
      foot + (y - foot) * 0.45,
    ]),
    0.06,
    reach
  );

  for (let i = 2; i < steps; i += 2) {
    const [u, y] = line[i];
    const [du, dy] = [(u - middle) / radius, (y - foot) / radius];

    sheet(
      wall,
      [
        [
          middle + du * radius * 0.45 - dy * 0.03,
          foot + dy * radius * 0.45 + du * 0.03,
        ],
        [
          middle + du * radius * 0.45 + dy * 0.03,
          foot + dy * radius * 0.45 - du * 0.03,
        ],
        [
          middle + du * radius * 0.93 + dy * 0.03,
          foot + dy * radius * 0.93 - du * 0.03,
        ],
        [
          middle + du * radius * 0.93 - dy * 0.03,
          foot + dy * radius * 0.93 + du * 0.03,
        ],
      ],
      reach
    );
  }
}

/** The middle of Lambton Quay: two round columns before a dark bay. */
function centre(wall: Elevation, glass: PaneBuilder, middle: number) {
  const { b } = wall;
  const half = 4.1;

  b.use(EDGE);
  patch(wall, around(middle, half), [FOOT, HEAD], 0.03);

  for (const y of FLOORS) {
    const hole: Opening = { u: around(middle, 1.45), y };

    wall.glaze(glass, hole, { v: 0.1, across: 3, rise: 0.9, lit: 0.6 });
  }

  panels(wall, around(middle, 1.5), 0);

  // The attic over them, which the council's block has other windows in.
  b.use(PAINT);
  patch(wall, around(middle, half), [28.3, 30.75], 0.05);

  for (const u of [-1.1, 0, 1.1])
    wall.glaze(
      glass,
      { u: around(middle + u, 0.42), y: [28.6, 30.35] },
      { v: 0.12, across: 1, rise: 0.9, lit: 0.6 }
    );

  b.use(PAINT);

  for (const side of [-1, 1])
    wall.block(
      around(middle + side * 1.66, 0.16),
      [FOOT, HEAD],
      0.2,
      0,
      "upright"
    );

  const steps = [-1, -0.92, -0.71, -0.38, 0, 0.38, 0.71, 0.92, 1];
  const v = 0.2;

  for (const u of [middle - 2.32, middle + 2.32]) {
    b.use(WHITE);
    post(wall, [u, v], [9.2, 25], 0.64, steps);
    b.use(0x8c8c8c);

    // Flutes, as thin dark strips round it.
    for (const turn of [-1.2, -0.85, -0.51, -0.17, 0.17, 0.51, 0.85, 1.2]) {
      const [near, far] = [turn - 0.055, turn + 0.055].map((angle) => [
        u + Math.sin(angle) * 0.652,
        v + Math.cos(angle) * 0.652,
      ]);

      wall.face(
        [
          [near[0], 9.4, near[1]],
          [far[0], 9.4, far[1]],
          [far[0], 24.8, far[1]],
          [near[0], 24.8, near[1]],
        ],
        [Math.sin(turn), 0, Math.cos(turn)]
      );
    }

    b.use(WHITE);
    post(wall, [u, v], [8.72, 9.2], 0.76, [-1, -0.71, 0, 0.71, 1]);
    wall.block(around(u, 0.84), [FOOT, 8.72], v + 0.82, 0);

    // The cap: it flares, in two rows of leaves, to a square slab.
    for (const [low, high, from, to] of [
      [25, 25.75, 0.66, 0.84],
      [25.7, 26.6, 0.68, 0.98],
    ]) {
      const ring = (radius: number, y: number, turn: number): Vec[] =>
        Array.from({ length: 5 }, (_, i): Vec => {
          const angle = ((i + turn) / 4 - 0.5) * Math.PI;

          return wall.at([
            u + Math.sin(angle) * radius,
            y,
            v + Math.cos(angle) * radius,
          ]);
        });

      const [foot, top] = [ring(from, low, 0), ring(to, high, 0)];

      for (let i = 1; i < foot.length; i++)
        b.quad(
          wall.at([u, (low + high) / 2, v - 0.3]),
          foot[i - 1],
          foot[i],
          top[i],
          top[i - 1]
        );
    }

    for (const angle of [-1.1, -0.55, 0, 0.55, 1.1]) {
      const [du, dv] = [Math.sin(angle), Math.cos(angle)];
      const [x, w] = [u + du * 0.86, v + dv * 0.86];

      b.triangle(
        wall.at([u, 25.6, v]),
        wall.at([x - dv * 0.2, 25.35, w + du * 0.2]),
        wall.at([x + dv * 0.2, 25.35, w - du * 0.2]),
        wall.at([x + du * 0.22, 26, w + dv * 0.22])
      );
    }

    wall.block(around(u, 0.98), [26.6, HEAD], v + 0.92, 0);
  }

  // The ledge comes forward over them.
  b.use(BAND);
  wall.block(around(middle, 3.7), [HEAD, 27.95], v + 1, 0.2);
  b.use(PALE);
  wall.block(around(middle, 3.8), [27.95, 28.15], v + 1.16, 0.2);
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  // Round from Brandon Street to Panama Street. Lambton Quay bends a little.
  const brandon: Front = {
    wall: new Elevation(b, [24, -23.99], [-12.98, -40.43]),
    mitre: [0, 0.406],
    bays: [10, 14, 18, 22, 26.1, 30, 33.95, 37.85],
    wide: 1.95,
    fluted: [
      [12, 0.95],
      [16, 0.95],
      [20, 0.95],
      [24.05, 0.95],
      [28.05, 0.95],
      [31.97, 0.95],
      [35.9, 0.95],
    ],
    plain: [
      [1.75, 1],
      [7.6, 1.35],
      [39.68, 0.79],
    ],
    triple: [4.52, 1.22],
  };

  const north: Front = {
    wall: new Elevation(b, [-12.98, -40.43], [-16.1, -39.29]),
    mitre: [0.406, 0.559],
    bays: [1.62],
    wide: 1.1,
    fluted: [],
    plain: [
      [0.52, 0.52],
      [2.75, 0.56],
    ],
  };

  const upper: Front = {
    wall: new Elevation(b, [-16.1, -39.29], [-19.03, -24.67]),
    mitre: [0.559, 0.036],
    bays: [3.45, 8.05, 12.8],
    wide: 2.7,
    fluted: [
      [5.75, 0.9],
      [10.45, 0.95],
    ],
    plain: [[1.02, 1.02]],
  };

  const lower: Front = {
    wall: new Elevation(b, [-19.03, -24.67], [-23.3, 8.62]),
    mitre: [0.036, 0.366],
    bays: [20.8, 26.25, 30.9],
    wide: 2.7,
    fluted: [
      [23.52, 1],
      [28.55, 0.92],
    ],
    plain: [
      [0.62, 1.36],
      [4.35, 0.92],
      [14.35, 0.92],
      [18.15, 1.25],
      [32.95, 0.61],
    ],
  };

  const south: Front = {
    wall: new Elevation(b, [-23.3, 8.62], [-20.34, 13.18]),
    mitre: [0.366, 0.287],
    bays: [3],
    wide: 2,
    fluted: [],
    plain: [
      [0.98, 0.98],
      [4.72, 0.7],
    ],
  };

  const panama: Front = {
    wall: new Elevation(b, [-20.34, 13.18], [1.38, 23.33]),
    mitre: [0.287, 0],
    bays: [3.2, 7.05, 11, 14.95],
    wide: 1.85,
    fluted: [
      [5.12, 0.95],
      [9.02, 0.95],
      [12.97, 0.95],
    ],
    plain: [
      [1.12, 1.12],
      [17.35, 1.42],
      [23.05, 0.9],
    ],
    triple: [20.43, 1.18],
  };

  for (const [front, stays, reach] of [
    [brandon, [12, 16, 20, 24.05, 28.05, 31.97, 35.9, 39.6], 2.9],
    [north, [0.5, 2.75], 2.3],
    [upper, [0.95, 5.75, 10.45], 2.9],
    [lower, [0.6, 15.4, 18.6, 23.5, 28.55, 32.9], 2.9],
    [south, [], 2.5],
    [panama, [1.1, 5.12, 9.02, 12.97, 17], 2.9],
  ] as const) {
    const { wall, bays, wide, fluted, plain, triple } = front;

    for (const spec of fluted) column(wall, spec, true);

    for (const spec of plain) column(wall, spec, false);

    for (const u of bays) panels(wall, around(u, wide / 2 + 0.08));

    if (triple) three(wall, triple);

    lines(front);
    mezzanine(front, [...stays], reach);
  }

  centre(lower.wall, glass, 9.35);
  barrel(lower.wall, glass, 9.3, 3.12, 3.62, false);
  barrel(brandon.wall, glass, 4.3, 3.3, 3.3);
  barrel(panama.wall, glass, 20.9, 2.95, 2.8);

  // White poles stand along the canopy's edge, without their flags.
  b.use(WHITE);
  b.sides = 4;

  for (const [{ wall }, along] of [
    [brandon, [14, 22, 30, 38]],
    [upper, [1.6, 8, 13.6]],
    [lower, [4.4, 14.6, 20.8, 26, 31.5]],
  ] as const)
    for (const u of along)
      b.cylinder(wall.at([u, 3.3, 2.95]), wall.at([u, 9.4, 2.95]), 0.045);

  return { solid: b.build(), glass: glass.build() };
}

export const dicBuilding: Civic = {
  id: "dicBuilding",
  name: "DIC Building",
  osm: 430848423,
  site: [1748716.3, 5428242.2, 1.8],
  create: build,
};
