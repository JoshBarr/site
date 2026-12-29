import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { pilaster } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { sign, widthOf } from "./letters";
import type { Place } from "./plan";
import { panelled, roof, sash } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { round } from "./stMarysKarori";
import { downpipe, gutter } from "./suburbParts";
import type { Civic } from "./types";

// The old Northland fire station of 1929, flats since: red brick with white
// quoins and round-headed windows, a stepped parapet with its name over the
// engine doors, and a long wing down the hill behind with two stacks of arched
// balconies.
//
// All of it is modelled, with the raised car park beside it. The front, the
// corner by the porch and the drive's side are off Lisa Maule's photos on
// Wikimedia Commons (2021) and one from Flickr there (2006). The wing's sides
// and all the roofs are off the council's survey of 2022.
//
// Guessed: the doors along the gallery over the car park, which is in shade in
// every picture, and what's under the stairs.

const BRICK = 0x6e6e6e;
const RING = 0x7a7a7a;
const WHITE = 0xc8c8c8;
const SHADE = 0xb8b8b8;
const DOOR = 0x9a9a9a;
const PANEL = 0x8a8a8a;
const DARK = 0x3c3c3c;
const DECK = 0x808080;

const SHEET = { paint: 0x5e5e5e, line: 0x525252, ribs: 0.95, thick: 0.1 };

/** Its floor, the tops of its white foot and its bricks, and its eaves. */
const LOW = -7.9;
const FOOT = 2.02;
const HEAD = 7.2;
const EAVE = 7.6;

const FRAME = { trim: WHITE, across: 3, up: 4, wide: 0.07 };

/** An upstairs sash window under a flat head of bricks on end. */
function upper(e: Elevation, glass: PaneBuilder, u: number, look = FRAME) {
  const wide = 0.94;
  const hole: Opening = { u: [u - wide / 2, u + wide / 2], y: [5.5, 6.98] };
  e.b.use(RING);
  strip(e, [hole.u[0] - 0.08, hole.u[1] + 0.08], [6.98, HEAD], 0.012);
  sash(e, glass, hole, look);
}

/** Bricks on end round an arch: flat, as they're level with the rest. */
function ring(e: Elevation, line: readonly Span[], wide: number, v: number) {
  const [l, r] = [line[0], line[line.length - 1]];
  const middle: Span = [(l[0] + r[0]) / 2, l[1]];

  const over = line.map(([u, y]): Span => {
    const reach = Math.hypot(u - middle[0], y - middle[1]);
    const k = (reach + wide) / reach;

    return [middle[0] + (u - middle[0]) * k, middle[1] + (y - middle[1]) * k];
  });

  for (let i = 1; i < line.length; i++)
    e.face(
      [line[i - 1], line[i], over[i], over[i - 1]].map(([u, y]) => [u, y, v]),
      [0, 0, 1]
    );
}

/** One downstairs, with a blank white half round over it and a keystone. */
function lower(e: Elevation, glass: PaneBuilder, u: number, look = FRAME) {
  const wide = 0.94;
  const { b } = e;
  const [l, r] = [u - wide / 2, u + wide / 2];
  sash(e, glass, { u: [l, r], y: [2.24, 3.86] }, look);
  const arch = round(u, wide + 0.06, [3.9, 4.4]);
  const line = head(arch);
  b.use(WHITE);
  e.face(
    line.map(([x, y]) => [x, y, 0.05]),
    [0, 0, 1]
  );
  b.use(RING);
  ring(e, line, 0.24, 0.015);
  b.use(WHITE);
  e.block([l - 0.24, r + 0.24], [3.84, 3.95], 0.1);
  e.shape(
    [
      [u - 0.07, 4.38],
      [u + 0.07, 4.38],
      [u + 0.11, 4.7],
      [u - 0.11, 4.7],
    ],
    0.08
  );
}

