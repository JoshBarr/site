import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wesley Church in Taranaki Street, of 1880: a big timber church with round
// arches, a traceried window over a gabled porch, and a square tower at each
// front corner.
//
// Its plan, heights and roofs are the council's model's, and the windows along
// its sides and the towers' faces are measured off the council's photos of
// 2025. The front, and how it's lit at night, is from Wainuiomartian's photos
// of 2022 on Wikimedia Commons, and the porch's doors from an older one there.
//
// The council's model runs the big gable across in front of both towers, so the
// front is taken out and drawn again with the towers where they stand. How far
// the porch comes forward is a guess, and so are the towers' two inner sides.

const TURN = (24.24 * Math.PI) / 180;

const place = (u: number, v: number): Place => [
  u * Math.cos(TURN) - v * Math.sin(TURN),
  u * Math.sin(TURN) + v * Math.cos(TURN),
];

// Where the council's photos of the front and the south side start: what's
// along those walls is off them.
const FROM = -10.08;
const SIDE = -17.87;

/** Along the front: its middle, and the towers' edges. */
const MIDDLE = 12.6;

const TOWERS: readonly Span[] = [
  [3.85, 7.2],
  [18, 21.35],
];

// Heights.
const GROUND = 0.5;
const PLINTH = 2.7;
const SILL = 2.95;
const BAND = 7.85;
const SHOULDER = 11.6;
const APEX = 15.75;
const CORNICE = 12.75;
const EAVES = 13.92;

/** How far the boards stand off the council's walls: room for the glass. */
const FACE = 0.12;

// Greys.
const BOARDS = 0x909090;
const LAP = 0x7c7c7c;
const TRIM = 0xb4b4b4;
const DARK = 0x3c3c3c;
const DOOR = 0x444444;
const PANEL = 0x505050;
const BASE = 0x666666;
const STEP = 0x808080;
const IRON = 0x5a5a5a;

/** Floodlit from the ground in front, less as it goes up. */
const flood = (y: number) =>
  Math.round(0x30 - 0x1c * Math.min(Math.max((y - 3) / 11, 0), 1)) * 0x010101;

const NIGHT = 0x34;

/** The front, or something in front of it, from the council's photo's left. */
const frontAt = (b: ModelBuilder, u: number) =>
  new Elevation(b, place(u, FROM), place(u, 30));

function plate(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );
}

/** How far a wall goes either side at a height: straight up, or up a gable. */
type Edge = (y: number) => Span;

/** Boards round openings, a few of their laps, and the openings' arched tops. */
function boarded(
  e: Elevation,
  edge: Edge,
  [low, high]: Span,
  holes: readonly Opening[],
  light: (y: number) => number = () => 0,
  bends: readonly number[] = []
) {
  const { b } = e;

  const levels = [
    ...new Set([low, high, ...bends, ...holes.flatMap((hole) => [...hole.y])]),
  ].toSorted((p, q) => p - q);

  for (let i = 1; i < levels.length; i++) {
    const [foot, top] = [levels[i - 1], levels[i]];
    const across = holes.filter(({ y }) => y[0] < top && y[1] > foot);
    b.use(BOARDS, light(foot));

    // From one opening's edge to the next, the outer two on the wall's own.
    for (let k = 0; k <= across.length; k++) {
      const l = (y: number) => (k ? across[k - 1].u[1] : edge(y)[0]);

      const r = (y: number) =>
        k < across.length ? across[k].u[0] : edge(y)[1];

      e.face(
        [
          [l(foot), foot, FACE],
          [r(foot), foot, FACE],
          [r(top), top, FACE],
          [l(top), top, FACE],
        ],
        [0, 0, 1]
      );
    }
  }

  for (const hole of holes) {
    b.use(BOARDS, light(hole.y[0]));
    e.skin([...hole.u], [...hole.y], FACE, [hole], 0.02);
  }

  for (let y = low + 0.7; y < high - 0.15; y += 0.7) {
    b.use(LAP, light(y));
    let from = edge(y)[0];

    for (const { u, y: up } of holes) {
      if (y < up[0] - 0.1 || y > up[1] + 0.2) continue;
      plate(e, [from, u[0] - 0.12], [y, y + 0.05], FACE + 0.006);
      from = u[1] + 0.12;
    }

    plate(e, [from, edge(y)[1]], [y, y + 0.05], FACE + 0.006);
  }
}

const straight =
  (span: Span): Edge =>
  () =>
    span;

