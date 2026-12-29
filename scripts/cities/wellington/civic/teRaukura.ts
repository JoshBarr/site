import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { fill } from "./glass";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Te Raukura, Te Wharewaka o Pōneke, by architecture+ (2011): a cloak of
// folded metal over a long hall. Triangles of louvres hang from its eaves to
// the ground, or are lifted as awnings over the café, with slats beside them.
// Under it are concrete columns, dark timber and glass; a porch with carved
// boards at the north end; and a room of glass for the waka at the other.
//
// The council's 2022 model has the roof, and solid walls out at the eaves. In
// life they stand well back, so those are left out, with the flaps, and these
// are built instead. The columns, walls, floors and flaps are off the
// architects' elevations, sections and plan, fitted to the council's roof.
// What they're made of is from the architects' and LT McGuinness's photos, and
// from Lisa Maule's of the café side (2021) and Marshelec's of the waka room
// and the carved door (2026) on Wikimedia Commons. No drawing of the side to
// the city was found: its flaps are the council's, its doors are off the plan,
// and the rest of it goes by one photo. The carving is only hinted at, and the
// rooms are plain.
// The two waka are the right length for the room, and otherwise made up.

const METAL = 0x9c9c9c;
const SLAT = 0x444444;
const STEEL = 0x3e3e3e;
const TIMBER = 0x484848;
const BEAM = 0x868686;
const CONCRETE = 0xa2a2a2;
const BOARDS = 0xc8c8c8;
const GROOVE = 0x9a9a9a;
const CARVED = 0x6c6c6c;
const SHELL = 0xd0d0d0;
const SOFFIT = 0x8c8c8c;
const DECK = 0x707070;
const HULL = 0x4e4e4e;

const GLASS: Look = { tone: 0.04, day: 0.5, night: 0.12, mesh: 0 };

const DOWN = -2.1;

/** The café's floor, the hall's at the north end, and the one upstairs. */
const HALL = 1.3;
const UPSTAIRS = 4.3;

/** The foot of the windows upstairs, and the head of the doors. */
const SILL = 4.66;
const HEAD = 3.3;

/** The columns: how far along from the north end, by the council's roof. */
const COLUMNS = [
  0.45, 5.05, 9.93, 14.43, 18.73, 23.27, 27.6, 32.15, 36.58, 41.22, 45.59,
  50.14, 54.45,
];

/** Across from the lagoon's eaves: the eaves of the city's side, and the ridge. */
const ACROSS = 19.44;
const RIDGE = 9.6;

/** How far in from the eaves the walls stand. */
const IN = 1.45;

const NORTH: Place = [8.75, -25.47];
const ALONG: Place = [-0.6203, 0.7844];
const OVER: Place = [0.7844, 0.6203];

/** A place by how far it is along from the north end, and across. */
const place = (s: number, t: number): Place => [
  NORTH[0] + ALONG[0] * s + OVER[0] * t,
  NORTH[1] + ALONG[1] * s + OVER[1] * t,
];

const spot = (s: number, t: number, y: number): Vec => {
  const [x, z] = place(s, t);

  return [x, y, z];
};

const around = (u: number, half: number): Span => [u - half, u + half];

/** The two long sides, seen from outside, and how to say where on each. */
type Side = {
  wall: Elevation;
  /** Along the wall from along the building, and which way it goes. */
  along: (s: number) => number;
  way: 1 | -1;
  /** The roof's edge at a column: out from the wall, and how high. */
  eave: (i: number) => Span;
};

function sides(b: ModelBuilder): [Side, Side] {
  const end = COLUMNS[12];

  return [
    {
      wall: new Elevation(b, place(0, IN), place(end, IN)),
      along: (s) => s,
      way: 1,
      eave: (i) => (i % 2 ? [IN + 0.6, 8] : [IN, 6.75]),
    },
    {
      wall: new Elevation(b, place(end, ACROSS - IN), place(0, ACROSS - IN)),
      along: (s) => end - s,
      way: -1,
      eave: (i) => (i % 2 ? [IN + 0.3, i === 1 ? 7.9 : 7.6] : [IN, 6.75]),
    },
  ];
}

const sorted = (p: number, q: number): Span => (p < q ? [p, q] : [q, p]);