/** White blocks up a corner, every other one longer: `way` is into the wall. */
function quoins(e: Elevation, u: number, way: 1 | -1, [low, high]: Span) {
  const n = Math.round((high - low) / 0.62);
  const every = (high - low) / n;

  const span = (long: number): Span =>
    way > 0 ? [u, u + long] : [u - long, u];

  e.b.use(WHITE);
  e.block(span(0.4), [low, high], 0.04, 0, "upright");

  for (let i = 0; i < n; i++)
    e.block(
      way > 0 ? [u + 0.4, u + 0.62] : [u - 0.62, u - 0.4],
      [low + every * i, low + every * (i + 0.5)],
      0.04,
      0,
      "upright"
    );
}

interface Side {
  upper?: readonly number[];
  lower?: readonly number[];
  /** Which ends have quoins: its left as it's seen, and its right. */
  corners?: readonly [boolean, boolean];
  /** Holes in its bricks, for what's behind them. */
  holes?: Opening[];
  /** Where its white foot stops, for the engine doors. */
  gap?: Span;
  look?: typeof FRAME;
}

/** A side: a white foot, bricks, a white band under the eaves, and windows. */
function side(
  e: Elevation,
  glass: PaneBuilder,
  {
    upper: high = [],
    lower: low = [],
    corners = [false, false],
    holes = [],
    gap = [e.length, e.length],
    look = FRAME,
  }: Side
) {
  const { b, length } = e;
  b.use(BRICK);
  e.skin([0, length], [FOOT, HEAD], 0, holes, -1);
  b.use(WHITE);

  for (const [l, r] of [
    [0, gap[0]],
    [gap[1], length],
  ]) {
    if (r - l < 0.01) continue;
    strip(e, [l, r], [LOW, FOOT], 0.03);
    e.face(
      [
        [l, FOOT, 0.03],
        [r, FOOT, 0.03],
        [r, FOOT, 0],
        [l, FOOT, 0],
      ],
      [0, 1, 0]
    );
  }

  strip(e, [0, length], [HEAD, EAVE], 0.03);

  for (const u of high) upper(e, glass, u, look);

  for (const u of low) lower(e, glass, u, look);

  corners.forEach((is, i) => {
    if (is) quoins(e, i ? length : 0, i ? -1 : 1, [FOOT, HEAD]);
  });
}

/** The eaves along a wall: a white board and soffit, and a dark gutter. */
function eaves(e: Elevation, [l, r]: Span, out: number, y = EAVE) {
  e.b.use(WHITE);
  e.block([l, r], [y - 0.24, y - 0.04], out, 0);
  e.b.use(DARK);
  gutter(e, [l, r], y + 0.04, out + 0.1, { high: 0.13, deep: 0.1 });
}