/** A round-headed opening `wide` m across. */
const arch = (u: number, wide: number, y: Span): Opening => ({
  u: [u - wide / 2, u + wide / 2],
  y,
  rise: wide / 2,
});

const ROUND = 8;

/** Round half a circle from left to right, in as few steps as look round. */
const around = (u: number, y: number, radius: number): Span[] =>
  Array.from({ length: ROUND + 1 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / ROUND);

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

/** A moulded frame round an arch, and its sill. */
function framed(e: Elevation, hole: Opening, light = 0) {
  const [l, r] = hole.u;
  const half = (r - l) / 2;
  const spring = hole.y[1] - half;
  e.b.use(TRIM, light);

  const inner = around(l + half, spring, half);
  const outer = around(l + half, spring, half + 0.17);

  for (let i = 1; i < inner.length; i++) {
    const [p, q, s, t] = [inner[i - 1], inner[i], outer[i], outer[i - 1]];
    const up = (q[1] + p[1]) / 2 - spring;
    const along = (q[0] + p[0]) / 2 - l - half;

    e.face(
      [p, q, s, t].map(([u, y]) => [u, y, FACE + 0.12] as const),
      [0, 0, 1]
    );

    for (const [from, to, way] of [
      [p, q, -1],
      [t, s, 1],
    ] satisfies [Span, Span, number][])
      e.face(
        [
          [...from, FACE],
          [...to, FACE],
          [...to, FACE + 0.12],
          [...from, FACE + 0.12],
        ],
        [along * way, up * way, 0]
      );
  }

  for (const u of [l - 0.17, r])
    e.block([u, u + 0.17], [hole.y[0], spring], FACE + 0.12, FACE, "upright");

  e.block(
    [hole.u[0] - 0.24, hole.u[1] + 0.24],
    [hole.y[0] - 0.16, hole.y[0]],
    FACE + 0.17,
    FACE
  );
}

/** Woodwork across an opening, round its arched lights. */
function tracery(
  e: Elevation,
  [l, r]: Span,
  [foot, top]: Span,
  lights: readonly Opening[]
) {
  const v = 0.1;

  lights.forEach(({ u: [from, to], y: [, crown] }, i) => {
    const start = i ? (lights[i - 1].u[1] + from) / 2 : l;
    const end = i < lights.length - 1 ? (to + lights[i + 1].u[0]) / 2 : r;
    const half = (to - from) / 2;
    plate(e, [start, from], [foot, crown], v);
    plate(e, [to, end], [foot, crown], v);
    plate(e, [start, end], [crown, top], v);
    const line = around(from + half, crown - half, half);

    line.slice(1).forEach(([q, y], k) => {
      const [p, x] = line[k];

      e.face(
        [
          [k < ROUND / 2 ? from : to, crown, v],
          [p, x, v],
          [q, y, v],
        ],
        [0, 0, 1]
      );
    });
  });
}

/** One tall light with bars across it. */
function lancet(e: Elevation, glass: PaneBuilder, hole: Opening, light = 0) {
  framed(e, hole, light);
  e.glaze(glass, hole, {
    v: 0.075,
    across: 1,
    rise: 0.48,
    lit: 1,
    glow: NIGHT,
  });
}

/** Two round-headed lights under one arch, with a roundel over them. */
function paired(e: Elevation, glass: PaneBuilder, hole: Opening, light = 0) {
  const { b } = e;
  framed(e, hole, light);
  const [l, r] = hole.u;
  const middle = (l + r) / 2;
  const half = (r - l) / 2;
  const top = hole.y[1] - half * 0.72;

  const lights = [-1, 1].map((s) =>
    arch(middle + s * half * 0.5, half * 0.86, [hole.y[0], top])
  );

  b.use(TRIM, light);
  tracery(e, hole.u, hole.y, lights);
  b.use(DARK);
  e.disc(middle, hole.y[1] - half * 0.42, half * 0.2, 0.105, { sides: 8 });
  e.glaze(
    glass,
    { u: hole.u, y: [hole.y[0], top] },
    { v: 0.075, across: 2, rise: 0.5, lit: 1, glow: NIGHT }
  );
}

/** A pair of panelled doors under a glazed arch. */
function doors(e: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = e;
  const [l, r] = hole.u;
  const [foot, top] = hole.y;
  const head = top - (hole.rise ?? 0) - 0.05;
  const light = flood(4);
  b.use(TRIM, light);
  e.surround(hole, 0.22, FACE + 0.14, FACE);
  plate(e, [l, r], [head, head + 0.1], 0.11);
  e.glaze(
    glass,
    { u: hole.u, y: [head, top] },
    { v: 0.075, across: 2, lit: 1, glow: 0x3c }
  );
  b.use(DOOR, 0x101010);
  plate(e, [l, r], [foot, head], 0.085);
  b.use(PANEL, 0x141414);
  const wide = (r - l) / 4;

  for (let k = 0; k < 4; k++)
    for (let row = 0; row < 4; row++) {
      const y = foot + 0.2 + (row * (head - foot - 0.25)) / 4;

      plate(
        e,
        [l + k * wide + 0.06, l + (k + 1) * wide - 0.06],
        [y, y + (head - foot) / 4 - 0.18],
        0.095
      );
    }

  b.use(DARK);
  plate(e, [(l + r) / 2 - 0.015, (l + r) / 2 + 0.015], [foot, head], 0.1);
}

/** The band between the storeys, with little arches hanging under it. */
function band(e: Elevation, u: Span, light: number) {
  const { b } = e;
  b.use(TRIM, light);
  e.moulding(u, [
    [FACE, BAND],
    [FACE + 0.08, BAND + 0.05],
    [FACE + 0.08, BAND + 0.5],
    [FACE + 0.28, BAND + 0.68],
    [FACE + 0.28, BAND + 0.78],
    [FACE, BAND + 0.95],
  ]);
  e.row(
    [u[0] + 0.1, u[1] - 0.1],
    [BAND - 0.18, BAND],
    FACE + 0.1,
    0.56,
    0.3,
    FACE
  );
}

/** Steps up to a door, between two low blocks. */
function steps(e: Elevation, [l, r]: Span, out: number) {
  const { b } = e;
  const n = 5;

  for (let i = 0; i < n; i++) {
    b.use(i % 2 ? STEP : 0x8c8c8c, 0x101010);
    e.block(
      [l, r],
      [GROUND, SILL - 0.02 - i * 0.2],
      out + 0.35 + i * 0.32,
      i ? out + 0.35 + (i - 1) * 0.32 : 0
    );
  }

  b.use(TRIM, flood(3));

  for (const u of [l - 0.32, r])
    e.block([u, u + 0.32], [GROUND, SILL + 0.05], out + 1.3, 0);
}

/** The nave's front wall between the towers, up into its gable. */
function nave(b: ModelBuilder, glass: PaneBuilder) {
  const e = frontAt(b, -18.42);
  const [l, r] = [TOWERS[0][1], TOWERS[1][0]];
  const slope = (APEX - SHOULDER) / ((r - l) / 2);

  const edge: Edge = (y) => {
    const half = Math.min((r - l) / 2, (APEX - y) / slope);

    return [MIDDLE - half, MIDDLE + half];
  };

  const great = arch(MIDDLE, 3.2, [9.4, 14.5]);
  const tall = [-3.1, 3.1].map((s) => arch(MIDDLE + s, 0.64, [9.4, 12.6]));
  const low = [-4.05, 4.05].map((s) => arch(MIDDLE + s, 0.66, [4.7, 6.95]));

  boarded(e, edge, [GROUND, 8.8], low, flood);
  boarded(e, edge, [8.8, APEX - 0.02], [tall[0], great, tall[1]], flood, [
    SHOULDER,
  ]);

  // Something solid behind it, for the sun not to come through at its edges.
  b.use(DARK);
  e.shape(
    [
      [l, GROUND],
      [r, GROUND],
      [r, SHOULDER - 0.2],
      [MIDDLE, APEX - 0.2],
      [l, SHOULDER - 0.2],
    ],
    -0.05,
    -1.2
  );

  for (const hole of low) lancet(e, glass, hole, flood(5));

  for (const hole of tall) lancet(e, glass, hole, flood(10));

  // Four lights, and roundels in the head of the arch over them.
  const light = flood(10);
  framed(e, great, light);

  const lights = [-1.17, -0.39, 0.39, 1.17].map((s) =>
    arch(MIDDLE + s, 0.64, [9.4, Math.abs(s) > 1 ? 12.85 : 13.05])
  );

  b.use(TRIM, light);
  tracery(e, great.u, great.y, lights);
  e.glaze(
    glass,
    { u: great.u, y: [9.4, 13.05] },
    { v: 0.075, across: 4, rise: 0.5, lit: 1, glow: 0x4c }
  );
  b.use(DARK);

  for (const [u, y, radius] of [
    [-0.98, 13.3, 0.24],
    [-0.42, 13.86, 0.27],
    [0.42, 13.86, 0.27],
    [0.98, 13.3, 0.24],
    [0, 13.36, 0.15],
  ])
    e.disc(MIDDLE + u, y, radius, 0.105, { sides: 8 });

  // A vent over it, then the gable's deep edge with blocks under it.
  b.use(TRIM, flood(14));
  e.disc(MIDDLE, 15.02, 0.26, FACE + 0.08, { sides: 10, back: FACE });
  b.use(DARK);
  e.disc(MIDDLE, 15.02, 0.17, FACE + 0.085, { sides: 8 });
  b.use(TRIM, flood(12));

  const rake = (drop: number): Span[] => [
    [l - 0.1, SHOULDER - drop],
    [MIDDLE, APEX + 0.08 - drop],
    [r + 0.1, SHOULDER - drop],
  ];

  e.band(rake(0.32), 0.42, FACE + 0.42);

  for (let i = 1; i < 11; i++)
    for (const s of [-1, 1]) {
      const off = 0.25 + i * 0.47;
      const y = APEX - off * slope - 0.44;
      e.block(
        [MIDDLE + s * off - 0.09, MIDDLE + s * off + 0.09],
        [y - 0.16, y + 0.12],
        FACE + 0.12,
        FACE
      );
    }

  // Its roof, back to where the council's goes on.
  b.use(IRON);

  for (const s of [-1, 1])
    e.face(
      [
        [MIDDLE, APEX + 0.12, FACE + 0.44],
        [MIDDLE, APEX + 0.12, -0.9],
        [MIDDLE + s * 5.4, SHOULDER + 0.06, -0.9],
        [MIDDLE + s * 5.4, SHOULDER + 0.06, FACE + 0.44],
      ],
      [s, 1, 0]
    );

  b.use(TRIM, flood(14));
  b.cylinder(e.at([MIDDLE, 15.6, 0.3]), e.at([MIDDLE, 16.7, 0.3]), 0.12);
  b.cylinder(e.at([MIDDLE, 16.7, 0.3]), e.at([MIDDLE, 17.05, 0.3]), 0.2);

  for (const u of [
    [l, MIDDLE - 2.9],
    [MIDDLE + 2.9, r],
  ] satisfies Span[]) {
    band(e, u, flood(8));
    b.use(TRIM, flood(3));
    e.block(u, [GROUND, PLINTH - 0.2], FACE + 0.1, 0);
  }

  b.use(TRIM, flood(8));
  e.block([MIDDLE - 2.9, MIDDLE + 2.9], [BAND + 0.4, BAND + 0.8], FACE + 0.2);
}

/** A square pillar at the porch's corner, with a gabled cap and a spike. */
function pillar(e: Elevation, u: number, v: number) {
  const { b } = e;

  const ring = (y: number, half: number): Vec[] => [
    e.at([u - half, y, v + half]),
    e.at([u + half, y, v + half]),
    e.at([u + half, y, v - half]),
    e.at([u - half, y, v - half]),
  ];

  b.use(TRIM, flood(4));
  b.loft([
    ring(GROUND, 0.36),
    ring(SILL - 0.1, 0.36),
    ring(SILL + 0.1, 0.27),
    ring(7.25, 0.27),
  ]);
  b.use(TRIM, flood(7));
  b.loft([
    ring(7.25, 0.4),
    ring(7.35, 0.4),
    ring(8.05, 0.15),
    ring(8.65, 0.15),
  ]);
  b.loft([ring(8.65, 0.23), ring(8.75, 0.23), ring(10, 0.03)]);
}

/** The porch: two arched doors under a gable, between spiked pillars. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const out = 1.3;
  const e = frontAt(b, -18.42 - out);
  const half = 2.6;
  const [foot, top] = [7.3, 8.72];

  const edge: Edge = (y) => {
    const wide = half * Math.min(1, (top - y) / (top - foot));

    return [MIDDLE - wide, MIDDLE + wide];
  };

  const ways = [-1.2, 1.2].map((s) => arch(MIDDLE + s, 1.62, [SILL, 6.6]));
  boarded(e, edge, [GROUND, foot], ways, flood);
  b.use(BOARDS, flood(7));
  e.face(
    [
      [MIDDLE - half, foot, FACE],
      [MIDDLE + half, foot, FACE],
      [MIDDLE, top, FACE],
    ],
    [0, 0, 1]
  );

  for (const hole of ways) doors(e, glass, hole);

  // A quatrefoil in a ring.
  b.use(TRIM, flood(6));
  e.disc(MIDDLE, 7.42, 0.52, FACE + 0.1, { sides: 14, back: FACE });
  b.use(0x888888, flood(9));
  e.disc(MIDDLE, 7.42, 0.42, FACE + 0.105, { sides: 14 });
  b.use(TRIM, flood(6));

  for (const [p, q] of [
    [0.16, 0],
    [-0.16, 0],
    [0, 0.16],
    [0, -0.16],
  ])
    e.disc(MIDDLE + p, 7.42 + q, 0.18, FACE + 0.115, { sides: 8 });

  // Its sides, roof, and the deep edge of its gable.
  for (const s of [-1, 1]) {
    b.use(BOARDS, flood(5));
    e.face(
      [
        [MIDDLE + s * half, GROUND, FACE],
        [MIDDLE + s * half, foot, FACE],
        [MIDDLE + s * half, foot, -out],
        [MIDDLE + s * half, GROUND, -out],
      ],
      [s, 0, 0]
    );
    b.use(IRON);
    e.face(
      [
        [MIDDLE, top + 0.12, FACE + 0.25],
        [MIDDLE, top + 0.12, -out],
        [MIDDLE + s * (half + 0.2), foot, -out],
        [MIDDLE + s * (half + 0.2), foot, FACE + 0.25],
      ],
      [s, 1, 0]
    );
    pillar(e, MIDDLE + s * 2.92, FACE + 0.12);
  }

  b.use(TRIM, flood(6));
  e.band(
    [
      [MIDDLE - half - 0.25, foot - 0.36],
      [MIDDLE, top - 0.22],
      [MIDDLE + half + 0.25, foot - 0.36],
    ],
    0.34,
    FACE + 0.27
  );
  steps(e, [MIDDLE - 2.3, MIDDLE + 2.3], 0);
}

/** A small gable in the foot of a tower's roof. */
function gablet(e: Elevation, middle: number, v: number) {
  const { b } = e;
  const [foot, top] = [EAVES, EAVES + 1.35];
  b.use(TRIM, 0x101010);
  e.shape(
    [
      [middle - 1.5, foot],
      [middle + 1.5, foot],
      [middle, top],
    ],
    v,
    v - 0.1
  );
  b.use(BASE);
  e.disc(middle, foot + 0.48, 0.24, v + 0.01, { sides: 8 });
  b.use(IRON);

  for (const s of [-1, 1])
    e.face(
      [
        [middle + s * 1.68, foot - 0.02, v + 0.12],
        [middle, top + 0.14, v + 0.12],
        [middle, top + 0.14, v - 0.75],
        [middle + s * 1.68, foot - 0.02, v - 0.1],
      ],
      [s, 1, 0]
    );
}

/** One face of a tower, up to its cornice. */
function towerFace(
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  {
    foot,
    holes,
    light,
  }: { foot: number; holes: readonly Opening[]; light: (y: number) => number }
) {
  const { b } = e;
  boarded(e, straight([l, r]), [foot, CORNICE], holes, light);
  b.use(TRIM, light(7));

  for (const u of [l, r - 0.46]) {
    const high: Span[] =
      foot < BAND
        ? [
            [PLINTH, BAND],
            [BAND + 0.9, CORNICE],
          ]
        : [[foot, CORNICE]];

    for (const y of high)
      e.block([u, u + 0.46], y, FACE + 0.1, FACE - 0.05, "upright");
  }

  if (foot < BAND) {
    band(e, [l - 0.28, r + 0.28], light(8));
    b.use(TRIM, light(3));
    e.block([l - 0.12, r + 0.12], [foot, PLINTH], FACE + 0.2, 0);
  }

  b.use(TRIM, light(12));
  e.row(
    [l + 0.5, r - 0.5],
    [CORNICE - 0.24, CORNICE - 0.02],
    FACE + 0.1,
    0.5,
    0.25,
    FACE
  );
  e.moulding(
    [l - 0.4, r + 0.4],
    [
      [FACE, CORNICE - 0.04],
      [FACE + 0.12, CORNICE],
      [FACE + 0.12, CORNICE + 0.62],
      [FACE + 0.4, CORNICE + 0.9],
      [FACE + 0.4, EAVES],
      [0, EAVES + 0.05],
    ]
  );
  gablet(e, (l + r) / 2, FACE + 0.3);

  for (const hole of holes)
    if (hole.y[0] > PLINTH + 0.4) paired(e, glass, hole, light(hole.y[0]));
}

/** Both towers, each on the front's plane and its own three others. */
function towers(b: ModelBuilder, glass: PaneBuilder) {
  const faint = () => 0x080808;

  for (const [l, r] of TOWERS) {
    const front = frontAt(b, -18.5);
    const middle = (l + r) / 2;
    const way = arch(middle, 1.6, [SILL, 6.45]);
    towerFace(front, glass, [l, r], {
      foot: GROUND,
      holes: [way, arch(middle, 1.62, [9.15, 11.9])],
      light: flood,
    });
    doors(front, glass, way);
    steps(front, [middle - 1.15, middle + 1.15], 0.1);

    // The outer side, which the council's wall is behind.
    const [near, far] = [l + FROM, r + FROM];
    const south = l > MIDDLE;

    const outer = south
      ? new Elevation(b, place(SIDE, 11.15), place(20, 11.15))
      : new Elevation(b, place(-13.95, -6.17), place(-30, -6.17));

    const wall: Span = south ? [-0.75, 3.9] : [0, 4.67];
    const at = (wall[0] + wall[1]) / 2 + (south ? 0.3 : -0.3);

    towerFace(outer, glass, wall, {
      foot: GROUND,
      holes: [arch(at, 1.55, [3.75, 5.75]), arch(at, 1.6, [9.15, 11.9])],
      light: faint,
    });

    // The inner side and the back, over the roof.
    const inner = south
      ? new Elevation(b, place(-13.95, near), place(-30, near))
      : new Elevation(b, place(-18.62, far), place(0, far));

    towerFace(inner, glass, [0, 4.67], {
      foot: SHOULDER - 0.4,
      holes: [],
      light: faint,
    });

    const back = new Elevation(b, place(-14.1, far), place(-14.1, near));

    towerFace(back, glass, [0, r - l], {
      foot: 8.9,
      holes: [],
      light: faint,
    });
  }
}

/** A stretch of the nave's side: tall paired windows between buttresses. */
function flank(
  e: Elevation,
  glass: PaneBuilder,
  wall: Span,
  { windows, buttresses }: { windows: number[]; buttresses: number[] }
) {
  const { b } = e;
  const holes = windows.map((u) => arch(u, 1.55, [4.45, 8.3]));
  boarded(e, straight(wall), [2.3, 8.7], holes);

  for (const hole of holes) paired(e, glass, hole);
  b.use(BASE);
  e.block(wall, [-1.5, 2.1], FACE, 0);
  b.use(TRIM);
  e.block(wall, [2.1, 2.6], FACE + 0.08, 0);
  e.block(wall, [8.55, 8.75], FACE + 0.18, 0);

  for (const u of buttresses) {
    b.use(TRIM);
    e.block([u - 0.22, u + 0.22], [-1.5, 3.2], 0.75, 0);
    e.moulding(
      [u - 0.2, u + 0.2],
      [
        [0, 3.2],
        [0.75, 3.2],
        [0.5, 3.6],
        [0.5, 7.5],
        [FACE, 8.2],
      ]
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  nave(b, glass);
  porch(b, glass);
  towers(b, glass);

  flank(
    new Elevation(b, place(SIDE, 11.12), place(20, 11.12)),
    glass,
    [3.95, 23.95],
    {
      windows: [5.95, 9.38, 12.82, 16.25, 19.68, 23.05],
      buttresses: [4.25, 7.66, 11.1, 14.53, 17.96, 21.37],
    }
  );

  // The north side, either side of the hall that's built against it.
  const north = new Elevation(b, place(15.18, -6.2), place(-30, -6.2));
  flank(north, glass, [8.85, 14.65], {
    windows: [10.15, 13.55],
    buttresses: [11.85],
  });
  flank(north, glass, [25.7, 29.1], {
    windows: [27.3],
    buttresses: [28.85],
  });

  return { solid: b.build(), glass: glass.build() };
}

/** The front, which the council's model has as one flat gable. */
const front = (
  [
    [-19.3, -7],
    [-17.6, -7],
    [-17.6, 12],
    [-19.3, 12],
  ] satisfies Place[]
).map(([u, v]) => place(u, v));

export const wesleyChurch: Civic = {
  id: "wesleyChurch",
  name: "Wesley Methodist Church",
  osm: 190554682,
  site: [1748933, 5427114.7, 4.5],
  gone: [{ outline: front, high: 15.9 }],
  create,
};