/** A flat patch on a wall. */
const patch = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** Something flat that's seen from both sides. */
function sheet(b: ModelBuilder, points: Vec[]) {
  const middle = [0, 1, 2].map(
    (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length
  );

  const [p, q, r] = points;
  const [u, w] = [0, 1].map((k) => [0, 1, 2].map((c) => (k ? r : q)[c] - p[c]));

  const normal = [
    u[1] * w[2] - u[2] * w[1],
    u[2] * w[0] - u[0] * w[2],
    u[0] * w[1] - u[1] * w[0],
  ];

  for (const side of [1, -1])
    b.polygon(
      [
        middle[0] - normal[0] * side,
        middle[1] - normal[1] * side,
        middle[2] - normal[2] * side,
      ],
      points
    );
}

const mix = (p: Vec, q: Vec, t: number): Vec => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
  p[2] + (q[2] - p[2]) * t,
];

/**
 * Bars across a triangle, `count` of them from the side `a` to `b` down to its
 * point, each `share` of the way to the next.
 */
function louvres(
  b: ModelBuilder,
  [a, c, point]: [Vec, Vec, Vec],
  count: number,
  share: number
) {
  for (let i = 0; i < count; i++) {
    const [from, to] = [i / count, (i + share) / count];

    sheet(b, [
      mix(a, point, from),
      mix(c, point, from),
      mix(c, point, to),
      mix(a, point, to),
    ]);
  }
}

/** Hanging to the ground, or lifted: where a flap's point is, on each side. */
const FLAPS: Record<"lagoon" | "city", { hung: number[]; lifted: number[] }> = {
  lagoon: { hung: [1, 3, 5], lifted: [7, 9, 11] },
  city: { hung: [1, 3, 5, 7, 11], lifted: [9] },
};

/** The louvres and slats that hang from the eaves at a column. */
function flap(b: ModelBuilder, side: Side, i: number, lifted: boolean) {
  const { wall, along, eave } = side;

  const at = (s: number, y: number, v: number) => wall.at([along(s), y, v]);

  const edge = (k: number): Vec => {
    const [v, y] = eave(k);

    return at(COLUMNS[k], y - 0.12, v + 0.06);
  };

  const s = COLUMNS[i];
  const next = COLUMNS[i + 1];
  const point = lifted ? at(s, 3.4, IN + 4.5) : at(s, 0.55, IN + 0.45);

  b.use(METAL);
  louvres(b, [edge(i - 1), edge(i), point], lifted ? 13 : 18, 0.8);

  // The slats go from the point back to the next column.
  const top = at(next - 0.1, 6.2, IN - 0.1);

  const foot = lifted
    ? at(next - 0.1, 5.05, IN + 2.2)
    : at(next - 0.1, 3.2, IN);

  const count = 13;
  b.use(SLAT);

  for (let k = 1; k < count; k++) {
    const [from, to] = [k / count, (k + 0.45) / count];

    sheet(b, [
      mix(point, foot, from),
      mix(point, foot, to),
      mix(point, top, to),
      mix(point, top, from),
    ]);
  }

  b.use(STEEL);

  for (const [p, q] of [
    [point, foot],
    [point, top],
    [point, edge(i - 1)],
    [point, edge(i)],
  ])
    rail(b, p, q, 0.06);

  if (!lifted) return;

  // Struts from the columns hold the point up.
  for (const off of [-0.35, 0.35])
    rail(b, at(s + off, 3.5, IN - 0.7), at(s, 4.7, IN + 2.6), 0.09);
}

/** A square bar from one place to another. */
function rail(b: ModelBuilder, p: Vec, q: Vec, half: number) {
  const way = [q[0] - p[0], q[2] - p[2]];
  const k = half / Math.max(Math.hypot(way[0], way[1]), 0.01);
  const [x, z] = [-way[1] * k, way[0] * k];

  b.loft(
    [p, q].map((end): Vec[] => [
      [end[0] - x, end[1] - half, end[2] - z],
      [end[0] + x, end[1] - half, end[2] + z],
      [end[0] + x, end[1] + half, end[2] + z],
      [end[0] - x, end[1] + half, end[2] - z],
    ])
  );
}

