import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { Bend } from "./joinery";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Wellington Islamic Centre on Queens Drive, Kilbirnie: a plain white
// building of 1990 with its walls painted green round two arched doorways, a
// white dome behind each and a slim minaret between them.
//
// The street's doorway, its canopy, the dome and the minaret are off a photo
// in Te Papa's collection of March 2019, whose camera was worked out from the
// block's corners. The canopies' and steps' outlines are off the council's
// aerial photos of 2025, and where the minaret stands is off its shadow there.
// The upper walls' dark ribbed cladding is off the ones of 2022.
//
// The block has the canopies as solid lumps, which this stands in for: `gone`.
//
// Guessed: the second doorway, which no photo shows, is drawn as the first;
// what the minaret's like below the parapet; and how many steps there are. The
// lettering in the doorway's glass is left off, as it's too fine to get right.

const WHITE = 0xc0c0c0;
const GREEN = 0x6c6c6c;
const TEAL = 0x585858;
const CLADDING = 0x5c5c5c;
const RIB = 0x4a4a4a;
const FRAME = 0x9a9a9a;
const SHEET = 0xb0b0b0;
const RIBS = 0x5a5a5a;
const TILES = 0x767676;
const POST = 0x8a8a8a;
const DARK = 0x3c3c3c;

const ring = ([x, z]: Place, y: number, radius: number, sides: number) =>
  Array.from({ length: sides }, (_, i): Vec => {
    const angle = (i / sides) * Math.PI * 2;

    return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
  });

/** A curve on a wall about [along, up], its ends level with that. */
const vault = (u: number, y: number, radius: number, parts = 10) =>
  Array.from({ length: parts + 1 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / parts);

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

/** A canopy of clear sheets on curved ribs, `deep` m out from the wall. */
function canopy(e: Elevation, u: number, foot: number, deep: number) {
  const { b } = e;
  const [spring, radius] = [5.46, 2.17];
  const line = vault(u, spring, radius);

  // Its sheets, from over and under.
  for (const [side, tone, glow] of [
    [1, SHEET, 0],
    [-1, 0x9c9c9c, 0x202020],
  ]) {
    b.use(tone, glow);

    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];

      e.face(
        [
          [p[0], p[1], 0],
          [q[0], q[1], 0],
          [q[0], q[1], deep],
          [p[0], p[1], deep],
        ],
        [side * ((p[0] + q[0]) / 2 - u), side * ((p[1] + q[1]) / 2 - spring), 0]
      );
    }
  }

  // The ribs under them, and the bars from rib to rib.
  const inner = vault(u, spring, radius - 0.03);
  b.use(RIBS);

  for (let k = 0; k < 3; k++) {
    const v = 0.06 + ((deep - 0.2) * k) / 3;

    for (let i = 1; i < inner.length; i++) {
      const [p, q] = [inner[i - 1], inner[i]];

      e.face(
        [
          [p[0], p[1], v],
          [q[0], q[1], v],
          [q[0], q[1], v + 0.07],
          [p[0], p[1], v + 0.07],
        ],
        [u - (p[0] + q[0]) / 2, spring - (p[1] + q[1]) / 2, 0]
      );
    }
  }

  for (const i of [2, 4, 6, 8]) {
    const [at, y] = inner[i];
    const [du, dy] = [(at - u) / radius, (y - spring) / radius];

    e.face(
      [
        [at - dy * 0.035, y + du * 0.035, 0],
        [at + dy * 0.035, y - du * 0.035, 0],
        [at + dy * 0.035, y - du * 0.035, deep],
        [at - dy * 0.035, y + du * 0.035, deep],
      ],
      [-du, -dy, 0]
    );
  }

  // Its white edges, and the thin posts they stand on.
  b.use(WHITE);
  e.band(line, -0.09, deep + 0.05, deep - 0.05);

  for (const side of [-1, 1]) {
    const at = u + side * radius;

    e.block([at - 0.04, at + 0.04], [spring - 0.05, spring + 0.06], deep);
    b.use(POST);
    b.cylinder(
      e.at([at - side * 0.06, foot, deep - 0.12]),
      e.at([at - side * 0.06, spring, deep - 0.12]),
      0.035
    );
    b.use(WHITE);
  }
}

