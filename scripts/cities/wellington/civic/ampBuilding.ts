import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, rim, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The AMP Building on Customhouse Quay, Clere and Clere's of 1928: brown
// sandstone on a granite base, with an arched way in and white figures on its
// corner. All three fronts, the windows' hoods, the cornice and the figures
// are from the photos on Stephenson and Turner's page about strengthening it,
// and Tom Ackroyd's on Wikimedia Commons (2023). Where the windows are and
// their sizes are from the council's aerial photos of 2022. Guessed: how far
// things stand out, which carving is where in the bands, and the figures'
// poses from behind. The way in is a painted relief, as the block is solid
// behind it. The back isn't dressed.

const STONE = 0x656565;
const TRIM = 0x707070;
const CARVED = 0x626262;
const JOINT = 0x4a4a4a;
const GRANITE = 0x505050;
const LEAD = 0x545454;
const DARK = 0x3a3a3a;
const WHITE = 0xc8c8c8;
const MARBLE = 0xa8a8a8;

const DOWN = -1.4;

/** Each floor's windows over the ledge, from the sill to the head. */
const FLOORS: Span[] = [
  [11.4, 13.6],
  [14.9, 17.1],
  [18.6, 20.8],
  [22.2, 24.35],
];

const TALL: Span = [4.6, 9.55];

/** How far out the ends of the walls stand, and the lowest floor. */
const PAVILION = 0.16;
const LOWEST = 0.32;

/** Each turn at the corner is about 45 degrees. */
export type Mitre = readonly [left: number, right: number];

interface Front {
  wall: Elevation;
  mitre: Mitre;
  /** The windows with hoods, and the plain ones at the ends. */
  hooded: number[];
  plain: number[];
  pavilions: Span[];
}

/**
 * A moulding that goes round corners: for every metre it stands out each end
 * goes `mitre` m further along. An end with none is closed.
 */
export function ledge(
  wall: Elevation,
  [l, r]: Span,
  outline: Span[],
  [left, right]: Mitre = [0, 0]
) {
  for (let i = 1; i < outline.length; i++) {
    const [[v, y], [w, z]] = [outline[i - 1], outline[i]];

    wall.face(
      [
        [l - left * v, y, v],
        [r + right * v, y, v],
        [r + right * w, z, w],
        [l - left * w, z, w],
      ],
      [0, v - w, z - y]
    );
  }

  for (const [u, side, mitre] of [
    [l, -1, left],
    [r, 1, right],
  ])
    if (!mitre)
      wall.face(
        // A lone slope's end is the corner under it.
        [
          ...outline,
          ...(outline.length === 2
            ? [[outline[1][0], outline[0][1]] as const]
            : []),
        ].map(([v, y]) => [u, y, v] as const),
        [side, 0, 0]
      );
}

/** The top of something, as seen from above. */
const lid = (wall: Elevation, [l, r]: Span, y: number, [v, w]: Span) =>
  wall.face(
    [
      [l, y, v],
      [r, y, v],
      [r, y, w],
      [l, y, w],
    ],
    [0, 1, 0]
  );

/** The hoods over the windows, from the lowest floor up. */
const HOODS = ["flat", "gable", "curve", "flat"] as const;