/** The front: pilasters, the engine doors, and the parapet with its name. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const [left, right]: [Place, Place] = [
    [3, -11],
    [-13.4, -11.9],
  ];

  const e = new Elevation(b, left, right);
  const c = e.length / 2;
  const door: Span = [c - 1.5, c + 1.5];
  side(e, glass, {
    upper: [c - 6.1, c - 3.55, c + 3.55, c + 6.1],
    lower: [c - 6.1, c - 3.55, c + 3.55, c + 6.1],
    corners: [true, true],
    holes: [{ u: door, y: [0.86, 4.1] }],
    gap: door,
  });

  // The triple window over the doors, with small pilasters between its lights.
  b.use(RING);
  strip(e, [c - 1.6, c + 1.6], [6.98, HEAD], 0.012);

  for (const [u, wide] of [
    [-1.2, 0.62],
    [0, 0.92],
    [1.2, 0.62],
  ])
    sash(
      e,
      glass,
      { u: [c + u - wide / 2, c + u + wide / 2], y: [5.56, 6.96] },
      { ...FRAME, across: wide > 0.8 ? 3 : 2 }
    );

  for (const u of [-0.67, 0.67])
    pilaster(e, c + u, 0.16, [5.56, 7.02], 0.13, { tone: WHITE });
  b.use(WHITE);
  e.block([c - 1.72, c + 1.72], [5.42, 5.56], 0.2);

  // The foot stands forward under each pair of pilasters.
  for (const way of [-1, 1]) {
    const span: Span = way < 0 ? [c - 5.4, c - 1.72] : [c + 1.72, c + 5.4];
    b.use(WHITE);
    e.block(span, [LOW, FOOT + 0.02], 0.24);

    for (const u of [2.36, 4.82])
      pilaster(e, c + way * u, 0.26, [FOOT, 6.88], 0.16, {
        tone: WHITE,
        grooves: 5,
        order: "leaves",
      });

    for (const u of [2.36, 4.82])
      e.block([c + way * u - 0.3, c + way * u + 0.3], [6.88, 7.3], 0.2);

    // Vents in the foot.
    b.use(0x707070);

    for (const u of [3.4, 6.3])
      strip(
        e,
        [c + way * u - 0.12, c + way * u + 0.12],
        [0.62, 0.7],
        u < 5 ? 0.25 : 0.035
      );
  }

  engines(e, glass, door);
  parapet(e, c);
  sign(
    b,
    "FIRE STATION",
    e.at([c - (widthOf("FIRE STATION", "slab") * 0.48) / 2, 8.5, 0.24]),
    unitOf(left, right),
    { size: 0.48, depth: 0.07, weight: 0.16, font: "slab" }
  );
}

const unitOf = (p: Place, q: Place): Place => {
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

  return [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
};

/** Four folding leaves, glazed at the top, in a wide white surround. */
function engines(e: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = e;
  const c = (l + r) / 2;
  const [foot, top, back] = [0.86, 4.1, -0.24];
  const step = (r - l) / 4;

  b.use(WHITE);

  for (const [u, facing] of [
    [l, 1],
    [r, -1],
  ])
    e.face(
      [
        [u, foot, back],
        [u, foot, 0.24],
        [u, top, 0.24],
        [u, top, back],
      ],
      [facing, 0, 0]
    );
  e.block([l, r], [LOW, foot], 0.12, back);
  b.use(DOOR);
  strip(e, [l, r], [foot, top], back);

  for (let i = 0; i < 4; i++) {
    const [p, q] = [l + step * i + 0.1, l + step * (i + 1) - 0.1];

    for (const y of [
      [3.36, 3.92],
      [2.4, 3.22],
    ] satisfies Span[])
      sash(
        e,
        glass,
        { u: [p, q], y },
        {
          trim: DOOR,
          bars: SHADE,
          across: 3,
          up: 3,
          wide: 0.02,
          v: back - 0.02,
          glow: 0x7c,
        }
      );

    // Bars crossed over the top light.
    b.use(SHADE);

    for (const way of [-1, 1]) {
      const [m, half] = [(p + q) / 2, (q - p) / 2];
      e.face(
        [
          [m - way * half, 3.36, back + 0.05],
          [m - way * half + 0.03, 3.36, back + 0.05],
          [m + way * half, 3.92, back + 0.05],
          [m + way * half - 0.03, 3.92, back + 0.05],
        ],
        [0, 0, 1]
      );
    }

    b.use(PANEL);
    strip(e, [p, q], [1.1, 2.16], back + 0.02);
    b.use(DOOR);
    strip(e, [p + 0.07, q - 0.07], [1.18, 2.08], back + 0.03);

    if (i) {
      b.use(0x6c6c6c);
      strip(
        e,
        [l + step * i - 0.012, l + step * i + 0.012],
        [foot, top],
        back + 0.035
      );
    }
  }

  // The surround steps up in the middle to a small cornice.
  b.use(WHITE);

  for (const [from, to] of [
    [l - 0.52, l],
    [r, r + 0.52],
  ])
    e.block([from, to], [FOOT, top], 0.24, 0, "upright");
  e.block([l - 0.52, r + 0.52], [top, 4.62], 0.24);
  e.block([l - 0.62, r + 0.62], [4.62, 4.74], 0.34);
  e.block([c - 0.86, c + 0.86], [4.74, 5.02], 0.26);
  e.moulding(
    [c - 1, c + 1],
    [
      [0.26, 5.02],
      [0.46, 5.16],
      [0.46, 5.26],
      [0, 5.26],
    ]
  );
  b.use(SHADE);
  e.block([l - 0.14, l - 0.04], [foot, top + 0.14], 0.28, 0.2);
  e.block([r + 0.04, r + 0.14], [foot, top + 0.14], 0.28, 0.2);
  e.block([l - 0.14, r + 0.14], [top + 0.04, top + 0.14], 0.28, 0.2);

  // A lamp over the doors, and the ramp down from them.
  b.use(0x808080, 0xffffff);
  e.block([c - 0.09, c + 0.09], [4.76, 4.86], 0.44, 0.24);
  b.use(DECK);
  e.moulding(
    [l - 0.1, r + 0.1],
    [
      [1.7, -0.6],
      [1.7, 0.06],
      [0.12, 0.5],
    ]
  );
}