/** The columns, the beams along the eaves, and what's between them. */
function sideWall(b: ModelBuilder, glass: PaneBuilder, side: Side) {
  const { wall, along, eave } = side;

  for (const [i, s] of COLUMNS.entries()) {
    const [, high] = eave(i);

    b.use(CONCRETE);
    wall.block(
      around(along(s), 0.19),
      [DOWN, high - 0.4],
      0.72,
      i && i < 11 ? 0 : -0.1,
      "upright"
    );

    if (i === 12) break;
    const [v, y] = eave(i);
    const [w, z] = eave(i + 1);
    const [p, q] = [along(s), along(COLUMNS[i + 1])];

    // The beam at the roof's edge, its underside, and the metal on top of it.
    b.use(BEAM);
    wall.face(
      [
        [p, y - 0.5, v - 0.05],
        [q, z - 0.5, w - 0.05],
        [q, z, w],
        [p, y, v],
      ],
      [0, 0, 1]
    );
    b.use(METAL);
    wall.face(
      [
        [p, y, v],
        [q, z, w],
        [q, z + 0.12, w - 0.55],
        [p, y + 0.12, v - 0.55],
      ],
      [0, 1, 0]
    );

    // Glass upstairs, in panes as uneven as the real ones.
    const [l, r] = sorted(p, q);

    const over = (u: number) => {
      const t = (u - p) / (q - p);

      return y + (z - y) * t - 0.42;
    };

    const cuts = [0, 0.17, 0.42, 0.55, 0.8, 1].map(
      (t) => l + 0.19 + (r - l - 0.38) * t
    );

    for (let k = 1; k < cuts.length; k++)
      pane(
        glass,
        wall,
        [cuts[k - 1], cuts[k]],
        [SILL, over(cuts[k - 1]), over(cuts[k])],
        i * 7 + k,
        k % 2 ? 0 : 0.86
      );
  }
}

/** One pane, from its foot to its head at each side. */
function pane(
  glass: PaneBuilder,
  wall: Elevation,
  [l, r]: Span,
  [foot, left, right]: [number, number, number],
  bay: number,
  rise = 0
) {
  const [p, q] = [wall.place(l, 0), wall.place(r, 0)];
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const out: Place = [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];

  glass.bay(
    { at: p, out },
    { at: q, out },
    {
      bay,
      off: 0,
      foot: [foot, foot],
      head: [left, right],
      sill: foot,
      rise,
      lookAt: GLASS,
    }
  );
}

/** A run of tall doors, as panes, with nothing drawn behind them. */
function doors(
  glass: PaneBuilder,
  wall: Elevation,
  [l, r]: Span,
  [foot, head]: Span,
  count: number
) {
  for (let i = 0; i < count; i++)
    pane(
      glass,
      wall,
      [l + ((r - l) * i) / count, l + ((r - l) * (i + 1)) / count],
      [foot, head, head],
      i
    );
}

/** A wall of dark boards, seen from both sides at the porch. */
function boarded(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  const { b } = wall;

  b.use(TIMBER);
  patch(wall, [l, r], [low, high], 0);
  b.use(0x3c3c3c);

  for (let u = l + 0.75; u < r - 0.3; u += 0.75)
    patch(wall, around(u, 0.02), [low, high], 0.02);
}

/** A carved board over a pair of doors, with a spiral in its middle. */
function carving(wall: Elevation, u: number, y: number) {
  const { b } = wall;

  b.use(0x787878);

  for (const side of [-1, 1])
    wall.face(
      [
        [u, y + 0.08, 0.08],
        [u, y + 0.62, 0.08],
        [u + side * 1.5, y + 0.5, 0.08],
        [u + side * 1.95, y + 0.62, 0.08],
        [u + side * 2.05, y + 0.36, 0.08],
        [u + side * 1.8, y + 0.06, 0.08],
      ],
      [0, 0, 1]
    );

  wall.disc(u, y + 0.36, 0.3, 0.12, { sides: 10, back: 0.08 });
  b.use(TIMBER);
  wall.disc(u, y + 0.36, 0.16, 0.14, { sides: 8, back: 0.12 });

  for (const off of [-1.5, -1.15, -0.8, 0.8, 1.15, 1.5])
    patch(wall, around(u + off, 0.05), [y + 0.16, y + 0.46], 0.1);
}

/** The bottom floor on the lagoon's side, with the café in its middle. */
function lagoon(b: ModelBuilder, glass: PaneBuilder, { wall }: Side) {
  const between = (i: number, n = 1): Span => [
    COLUMNS[i] + 0.19,
    COLUMNS[i + n] - 0.19,
  ];

  b.use(CONCRETE);
  patch(wall, [0, COLUMNS[6]], [DOWN, HALL], 0.02);

  for (const i of [0, 1, 2, 3, 5]) boarded(wall, between(i), [HALL, SILL]);

  // The stairs behind the fourth bay have a window to themselves.
  b.use(TIMBER);
  patch(wall, between(4), [UPSTAIRS - 0.15, SILL], 0);
  cafe(b, glass, wall, [between(4)], [HALL, UPSTAIRS - 0.15], 4);

  cafe(
    b,
    glass,
    wall,
    [6, 7, 8].map((i) => between(i)),
    [0, 4.15],
    5.6
  );
  b.use(TIMBER);
  patch(wall, [COLUMNS[6], COLUMNS[9]], [4.15, SILL], 0.01);

  // The waka come out through the last two, under a carving each.
  for (const i of [9, 10]) {
    const [l, r] = between(i);

    doors(glass, wall, [l, r], [0, HEAD], 6);
    boarded(wall, [l, r], [HEAD, SILL]);
    carving(wall, (l + r) / 2, HEAD + 0.02);
  }
}