/** The stone round a window, its sill and its hood: hundreds of faces add up. */
function dressed(
  wall: Elevation,
  u: number,
  [low, high]: Span,
  floor: number,
  out: number
) {
  const { b } = wall;
  const foot = high + 0.2;
  const reach = out + 0.36;
  const half = 1;

  b.use(TRIM);

  for (const side of [-1, 1])
    wall.face(
      [
        [u + side * 0.8, low, out],
        [u + side * 0.56, low, out + 0.11],
        [u + side * 0.56, foot, out + 0.11],
        [u + side * 0.8, foot, out],
      ],
      [side * 0.4, 0, 1]
    );

  wall.moulding(
    around(u, 0.84),
    [
      [out, low - 0.22],
      [out + 0.16, low],
    ],
    false
  );

  const kind = HOODS[floor];

  if (kind === "flat") {
    ledge(wall, around(u, half), [
      [out, foot],
      [reach, foot + 0.24],
      [reach, foot + 0.34],
    ]);
    b.use(LEAD);
    lid(wall, around(u, half), foot + 0.34, [out, reach]);

    if (floor) return;

    // The lowest are held up by brackets.
    b.use(TRIM);

    for (const side of [-1, 1])
      wall.moulding(around(u + side * 0.9, 0.08), [
        [out, foot - 0.55],
        [out + 0.24, foot + 0.12],
        [out, foot + 0.12],
      ]);

    return;
  }

  // A gable, or part of a circle, over a flat moulding.
  const steps = kind === "gable" ? 2 : 3;

  const line = Array.from({ length: steps + 1 }, (_, i): Span => {
    const t = (i / steps) * 2 - 1;
    const up = kind === "gable" ? 1 - Math.abs(t) : 1 - t * t;

    return [u + t * half, foot + 0.24 + up * 0.42];
  });

  ledge(wall, around(u, half), [
    [out, foot],
    [reach - 0.05, foot + 0.18],
    [reach - 0.05, foot + 0.24],
    [out + 0.12, foot + 0.24],
  ]);
  b.use(CARVED);
  sheet(wall, line, out + 0.12);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    b.use(TRIM);
    sheet(
      wall,
      [
        [p[0], p[1] - 0.08],
        [q[0], q[1] - 0.08],
        [q[0], q[1] + 0.08],
        [p[0], p[1] + 0.08],
      ],
      reach
    );
    b.use(LEAD);
    wall.face(
      [
        [p[0], p[1] + 0.08, out],
        [q[0], q[1] + 0.08, out],
        [q[0], q[1] + 0.08, reach],
        [p[0], p[1] + 0.08, reach],
      ],
      [0, 1, 0]
    );
  }
}

/** Dark joints between the courses, from hole to hole. */
export function courses(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  holes: Opening[],
  every = 1.24
) {
  const n = Math.round((high - low) / every);

  for (let i = 1; i < n; i++) {
    const y = low + ((high - low) * i) / n;
    let from = l;

    for (const { u } of [
      ...holes.filter((hole) => hole.y[0] < y && hole.y[1] > y),
      { u: [r, r] satisfies Span },
    ]) {
      if (u[0] > from + 0.05) patch(wall, [from, u[0]], [y, y + 0.06], v);
      from = u[1];
    }
  }
}

/** Above the ledge: the ends stand forward, and the rest has hoods. */
function upper({ wall, mitre, hooded, plain, pavilions }: Front) {
  const { b, length } = wall;
  const [left, right] = mitre;
  const whole: Span = [0, length];

  for (const [l, r] of pavilions) {
    const mine = [...plain, ...hooded].filter((u) => u > l && u < r);

    const from = l === 0 ? -left * PAVILION : l;
    const to = r === length ? length + right * PAVILION : r;

    const holes = FLOORS.flatMap((y) =>
      mine.map((u): Opening => ({ u: around(u, 0.55), y }))
    );

    b.use(STONE);
    wall.skin([from, to], [11.3, 25.2], PAVILION, holes);
    ends(wall, [l, r], [11.3, 25.2], PAVILION);
    b.use(JOINT);
    courses(wall, [from, to], [11.4, 25.1], PAVILION + 0.012, holes);
  }

  for (const u of hooded) {
    const out = pavilions.some(([l, r]) => u > l && u < r) ? PAVILION : 0;

    for (const [i, y] of FLOORS.entries()) dressed(wall, u, y, i, out);
  }

  // Carved panels between the windows under the cornice.
  for (let i = 0; i <= hooded.length; i++) {
    const inner = pavilions.length > 1;

    if (!inner) break;

    const from = hooded[i - 1] ?? pavilions[0][1] - 0.45;
    const to = hooded[i] ?? pavilions[1][0] + 0.45;
    const middle = (from + to) / 2;
    const half = Math.min((to - from) / 2 - 0.72, 0.7);

    if (half < 0.25) continue;

    b.use(CARVED);
    patch(wall, around(middle, half), [25.95, 27.35], 0.03);
    b.use(TRIM);
    wall.disc(middle, 26.68, Math.min(half * 0.72, 0.42), 0.07, { sides: 6 });
  }

  // The fluted band and the ledge under them.
  b.use(CARVED);
  ledge(
    wall,
    whole,
    [
      [PAVILION, 25.12],
      [PAVILION + 0.05, 25.14],
      [PAVILION + 0.05, 25.45],
    ],
    mitre
  );
  b.use(TRIM);
  ledge(
    wall,
    whole,
    [
      [PAVILION + 0.05, 25.42],
      [PAVILION + 0.24, 25.5],
      [PAVILION + 0.24, 25.62],
    ],
    mitre
  );
  b.use(LEAD);
  ledge(
    wall,
    whole,
    [
      [PAVILION + 0.24, 25.62],
      [0, 25.72],
    ],
    mitre
  );

  // The great cornice, on brackets.
  b.use(CARVED);
  ledge(
    wall,
    whole,
    [
      [PAVILION, 27.6],
      [0.3, 27.72],
      [0.34, 28],
      [0.36, 28.45],
      [1.05, 28.47],
      [1.08, 28.68],
      [1.25, 28.98],
      [1.25, 29.06],
    ],
    mitre
  );
  b.use(LEAD);
  ledge(
    wall,
    whole,
    [
      [1.25, 29.06],
      [0, 29.2],
    ],
    mitre
  );
  b.use(CARVED);

  const n = Math.round(length / 1.15);

  for (let i = 0; i < n; i++)
    wall.moulding(around((length * (i + 0.5)) / n, 0.19), [
      [0.36, 28.02],
      [1, 28.3],
      [0.36, 28.47],
    ]);

  // The parapet.
  b.use(TRIM);
  ledge(
    wall,
    whole,
    [
      [PAVILION, 31.12],
      [PAVILION + 0.12, 31.2],
      [PAVILION + 0.24, 31.5],
      [PAVILION + 0.24, 31.6],
      [-0.4, 31.66],
    ],
    mitre
  );
}