/** The parapet, in three steps with copings, over a deep cornice. */
function parapet(e: Elevation, c: number) {
  const { b } = e;
  b.use(WHITE);
  e.block([c - 5.4, c + 5.4], [7.28, 7.66], 0.3);
  e.moulding(
    [c - 5.62, c + 5.62],
    [
      [0.3, 7.66],
      [0.42, 7.74],
      [0.66, 7.9],
      [0.66, 8.02],
      [0.1, 8.1],
    ]
  );

  for (const [half, low, high, out] of [
    [5.36, 8.02, 8.36, 0.08],
    [4.8, 8.02, 8.66, 0.16],
    [2.62, 8.3, 9.34, 0.2],
    [0.76, 9.4, 9.76, 0.14],
  ]) {
    b.use(WHITE);
    e.block([c - half, c + half], [low, high], out, -0.5);
    e.face(
      [
        [c - half, low - 0.4, -0.5],
        [c + half, low - 0.4, -0.5],
        [c + half, high, -0.5],
        [c - half, high, -0.5],
      ],
      [0, 0, -1]
    );
    b.use(SHADE);
    e.block(
      [c - half - 0.07, c + half + 0.07],
      [high, high + 0.1],
      out + 0.08,
      -0.56
    );
  }

  // The panel its name is on.
  b.use(SHADE);

  for (const [u, y] of [
    [
      [c - 2.16, c + 2.16],
      [8.32, 8.37],
    ],
    [
      [c - 2.16, c + 2.16],
      [9.12, 9.17],
    ],
    [
      [c - 2.16, c - 2.11],
      [8.37, 9.12],
    ],
    [
      [c + 2.11, c + 2.16],
      [8.37, 9.12],
    ],
  ] satisfies [Span, Span][])
    e.block(u, y, 0.24, 0.2);
}