/** Glass from the floor up with a room behind it, in bays of doors. */
function cafe(
  b: ModelBuilder,
  glass: PaneBuilder,
  wall: Elevation,
  bays: Span[],
  [foot, head]: Span,
  deep: number
) {
  const [p, q] = [wall.place(0, 0), wall.place(1, 0)];
  const panes: [number, number, number, number][] = [];

  for (const [l, r] of bays) {
    const n = Math.max(1, Math.round((r - l) / 0.72));

    for (let i = 0; i < n; i++) {
      const [from, to] = [i, i + 1].map((k) => l + ((r - l) * k) / n);
      panes.push([from, to, foot + 0.02, Math.min(HEAD, head)]);

      if (head > HEAD && i % 2 === 0)
        panes.push([from, Math.min(to + (r - l) / n, r), HEAD, head]);
    }
  }

  fill(
    b,
    glass,
    {
      at: [p[0], p[1]],
      right: [q[0] - p[0], q[1] - p[1]],
      width: wall.length,
      foot,
      roof: [head + 0.2, head + 0.2],
      deep,
      panes,
      doors: [],
    },
    { lit: 0.9, seed: Math.round(bays[0][0] * 10) }
  );
}

/** The bottom floor on the city's side: boards, but for its doors. */
function city(b: ModelBuilder, glass: PaneBuilder, { wall, along }: Side) {
  const between = (i: number): Span =>
    sorted(along(COLUMNS[i]), along(COLUMNS[i + 1]));

  b.use(CONCRETE);
  patch(wall, [along(COLUMNS[5]), along(0)], [DOWN, HALL], 0.02);
  patch(wall, [along(COLUMNS[8]), along(COLUMNS[5])], [DOWN, 0.2], 0.02);

  for (const i of [0, 1, 2, 3, 4]) boarded(wall, between(i), [HALL, SILL]);

  for (const i of [5, 7]) boarded(wall, between(i), [0.2, SILL]);

  // A pair of doors by the lift, and the way in to the café.
  const [l, r] = between(6);
  boarded(wall, [l + 2.4, r], [0.2, SILL]);
  cafe(b, glass, wall, [[l + 0.19, l + 2.4]], [0, HEAD], 3);
  cafe(
    b,
    glass,
    wall,
    [[between(8)[0] + 0.19, between(8)[1] - 0.19]],
    [0, HEAD],
    3.6
  );
  b.use(TIMBER);
  patch(wall, [l, l + 2.4], [HEAD, SILL], 0);
  patch(wall, between(8), [HEAD, SILL], 0);

  for (const i of [9, 10]) {
    const [from, to] = between(i);

    doors(glass, wall, [from + 0.19, to - 0.19], [0, HEAD], 6);
    boarded(wall, [from, to], [HEAD, SILL]);
  }
}

/** The room for the waka, which goes right through, with glass on three sides. */
function wakaRoom(b: ModelBuilder, glass: PaneBuilder) {
  const [from, to] = [COLUMNS[9], COLUMNS[11]];
  const [near, far] = [IN, ACROSS - IN];

  const flat = (y: number, up: boolean) =>
    b.quad(
      spot(from, near, y + (up ? -5 : 5)),
      spot(from, near, y),
      spot(from, far, y),
      spot(to, far, y),
      spot(to, near, y)
    );

  b.use(0x747474, 0x242424);
  flat(0.04, true);
  b.use(0x5c5c5c, 0x2c2c2c);
  flat(4.05, false);

  // The wall to the café, in timber.
  b.use(0x808080, 0x4a4a4a);
  b.quad(
    spot(from - 3, near, 2),
    spot(from + 0.05, near, 0),
    spot(from + 0.05, far, 0),
    spot(from + 0.05, far, 4.05),
    spot(from + 0.05, near, 4.05)
  );
  b.use(0x808080, 0xffffff);

  for (const s of [from + 1.4, (from + to) / 2, to - 1.4])
    for (let t = near + 1.6; t < far - 1; t += 3.1)
      b.quad(
        spot(s, t, 6),
        spot(s - 0.06, t, 4),
        spot(s + 0.06, t, 4),
        spot(s + 0.06, t + 1.5, 4),
        spot(s - 0.06, t + 1.5, 4)
      );

  const end = new Elevation(b, place(to, near), place(to, far));
  doors(glass, end, [0.1, end.length - 0.1], [0, HEAD], 18);
  b.use(TIMBER);
  patch(end, [0, end.length], [HEAD, 4.05], 0);

  for (const s of [from + 2.35, to - 2.35]) waka(b, s);
}