/** The ironwork in a tall window: a ring and a cross over a deep bar. */
function tallWindow(wall: Elevation, u: number) {
  const { b } = wall;
  const [y, radius] = [8.75, 0.56];

  b.use(DARK);
  wall.moulding(
    around(u, 0.82),
    [
      [0.04, 7.55],
      [0.22, 7.7],
      [0.22, 7.95],
    ],
    false
  );

  const ring = Array.from({ length: 9 }, (_, i): Span => {
    const angle = (i / 8) * Math.PI * 2;

    return [u - Math.sin(angle) * radius, y - Math.cos(angle) * radius];
  });

  rim(wall, ring, 0.06, 0.08);

  for (const side of [-1, 1]) {
    const [dx, dy] = [0.4 * side, 0.4];

    sheet(
      wall,
      [
        [u - dx - 0.025, y - dy],
        [u - dx + 0.025, y - dy],
        [u + dx + 0.025, y + dy],
        [u + dx - 0.025, y + dy],
      ],
      0.08
    );
  }
}

/** The lowest floor over its granite base, from one place to another. */
function lower(
  { wall, mitre: [left, right] }: Front,
  glass: PaneBuilder,
  [l, r]: Span,
  windows: number[],
  doors: Opening[] = []
) {
  const { b, length } = wall;
  const mitre: Mitre = [l === 0 ? left : 0, r === length ? right : 0];

  const round = (v: number): Span => [l - mitre[0] * v, r + mitre[1] * v];

  const tall = windows.map((u): Opening => ({ u: around(u, 0.82), y: TALL }));

  b.use(STONE);
  wall.skin(round(LOWEST), [3.3, 10], LOWEST, tall);
  b.use(JOINT);
  courses(wall, round(LOWEST), [3.7, 9.75], LOWEST + 0.012, tall);
  b.use(LEAD);

  for (const u of windows)
    wall.moulding(
      around(u, 0.95),
      [
        [LOWEST, 4.4],
        [0.46, 4.46],
        [0.46, 4.58],
        [0.1, 4.62],
      ],
      false
    );

  for (const u of windows) tallWindow(wall, u);

  // The granite, with the basement's windows.
  const holes = [
    ...windows.flatMap((u): Opening[] =>
      doors.some((door) => u > door.u[0] && u < door.u[1])
        ? []
        : [{ u: around(u, 0.7), y: [0.75, 2.2] }]
    ),
    ...doors,
  ].toSorted((p, q) => p.u[0] - q.u[0]);

  b.use(GRANITE);
  wall.skin(round(0.4), [DOWN, 3.05], 0.4, holes, 0.03);
  b.use(DARK);
  courses(wall, round(0.4), [-0.6, 3.05], 0.412, holes, 0.72);

  for (const { u, y } of doors) {
    wall.glaze(glass, { u, y }, { v: 0.12, across: 2, lit: 1, glow: 0x70 });
  }

  b.use(GRANITE);
  ledge(
    wall,
    [l, r],
    [
      [0.4, 3],
      [0.52, 3.1],
      [0.52, 3.3],
      [LOWEST, 3.6],
    ],
    mitre
  );

  if (!mitre[0]) ends(wall, [l, l], [DOWN, 10], LOWEST);

  if (!mitre[1]) ends(wall, [r, r], [DOWN, 10], LOWEST);
}

