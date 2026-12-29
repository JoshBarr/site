import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { broad, corbel, hung, lapped, lit, post } from "./thorndonParts";
import type { Civic } from "./types";

// Bishopscourt at 32 Mulgrave Street, 1879, by William Chatfield, for the
// bishop, beside what was then the cathedral: two blocks forward of a door set
// back between them, square bays, and carved brackets under every eave.
//
// All of it is modelled. Its plan, its roofs and its heights are off the
// council's block of 2022. The street front is off Imelda Bargas's photo on
// Heritage New Zealand's list (2007) and Alixun's on Panoramax (April 2025),
// when its flagpole had gone and its paint was paler. The other sides are off
// the council's photos from the air.
//
// Guessed: the ground floor of the side to the church and of the back, which
// are behind trees, and the porch on the back.

const WALL = 0xac;
const TRIM = 0xc8c8c8;
const SASH = 0xb8b8b8;
const JOINT = 0x747474;
const IRON = 0x929292;
const RIB = 0x828282;
const SOFFIT = 0x7c7c7c;
const STEP = 0x808080;

const SHEET = { paint: IRON, line: RIB, ribs: 0.45, under: SOFFIT };
const LOOK = { paint: TRIM, sash: SASH, wide: 0.2, out: 0.07 };

/** A place so far south of its middle, and so far out towards the street. */
const plan = (south: number, west: number): Place => [
  -0.06 * south - 0.998 * west,
  0.998 * south - 0.06 * west,
];

/** Its two fronts, and how far along it goes. */
const STREET = 8.12;
const BACK = -5.72;
const NORTH = -11.44;
const SOUTH = 3.88;

/** The part set back between the two blocks, over the door. */
const INNER: Span = [-5.5, -2.12];
const RECESS = 6.66;

const EAVE = 8.26;
const LEDGE = 4.45;
const FLOOR = 0.25;

/** A corner's boards cut to look like stones. */
function quoins(e: Elevation, [l, r]: Span, [low, high]: Span) {
  e.b.use(TRIM);
  e.block([l, r], [low, high], 0.05, 0, "upright");
  e.b.use(JOINT);
  const n = Math.round((high - low) / 0.28);

  for (let i = 1; i < n; i++) {
    const y = low + ((high - low) * i) / n;
    strip(e, [l, r], [y - 0.025, y + 0.025], 0.056);
  }
}

/** The brackets under an eave, closer together on the street's side. */
function brackets(e: Elevation, [l, r]: Span, high: number, every = 0.95) {
  const n = Math.max(Math.round((r - l) / every), 1);
  e.b.use(TRIM);

  for (let i = 0; i <= n; i++)
    corbel(e, l + ((r - l) * i) / n, [high - 0.42, high], 0.44, 0.05);
}

/** The narrow roof between the floors, and what's under its edge. */
function ledge(e: Elevation, [l, r]: Span, out = 0.3) {
  const { b } = e;
  b.use(TRIM);
  e.moulding(
    [l, r],
    [
      [0, LEDGE - 0.02],
      [out - 0.06, LEDGE],
      [out, LEDGE + 0.05],
      [out, LEDGE + 0.17],
    ],
    false
  );
  b.use(IRON);
  e.moulding(
    [l, r],
    [
      [out, LEDGE + 0.17],
      [0, LEDGE + 0.33],
    ],
    false
  );
}