/** An arched doorway set into a green wall, with patterned glass over it. */
function doorway(
  e: Elevation,
  glass: PaneBuilder,
  u: number,
  green: Span,
  [low, floor]: Span
) {
  const { b } = e;
  const [front, back] = [0.1, -0.72];
  const top = 7.46;

  const arch = (half: number, crown: number): Opening => ({
    u: [u - half, u + half],
    y: [floor, crown],
    rise: half * 0.94,
  });

  const outer = arch(1.66, 7.36);
  const inner = arch(1.5, 7.14);

  b.use(GREEN, 0x0c0c0c);
  e.skin(green, [Math.max(low, floor), top], front, [outer], back);

  if (low < floor) e.skin(green, [low, floor], front, []);

  for (const [at, side] of [
    [green[0], -1],
    [green[1], 1],
  ])
    e.face(
      [
        [at, low, 0],
        [at, low, front],
        [at, top, front],
        [at, top, 0],
      ],
      [side, 0, 0]
    );

  // The wall at the back, all glass but its frames.
  e.glaze(glass, inner, {
    v: back + 0.07,
    across: 4,
    rise: 0,
    lit: 1,
    glow: 0x90,
  });
  b.use(GREEN, 0x1c1c1c);
  e.skin([outer.u[0], outer.u[1]], [floor, 7.4], back + 0.1, [inner], back);
  b.use(FRAME, 0x1c1c1c);
  const v = back + 0.13;
  const line = head(inner);

  e.band(line, -0.08, v, back, false);
  const [l, r] = inner.u;
  const beam = 5.98;

  for (const [span, y] of [
    [
      [l, r],
      [beam - 0.1, beam + 0.04],
    ],
    [
      [l, l + 0.08],
      [floor, beam],
    ],
    [
      [r - 0.08, r],
      [floor, beam],
    ],
    [
      [u - 0.83, u - 0.69],
      [floor, beam],
    ],
    [
      [u + 0.69, u + 0.83],
      [floor, beam],
    ],
    [
      [u - 0.09, u + 0.09],
      [floor, beam],
    ],
    [
      [u - 0.7, u + 0.7],
      [floor, floor + 0.24],
    ],
    [
      [u - 0.7, u + 0.7],
      [beam - 0.24, beam - 0.1],
    ],
  ] satisfies [Span, Span][])
    e.block(span, y, v, v - 0.06);

  // The zigzag borders in the glass, and the panels of flowers beside the doors.
  b.use(0x8c8c8c, 0x303030);

  for (const [from, to, y] of [
    [l + 0.25, r - 0.25, beam + 0.16],
    [u - 0.62, u - 0.16, floor + 0.36],
    [u + 0.16, u + 0.62, floor + 0.36],
  ]) {
    const n = Math.round((to - from) / 0.15);

    for (let i = 0; i < n; i++) {
      const at = from + ((to - from) * i) / n;

      e.face(
        [
          [at, y, v - 0.02],
          [at + 0.15, y, v - 0.02],
          [at + 0.075, y + 0.11, v - 0.02],
        ],
        [0, 0, 1]
      );
    }
  }

  for (const side of [-1, 1])
    for (const y of [floor + 0.35, floor + 0.98, floor + 1.6])
      e.disc(u + side * 1.13, y, 0.19, v - 0.02, { sides: 6 });
}