/** Three arches in a bay, two floors of them, with a dark balcony in each. */
function bay(b: ModelBuilder, glass: PaneBuilder, [south, north]: Span) {
  const [x, back] = [7.95, 7.2];
  const e = new Elevation(b, [x, south], [x, north]);
  const c = e.length / 2;

  const arches = (sill: number, spring: number) =>
    [
      [-1.3, 0.62],
      [0, 0.96],
      [1.3, 0.62],
    ].map(([u, wide]) => round(c + u, wide, [sill, spring + wide / 2]));

  const holes = [...arches(6.02, 6.66), ...arches(2.5, 3.86)];
  side(e, glass, { corners: [true, true], holes });

  // What's in them: the wall behind, with a glazed door in the middle.
  b.use(0x4c4c4c);
  strip(e, [c - 2, c + 2], [FOOT, HEAD], -0.98);

  for (const y of [
    [5.3, 7],
    [2.1, 4.1],
  ] satisfies Span[])
    sash(
      e,
      glass,
      { u: [c - 0.42, c + 0.42], y },
      {
        trim: 0xa0a0a0,
        across: 2,
        up: 4,
        v: -0.97,
      }
    );

  for (const [i, hole] of holes.entries()) {
    const [l, r] = hole.u;
    const spring = hole.y[1] - (hole.rise ?? 0);
    const mid = i % 3 === 1;
    b.use(mid && i > 2 ? WHITE : RING);
    ring(e, head(hole), 0.17, 0.02);
    b.use(WHITE);

    // Bands of white at the springing, from one arch to the next.
    for (const [from, to] of [
      [l - 0.34, l],
      [r, r + 0.34],
    ])
      e.block([from, to], [spring - 0.05, spring + 0.06], 0.06);

    if (mid) {
      const top = hole.y[1];
      e.block(
        [(l + r) / 2 - 0.09, (l + r) / 2 + 0.09],
        [top - 0.02, top + 0.24],
        0.09
      );
    }
  }

  b.use(WHITE);
  e.block([c - 1.9, c + 1.9], [5.5, 5.66], 0.12);
  e.block([c - 1.75, c + 1.75], [5.96, 6.03], 0.06);
  e.block([c - 1.75, c + 1.75], [2.42, 2.5], 0.06);
  eaves(e, [-0.35, e.length + 0.35], 0.4);

  for (const [p, q] of [
    [
      [back, south],
      [x, south],
    ],
    [
      [x, north],
      [back, north],
    ],
  ] satisfies [Place, Place][]) {
    const cheek = new Elevation(b, p, q);
    side(cheek, glass, {});
    eaves(cheek, [0, cheek.length], 0.35);
  }

  // Its own hip, back into the wing's roof.
  const m = (south + north) / 2;

  const [near, far, ridge]: [Vec, Vec, Vec] = [
    [8.35, EAVE + 0.08, south + 0.35],
    [8.35, EAVE + 0.08, north - 0.35],
    [5.25, 8.92, m],
  ];

  const inner: Vec = [4.05, 8.92, m];
  roof(b, [near, far, ridge], SHEET);
  roof(b, [near, ridge, inner, [6.9, EAVE + 0.08, south + 0.35]], SHEET);
  roof(b, [far, ridge, inner, [6.9, EAVE + 0.08, north - 0.35]], SHEET);
}

/** The other sides of the front block, and its porch by the garden. */
function block(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, [-13.4, -11.9], [-13.6, 0.3]);
  const four = [1.62, 4.45, 7.25, 10.05];
  side(west, glass, { upper: four, lower: four, corners: [true, true] });
  b.use(DARK);
  downpipe(west, 0.2, [0.2, 7.4], 0.04);
  eaves(west, [-0.4, west.length + 0.5], 0.5);

  const south = new Elevation(b, [-13.6, 0.3], [-3.45, 0.86]);
  side(south, glass, { upper: [4.8], corners: [true, false] });
  eaves(south, [-0.4, 6], 0.5);
  b.use(WHITE);
  downpipe(south, 2.9, [0.9, 6.2]);

  const east = new Elevation(b, [3, -5.5], [3, -11]);
  side(east, glass, { upper: [1, 2.95], corners: [false, true] });
  eaves(east, [0, 5.9], 0.42);

  const front = new Elevation(b, [3, -11], [-13.4, -11.9]);
  eaves(front, [-0.42, 2.7], 0.42);
  eaves(front, [13.7, front.length + 0.5], 0.42);

  // The porch in the corner.
  const [w, x, n, s] = [3, 4.72, -9.8, -7.1];

  for (const [p, q, corners] of [
    [
      [x, n],
      [w, n],
      [true, false],
    ],
    [
      [x, s],
      [x, n],
      [true, true],
    ],
    [
      [w, s],
      [x, s],
      [false, true],
    ],
  ] satisfies [Place, Place, [boolean, boolean]][]) {
    const e = new Elevation(b, p, q);
    b.use(BRICK);
    strip(e, [0, e.length], [0.9, 3.9], 0);
    b.use(WHITE);
    strip(e, [0, e.length], [LOW, 0.9], 0.03);
    strip(e, [0, e.length], [3.86, 4.2], 0.03);
    corners.forEach((is, i) => {
      if (is) quoins(e, i ? e.length : 0, i ? -1 : 1, [0.9, 3.86]);
    });
    eaves(e, [-0.35, e.length + 0.35], 0.35, 4.24);

    if (p[0] === x && q[0] === w)
      sash(
        e,
        glass,
        { u: [0.78, 1.32], y: [1.9, 3.2] },
        {
          ...FRAME,
          across: 2,
        }
      );

    if (p[0] === x && q[0] === x) {
      const m = e.length / 2;
      const arch = round(m, 1.1, [0.5, 3.4]);
      b.use(DARK);
      e.shape(
        [[arch.u[0], 0.5], [arch.u[1], 0.5], ...head(arch).toReversed()],
        0.01
      );
      b.use(RING);
      ring(e, head(arch), 0.24, 0.02);
      b.use(WHITE);
      e.block([m - 0.09, m + 0.09], [3.36, 3.7], 0.09);
      panelled(e, [m - 0.42, m + 0.42], [0.5, 2.6], {
        door: 0x565656,
        panel: 0x646464,
        trim: WHITE,
        wide: 0.06,
      });
    }
  }

  const [m, y, top] = [(n + s) / 2, 4.3, 4.86];

  const [near, far, e]: [Vec, Vec, Vec] = [
    [x + 0.42, y, s + 0.42],
    [x + 0.42, y, n - 0.42],
    [3.7, top, m],
  ];

  roof(b, [near, far, e], SHEET);
  roof(b, [near, e, [w, top, m], [w, y, s + 0.42]], SHEET);
  roof(b, [far, e, [w, top, m], [w, y, n - 0.42]], SHEET);
}