/** A square bay of tall lights with a column between each two. */
function bay(
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  deep: number,
  foot: number
) {
  const { b } = e;
  const glow = lit(e, { u: [l, r], y: [1.08, 3.92] }, 0x78);

  for (const [p, q, lights] of [
    [e.place(l, deep), e.place(r, deep), 3],
    [e.place(l, 0), e.place(l, deep), 1],
    [e.place(r, deep), e.place(r, 0), 1],
  ] as const) {
    const f = new Elevation(b, p, q);
    const wide = f.length;
    const step = (wide - 0.24) / lights;

    const holes = Array.from({ length: lights }, (_, i): Opening => ({
      u: [0.24 + step * i, step * (i + 1)],
      y: [1.08, 3.92],
    }));

    b.use(TRIM);
    f.skin([0, wide], [0.95, LEDGE], 0, holes, -0.05);
    lapped(f, [foot, 0.95], [0, wide], WALL);

    for (const [i, hole] of holes.entries())
      hung(f, glass, hole, {
        ...LOOK,
        wide: 0,
        sill: 0,
        v: -0.06,
        glow: glow + i * 6,
        steady: true,
      });

    b.use(TRIM);
    f.block([-0.05, wide + 0.05], [0.95, 1.05], 0.1);

    for (let i = 0; i <= lights; i++) {
      const u = 0.12 + step * i;
      post(f, [u, 0.05], [1.05, 3.86], 0.07, 6);
      f.block([u - 0.1, u + 0.1], [1.05, 1.3], 0.14, 0, "upright");
      f.block([u - 0.1, u + 0.1], [3.8, 3.9], 0.14);
      corbel(f, u, [3.9, LEDGE], 0.24, 0.06);
    }

    ledge(f, lights > 1 ? [-0.3, wide + 0.3] : [0, wide]);
  }

  // Its own roof, up to the wall.
  b.use(IRON);
  e.face(
    [
      [l - 0.3, LEDGE + 0.17, deep + 0.3],
      [r + 0.3, LEDGE + 0.17, deep + 0.3],
      [r + 0.1, LEDGE + 0.36, 0],
      [l - 0.1, LEDGE + 0.36, 0],
    ],
    [0, 1, 0.1]
  );
}

const upstairs = (...middles: number[]): Opening[] =>
  middles.map((u) => ({ u: [u - 0.4, u + 0.4], y: [5.76, 7.84] }));

/** One of the two blocks that come forward to the street. */
function block(
  b: ModelBuilder,
  glass: PaneBuilder,
  [from, to]: Span,
  { windows, at, seed }: { windows: Span; at: Span; seed: number }
) {
  const e = new Elevation(b, plan(from, STREET), plan(to, STREET));
  const long = e.length;
  const holes = upstairs(windows[0] - from, windows[1] - from);

  broad(e, [LEDGE + 0.3, EAVE], [0, long], WALL, { seed, holes });
  broad(e, [-1.3, LEDGE], [0, long], WALL, { seed: seed + 7 });

  for (const hole of holes) hung(e, glass, hole, { ...LOOK, glow: 0x68 });

  for (const span of [
    [0, 0.55],
    [long - 0.55, long],
  ] satisfies Span[]) {
    quoins(e, span, [LEDGE + 0.3, EAVE - 0.05]);
    quoins(e, span, [-0.6, LEDGE]);
  }

  ledge(e, [0, long]);
  brackets(e, [0.1, long - 0.1], EAVE, 0.62);
  bay(e, glass, [at[0] - from, at[1] - from], 1.04, -0.7);

  // Its downpipe, bent out to the gutter.
  b.use(TRIM);
  const pipe = from < -6 ? long - 0.7 : 0.7;
  e.block([pipe - 0.045, pipe + 0.045], [-0.5, EAVE - 0.35], 0.12, 0.03);
}