/** A long hull on two trestles, with a tall stern and a low carved bow. */
function waka(b: ModelBuilder, s: number) {
  const [from, to] = [2.5, 16.9];

  // Along it: how wide, how low its keel is, and how high its sides.
  const stations: [number, number, number, number][] = [
    [0, 0.06, 1.15, 1.5],
    [0.12, 0.42, 0.75, 1.32],
    [0.35, 0.66, 0.55, 1.25],
    [0.65, 0.66, 0.55, 1.25],
    [0.88, 0.42, 0.75, 1.34],
    [1, 0.06, 1.2, 1.6],
  ];

  b.use(HULL, 0x141414);
  b.loft(
    stations.map(([along, half, keel, top]): Vec[] => {
      const t = from + (to - from) * along;

      return [
        spot(s, t, keel),
        spot(s + half * 0.8, t, keel + (top - keel) * 0.45),
        spot(s + half, t, top),
        spot(s - half, t, top),
        spot(s - half * 0.8, t, keel + (top - keel) * 0.45),
      ];
    })
  );

  // Its pale rail, and the carved ends.
  b.use(0xa8a8a8, 0x343434);

  for (const side of [-1, 1])
    for (let i = 1; i < stations.length; i++) {
      const [p, q] = [stations[i - 1], stations[i]];

      sheet(b, [
        spot(s + side * (p[1] + 0.02), from + (to - from) * p[0], p[3] - 0.12),
        spot(s + side * (q[1] + 0.02), from + (to - from) * q[0], q[3] - 0.12),
        spot(s + side * (q[1] + 0.02), from + (to - from) * q[0], q[3] + 0.03),
        spot(s + side * (p[1] + 0.02), from + (to - from) * p[0], p[3] + 0.03),
      ]);
    }

  b.use(STEEL);
  rail(b, spot(s, to - 0.05, 1.2), spot(s, to + 0.35, 2.9), 0.09);
  rail(b, spot(s, from + 0.1, 1.25), spot(s, from - 0.7, 1.45), 0.14);

  for (const t of [from + 3.6, to - 3.6]) {
    rail(b, spot(s - 0.7, t, 0.55), spot(s + 0.7, t, 0.55), 0.07);
    rail(b, spot(s - 0.5, t, 0.05), spot(s - 0.5, t + 0.01, 0.55), 0.06);
    rail(b, spot(s + 0.5, t, 0.05), spot(s + 0.5, t + 0.01, 0.55), 0.06);
  }
}