/** The carved band and the ledge over the lowest floor. */
function carvedBand(
  wall: Elevation,
  [l, r]: Span,
  out: number,
  mitre: Mitre = [0, 0]
) {
  const { b } = wall;

  b.use(TRIM);
  ledge(
    wall,
    [l, r],
    [
      [out, 9.75],
      [out + 0.05, 9.8],
      [out + 0.05, 10.75],
      [out + 0.22, 10.85],
      [out + 0.42, 11.15],
      [out + 0.42, 11.28],
    ],
    mitre
  );
  b.use(LEAD);
  ledge(
    wall,
    [l, r],
    [
      [out + 0.42, 11.28],
      [0, 11.42],
    ],
    mitre
  );

  const n = Math.max(1, Math.round((r - l) / 1.75));

  b.use(CARVED);

  for (let i = 0; i < n; i++) {
    const u = l + ((r - l) * (i + 0.5)) / n;

    wall.disc(u - 0.3, 10.3, 0.3, out + 0.08, { sides: 6 });

    patch(wall, around(u + 0.46, 0.14), [9.95, 10.65], out + 0.06);
  }
}

/** The arched way in: stones round it, columns, and a balcony over the top. */
function wayIn(wall: Elevation) {
  const { b } = wall;
  const c = 14.4;
  const out = 0.55;
  const [l, r] = around(c, 4.55);

  const hole: Opening = { u: around(c, 2.3), y: [-0.9, 8.4], rise: 2.3 };
  const spring = 6.1;

  b.use(STONE);
  wall.skin([l, r], [DOWN, 9.8], out, [hole], 0.02);
  ends(wall, [l, r], [DOWN, 9.8], out, 0.2);

  // Joints that fan out round the arch, and lie level beside it.
  b.use(JOINT);

  for (let i = 0; i <= 10; i++) {
    const angle = (i / 10) * Math.PI;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    const long = 0.95 + 0.35 * Math.sin(angle);

    sheet(
      wall,
      [
        [c + x * 2.3 - y * 0.03, spring + y * 2.3 + x * 0.03],
        [c + x * 2.3 + y * 0.03, spring + y * 2.3 - x * 0.03],
        [c + x * (2.3 + long) + y * 0.03, spring + y * (2.3 + long) - x * 0.03],
        [c + x * (2.3 + long) - y * 0.03, spring + y * (2.3 + long) + x * 0.03],
      ],
      out + 0.012
    );
  }

  courses(wall, [l, r], [0.2, spring], out + 0.012, [
    { ...hole, y: [-1, spring + 1] },
  ]);

  // Square columns each side.
  for (const u of [c - 3.75, c + 3.75]) {
    b.use(STONE);
    wall.block(around(u, 0.62), [3.4, 9.35], out + 0.26, out, "upright");
    b.use(JOINT);
    courses(wall, around(u, 0.62), [3.7, 9.3], out + 0.272, []);
    b.use(TRIM);
    ledge(wall, around(u, 0.72), [
      [out, 9.28],
      [out + 0.34, 9.35],
      [out + 0.46, 9.62],
      [out + 0.46, 9.75],
      [out, 9.78],
    ]);
    b.use(GRANITE);
    wall.block(around(u, 0.78), [DOWN, 3.15], out + 0.42, 0.2);
    ledge(wall, around(u, 0.84), [
      [out, 3.05],
      [out + 0.52, 3.15],
      [out + 0.52, 3.32],
      [out + 0.26, 3.55],
    ]);
  }

  carvedBand(wall, [l, r], out);
  b.use(TRIM);
  wall.block(around(c, 4.2), [11.1, 11.42], out + 0.75, 0);

  // The iron balcony.
  b.use(DARK);

  const rail = out + 0.66;

  for (const y of [11.55, 12.05, 12.4])
    bar(wall, around(c, 4.1), [y, y + 0.045], rail, rail - 0.04);

  wall.row(around(c, 4.1), [11.42, 12.44], rail - 0.01, 0.34, 0.03);

  for (let i = 0; i < 9; i++) {
    const u = c - 4.1 + (8.2 * (i + 0.5)) / 9;

    const ring = Array.from({ length: 7 }, (_, k): Span => {
      const angle = (k / 6) * Math.PI * 2;

      return [u - Math.sin(angle) * 0.17, 12.22 - Math.cos(angle) * 0.13];
    });

    rim(wall, ring, 0.03, rail + 0.005);
  }

  for (const side of [-1, 1])
    wall.face(
      [
        [c + side * 4.1, 11.42, 0],
        [c + side * 4.1, 11.42, rail],
        [c + side * 4.1, 11.6, rail],
        [c + side * 4.1, 11.6, 0],
      ],
      [side, 0, 0]
    );

  for (let i = 0; i <= 6; i++)
    wall.block(
      around(c - 4.1 + (8.2 * i) / 6, 0.03),
      [11.4, 12.72],
      rail + 0.02,
      rail - 0.04
    );

  hall(wall, c, spring, out - 0.06);
}