/** The long wing: its garden side, its end, and the gallery on the yard. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const [w, e, n, s] = [-3.45, 7.2, -5.5, 26.55];

  const north = new Elevation(b, [e, n], [3, n]);
  side(north, glass, { upper: [1.9], lower: [1.9], corners: [true, false] });
  eaves(north, [-0.4, 3.8], 0.4);
  b.use(DARK);
  downpipe(north, 0.18, [0.2, 7.4], 0.04);

  for (const [from, to, windows, corners] of [
    [s, 22.5, [1.9, 3.35], [true, false]],
    [16.4, 9, [0.6, 2.33, 5.04, 6.7], [false, false]],
    [3, n, [0.67, 2.1, 5.64], [false, true]],
  ] satisfies [number, number, number[], [boolean, boolean]][]) {
    const wall = new Elevation(b, [e, from], [e, to]);
    side(wall, glass, { upper: windows, lower: windows, corners });
    eaves(wall, [-0.1, wall.length + 0.4], 0.38);
  }

  bay(b, glass, [22.5, 16.4]);
  bay(b, glass, [9.05, 2.95]);

  // Its end has plain sashes on both floors.
  const end = new Elevation(b, [w, s], [e, s]);
  side(end, glass, { upper: [3.15, 7.6], corners: [true, true] });

  for (const u of [3.15, 7.6])
    sash(end, glass, { u: [u - 0.45, u + 0.45], y: [2.3, 3.9] }, FRAME);
  eaves(end, [-0.4, end.length + 0.4], 0.38);
  b.use(SHADE);
  downpipe(end, 6.85, [-4, 7.2]);

  // The yard's side, in from the edge of its gallery.
  const yard = new Elevation(b, [w, 0.86], [w, s]);
  const at = (z: number) => z - 0.86;
  side(yard, glass, {
    upper: [7.3, 9, 16.1, 17.6, 23.4].map(at),
    lower: [7.3, 8.9, 16.2, 17.7, 23.4].map(at),
    look: { ...FRAME, across: 2, up: 2 },
  });
  b.use(0x3e3e3e);

  for (const [from, to] of [
    [9.9, 12.4],
    [12.9, 15.3],
  ])
    strip(yard, [at(from), at(to)], [0.9, 3.5], 0.04);

  for (const [z, foot] of [
    [5.6, 0.95],
    [19.4, 0.95],
    [5.6, 4.25],
    [11.2, 4.25],
    [13.4, 4.25],
    [19.4, 4.25],
  ])
    panelled(yard, [at(z) - 0.42, at(z) + 0.42], [foot, foot + 2.05], {
      door: 0x606060,
      panel: 0x6c6c6c,
      trim: WHITE,
      wide: 0.07,
      v: 0.03,
    });
  gallery(b);
}

/** A rail with posts from one place to another, at heights that may differ. */
function railing(b: ModelBuilder, p: Vec, q: Vec, every = 1.4) {
  const length = Math.hypot(q[0] - p[0], q[2] - p[2]);
  const n = Math.max(1, Math.round(length / every));
  b.use(WHITE);
  b.sides = 4;

  const at = (t: number, up: number): Vec => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t + up,
    p[2] + (q[2] - p[2]) * t,
  ];

  for (let i = 0; i <= n; i++) b.cylinder(at(i / n, 0), at(i / n, 1.08), 0.035);

  for (const [up, thick] of [
    [1.08, 0.04],
    [0.56, 0.022],
  ])
    b.cylinder(at(0, up), at(1, up), thick);
  b.sides = 8;
}