/** The part between them, with the door under a porch on two columns. */
function middle(b: ModelBuilder, glass: PaneBuilder) {
  const [from, to] = INNER;
  const e = new Elevation(b, plan(from, RECESS), plan(to, RECESS));
  const wide = e.length;
  const holes = upstairs(wide / 2);

  broad(e, [LEDGE, EAVE], [0, wide], WALL, { seed: 53, holes });

  for (const hole of holes) hung(e, glass, hole, { ...LOOK, glow: 0x68 });

  quoins(e, [0, 0.4], [LEDGE + 0.3, EAVE - 0.05]);
  quoins(e, [wide - 0.4, wide], [LEDGE + 0.3, EAVE - 0.05]);
  brackets(e, [0.3, wide - 0.3], EAVE, 0.62);

  // The two blocks' sides that face each other across it.
  for (const side of [
    new Elevation(b, plan(from, STREET), plan(from, RECESS)),
    new Elevation(b, plan(to, RECESS), plan(to, STREET)),
  ]) {
    lapped(side, [-0.6, EAVE], [0, side.length], WALL);
    quoins(side, [0, 0.5], [LEDGE + 0.3, EAVE - 0.05]);
    brackets(side, [0.3, side.length - 0.2], EAVE, 0.55);
  }

  // Doors, a light over them and one each side, a step in from the street.
  const f = new Elevation(b, plan(from, 7.85), plan(to, 7.85));
  const at = wide / 2;
  const doors: Opening = { u: [at - 0.84, at + 0.84], y: [FLOOR, 2.72] };
  const over: Opening = { u: [at - 0.9, at + 0.9], y: [3, 4.3] };

  const beside: Opening[] = [
    { u: [at - 1.56, at - 1.08], y: [1.1, 4.1] },
    { u: [at + 1.08, at + 1.56], y: [1.1, 4.1] },
  ];

  b.use(TRIM);
  f.skin([0, wide], [-0.6, LEDGE], 0, [doors, over, ...beside], -0.1);

  for (const hole of [over, ...beside])
    hung(f, glass, hole, {
      ...LOOK,
      wide: 0,
      sill: 0.06,
      v: -0.08,
      meet: hole === over ? 0 : 0.5,
      across: hole === over ? [1, 1] : [2, 2],
      glow: 0x98,
      steady: true,
    });

  for (const side of [-1, 1]) {
    const [l, r] = side < 0 ? [at - 0.84, at - 0.01] : [at + 0.01, at + 0.84];

    b.use(SASH);
    strip(f, [l, r], [FLOOR, 1.1], -0.05);
    b.use(TRIM);
    strip(f, [l + 0.14, r - 0.14], [FLOOR + 0.16, 0.98], -0.042);
    hung(
      f,
      glass,
      { u: [l + 0.1, r - 0.1], y: [1.1, 2.6] },
      {
        ...LOOK,
        wide: 0,
        sill: 0,
        meet: 0,
        across: [3, 3],
        rows: [3, 3],
        v: -0.09,
        glow: 0x98,
        steady: true,
      }
    );
    b.use(SASH);
    f.block([l, l + 0.1], [1.1, 2.72], -0.03, -0.09, "upright");
    f.block([r - 0.1, r], [1.1, 2.72], -0.03, -0.09, "upright");
    strip(f, [l, r], [2.6, 2.72], -0.03);
  }

  // The porch.
  const p = new Elevation(b, plan(from, 9.12), plan(to, 9.12));
  const back = 7.85 - 9.12;
  b.use(STEP);
  p.block([at - 1.5, at + 1.5], [-0.9, FLOOR], 0.16, back);
  p.block([at - 1.2, at + 1.2], [-0.9, FLOOR - 0.16], 0.5, 0.16);
  p.block([at - 1.2, at + 1.2], [-0.9, FLOOR - 0.32], 0.84, 0.5);

  for (const u of [at - 1.18, at + 1.18]) {
    b.use(TRIM);
    p.block([u - 0.17, u + 0.17], [-0.4, 1.02], 0.17, -0.17);
    p.block([u - 0.21, u + 0.21], [1.02, 1.12], 0.21, -0.21);
    post(p, [u, 0], [1.12, 3.85], 0.1);
    p.block([u - 0.15, u + 0.15], [3.85, 3.97], 0.15, -0.15);
    corbel(p, u, [3.92, LEDGE], 0.26, 0.07, 0.05);
    p.block([u - 0.08, u + 0.08], [4.1, LEDGE], 0.05, back);
  }

  b.use(TRIM);
  p.block([at - 1.3, at + 1.3], [4.12, LEDGE], 0.05, -0.05);
  b.use(SOFFIT);
  p.face(
    [
      [0, LEDGE, back],
      [wide, LEDGE, back],
      [wide, LEDGE, 0.3],
      [0, LEDGE, 0.3],
    ],
    [0, -1, 0]
  );
  ledge(p, [-0.15, wide + 0.15], 0.3);
  b.use(IRON);
  p.face(
    [
      [-0.15, LEDGE + 0.17, 0.3],
      [wide + 0.15, LEDGE + 0.17, 0.3],
      [wide + 0.15, LEDGE + 0.6, RECESS - 9.12],
      [-0.15, LEDGE + 0.6, RECESS - 9.12],
    ],
    [0, 1, 0.1]
  );
  b.use(TRIM);

  for (const [u, side] of [
    [-0.15, -1],
    [wide + 0.15, 1],
  ])
    p.face(
      [
        [u, LEDGE, -1],
        [u, LEDGE, 0.3],
        [u, LEDGE + 0.17, 0.3],
        [u, LEDGE + 0.33, -1],
      ],
      [side, 0, 0]
    );

  b.use(0x808080, 0xffffff);
  p.block([at - 0.14, at + 0.14], [4.32, 4.42], -0.45, -0.73, "hung");
}