/**
 * The hall behind the arch, drawn as it's seen from the street: a vault that
 * goes back to a marble wall, and steps up to the door.
 */
function hall(wall: Elevation, c: number, spring: number, out: number) {
  const { b } = wall;
  const steps = 9;
  const [far, low] = [1.45, 5];

  // Round the vault, `t` of the way back.
  const point = (i: number, t: number) => {
    const angle = Math.PI - (i / steps) * Math.PI;
    const radius = 2.3 + (far - 2.3) * t;

    return [
      c + Math.cos(angle) * radius,
      spring + (low - spring) * t + Math.sin(angle) * radius,
      out + (0.05 - out) * t,
    ] as const;
  };

  const depths = [0, 0.14, 0.42, 0.56, 0.84, 1];

  for (let k = 1; k < depths.length; k++)
    for (let i = 0; i < steps; i++) {
      const [t, s] = [depths[k - 1], depths[k]];
      const coffer = k % 2 === 0;
      const tone = coffer && i % 2 ? 0x8c8c8c : 0xb0b0b0;

      b.use(tone, coffer && i % 2 ? 0x606060 : 0x8c8c8c);
      wall.face(
        [point(i, t), point(i + 1, t), point(i + 1, s), point(i, s)],
        [0, 0, 1]
      );
    }

  const floor = 1.9;

  for (const side of [-1, 1]) {
    const [near, back] = [c + side * 2.3, c + side * far];

    const strip = (t: Span, s: Span, hex: number, glow: number) => {
      b.use(hex, glow);
      wall.face(
        [
          [near, t[0], out],
          [back, t[1], 0.05],
          [back, s[1], 0.05],
          [near, s[0], out],
        ],
        [-side, 0, 0.6]
      );
    };

    strip([-0.4, floor], [0.9, 2.5], DARK, 0x1c1c1c);
    strip([0.9, 2.5], [4.6, 4.2], MARBLE, 0x707070);
    strip([4.6, 4.2], [4.75, 4.3], DARK, 0x181818);
    strip([4.75, 4.3], [spring, low], 0x9a9a9a, 0x787878);
  }

  // Marble steps.
  const n = 11;

  for (let i = 0; i < n; i++) {
    const at = (t: number): readonly [number, number, number] => [
      2.3 + (far - 2.3) * t,
      -0.45 + (floor + 0.45) * t,
      out + (0.05 - out) * t,
    ];

    const [p, q] = [at(i / n), at((i + 0.62) / n)];
    const next = at((i + 1) / n);

    for (const [m, o, hex, glow] of [
      [p, q, 0x8a8a8a, 0x484848],
      [q, next, 0xb4b4b4, 0x6c6c6c],
    ] as const) {
      b.use(hex, glow);
      wall.face(
        [
          [c - m[0], m[1], m[2]],
          [c + m[0], m[1], m[2]],
          [c + o[0], o[1], o[2]],
          [c - o[0], o[1], o[2]],
        ],
        [0, 1, 1]
      );
    }
  }

  // The marble at the end of it, with its relief and the wooden door.
  const line = Array.from({ length: steps + 1 }, (_, i): Span => {
    const [u, y] = point(i, 1);

    return [u, y];
  });

  b.use(MARBLE, 0x787878);
  sheet(wall, [[c - far, floor], ...line, [c + far, floor]], 0.04);
  b.use(DARK, 0x181818);
  rim(
    wall,
    line.map(([u, y]): Span => [c + (u - c) * 0.86, low + (y - low) * 0.86]),
    0.17,
    0.055
  );
  b.use(0xb0b0b0, 0x848484);
  sheet(
    wall,
    [
      [c - 0.75, 4.75],
      [c + 0.75, 4.75],
      [c + 0.3, 5.25],
      [c, 5.85],
      [c - 0.3, 5.25],
    ],
    0.06
  );
  b.use(0x747474, 0x505050);
  wall.block(around(c, 0.82), [floor, 4.1], 0.07);
  b.use(0x484848, 0x242424);
  wall.block(around(c, 0.62), [floor, 3.88], 0.085);
  b.use(DARK, 0x101010);
  patch(wall, around(c, 0.015), [floor, 3.88], 0.095);
}