/** The doorway from the street, at the top of steps that fan out from it. */
function streetDoor(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [19.12, 3.3], [-11.21, -5.18]);
  const u = 28.92;
  const floor = 3.85;
  const ground = 2.3;

  doorway(e, glass, u, [26, e.length + 0.26], [ground - 0.8, floor]);
  canopy(e, u, ground, 2.25);

  const steps = 8;
  const [near, far] = [1.3, 4];
  const left = (v: number) => 27.15 - (Math.max(v - near, 0) / 2.7) * 1.3;
  const right = (v: number) => 31.1 + (Math.max(v - near, 0) / 2.7) * 0.6;

  // A landing, then each step down.
  for (let i = 0; i <= steps; i++) {
    const at = (k: number) =>
      k ? near + ((far - near) * (k - 1)) / steps : -0.75;

    const [v, w] = [at(i), at(i + 1)];
    const y = floor - ((floor - ground) * i) / steps;
    const foot = ground - 1.4;

    b.use(i % 2 ? TILES : TILES - 0x060606);
    e.face(
      [
        [left(v), y, v],
        [left(w), y, w],
        [right(w), y, w],
        [right(v), y, v],
      ],
      [0, 1, 0]
    );
    b.use(TILES - 0x141414);
    const drop = i === steps ? foot : y - 0.2;

    e.face(
      [
        [left(w), drop, w],
        [right(w), drop, w],
        [right(w), y, w],
        [left(w), y, w],
      ],
      [0, 0, 1]
    );

    for (const [side, facing] of [
      [left, -1],
      [right, 1],
    ] as const)
      e.face(
        [
          [side(v), foot, v],
          [side(w), foot, w],
          [side(w), y, w],
          [side(v), y, v],
        ],
        [facing, 0, 0]
      );
  }
}

/** The doorway over the yard, from a landing at the top of the ramp. */
function yardDoor(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [19.12, 3.3], [-11.21, -5.18]);
  const u = 14.9;
  const floor = 4.29;

  doorway(e, glass, u, [12.45, 18], [floor, floor]);
  canopy(e, u, floor, 2.3);
  b.use(0x949494);
  b.loft(
    [-3.32, floor].map((y): Vec[] => [
      e.at([12.95, y, -0.75]),
      e.at([12.95, y, 2.64]),
      e.at([16.75, y, 2.64]),
      e.at([17, y, 1.65]),
      e.at([16.9, y, -0.75]),
    ])
  );
}

/** The blind arch round the corner on Queens Drive. */
function streetArch(b: ModelBuilder) {
  const e = new Elevation(b, [-11.22, -5.16], [-18.03, 22.4]);
  const [from, to, foot, top] = [-0.1, 7.25, 1.5, 7.46];
  const arch: Opening = { u: [2.05, 5.1], y: [foot, 7.02], rise: 1.35 };

  b.use(GREEN, 0x0c0c0c);
  e.skin([from, to], [foot, top], 0.26, [arch], 0);
  e.face(
    [
      [to, foot, 0],
      [to, foot, 0.26],
      [to, top, 0.26],
      [to, top, 0],
    ],
    [1, 0, 0]
  );
  b.use(WHITE);
  upright(e, arch.u, [4.25, 7.02], 0.02);
  e.moulding(
    arch.u,
    [
      [0, 3.95],
      [0.2, 3.95],
      [0.2, 4.08],
      [0, 4.35],
    ],
    false
  );
  b.use(DARK);
  upright(e, arch.u, [foot, 3.96], 0.03);

  // Dark ribbed cladding along the upper floor, between its narrow windows.
  cladding(e, [15.6, 28.3], [17.16, 19.76, 22.26, 24.71, 27.21]);
}