/** The floor upstairs, and the ceiling, which has the folds of the roof. */
function upstairs(b: ModelBuilder) {
  const [from, to] = [COLUMNS[1], COLUMNS[12]];
  const [near, far] = [IN, ACROSS - IN];

  for (const [y, tone, glow, up] of [
    [UPSTAIRS, 0x545454, 0x1c1c1c, true],
    [UPSTAIRS - 0.2, 0x505050, 0, false],
  ] as const) {
    b.use(tone, glow);
    b.quad(
      spot(from, near, y + (up ? -5 : 5)),
      spot(from, near, y),
      spot(from, far, y),
      spot(to, far, y),
      spot(to, near, y)
    );
  }

  const top = (i: number) => (i % 2 ? 9.72 : 10.72);

  for (let i = 0; i < 12; i++) {
    const [even, odd] = i % 2 ? [i + 1, i] : [i, i + 1];

    for (const [t, high] of [
      [0.35, 7.72],
      [ACROSS - 0.35, i ? 7.3 : 7.6],
    ]) {
      // It goes on past the last columns, to the boards on each gable.
      const s = even === 0 ? -0.3 : even === 12 ? 55.05 : COLUMNS[even];
      const low = spot(s, t, 6.45);
      const tip = spot(COLUMNS[odd], t, high);
      const peak = spot(s, RIDGE, top(even));
      const dip = spot(COLUMNS[odd], RIDGE, top(odd));
      const over = spot(COLUMNS[odd], (t + RIDGE) / 2, 20);

      // The porches' are dark, and don't have the hall's lights on them.
      b.use(i ? SOFFIT : 0x4a4a4a, i ? 0x4c4c4c : 0x0c0c0c);
      b.polygon(over, [low, peak, dip]);
      b.polygon(over, [low, dip, tip]);

      if (!i) continue;

      // A line of light up each fold.
      b.use(0x808080, 0xffffff);
      const [p, q] = [mix(low, dip, 0.32), mix(low, dip, 0.86)];

      b.quad(
        [p[0], 20, p[2]],
        [p[0], p[1] - 0.06, p[2]],
        [p[0] + ALONG[0] * 0.09, p[1] - 0.06, p[2] + ALONG[1] * 0.09],
        [q[0] + ALONG[0] * 0.09, q[1] - 0.06, q[2] + ALONG[1] * 0.09],
        [q[0], q[1] - 0.06, q[2]]
      );
    }
  }

  // The stairs and kitchen, between the hall and the room at the far end.
  b.use(0x9c9c9c, 0x4a4a4a);

  for (const i of [4, 8])
    sheet(b, [
      spot(COLUMNS[i], near + 0.1, UPSTAIRS),
      spot(COLUMNS[i], far - 0.1, UPSTAIRS),
      spot(COLUMNS[i], far - 0.1, 6.4),
      spot(COLUMNS[i], RIDGE, 10.6),
      spot(COLUMNS[i], near + 0.1, 6.4),
    ]);
}

/** A row of heights that go up to the ridge and down again. */
const gable = (u: number, wide: number, low: number, high: number) =>
  high - (Math.abs(u - wide / 2) / (wide / 2)) * (high - low);

/** The porch at the north end, where the pōwhiri are. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const back = new Elevation(
    b,
    place(COLUMNS[1], ACROSS - IN),
    place(COLUMNS[1], IN)
  );

  const { length } = back;
  const middle = ACROSS - IN - RIDGE;

  // White boards, with the door to one side and folding ones to the other.
  const door = around(middle - 2, 0.5);
  const folding: Span = [middle + 0.35, length - 0.3];
  const head = HALL + 2.5;

  for (const [span, rise] of [
    [
      [0, door[0]],
      [HALL, head],
    ],
    [
      [door[1], folding[0]],
      [HALL, head],
    ],
    [
      [folding[1], length],
      [HALL, head],
    ],
    [
      [0, length],
      [head, 5.06],
    ],
  ] satisfies [Span, Span][]) {
    b.use(BOARDS);
    patch(back, span, rise, 0);
    b.use(GROOVE);

    for (let y = HALL + 0.23; y < 5; y += 0.23)
      if (y > rise[0] && y < rise[1]) patch(back, span, [y, y + 0.025], 0.015);
  }

  cafe(b, glass, back, [folding], [HALL, head], 7);
  b.use(SHELL);

  for (let i = 0; i <= 10; i++)
    patch(
      back,
      around(folding[0] + ((folding[1] - folding[0]) * i) / 10, 0.045),
      [HALL, head],
      0.05
    );

  patch(back, folding, [head - 0.1, head], 0.05);
  carvedDoor(back, glass, middle - 2);

  // The hall's windows over it, up to the ceiling.
  const cuts = [0, 1.1, 1.7, 3.2, 3.8, 5.2, 5.8, 7.2, middle - 0.2];
  const all = [...cuts, ...cuts.map((u) => 2 * middle - u).toReversed()];

  for (let i = 1; i < all.length; i++) {
    const [l, r] = [all[i - 1], Math.min(all[i], length)];

    if (r - l < 0.5) continue;

    pane(
      glass,
      back,
      [l, r],
      [5.06, gable(l, 2 * middle, 6.1, 9.45), gable(r, 2 * middle, 6.1, 9.45)],
      i,
      r - l < 0.8 ? 0.8 : 0
    );
  }

  // The dark band from their heads up to the roof.
  b.use(0x4a4a4a);

  for (const side of [-1, 1])
    sheet(
      b,
      [
        [middle, 9.4],
        [middle + side * middle, 6.05],
        [middle + side * middle, 7.75],
        [middle, 9.9],
      ].map(([u, y]) => back.at([u, y, 0.03]))
    );

  // White boards inside its side walls too.
  b.use(BOARDS);

  for (const [t, inside] of [
    [IN + 0.04, RIDGE],
    [ACROSS - IN - 0.04, RIDGE],
  ])
    b.quad(
      spot(2, 2 * t - inside, 3),
      spot(COLUMNS[0], t, HALL),
      spot(COLUMNS[1], t, HALL),
      spot(COLUMNS[1], t, SILL),
      spot(COLUMNS[0], t, SILL)
    );

  terrace(b);
  boards(b);
}

/** The carved surround of the door, its lintel with a head at each end. */
function carvedDoor(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;
  const head = HALL + 2.2;

  wall.glaze(
    glass,
    { u: around(u, 0.5), y: [HALL, head] },
    { v: 0.06, across: 1, lit: 1, glow: 0x90, look: GLASS }
  );
  b.use(CARVED);

  for (const side of [-1, 1]) {
    wall.block(around(u + side * 0.62, 0.15), [HALL, head], 0.12);
    wall.shape(
      [
        [u, head],
        [u + side * 0.95, head],
        [u + side * 1.2, head + 0.3],
        [u + side * 1.12, head + 0.58],
        [u + side * 0.7, head + 0.44],
        [u, head + 0.5],
      ],
      0.16,
      0
    );
  }

  wall.block(around(u, 0.2), [head + 0.45, head + 0.72], 0.18);
  wall.block(around(u, 0.03), [head + 0.72, head + 1.05], 0.14);
  b.use(SHELL);
  wall.letters("TE RAUKURA", [u, HALL + 1.42, 0.08], 0.13, { flat: true });
}

