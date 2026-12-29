import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { courses, ledge, type Mitre } from "./ampBuilding";
import { Elevation, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The old Kirkcaldie & Stains store on Lambton Quay, kept as a front with two
// towers behind it, which the council's block has: two floors of windows
// between grooved piers, and gables over the corners. What it looks like is
// from photos by Itineris55 on Wikimedia Commons (2022) and by Heritage New
// Zealand; where the windows are, the heights, and the newer stone fronts on
// Brandon and Johnston Streets are from the council's aerial photos of 2022.
// Guessed: how far things stand out, the carving, and the shopfronts. The
// stone window and glass porch on Johnston Street were only seen from the
// air. The shops' names have changed since, and are left out.

const STONE = 0x8c8c8c;
const PALE = 0xa0a0a0;
const WHITE = 0xbcbcbc;
const PANEL = 0x565656;
const JOINT = 0x686868;
const DARK = 0x424242;

/** The canopy, the ledge over it, and the frieze and cornice at the top. */
const CANOPY = 4;
const LEDGE = 5.25;
const FRIEZE = 13.08;
const CORNICE = 14.5;

const FIRST: Span = [6, 9];
const SECOND: Span = [10.8, 13];

interface Front {
  wall: Elevation;
  mitre: Mitre;
  span: Span;
  /** The middles of its windows. */
  bays: number[];
  /** The piers' middles, and which of them have carved garlands. */
  piers: number[];
  carved: number[];
  gables: number[];
}

/** The level cornice, with dentils under it. */
function cornice(wall: Elevation, span: Span, mitre: Mitre) {
  const { b } = wall;

  b.use(PALE);
  ledge(
    wall,
    span,
    [
      [0.24, 13.5],
      [0.36, 13.62],
      [0.36, 13.9],
      [0.72, 13.96],
      [0.74, 14.16],
      [0.92, 14.34],
      [0.92, 14.44],
      [-0.1, CORNICE + 0.06],
    ],
    mitre
  );
  b.use(WHITE);
  wall.row([span[0] + 0.1, span[1] - 0.1], [13.68, 13.86], 0.44, 0.36, 0.2);
}

/** A gable over a window at the corner, open below, with a shield in it. */
function gable(wall: Elevation, u: number) {
  const { b } = wall;
  const [half, foot, peak] = [2.55, 14.02, 15.75];

  b.use(STONE);
  wall.shape(
    [
      [u - half, 13.5],
      [u + half, 13.5],
      [u + half, foot],
      [u, peak],
      [u - half, foot],
    ],
    0.22,
    -1.7
  );
  b.use(PALE);
  wall.band(
    [
      [u - half - 0.35, foot - 0.06],
      [u, peak + 0.12],
      [u + half + 0.35, foot - 0.06],
    ],
    0.46,
    0.95,
    -1.8
  );
  wall.band(
    [
      [u - half + 0.1, foot - 0.12],
      [u, peak - 0.1],
      [u + half - 0.1, foot - 0.12],
    ],
    0.2,
    0.55,
    0.2
  );

  // The shield hangs down over the head of the window, in leaves.
  b.use(WHITE);
  wall.shape(
    [
      [u - 0.12, 12.72],
      [u + 0.12, 12.72],
      [u + 0.4, 13.2],
      [u + 0.44, 14.1],
      [u + 0.24, 14.3],
      [u - 0.24, 14.3],
      [u - 0.44, 14.1],
      [u - 0.4, 13.2],
    ],
    0.6,
    0.2
  );

  for (const side of [-1, 1])
    for (const [across, y, r] of [
      [0.62, 14.12, 0.24],
      [0.86, 13.76, 0.19],
      [0.98, 13.42, 0.13],
      [0.3, 14.48, 0.2],
    ])
      wall.disc(u + side * across, y, r, 0.44, { sides: 5, back: 0.2 });
}

/** A dark panel on a pier with a garland down it. */
function garland(wall: Elevation, u: number) {
  const { b } = wall;

  b.use(PANEL);
  wall.block(around(u, 0.34), [9.95, FRIEZE], 0.36, 0.28);
  b.use(DARK);
  patch(wall, around(u, 0.25), [10.08, 12.95], 0.365);
  b.use(WHITE);

  for (const [y, r, off] of [
    [12.62, 0.17, 0],
    [12.34, 0.2, -0.04],
    [12.04, 0.17, 0.05],
    [11.74, 0.19, -0.03],
    [11.46, 0.14, 0.03],
    [11.22, 0.1, 0],
  ])
    wall.disc(u + off, y, r, 0.44, { sides: 5, back: 0.36 });
}

/** Two bars and their rungs, from the canopy up to the foot of a pier. */
function stay(wall: Elevation, u: number) {
  const { b } = wall;

  const [low, high] = [
    [2.75, CANOPY + 0.03],
    [0.3, LEDGE + 0.42],
  ];

  b.use(WHITE);

  for (const side of [-0.24, 0.24]) {
    const [l, r] = around(u + side, 0.045);

    for (const [p, q, facing] of [
      [l, l, -1],
      [r, r, 1],
      [l, r, 0],
    ])
      wall.face(
        facing
          ? [
              [p, low[1], low[0]],
              [q, high[1], high[0]],
              [q, high[1] - 0.12, high[0]],
              [p, low[1] - 0.12, low[0]],
            ]
          : [
              [p, low[1], low[0]],
              [q, low[1], low[0]],
              [q, high[1], high[0]],
              [p, high[1], high[0]],
            ],
        [facing, facing ? 0 : 1, 0]
      );
  }

  for (let k = 1; k < 5; k++) {
    const v = low[0] + ((high[0] - low[0]) * k) / 5;
    const y = low[1] + ((high[1] - low[1]) * k) / 5 - 0.01;

    wall.face(
      [
        [u - 0.2, y, v],
        [u + 0.2, y, v],
        [u + 0.2, y + 0.03, v - 0.07],
        [u - 0.2, y + 0.03, v - 0.07],
      ],
      [0, 1, 0]
    );
  }
}

/** The dark ledges and panels over and under a bay's windows. */
function panels(wall: Elevation, [l, r]: Span) {
  const { b } = wall;

  b.use(PANEL);
  patch(wall, [l, r], [FIRST[1] + 0.1, SECOND[0]], 0.05);
  wall.moulding(
    [l, r],
    [
      [0.05, 9.12],
      [0.2, 9.2],
      [0.2, 9.4],
      [0.05, 9.46],
    ]
  );
  wall.moulding(
    [l, r],
    [
      [0.05, 10.42],
      [0.22, 10.52],
      [0.22, 10.72],
      [0.04, 10.79],
    ]
  );
  wall.moulding(
    [l, r],
    [
      [0.03, 5.72],
      [0.16, 5.78],
      [0.16, 5.94],
      [0.03, 5.99],
    ]
  );
}

/** One of the old fronts, above the canopy. */
function front({ wall, mitre, span, bays, piers, carved, gables }: Front) {
  const { b } = wall;
  const [left, right] = mitre;

  // A dark strip over the canopy, and the pale ledge the piers stand on.
  b.use(DARK);
  patch(wall, span, [CANOPY, LEDGE], 0.03);
  b.use(PALE);
  ledge(
    wall,
    span,
    [
      [0.02, LEDGE - 0.12],
      [0.38, LEDGE],
      [0.38, LEDGE + 0.14],
      [0.3, LEDGE + 0.2],
      [0.3, LEDGE + 0.42],
      [0.02, LEDGE + 0.47],
    ],
    mitre
  );

  for (const u of piers) {
    const wide = around(u, 0.44);

    b.use(STONE);
    wall.block(wide, [LEDGE + 0.42, FRIEZE], 0.28, -0.3, "upright");
    b.use(JOINT);
    courses(wall, wide, [LEDGE + 0.42, FRIEZE], 0.286, [], 0.52);
    b.use(PANEL);
    wall.block(around(u, 0.48), [FRIEZE - 0.1, 13.52], 0.34, 0, "all");
    b.use(PALE);
    wall.block(around(u, 0.52), [LEDGE - 0.02, LEDGE + 0.5], 0.44, 0, "all");
    stay(wall, u);
  }

  for (const u of carved) garland(wall, u);

  const edges = [span[0] - 0.44, ...piers, span[1] + 0.44];

  for (const u of bays) {
    const before = Math.max(...edges.filter((edge) => edge < u));
    const after = Math.min(...edges.filter((edge) => edge > u));

    panels(wall, [before + 0.44, after - 0.44]);
  }

  b.use(PANEL);
  ledge(
    wall,
    span,
    [
      [0.02, FRIEZE],
      [0.24, FRIEZE + 0.05],
      [0.24, 13.5],
    ],
    mitre
  );

  // The cornice stops short under each gable.
  let from = span[0];

  for (const u of gables) {
    cornice(wall, [from, u - 1.4], [from === span[0] ? left : 0, 0]);
    from = u + 1.4;
  }

  cornice(wall, [from, span[1]], [from === span[0] ? left : 0, right]);

  for (const u of gables) gable(wall, u);

  // A lip along the top of the parapet.
  b.use(PALE);
  ledge(
    wall,
    span,
    [
      [0.01, 15.26],
      [0.12, 15.3],
      [0.12, 15.52],
      [-0.3, 15.54],
    ],
    mitre
  );
}

/** Shop windows between dark piers, under the canopy. */
function shops(wall: Elevation, glass: PaneBuilder, edges: number[]) {
  const { b } = wall;

  for (let i = 1; i < edges.length; i++) {
    const [l, r] = [edges[i - 1] + 0.42, edges[i] - 0.42];

    wall.glaze(
      glass,
      { u: [l, r], y: [0.62, 2.95] },
      {
        v: 0.1,
        across: Math.max(1, Math.round((r - l) / 1.5)),
        lit: 0.85,
        glow: 0x90,
      }
    );
    b.use(PANEL);
    wall.surround({ u: [l, r], y: [0.62, 2.95] }, 0.07, 0.13);
  }

  b.use(DARK);

  for (const u of edges)
    wall.block(around(u, 0.35), [-0.3, 3.32], 0.16, 0, "upright");

  const whole: Span = [edges[0], edges[edges.length - 1]];

  wall.block(whole, [-0.3, 0.55], 0.12, 0, "upright");
  patch(wall, whole, [3.02, 3.32], 0.08);
}

/** The newer stone front: a five-sided window, and joints that fan round it. */
function stoneFront(
  wall: Elevation,
  [l, r]: Span,
  { u, half, y: [foot, shoulder, peak] }: Hole
) {
  const { b } = wall;
  const out = 0.12;

  // The wall round the hole: under it, beside it and over it.
  b.use(PALE);
  patch(wall, [l, r], [LEDGE - 1.2, foot], out);
  patch(wall, [l, u - half], [foot, shoulder], out);
  patch(wall, [u + half, r], [foot, shoulder], out);

  for (const [side, end] of [
    [-1, l],
    [1, r],
  ]) {
    wall.face(
      [
        [end, shoulder, out],
        [u + side * half, shoulder, out],
        [u, peak, out],
        [u, 15.4, out],
        [end, 15.4, out],
      ],
      [0, 0, 1]
    );
    wall.face(
      [
        [end, 2.9, 0],
        [end, 2.9, out],
        [end, 15.4, out],
        [end, 15.4, 0],
      ],
      [side, 0, 0]
    );
  }

  // Joints straight out from the window's edge.
  b.use(JOINT);

  for (const side of [-1, 1]) {
    const end = side < 0 ? l : r;

    for (let y = foot + 0.6; y < shoulder; y += 0.95)
      patch(
        wall,
        side < 0 ? [end, u - half] : [u + half, end],
        [y, y + 0.05],
        out + 0.005
      );

    for (const t of [0, 0.25, 0.5, 0.75]) {
      const [p, q] = [
        u + side * half * (1 - t),
        shoulder + (peak - shoulder) * t,
      ];

      const far = Math.min(15.4 - q, 2.2);
      const lean = Math.min(far * (0.9 - t * 0.7), Math.abs(end - p));

      wall.face(
        [
          [p - 0.03, q, out + 0.005],
          [p + 0.03, q, out + 0.005],
          [p + side * lean + 0.03, q + far, out + 0.005],
          [p + side * lean - 0.03, q + far, out + 0.005],
        ],
        [0, 0, 1]
      );
    }
  }

  for (let y = LEDGE; y < foot - 0.3; y += 0.95)
    patch(wall, [l, r], [y, y + 0.05], out + 0.005);

  // Dark glass, with thin bars: there's no room behind it.
  b.use(0x3a3a3a, 0x202020);
  wall.face(
    [
      [u - half, foot, 0.03],
      [u + half, foot, 0.03],
      [u + half, shoulder, 0.03],
      [u, peak, 0.03],
      [u - half, shoulder, 0.03],
    ],
    [0, 0, 1]
  );
  b.use(PANEL);

  for (const t of [-0.67, -0.33, 0, 0.33, 0.67])
    patch(
      wall,
      around(u + half * t, 0.03),
      [foot, peak - (peak - shoulder) * Math.abs(t)],
      0.05
    );

  // The band across it.
  b.use(PALE);
  wall.block([u - half, u + half], [shoulder - 0.75, shoulder - 0.6], 0.14);
}

interface Hole {
  u: number;
  half: number;
  y: readonly [foot: number, shoulder: number, peak: number];
}

/** A glass roof with two slopes out over the pavement, on pale ribs. */
function porch(
  wall: Elevation,
  glass: PaneBuilder,
  { u, half, y: [eave, peak], out }: Porch
) {
  const { b } = wall;

  for (const side of [-1, 1]) {
    const edge = u + side * half;

    for (const [grey, glow, up] of [
      [0x5c, 0x10, 1],
      [0x50, 0x30, -1],
    ]) {
      b.use(grey * 0x010101, glow * 0x010101);
      wall.face(
        [
          [edge, eave, 0],
          [u, peak, 0],
          [u, peak, out],
          [edge, eave, out],
        ],
        [side * 0.5 * up, up, 0]
      );
    }

    b.use(WHITE);

    // Ribs up the slope, one every metre or so.
    const n = Math.round(out / 0.85);

    for (let i = 0; i <= n; i++) {
      const v = 0.05 + ((out - 0.05) * i) / n;
      const thick = i === n ? 0.16 : 0.07;

      wall.shape(
        [
          [edge, eave - thick],
          [edge, eave + 0.06],
          [u, peak + 0.06],
          [u, peak - thick],
        ],
        v + 0.04,
        v - 0.04
      );
    }

    wall.block(around(edge, 0.07), [eave - 0.12, eave + 0.08], out + 0.05, 0);

    // The stone either side of the way in.
    b.use(PALE);
    wall.block(
      side < 0 ? [edge, edge + 1.5] : [edge - 1.5, edge],
      [-0.4, eave - 0.2],
      0.6
    );
    b.use(JOINT);
    courses(
      wall,
      side < 0 ? [edge, edge + 1.5] : [edge - 1.5, edge],
      [-0.1, eave - 0.2],
      0.606,
      [],
      0.6
    );
  }

  const door: Span = [u - half + 1.6, u + half - 1.6];

  wall.glaze(
    glass,
    { u: door, y: [0.1, eave - 0.5] },
    { v: 0.2, across: 4, lit: 1, glow: 0x80 }
  );
  b.use(DARK);
  wall.surround({ u: door, y: [0.1, eave - 0.5] }, 0.12, 0.26);
}

interface Porch {
  u: number;
  half: number;
  y: Span;
  out: number;
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const johnston = new Elevation(b, [27.16, -13.63], [-2.82, -26.75]);
  const corner = new Elevation(b, [-2.82, -26.75], [-5.44, -26.59]);
  const lambton = new Elevation(b, [-5.44, -26.59], [-23.73, 18.71]);
  const brandon = new Elevation(b, [-23.65, 18.79], [-3.35, 28.32]);
  const further = new Elevation(b, [-3.35, 28.32], [19.8, 38.55]);

  const [slight, half, square] = [0.241, 0.631, 0.946];

  const bays = [
    2.58, 6.52, 10.68, 13.72, 16.92, 19.32, 22.12, 25.52, 30.42, 34.52, 38.32,
    42.22, 46.22,
  ];

  const quay = [
    0.6, 4.55, 8.6, 12.2, 15.3, 18.12, 20.72, 23.8, 27.95, 32.5, 36.42, 40.3,
    44.3, 48.2,
  ];

  front({
    wall: lambton,
    mitre: [half, square],
    span: [0, lambton.length],
    bays,
    piers: quay,
    carved: [0.6, 4.55, 44.3, 48.2],
    gables: [2.6, 46.24],
  });
  front({
    wall: johnston,
    mitre: [0, slight],
    span: [14, johnston.length],
    bays: [16.9, 21.8, 26.6, 30.7],
    piers: [14.5, 19.35, 24.2, 28.95, 32.3],
    carved: [28.95, 32.3],
    gables: [30.7],
  });
  front({
    wall: brandon,
    mitre: [square, 0],
    span: [0, 4.7],
    bays: [2.2],
    piers: [0.55, 4.05],
    carved: [0.55, 4.05],
    gables: [2.3],
  });

  // The last pier on the quay goes right round the corner into Brandon Street.
  const turn: Span = [48.6, lambton.length + 0.28];

  b.use(STONE);
  lambton.block(turn, [LEDGE + 0.42, FRIEZE], 0.28, -0.3, "upright");
  brandon.block([-0.05, 0.15], [LEDGE + 0.42, FRIEZE], 0.28, 0, "upright");
  b.use(JOINT);
  courses(lambton, turn, [LEDGE + 0.42, FRIEZE], 0.286, [], 0.52);
  courses(brandon, [-0.28, 0.15], [LEDGE + 0.42, FRIEZE], 0.286, [], 0.52);

  // The cut-off corner has a window on each floor, which the city has none of.
  front({
    wall: corner,
    mitre: [slight, half],
    span: [0, corner.length],
    bays: [corner.length / 2],
    piers: [],
    carved: [],
    gables: [],
  });

  for (const [l, r] of [
    [0, 0.5],
    [corner.length - 0.5, corner.length],
  ] satisfies Span[]) {
    b.use(STONE);
    corner.block([l, r], [LEDGE + 0.42, FRIEZE], 0.1, 0, "upright");
    b.use(JOINT);
    courses(corner, [l, r], [LEDGE + 0.42, FRIEZE], 0.106, [], 0.52);
  }

  for (const y of [FIRST, SECOND]) {
    const hole = { u: around(corner.length / 2, 0.7), y };

    corner.glaze(glass, hole, { v: 0.08, rise: 0.75, lit: 0.5 });
    b.use(WHITE);
    corner.surround(hole, 0.08, 0.1);
  }

  shops(lambton, glass, [0.4, ...quay.slice(1, -1), 48.4]);
  shops(johnston, glass, [10, 14.5, 19.35, 24.2, 28.95, 32.3]);
  shops(brandon, glass, [0.5, 4.4, 8.6, 12.8]);
  shops(corner, glass, [0, corner.length]);

  // The council's block has the canopy: this is the dark edge of it.
  const rim: [Span, turn: number][] = [
    [[41.86, -10.86], 0],
    [[-3.83, -31.66], 0.39],
    [[-8.52, -30.1], 0.46],
    [[-27.72, 17.92], 0.41],
    [[-26.2, 21.48], 0.4],
    [[-13.05, 27.18], 0],
  ];

  for (let i = 1; i < rim.length; i++) {
    const [[start, before], [end, after]] = [rim[i - 1], rim[i]];
    const mitre: Mitre = [before, after];
    const edge = new Elevation(b, start, end);
    const whole: Span = [0, edge.length];

    b.use(DARK);
    ledge(
      edge,
      whole,
      [
        [0.02, 3.24],
        [0.09, 3.24],
        [0.09, 3.92],
      ],
      mitre
    );
    b.use(PALE);
    ledge(
      edge,
      whole,
      [
        [0.09, 3.9],
        [0.15, 3.92],
        [0.15, 4.05],
        [-0.1, 4.06],
      ],
      mitre
    );
  }

  // The newer fronts: stone with a five-sided window over a glass porch.
  stoneFront(brandon, [12.2, 22.15], {
    u: 17.05,
    half: 3.8,
    y: [9.1, 12.1, 14.45],
  });
  porch(brandon, glass, { u: 17.35, half: 4.2, y: [4.7, 7.1], out: 3.3 });
  stoneFront(johnston, [1.6, 9.2], {
    u: 4.9,
    half: 2.9,
    y: [8.2, 9.8, 11.5],
  });
  porch(johnston, glass, { u: 4.9, half: 3.2, y: [4.2, 6.1], out: 3.4 });
  porch(further, glass, { u: 11.2, half: 3.4, y: [4.9, 7.1], out: 3.3 });

  // Pale beams across the dark glass between them.
  b.use(PALE);

  for (const [wall, l, r, y] of [
    [brandon, 4.75, 12.2, [10.4, 12.9]],
    [brandon, 4.75, 12.2, [14.4, 15.45]],
    [johnston, 9.2, 13.6, [10.3, 11.6]],
    [johnston, 9.2, 13.6, [13.9, 15.45]],
  ] satisfies [Elevation, number, number, Span][])
    wall.block([l, r], y, 0.2);

  brandon.block(around(7.4, 0.2), [CANOPY, 14.4], 0.22, 0, "upright");

  return { solid: b.build(), glass: glass.build() };
}

export const kirkcaldieAndStains: Civic = {
  id: "kirkcaldieAndStains",
  name: "Kirkcaldie & Stains Building",
  osm: 918604121,
  site: [1748731.3, 5428319.8, 1.7],
  create: build,
};