/** A flight of steps between two places, `wide` over: a slab with treads. */
function flight(b: ModelBuilder, p: Vec, q: Vec, side2: Place) {
  const n = 10;
  const [dx, dz] = [(q[0] - p[0]) / n, (q[2] - p[2]) / n];
  const rise = (p[1] - q[1]) / n;

  for (let i = 0; i < n; i++) {
    const y = p[1] - rise * (i + 1);
    const [x, z] = [p[0] + dx * i, p[2] + dz * i];
    const [x2, z2] = [x + dx + side2[0], z + dz + side2[1]];
    b.use(i % 2 ? 0x9c9c9c : 0xa6a6a6);
    b.box(
      [Math.min(x, x2), y - 0.3, Math.min(z, z2)],
      [Math.max(x, x2), y, Math.max(z, z2)]
    );
  }
}

/** The gallery to the upstairs flats, its rails, and stairs at each end. */
function gallery(b: ModelBuilder) {
  const [x, y] = [-4.5, 4.2];
  b.use(0xa8a8a8);
  b.box([x, y - 0.2, 0.9], [-3.45, y, 21.2]);
  b.box([-7.6, y - 0.2, 0.9], [x, y, 1.75]);
  b.use(WHITE);

  for (const z of [1.7, 9.6, 12.65, 15.5, 21.1])
    b.box([x + 0.02, 0.8, z - 0.09], [x + 0.2, y - 0.2, z + 0.09]);
  b.box([x - 0.03, y - 0.3, 1.75], [x, y + 0.02, 21.2]);
  b.box([x - 0.03, y + 0.05, 5.1], [x + 0.03, y + 1.1, 6.9]);
  railing(b, [x, y, 1.75], [x, y, 21.2]);
  railing(b, [-7.6, y, 1.75], [x, y, 1.75]);

  flight(b, [x, y, 21.2], [x, 0.9, 24.6], [0.95, 0]);
  railing(b, [x, y, 21.2], [x, 1.1, 24.6], 1.2);
  flight(b, [-7.6, y, 0.72], [-11.4, 0.9, 0.62], [0, 0.98]);
  railing(b, [-7.6, y, 1.68], [-11.4, 1.1, 1.62], 1.2);
}