/** The floor of the porch, its steps, and the wall that shelters it. */
function terrace(b: ModelBuilder) {
  const [near, far] = [IN - 0.4, ACROSS - IN + 0.4];

  const step = ([s, e]: Span, y: number, foot: number) => {
    b.quad(
      spot(s, near, y - 5),
      spot(s, near, y),
      spot(s, far, y),
      spot(e, far, y),
      spot(e, near, y)
    );
    b.quad(
      spot(s + 5, near, y),
      spot(s, near, foot),
      spot(s, far, foot),
      spot(s, far, y),
      spot(s, near, y)
    );

    for (const [t, inside] of [
      [near, far],
      [far, near],
    ])
      b.quad(
        spot(s, inside, y),
        spot(s, t, DOWN),
        spot(e, t, DOWN),
        spot(e, t, y),
        spot(s, t, y)
      );
  };

  b.use(DECK);
  step([-0.2, COLUMNS[1]], HALL, 0.97);
  b.use(CONCRETE);
  step([-0.8, -0.2], 0.97, 0.65);
  step([-1.4, -0.8], 0.65, 0.33);
  step([-2, -1.4], 0.33, DOWN);

  const screen = new Elevation(b, place(-9.4, 1.05), place(-1.7, 1.05));
  screen.block([0, screen.length], [DOWN, 2.6], 0.18, -0.18);
  patch(
    new Elevation(b, place(-1.7, 1.23), place(-9.4, 1.23)),
    [0, screen.length],
    [DOWN, 2.6],
    0
  );
}

/** The maihi and amo: carved boards along the gable and down to the ground. */
function boards(b: ModelBuilder) {
  const front = new Elevation(
    b,
    place(-0.35, ACROSS + 0.75),
    place(-0.35, -0.75)
  );

  const { length } = front;
  const middle = length / 2;

  for (const [low, high, tone, v] of [
    [-0.3, 0.06, 0x8c8c8c, 0.1],
    [-0.66, -0.3, CARVED, 0.14],
    [-0.98, -0.66, 0x808080, 0.1],
  ])
    for (const side of [-1, 1]) {
      b.use(tone);
      const end = side < 0 ? 0 : length;

      for (const [at, facing] of [
        [v, 1],
        [-0.12, -1],
      ])
        front.face(
          [
            [end, 6.45 + low, at],
            [middle, 11.55 + low, at],
            [middle, 11.55 + high, at],
            [end, 6.45 + high, at],
          ],
          [0, 0, facing]
        );

      // Its top, and the underside.
      if (low === -0.66) continue;

      const up = high > 0;
      const y = up ? high : low;

      front.face(
        [
          [end, 6.45 + y, v],
          [middle, 11.55 + y, v],
          [middle, 11.55 + y, -0.12],
          [end, 6.45 + y, -0.12],
        ],
        [0, up ? 1 : -1, 0]
      );
    }

  // White shells along both of its ropes.
  b.use(SHELL);

  for (const side of [-1, 1])
    for (let i = 0; i < 15; i++)
      for (const drop of [0.38, 0.72]) {
        const u = middle + side * (0.4 + i * 0.66 + (drop > 0.5 ? 0.33 : 0));
        const y = 11.55 - (Math.abs(u - middle) / middle) * 5.1 - drop;

        front.face(
          [
            [u - 0.09, y, 0.16],
            [u, y - 0.2, 0.16],
            [u + 0.09, y, 0.16],
          ],
          [0, 0, 1]
        );
      }

  for (const u of [1.15, length - 1.15]) {
    b.use(CARVED);
    front.block(around(u, 0.3), [DOWN, 6.3], 0.06, -0.3, "upright");
    b.use(0x8c8c8c);

    for (let y = 0.4; y < 6; y += 0.5)
      patch(front, around(u, 0.2), [y, y + 0.22], 0.08);
  }

  // The post that holds the ridge up.
  b.use(STEEL);

  const post = new Elevation(
    b,
    place(0.2, RIDGE + 0.22),
    place(0.2, RIDGE - 0.22)
  );

  post.block([0, 0.44], [HALL, 10.7], 0, -0.44, "upright");
  patch(
    new Elevation(b, place(0.64, RIDGE - 0.22), place(0.64, RIDGE + 0.22)),
    [0, 0.44],
    [HALL, 10.7],
    0
  );
}