const upright = (e: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** The ribbed band along the upper floor, and frames round its windows. */
function cladding(e: Elevation, [l, r]: Span, windows: number[]) {
  const { b } = e;
  const y: Span = [5.72, 7.5];

  const holes = windows.map((u): Opening => ({
    u: [u - 0.09, u + 0.55],
    y: [5.8, 7.12],
  }));

  b.use(CLADDING);
  e.skin([l, r], y, 0.04, holes);
  b.use(RIB);
  const n = Math.round((r - l) / 0.34);

  for (let i = 0; i < n; i++) {
    const u = l + ((r - l) * (i + 0.3)) / n;

    if (holes.some((hole) => u > hole.u[0] - 0.12 && u < hole.u[1] + 0.02))
      continue;
    upright(e, [u, u + 0.1], y, 0.05);
  }

  b.use(WHITE);

  for (const { u, y: high } of holes)
    e.surround({ u: [u[0] + 0.05, u[1] - 0.05], y: high }, 0.05, 0.08);

  e.block([l, r], [5.6, 5.72], 0.09);
}

/** The south side's cladding, between its white piers. */
function south(b: ModelBuilder) {
  const e = new Elevation(b, [-18.03, 22.4], [11.82, 30.65]);

  cladding(e, [1.1, 5.5], [1.55, 4.05]);
  cladding(e, [7, 11.5], [9.05]);
  cladding(e, [12.7, 17.5], [14.05, 16.6]);
  cladding(e, [18.6, 23.4], []);
  cladding(e, [24.7, 29.6], []);
}

/** The parapet's white lip, which leans in as it goes up. */
function parapet(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [19.12, 3.3], [-11.21, -5.18]);

  const round = new Bend(b, glass, [
    e.place(12.4, 0),
    [-11.21, -5.18],
    [-18.03, 22.4],
    [11.82, 30.65],
  ]);

  round.mould(
    WHITE,
    [0, round.length],
    [
      [0, 7.46],
      [0.32, 7.46],
      [0.32, 7.72],
      [0.06, 8.5],
      [-0.05, 8.53],
    ]
  );

  // The stair's string, across its window.
  b.use(WHITE);
  e.shape(
    [
      [21.75, 5.1],
      [24.5, 6.85],
      [24.5, 7.2],
      [21.75, 5.45],
    ],
    0.16
  );
}

/** A round white dome, on the low square base that the block has. */
function dome(b: ModelBuilder, corners: Place[], foot: number) {
  const [radius, rise] = [1.6, 10.72 - foot];

  const middle: Place = [
    (corners[0][0] + corners[2][0]) / 2,
    (corners[0][1] + corners[2][1]) / 2,
  ];

  b.use(WHITE);
  b.loft(
    [0, 0.33, 0.62, 0.85, 0.985].map((k) =>
      ring(middle, foot + rise * k, radius * Math.sqrt(1 - k * k), 16)
    )
  );

  b.use(TEAL);

  corners.forEach((p, i) => {
    const e = new Elevation(b, p, corners[(i + 1) % corners.length]);

    e.block([-0.03, e.length + 0.03], [foot - 0.36, foot - 0.05], 0.03);
  });
}