/** The side to the old cathedral, with a low part along the foot of it. */
function north(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, plan(NORTH, BACK), plan(NORTH, STREET));
  const long = e.length;
  const holes = upstairs(3.1, 7.8, 12.1);
  lapped(e, [LEDGE, EAVE], [0, long], WALL, { holes });

  for (const hole of holes) hung(e, glass, hole, LOOK);

  quoins(e, [0, 0.55], [LEDGE, EAVE - 0.05]);
  quoins(e, [long - 0.55, long], [LEDGE, EAVE - 0.05]);
  brackets(e, [0.1, long - 0.1], EAVE);

  const west = 7;
  const low = new Elevation(b, plan(-13.19, -5.65), plan(-13.19, west));

  const below: Opening[] = [2.6, 5.8, 8.9, 11.6].map((u) => ({
    u: [u - 0.36, u + 0.36],
    y: [0.95, 3.2],
  }));

  lapped(low, [-1.2, 3.85], [0, low.length], WALL, { holes: below });

  for (const hole of below) hung(low, glass, hole, LOOK);

  const end = new Elevation(b, plan(-13.19, west), plan(NORTH, west));
  lapped(end, [-0.8, 4.4], [0, end.length], WALL);
  const corner = new Elevation(b, plan(NORTH, west), plan(NORTH, STREET));
  lapped(corner, [-0.8, LEDGE], [0, corner.length], WALL);
  quoins(corner, [corner.length - 0.55, corner.length], [-0.4, LEDGE]);
  const other = new Elevation(b, plan(NORTH, -5.65), plan(-13.19, -5.65));
  lapped(other, [-1.2, 4.4], [0, other.length], WALL);

  b.use(TRIM);
  low.block([-0.3, low.length + 0.3], [3.8, 3.97], 0.36, 0.28);
  ledge(corner, [0.3, corner.length + 0.3]);

  const at = (s: number, w: number, y: number): Vec => {
    const [x, z] = plan(s, w);

    return [x, y, z];
  };

  roof(
    b,
    [
      at(-13.55, -6, 3.97),
      at(-13.55, west + 0.3, 3.97),
      at(NORTH, west + 0.3, 4.78),
      at(NORTH, -6, 4.78),
    ],
    SHEET
  );
}