/** The dark slats over the south end, and the room upstairs behind them. */
function screen(b: ModelBuilder, glass: PaneBuilder) {
  const room = new Elevation(
    b,
    place(COLUMNS[12] - 0.2, IN),
    place(COLUMNS[12] - 0.2, ACROSS - IN)
  );

  b.use(TIMBER);
  patch(room, [0, room.length], [UPSTAIRS - 0.25, SILL], 0);

  const n = 14;

  for (let i = 0; i < n; i++) {
    const [l, r] = [i, i + 1].map((k) => (room.length * k) / n);

    pane(
      glass,
      room,
      [l, r],
      [SILL, gable(l, room.length, 6.3, 9.9), gable(r, room.length, 6.3, 9.9)],
      i
    );
  }

  const front = new Elevation(b, place(55.15, 0.2), place(55.15, ACROSS - 0.2));
  const { length } = front;
  const count = 62;
  b.use(SLAT);

  for (let i = 0; i <= count; i++) {
    const u = (length * i) / count;
    const top = gable(u, length, 6.75, 11.35);

    // It's open before the windows on the side to the city.
    const spans: Span[] =
      i > 34 && i < 57
        ? [
            [3.2, 4.75],
            [6.1, top],
          ]
        : [[3.2, top]];

    for (const span of spans) {
      patch(front, around(u, 0.085), span, 0);
      front.face(
        [
          [u - 0.085, span[0], -0.1],
          [u + 0.085, span[0], -0.1],
          [u + 0.085, span[1], -0.1],
          [u - 0.085, span[1], -0.1],
        ],
        [0, 0, -1]
      );
    }
  }

  b.use(STEEL);

  for (const y of [3.25, 4.75, 6.15])
    front.block([0, length], [y, y + 0.12], -0.02, -0.14);

  for (const [end, side] of [
    [0, -1],
    [length, 1],
  ])
    rail(
      b,
      front.at([end + side * 0.2, 6.62, -0.08]),
      front.at([length / 2, 11.35, -0.08]),
      0.13
    );
}

/** The council's walls, flaps and gable ends, all but the roof. */
const outline = (from: number, to: number, near: number, far: number) => [
  place(from, near),
  place(to, near),
  place(to, far),
  place(from, far),
];

export const teRaukura: Civic = {
  id: "teRaukura",
  name: "Te Wharewaka o Pōneke",
  osm: 250855094,
  site: [1749024.9, 5427613.7, 2.2],
  gone: [
    { outline: outline(-1, 56, -5.5, 25), high: 8.3 },
    { outline: outline(-1, 0.9, -1, 21), high: 11.5 },
    { outline: outline(54, 56, -1, 21), high: 11.5 },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const [water, street] = sides(b);

    for (const side of [water, street]) {
      const { hung, lifted } = FLAPS[side === water ? "lagoon" : "city"];

      sideWall(b, glass, side);

      for (const i of hung) flap(b, side, i, false);

      for (const i of lifted) flap(b, side, i, true);
    }

    lagoon(b, glass, water);
    city(b, glass, street);
    upstairs(b);
    wakaRoom(b, glass);
    porch(b, glass);
    screen(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