/** The minaret: a round shaft with two balconies and a pointed cap. */
function minaret(b: ModelBuilder) {
  const at: Place = [-5.35, -0.2];
  const sides = 14;

  const shaft = (tone: number, rings: Span[], caps = false) => {
    b.use(tone);
    b.loft(
      rings.map(([y, radius]) => ring(at, y, radius, sides)),
      { caps }
    );
  };

  shaft(WHITE, [
    [8, 0.49],
    [9.66, 0.47],
    [9.82, 0.45],
    [10.04, 0.62],
    [10.2, 0.62],
    [10.2, 0.43],
    [11.56, 0.42],
    [11.72, 0.5],
    [11.92, 0.5],
    [11.92, 0.3],
    [12.79, 0.29],
  ]);
  shaft(TEAL, [
    [12.78, 0.3],
    [12.86, 0.32],
    [12.86, 0.3],
    [13.22, 0.3],
    [13.22, 0.32],
    [13.32, 0.32],
    [13.32, 0.2],
  ]);
  shaft(
    WHITE,
    [
      [13.31, 0.22],
      [13.4, 0.215],
      [13.52, 0.16],
      [13.62, 0.08],
      [13.68, 0.012],
    ],
    true
  );

  // Its bands: a painted one round its foot, one on each balcony, then waves.
  const around = (
    tone: number,
    from: (i: number) => number,
    wide: number,
    radius: number,
    parts: number
  ) => {
    b.use(tone);

    const spot = (i: number, y: number): Vec => {
      const angle = (i / parts) * Math.PI * 2;

      return [
        at[0] + Math.cos(angle) * radius,
        y,
        at[1] + Math.sin(angle) * radius,
      ];
    };

    for (let i = 0; i < parts; i++)
      b.quad(
        [at[0], from(i), at[1]],
        spot(i, from(i)),
        spot(i + 1, from(i + 1)),
        spot(i + 1, from(i + 1) + wide),
        spot(i, from(i) + wide)
      );
  };

  around(TEAL, () => 9.4, 0.2, 0.49, 14);
  around(TEAL, () => 8.98, 0.1, 0.51, 14);
  around(TEAL, () => 10.1, 0.1, 0.635, 14);
  around(TEAL, () => 11.78, 0.14, 0.515, 14);

  for (let k = 0; k < 5; k++)
    around(
      TEAL,
      (i) => 10.42 + k * 0.245 + (i % 2 ? 0.035 : -0.035),
      0.12,
      0.45,
      20
    );

  // The arches of its lantern, and the small ones at its foot.
  for (const [n, radius, y, wide, tall, tone] of [
    [8, 0.305, 12.9, 0.13, 0.3, WHITE],
    [10, 0.5, 9.14, 0.1, 0.24, TEAL],
  ]) {
    b.use(tone);

    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

      const e = new Elevation(
        b,
        [
          at[0] + cos * radius + (sin * wide) / 2,
          at[1] + sin * radius - (cos * wide) / 2,
        ],
        [
          at[0] + cos * radius - (sin * wide) / 2,
          at[1] + sin * radius + (cos * wide) / 2,
        ]
      );

      e.face(
        [
          [0, y, 0],
          [wide, y, 0],
          [wide, y + tall * 0.7, 0],
          [wide * 0.75, y + tall * 0.93, 0],
          [wide * 0.5, y + tall, 0],
          [wide * 0.25, y + tall * 0.93, 0],
          [0, y + tall * 0.7, 0],
        ],
        [0, 0, 1]
      );
    }
  }
}

function create() {
  const b = new ModelBuilder();
  b.sides = 6;
  const glass = new PaneBuilder();

  streetDoor(b, glass);
  yardDoor(b, glass);
  streetArch(b);
  south(b);
  parapet(b, glass);
  dome(
    b,
    [
      [-7.25, -2.43],
      [-10.61, -3.48],
      [-11.63, -0.15],
      [-8.27, 0.9],
    ],
    9.23
  );
  dome(
    b,
    [
      [5.93, 1.09],
      [2.56, 0.05],
      [1.54, 3.38],
      [4.91, 4.41],
    ],
    9.03
  );
  minaret(b);

  return { solid: b.build(), glass: glass.build() };
}

/** Round the outside of a dome, but inside its base's corners. */
const round = ([x, z]: Place) =>
  ring([x, z], 0, 1.8, 12).map(([a, , c]): Place => [a, c]);

export const islamicCentre: Civic = {
  id: "islamicCentre",
  name: "Wellington Islamic Centre",
  osm: 813231842,
  site: [1750151.6, 5424118.1, 4.7],
  gone: [
    {
      outline: [
        [-6.4, -3.7],
        [-5.7, -6.2],
        [-5.8, -6.6],
        [-10.1, -7.8],
        [-10.5, -7.6],
        [-11.1, -5.05],
        [-10.95, -4.9],
      ],
      high: 8,
    },
    {
      outline: [
        [7.12, 0.04],
        [7.9, -2.2],
        [7.6, -3],
        [3.6, -4.2],
        [2.7, -3.6],
        [2.6, -1.1],
      ],
      high: 8,
    },
    { outline: round([-9.53, -1.35]), high: 12 },
    { outline: round([3.64, 2.2]), high: 12 },
  ],
  create,
};