/** The back, over the car park: much the same again, with flat fronts. */
function east(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, plan(SOUTH, BACK), plan(NORTH, BACK));
  const long = e.length;
  const at = (south: number) => SOUTH - south;
  const holes = upstairs(at(1.72), at(-0.3), at(-3.88), at(-7.28), at(-9.35));
  lapped(e, [LEDGE + 0.2, EAVE], [0, long], WALL, { holes });
  lapped(e, [-1.6, LEDGE + 0.2], [0, long], WALL);

  for (const hole of holes) hung(e, glass, hole, LOOK);

  for (const span of [
    [0, 0.55],
    [long - 0.55, long],
  ] satisfies Span[])
    quoins(e, span, [LEDGE + 0.3, EAVE - 0.05]);

  brackets(e, [0.1, long - 0.1], EAVE);
  ledge(e, [0, long]);
  bay(e, glass, [at(2.5), at(-1)], 1.15, -1.3);
  bay(e, glass, [at(-6.82), at(-10.36)], 1.15, -1.3);

  // The way out between them, under a roof of its own on pairs of columns.
  const [l, r] = [at(-1.97), at(-5.73)];
  const middle = (l + r) / 2;
  const door: Opening = { u: [middle - 0.8, middle + 0.8], y: [0, 2.6] };
  b.use(TRIM);
  strip(e, [l, r], [-0.2, LEDGE], 0.02);
  hung(e, glass, door, { ...LOOK, meet: 0, across: [2, 2], v: 0.02 });
  hung(
    e,
    glass,
    { u: door.u, y: [2.8, 3.8] },
    { ...LOOK, meet: 0, across: [3, 3], v: 0.02, sill: 0 }
  );
  b.use(STEP);
  e.block([l, r], [-1.6, -0.02], 1.15);
  e.block([l + 0.8, r - 0.8], [-1.6, -0.2], 1.5, 1.15);
  b.use(TRIM);

  for (const u of [l + 0.15, l + 0.62, r - 0.62, r - 0.15])
    post(e, [u, 1.02], [-0.02, LEDGE], 0.09);

  e.block([l, r], [4.05, LEDGE], 1.1, 1);

  const f = new Elevation(b, e.place(l, 1.15), e.place(r, 1.15));
  ledge(f, [-0.3, f.length + 0.3]);
  b.use(IRON);
  e.face(
    [
      [l - 0.3, LEDGE + 0.17, 1.45],
      [r + 0.3, LEDGE + 0.17, 1.45],
      [r + 0.1, LEDGE + 0.36, 0],
      [l - 0.1, LEDGE + 0.36, 0],
    ],
    [0, 1, 0.1]
  );
  b.use(SOFFIT);
  e.face(
    [
      [l, LEDGE, 1.4],
      [r, LEDGE, 1.4],
      [r, LEDGE, 0],
      [l, LEDGE, 0],
    ],
    [0, -1, 0]
  );
}