type Ring = readonly [
  up: number,
  along: number,
  out: number,
  wide: number,
  deep: number,
];

/** Something round that goes up through rings: a body or a head. */
function body(wall: Elevation, rings: Ring[], sides = 6) {
  wall.b.loft(
    rings.map(([y, u, v, wide, deep]) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const angle = ((i + 0.5) / sides) * Math.PI * 2;

        return wall.at([
          u + Math.cos(angle) * wide,
          y,
          v + Math.sin(angle) * deep,
        ]);
      })
    )
  );
}

const skull = (wall: Elevation, u: number, y: number, v: number, size = 1) =>
  body(wall, [
    [y - 0.2 * size, u, v, 0.11 * size, 0.11 * size],
    [y, u, v + 0.01, 0.19 * size, 0.2 * size],
    [y + 0.24 * size, u, v - 0.02, 0.11 * size, 0.12 * size],
  ]);

/** The steps on the corner, and the white figures: Amity and those she helps. */
function figures(wall: Elevation) {
  const { b, length } = wall;
  const c = length / 2;

  b.use(STONE);
  wall.block(around(c, 2.75), [30.4, 32.02], -0.3, -2.6);
  wall.block(around(c, 2.4), [32, 32.42], -0.5, -2.4);
  b.sides = 4;
  b.use(WHITE);
  wall.block(around(c, 2), [32.4, 33], -0.62, -1.95);
  wall.block(around(c + 0.3, 0.75), [33, 33.42], -0.66, -1.9);

  // She stands in the middle, in long folds, a hand out to her left.
  const [u, v] = [c, -1.35];

  body(
    wall,
    [
      [33, u, v, 0.55, 0.45],
      [33.9, u - 0.03, v, 0.46, 0.38],
      [34.7, u - 0.04, v, 0.42, 0.33],
      [35.15, u, v, 0.31, 0.24],
      [35.55, u + 0.02, v + 0.03, 0.38, 0.28],
      [35.85, u + 0.02, v, 0.42, 0.22],
      [36, u + 0.03, v, 0.12, 0.12],
    ],
    9
  );
  skull(wall, u + 0.05, 36.22, v + 0.03, 1.05);

  for (const line of [
    [
      [u - 0.42, 35.82, v],
      [u - 0.6, 35.3, v + 0.05],
      [u - 0.45, 34.9, v + 0.3],
    ],
    [
      [u + 0.44, 35.8, v],
      [u + 0.66, 35.3, v + 0.12],
      [u + 1.02, 34.98, v + 0.3],
    ],
  ] as const) {
    b.cylinder(wall.at(line[0]), wall.at(line[1]), 0.11);
    b.cylinder(wall.at(line[1]), wall.at(line[2]), 0.085);
  }

  // A man on her right with a globe, a woman and a child on her left.
  for (const [at, side, size] of [
    [c - 1.05, -1, 1],
    [c + 1.02, 1, 0.92],
    [c + 1.62, 1, 0.66],
  ]) {
    const foot = 33;
    const out = -1.2;

    body(wall, [
      [foot, at, out - 0.1, 0.42 * size, 0.4 * size],
      [foot + 0.45 * size, at, out - 0.12, 0.38 * size, 0.33 * size],
      [foot + 0.8 * size, at, out - 0.14, 0.29 * size, 0.24 * size],
      [foot + 1.22 * size, at, out - 0.1, 0.38 * size, 0.24 * size],
      [foot + 1.36 * size, at, out - 0.08, 0.13 * size, 0.12 * size],
    ]);
    skull(wall, at, foot + 1.58 * size, out - 0.06, size);

    // Knees up, and an arm that leans on what's beside them.
    const knee: readonly [number, number, number] = [
      at + side * 0.42 * size,
      foot + 0.68 * size,
      out + 0.34,
    ];

    b.cylinder(
      wall.at([at + side * 0.1, foot + 0.4 * size, out]),
      wall.at(knee),
      0.17 * size
    );
    b.cylinder(
      wall.at([at + side * 0.36 * size, foot + 1.16 * size, out - 0.1]),
      wall.at([at + side * 0.6 * size, foot + 0.72 * size, out + 0.1]),
      0.09 * size
    );
  }

  const globe = [-1, -0.7, 0, 0.7, 1].map((t): Ring => {
    const radius = 0.42 * Math.sqrt(Math.max(1 - t * t, 0.02));

    return [33.42 + t * 0.42, c - 1.68, -1.35, radius, radius];
  });

  body(wall, globe, 9);
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const [south, turn]: Mitre = [0.41, 0.42];
  const hunterWall = new Elevation(b, [-23.05, 10.59], [10.06, 25.63]);
  const cornerWall = new Elevation(b, [10.06, 25.63], [16.03, 23.41]);
  const quayWall = new Elevation(b, [16.03, 23.41], [28.96, -5.27]);

  const hunter: Front = {
    wall: hunterWall,
    mitre: [0, south],
    hooded: [6.9, 9.9, 12.9, 15.9, 18.8, 21.8, 24.8, 27.8, 30.8],
    plain: [3, 34.6],
    pavilions: [
      [0, 4.95],
      [32.65, hunterWall.length],
    ],
  };

  const corner: Front = {
    wall: cornerWall,
    mitre: [south, turn],
    hooded: [3.2],
    plain: [],
    pavilions: [[0, cornerWall.length]],
  };

  const quay: Front = {
    wall: quayWall,
    mitre: [turn, 0],
    hooded: [5.8, 8.5, 11.5, 14.5, 17.3, 20, 22.9],
    plain: [2.1, 26.7, 30.1],
    pavilions: [
      [0, 4.05],
      [24.75, quayWall.length],
    ],
  };

  for (const front of [hunter, corner, quay]) {
    const { wall, mitre, hooded, plain } = front;
    const whole: Span = [0, wall.length];

    upper(front);

    const windows = [...hooded, ...plain].toSorted((p, q) => p - q);

    if (front !== quay) {
      carvedBand(wall, whole, LOWEST, mitre);
      lower(
        front,
        glass,
        whole,
        windows,
        front === hunter ? [{ u: around(18.8, 1.6), y: [-0.5, 2.3] }] : []
      );

      continue;
    }

    // The way in stands between the two halves.
    carvedBand(wall, [0, 9.85], LOWEST, [mitre[0], 0]);
    carvedBand(wall, [18.95, wall.length], LOWEST);
    lower(
      front,
      glass,
      [0, 9.85],
      windows.filter((u) => u < 9.85),
      [{ u: around(8.5, 0.75), y: [-0.5, 2.3] }]
    );
    lower(
      front,
      glass,
      [18.95, wall.length],
      windows.filter((u) => u > 18.95)
    );
    wayIn(wall);
  }

  figures(corner.wall);

  // The flagpole over the way in.
  const pole = quay.wall.at([14.4, 31.2, -1]);

  b.use(WHITE);
  b.cylinder(pole, [pole[0], 38.4, pole[2]], 0.07);

  return { solid: b.build(), glass: glass.build() };
}

export const ampBuilding: Civic = {
  id: "ampBuilding",
  name: "AMP Building",
  osm: 256790287,
  site: [1748761.4, 5428055, 1.6],
  create: build,
};