/** Its roofs: two long hips that run into each other, and the fire walls. */
function roofs(b: ModelBuilder) {
  const [y, up] = [EAVE + 0.08, 10.25];
  const nw: Vec = [-14.05, y, -12.35];
  const ne: Vec = [3.45, y, -11.42];
  const sw: Vec = [-14.15, y, 0.82];
  const inner: Vec = [-4.5, y, 1.3];

  const [a, c]: [Vec, Vec] = [
    [-7.55, up, -5.82],
    [-3, up, -5.6],
  ];

  const met: Vec = [-0.05, 9.12, -2.35];

  const [p, q]: [Vec, Vec] = [
    [1.9, 9.78, -1.25],
    [2, 9.78, 21.2],
  ];

  const corner: Vec = [3.45, y, -5.9];
  const wn: Vec = [7.62, y, -5.92];

  const [ws, es]: [Vec, Vec] = [
    [-3.85, y, 26.95],
    [7.62, y, 26.95],
  ];

  for (const piece of [
    [ne, nw, a, c],
    [nw, a, sw],
    [sw, a, c, met, inner],
    [ne, c, met, corner],
    [wn, corner, met, p],
    [wn, p, q, es],
    [q, es, ws],
    [met, p, inner],
    [inner, p, q, [-4.5, y, 21.3]],
    [q, [-4.5, y, 21.3], ws],
  ] satisfies Vec[][])
    roof(b, piece, SHEET);

  // The yard's eave, out over the gallery.
  const yard = new Elevation(b, [-4.05, 0.9], [-4.05, 26.9]);
  eaves(yard, [0.4, 20.4], 0.4);
  eaves(new Elevation(b, [-3.45, 21.3], [-3.45, 26.55]), [0, 5.6], 0.4);

  // Fire walls between the flats, that stand up through the roof.
  b.use(WHITE);

  for (const z of [-0.15, 12.9])
    for (const [e, side2] of [
      [7.5, 1],
      [z < 0 ? -2.6 : -4.3, -1],
    ]) {
      const slope = side2 > 0 ? 0.378 : 0.338;

      const ring = (x: number) => {
        const under = 9.78 - Math.abs(x - 1.95) * slope;
        const [low, high] = [under - 0.1, under + 0.42];

        return [
          [x, low, z - 0.14],
          [x, low, z + 0.14],
          [x, high, z + 0.14],
          [x, high, z - 0.14],
        ] satisfies Vec[];
      };

      b.loft([ring(1.95), ring(e)]);
    }
}

/** The raised car park: a slab on walls, with a low parapet round it. */
function yard(b: ModelBuilder) {
  b.use(DECK);
  b.box([-16.6, LOW, -0.2], [-3.4, 0.9, 27.3]);
  b.loft(
    [
      [-0.2, 0.9],
      [-6.5, 0.12],
    ].map(([z, y]): Vec[] => [
      [-16.5, -0.8, z],
      [-13.62, -0.8, z],
      [-13.62, y, z],
      [-16.5, y, z],
    ])
  );
  b.use(SHADE);
  b.box([-16.85, LOW, -0.25], [-16.55, 1.9, 27.6]);
  b.box([-16.85, LOW, 27.25], [-0.5, 1.9, 27.6]);

  // Its bays, marked out.
  b.use(0xb0b0b0);

  for (let z = 4; z < 20; z += 2.6) {
    b.box([-9.6, 0.89, z], [-4.9, 0.915, z + 0.1]);
    b.box([-16.4, 0.89, z], [-12.2, 0.915, z + 0.1]);
  }

  // One brick gatepost by the drive, with a white cap.
  b.use(BRICK);
  b.box([-14.5, -0.6, -12.4], [-14, 1.3, -11.9]);
  b.use(WHITE);
  b.box([-14.58, -0.6, -12.48], [-13.92, 0.3, -11.82]);
  b.box([-14.62, 1.3, -12.52], [-13.88, 1.5, -11.78]);
  b.box([-14.5, 1.5, -12.4], [-14, 1.72, -11.9]);
}

export const northlandFireStation: Civic = {
  id: "northland-fire-station",
  name: "Old Northland Fire Station",
  osm: 260830072,
  site: [1747178.7, 5428282.7, 154.1],
  instead: "building",

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    front(b, glass);
    block(b, glass);
    wing(b, glass);
    roofs(b);
    yard(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