/** The older-looking wing to the south, a little lower, with curved heads. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const west = 6.24;
  const end = 11.53;
  const high = 7.74;
  const e = new Elevation(b, plan(SOUTH, west), plan(end, west));

  const pane = (u: number, y: Span): Opening => ({
    u: [u - 0.36, u + 0.36],
    y,
    rise: 0.16,
  });

  const middles = [1.15, 2.3, 3.5, 5.25, 6.4];

  const holes = [
    ...middles.map((u) => pane(u, [5.45, 7.2])),
    ...middles.map((u) => pane(u, [1.45, 3.75])),
  ];

  broad(e, [-1.6, high], [0, e.length], WALL, { seed: 71, holes });

  for (const hole of holes)
    hung(e, glass, hole, { ...LOOK, wide: 0.13, sill: 0.05 });

  b.use(TRIM);
  e.block([0, e.length], [5.2, 5.32], 0.09);
  e.block([0, e.length], [4.62, 4.78], 0.16);
  e.block([0, e.length], [1.22, 1.34], 0.09);
  quoins(e, [e.length - 0.5, e.length], [-1, high - 0.05]);
  brackets(e, [0.2, e.length - 0.1], high, 0.62);

  const south = new Elevation(b, plan(end, west), plan(end, -1.25));
  const one: Opening = { u: [3.45, 4.15], y: [5.4, 7] };
  lapped(south, [-4, high], [0, south.length], WALL, { holes: [one] });
  hung(south, glass, one, LOOK);
  brackets(south, [0.1, south.length - 0.1], high);

  const rear = new Elevation(b, plan(end, -1.25), plan(SOUTH, -1.25));

  const pair: Opening[] = [
    { u: [1.75, 2.5], y: [5.45, 7.2] },
    { u: [3.8, 4.5], y: [5.45, 7.2] },
  ];

  lapped(rear, [-4, high], [0, rear.length], WALL, { holes: pair });

  for (const hole of pair) hung(rear, glass, hole, LOOK);

  brackets(rear, [0.1, rear.length - 0.3], high);

  // The main house's own wall over it and beside it.
  const wall = new Elevation(b, plan(SOUTH, STREET), plan(SOUTH, BACK));
  lapped(wall, [-1.6, EAVE], [0, wall.length], WALL);
  quoins(wall, [0, 0.55], [LEDGE, EAVE - 0.05]);
  brackets(wall, [0.1, 1.6], EAVE);
  brackets(wall, [8.4, wall.length - 0.1], EAVE);

  const at = (s: number, w: number, y: number): Vec => {
    const [x, z] = plan(s, w);

    return [x, y, z];
  };

  // What's low behind it: a lean-to, and a flat-roofed store.
  const lean = new Elevation(b, plan(10.93, -2.47), plan(SOUTH, -2.47));
  lapped(lean, [-4, 3.62], [0, lean.length], WALL);
  const side = new Elevation(b, plan(10.93, -1.25), plan(10.93, -2.47));
  lapped(side, [-4, 3.62], [0, side.length], WALL);
  roof(
    b,
    [
      at(11.4, -1.25, 4.95),
      at(SOUTH, -1.25, 4.95),
      at(SOUTH, -2.92, 3.45),
      at(11.4, -2.92, 3.45),
    ],
    SHEET
  );
  const store = new Elevation(b, plan(8.4, -7.2), plan(5.2, -7.2));
  lapped(store, [-3, 2.6], [0, store.length], WALL);
  store.b.use(IRON);
  store.block([-0.3, store.length + 0.9], [2.62, 2.84], 0.3, -4.8);
  const face = new Elevation(b, plan(8.4, -2.47), plan(8.4, -7.2));
  lapped(face, [-3.5, 2.62], [0, face.length], WALL);
}

/** The roofs: a U round a gutter, whose open end's to the south. */
function roofs(b: ModelBuilder) {
  const low = 8.38;
  const top = 10.12;
  const gutter = 8.58;

  const at = ([s, w, y]: Vec): Vec => {
    const [x, z] = plan(s, w);

    return [x, y, z];
  };

  const main: Vec[][] = [
    [
      [-11.94, 8.7, low],
      [-11.94, -6.2, low],
      [-8.36, -2.65, top],
      [-8.36, 5.15, top],
    ],
    [
      [-11.94, 8.7, low],
      [-8.36, 5.15, top],
      [-4.79, 8.7, low],
    ],
    [
      [-4.79, 8.7, low],
      [-8.36, 5.15, top],
      [-8.36, 3.67, top],
      [-4.82, 7.2, low],
    ],
    [
      [-4.82, 7.2, low],
      [-8.36, 3.67, top],
      [0.85, 3.67, top],
      [-2.65, 7.2, low],
    ],
    [
      [-2.65, 8.65, low],
      [-2.65, 7.2, low],
      [0.85, 3.67, top],
      [0.85, 5.1, top],
    ],
    [
      [-2.65, 8.65, low],
      [0.85, 5.1, top],
      [4.33, 8.65, low],
    ],
    [
      [4.33, 8.65, low],
      [0.85, 5.1, top],
      [0.85, 3.67, top],
      [4.33, 0.22, low],
    ],
    [
      [4.33, 0.78, low],
      [0.85, -2.65, top],
      [4.33, -6.2, low],
    ],
    [
      [-11.94, -6.2, low],
      [-8.36, -2.65, top],
      [0.85, -2.65, top],
      [4.33, -6.2, low],
    ],
    [
      [-8.36, 3.67, top],
      [-8.36, -2.65, top],
      [-5.2, 0.5, gutter],
    ],
    [
      [-8.36, 3.67, top],
      [-5.2, 0.5, gutter],
      [4, 0.5, gutter],
      [0.85, 3.67, top],
    ],
    [
      [-8.36, -2.65, top],
      [-5.2, 0.5, gutter],
      [4, 0.5, gutter],
      [0.85, -2.65, top],
    ],
  ];

  const lower: Vec[][] = [
    [
      [12.03, 6.74, 7.86],
      [12.03, -1.74, 7.86],
      [8.3, 2.5, 9.48],
    ],
    [
      [12.03, 6.74, 7.86],
      [8.3, 2.5, 9.48],
      [2.2, 2.5, 9.48],
      [4.3, 6.74, 7.86],
    ],
    [
      [12.03, -1.74, 7.86],
      [8.3, 2.5, 9.48],
      [2.2, 2.5, 9.48],
      [4.3, -1.74, 7.86],
    ],
  ];

  for (const piece of [...main, ...lower]) roof(b, piece.map(at), SHEET);

  // The lead between the two ranges.
  b.use(0x5c5c5c);
  b.polygon(
    at([0, 0.5, 0]),
    (
      [
        [-5.3, 0.86, gutter + 0.06],
        [-5.3, 0.14, gutter + 0.06],
        [4, 0.3, gutter + 0.06],
        [4, 0.7, gutter + 0.06],
      ] satisfies Vec[]
    ).map(at)
  );

  // Gutters round the edge.
  const line: Place[] = [
    [4.33, 8.65],
    [-2.65, 8.65],
    [-2.65, 7.2],
    [-4.82, 7.2],
    [-4.82, 8.7],
    [-11.94, 8.7],
    [-11.94, -6.2],
    [4.33, -6.2],
    [4.33, 8.65],
  ];

  b.use(TRIM);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i], line[i - 1]].map(([s, w]) => plan(s, w));
    const e = new Elevation(b, p, q);
    e.block([-0.05, e.length + 0.05], [8.26, 8.42], 0.05, -0.05);
  }

  const rim: Place[] = [
    [4.33, 6.74],
    [12.03, 6.74],
    [12.03, -1.74],
    [4.33, -1.74],
  ];

  for (let i = 1; i < rim.length; i++) {
    const e = new Elevation(b, plan(...rim[i - 1]), plan(...rim[i]));
    e.block([0, e.length + 0.05], [7.74, 7.9], 0.05, -0.05);
  }

  // Caps along the ridges.
  b.use(RIB);
  b.sides = 6;

  for (const [p, q] of [
    [
      [-8.36, 5.15, top],
      [-8.36, -2.65, top],
    ],
    [
      [-8.36, 3.67, top],
      [0.85, 3.67, top],
    ],
    [
      [0.85, 5.1, top],
      [0.85, 3.67, top],
    ],
    [
      [-8.36, -2.65, top],
      [0.85, -2.65, top],
    ],
    [
      [8.3, 2.5, 9.48],
      [2.2, 2.5, 9.48],
    ],
  ] satisfies [Vec, Vec][])
    b.cylinder(at(p), at(q), 0.08);

  b.sides = 8;
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  block(b, glass, [NORTH, INNER[0]], {
    windows: [-9.5, -7.5],
    at: [-10.25, -6.55],
    seed: 5,
  });
  block(b, glass, [INNER[1], SOUTH], {
    windows: [-0.14, 2.06],
    at: [-0.95, 2.75],
    seed: 23,
  });
  middle(b, glass);
  north(b, glass);
  east(b, glass);
  wing(b, glass);
  roofs(b);

  return { solid: b.build(), glass: glass.build() };
}

export const bishopsCourt: Civic = {
  id: "bishops-court",
  name: "Bishopscourt",
  osm: 260681346,
  site: [1749086.3, 5429005.5, 12.3],
  instead: "building",
  create,
};
