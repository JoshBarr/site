import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { light, strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { rod } from "./shopParts";
import { grey, lit } from "./thorndonParts";
import type { Civic } from "./types";

// The brew tower of the old Thorndon Brewery, 41 Murphy Street, 1915, by
// William Turnbull: red brick with cream bands, great round-headed windows
// under its cornice, and a gable to the south-east over the stairs. The rest of
// the brewery came down about 1989, and a supermarket stands against it.
//
// All of it is modelled. Its plan, its roofs and its heights are off the
// council's block of 2022. The fronts are off Michal Klajban's three photos on
// Heritage New Zealand's list, and the council's photos from the air, which
// show all four sides.
//
// Guessed: the lowest storey, which is behind the ramp's wall, and how far out
// the glass roofs over the way in come. The shop's hanging sign and the faded
// letters by the north-west corner, which can't be read, are left out.

const BRICK = 0x6a;
const CREAM = 0xb0b0b0;
const TOPS = 0xa0a0a0;
const PLASTER = 0x9a9a9a;
const STEEL = 0x545454;
const PIPE = 0x4a4a4a;
const ROOF = { paint: 0xa6a6a6, line: 0x969696, ribs: 0, under: 0x808080 };

/** Its south corner, and a place so far along the south-east front and back. */
const CORNER: Place = [-3.92, 9.39];

const plan = (u: number, deep: number): Place => [
  CORNER[0] + u * 0.911 - deep * 0.413,
  CORNER[1] - u * 0.412 - deep * 0.911,
];

const WIDE = 13.4;

/** How far back the tall part goes, and all of it. */
const TALL = 13.7;
const LONG = 24.78;

/** The bands between the floors, and the ledge over the plaster. */
const BANDS: readonly Span[] = [
  [11.9, 12.35],
  [7.78, 8.24],
];

const LEDGE = 4.05;
const CORNICE = 15.3;

/** What a front has, along it: its piers and its windows. */
interface Front {
  /** Each pier, and how far out it is. */
  piers: readonly (readonly [span: Span, out: number])[];
  /** The middles of the bays with pairs of windows under a wide arch. */
  wide: readonly number[];
  /** The middle of the one between them, with a window to a floor. */
  single?: number;
}

/** Steel windows of small panes. */
function steel(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  across: number,
  rows: number,
  glow = 0x60
) {
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const top = high - (hole.rise ?? 0) * 0.4;
  light(e, glass, hole, { v: -0.06, across: 1, glow: lit(e, hole, glow) });
  e.b.use(STEEL);

  for (let i = 1; i < across; i++) {
    const u = l + ((r - l) * i) / across;
    strip(e, [u - 0.018, u + 0.018], [low, top], -0.045);
  }

  for (let i = 1; i < rows; i++) {
    const y = low + ((high - low) * i) / rows;
    strip(e, [l, r], [y - 0.018, y + 0.018], -0.045);
  }

  for (const u of [l, r - 0.04]) strip(e, [u, u + 0.04], [low, top], -0.045);
}

const sill = (e: Elevation, [l, r]: Span, y: number) => {
  e.b.use(CREAM);
  e.block([l - 0.14, r + 0.14], [y - 0.17, y], 0.14);
};

/** The cornice, with blocks under it, along a front `v` m out. */
function cornice(e: Elevation, [l, r]: Span, v = 0) {
  const { b } = e;
  b.use(CREAM);
  e.moulding(
    [l, r],
    [
      [v, CORNICE - 0.12],
      [v + 0.12, CORNICE - 0.06],
      [v + 0.12, CORNICE + 0.22],
    ]
  );
  e.row(
    [l + 0.06, r - 0.06],
    [CORNICE + 0.02, CORNICE + 0.22],
    v + 0.52,
    0.46,
    0.19,
    v + 0.12
  );
  e.moulding(
    [l, r],
    [
      [v, CORNICE + 0.22],
      [v + 0.6, CORNICE + 0.22],
      [v + 0.62, CORNICE + 0.36],
      [v + 0.76, CORNICE + 0.46],
      [v + 0.76, CORNICE + 0.58],
    ]
  );
  b.use(TOPS);
  e.moulding(
    [l, r],
    [
      [v + 0.76, CORNICE + 0.58],
      [v, CORNICE + 0.74],
    ]
  );
}

/** A panel in a cream frame at the top of a pier, and the block it stands on. */
function panel(e: Elevation, [l, r]: Span, v: number) {
  const { b } = e;
  const wide = 0.12;
  b.use(CREAM);
  e.block([l, l + wide], [13.55, CORNICE - 0.1], v + 0.07, v, "upright");
  e.block([r - wide, r], [13.55, CORNICE - 0.1], v + 0.07, v, "upright");
  e.block([l, r], [CORNICE - 0.34, CORNICE - 0.1], v + 0.07, v);
  e.block([l - 0.06, r + 0.06], [13.3, 13.55], v + 0.12, v);
  e.block([l + 0.08, r - 0.08], [13.06, 13.3], v + 0.07, v);
}

/** A round arch in cream over a window, with a big keystone. */
function arch(e: Elevation, u: number, spring: number, radius: number, v = 0) {
  const { b } = e;
  b.use(CREAM);
  e.surround(
    {
      u: [u - radius, u + radius],
      y: [spring - 0.2, spring + radius],
      rise: radius,
    },
    0.24,
    v + 0.15,
    v
  );
  const crown = spring + radius;
  e.shape(
    [
      [u - 0.13, crown - 0.12],
      [u + 0.13, crown - 0.12],
      [u + 0.2, crown + 0.42],
      [u - 0.2, crown + 0.42],
    ],
    v + 0.28,
    v
  );
}

/** Three floors of a front in brick, from the ledge up to the cornice. */
function front(
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  { piers, wide, single }: Front
) {
  const { b } = e;
  const half = 0.43;

  const pairs = wide.flatMap((u) => [u - 0.76, u + 0.76]);
  const middles = single === undefined ? pairs : [...pairs, single];

  const third = middles.map((u): Opening => ({
    u: [u - half, u + half],
    y: [9.32, 11.28],
    rise: 0.13,
  }));

  const second = middles.map((u): Opening => ({
    u: [u - half, u + half],
    y: [5.24, 7.3],
  }));

  const great = wide.map((u): Opening => ({
    u: [u - 1.16, u + 1.16],
    y: [12.98, 14.84],
    rise: 1.16,
  }));

  const lone: Opening[] =
    single === undefined
      ? []
      : [
          {
            u: [single - half, single + half],
            y: [12.98, 14.74],
            rise: half,
          },
        ];

  b.use(grey(BRICK));
  e.skin(
    [l, r],
    [LEDGE, CORNICE],
    0,
    [...third, ...second, ...great, ...lone],
    -0.1
  );

  for (const hole of third) {
    steel(e, glass, hole, 3, 5);
    b.use(0x767676);
    e.surround({ ...hole, y: [11.14, 11.28] }, 0.24, 0.012, 0);
  }

  for (const hole of second) {
    steel(e, glass, hole, 3, 5, 0x78);
    b.use(0x767676);
    e.shape(
      [
        [hole.u[0] - 0.02, 7.3],
        [hole.u[1] + 0.02, 7.3],
        [hole.u[1] + 0.14, 7.66],
        [hole.u[0] - 0.14, 7.66],
      ],
      0.012
    );
  }

  for (const [i, hole] of great.entries()) {
    const u = wide[i];
    steel(e, glass, hole, 9, 5, 0x70);
    b.use(grey(BRICK - 6));

    // Brick between the three lights of it.
    for (const at of [u - 0.52, u + 0.52])
      e.block([at - 0.13, at + 0.13], [12.98, 14.72], -0.01, -0.08);

    arch(e, u, 13.72, 1.32);
    sill(e, [u - 1.16, u + 1.16], 12.98);
    b.use(CREAM);

    for (const at of [u - 1, u + 1])
      e.block([at - 0.16, at + 0.16], [12.62, 12.82], 0.1);
  }

  for (const hole of lone) {
    steel(e, glass, hole, 3, 5, 0x70);
    arch(e, (hole.u[0] + hole.u[1]) / 2, 14.28, 0.58);
    sill(e, [hole.u[0], hole.u[1]], 12.98);
    b.use(CREAM);

    for (const side of [-1, 1]) {
      const at = (hole.u[0] + hole.u[1]) / 2 + side * 0.78;
      e.block([at - 0.24, at + 0.24], [13.72, 14.08], 0.13);
      e.block([at - 0.14, at + 0.14], [13.5, 13.72], 0.09);
    }
  }

  for (const y of [9.32, 5.24]) {
    for (const u of wide) sill(e, [u - 0.76 - half, u + 0.76 + half], y);

    if (single !== undefined) sill(e, [single - half, single + half], y);
  }

  // The piers, with every band stepped out round them.
  b.use(CREAM);

  for (const band of BANDS) e.block([l, r], band, 0.05);

  for (const [[from, to], out] of piers) {
    b.use(grey(BRICK + 3));
    e.block([from, to], [LEDGE, CORNICE], out, 0, "upright");
    b.use(CREAM);

    for (const band of BANDS) e.block([from, to], band, out + 0.05);

    if (out > 0.2) {
      const middle = (from + to) / 2;
      const span = Math.min((to - from) / 2 - 0.14, 0.4);
      panel(e, [middle - span, middle + span], out);
    }
  }

  // The plaster under them, and its ledge.
  b.use(PLASTER);
  strip(e, [l, r], [-5.6, LEDGE], 0.05);

  for (const [[from, to], out] of piers)
    e.block([from, to], [-5.6, LEDGE], out + 0.05, 0.05, "upright");

  const steps: readonly (readonly [Span, number])[] = [[[l, r], 0], ...piers];

  for (const [[from, to], out] of steps)
    e.moulding(
      [from, to],
      [
        [out + 0.05, LEDGE - 0.18],
        [out + 0.2, LEDGE - 0.02],
        [out + 0.2, LEDGE + 0.1],
        [out, LEDGE + 0.24],
      ]
    );
}

/** The parapet over the cornice, with a pier over each of the front's. */
function parapet(e: Elevation, [l, r]: Span, piers: readonly Span[]) {
  const { b } = e;
  const foot = CORNICE + 0.6;
  b.use(grey(BRICK));
  e.block([l, r], [foot, 17.12], 0, -0.36, "upright");
  e.face(
    [
      [l, foot, -0.36],
      [r, foot, -0.36],
      [r, 17.12, -0.36],
      [l, 17.12, -0.36],
    ],
    [0, 0, -1]
  );
  b.use(CREAM);
  e.block([l, r], [17.12, 17.26], 0.08, -0.44);

  for (const [from, to] of piers) {
    b.use(grey(BRICK + 3));
    e.block([from, to], [foot, 17.4], 0.12, -0.4, "upright");
    b.use(CREAM);
    e.block([from - 0.06, to + 0.06], [17.36, 17.6], 0.2, -0.5);
  }

  // The rail for whoever's on the roof.
  b.use(PIPE);
  rod(e, [l, 18.1, -0.6], [r, 18.1, -0.6], 0.03);

  for (const [from, to] of piers)
    rod(e, [(from + to) / 2, 17, -0.6], [(from + to) / 2, 18.1, -0.6], 0.03);
}

const SIDE_PIERS: readonly (readonly [Span, number])[] = [
  [[0, 1.25], 0.24],
  [[4.25, 5.45], 0.24],
  [[5.45, 6.12], 0.12],
  [[7.72, 8.35], 0.12],
  [[8.35, 9.5], 0.24],
  [[12.5, TALL], 0.24],
];

/** A gable that stands up over a wall, and what's behind it. */
function gable(
  e: Elevation,
  line: readonly Span[],
  foot: number,
  thick: number
) {
  const { b } = e;

  for (const [v, way] of [
    [0, 1],
    [-thick, -1],
  ]) {
    b.use(way > 0 ? grey(BRICK) : 0x7c7c7c);

    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];

      if (q[0] - p[0] < 1e-3) continue;

      e.face(
        [
          [p[0], foot, v],
          [q[0], foot, v],
          [q[0], q[1], v],
          [p[0], p[1], v],
        ],
        [0, 0, way]
      );
    }
  }

  // Its coping, a piece to each slope.
  b.use(CREAM);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    if (q[0] - p[0] < 1e-3) continue;

    e.band([p, q], 0.16, 0.16, -thick - 0.08);
    e.band(
      [
        [p[0], p[1] - 0.26],
        [q[0], q[1] - 0.26],
      ],
      0.26,
      0.06,
      0
    );
  }
}

/** The gables to the south-east and the north-west, with a half-round light. */
function ends(b: ModelBuilder, e: Elevation, stones: boolean) {
  const middle = WIDE / 2;

  gable(
    e,
    [
      [1.25, 17.3],
      [middle - 0.9, 19.5],
      [middle - 0.9, 20],
      [middle + 0.9, 20],
      [middle + 0.9, 19.5],
      [WIDE - 1.25, 17.3],
    ],
    CORNICE,
    0.42
  );

  for (const [from, to] of [
    [0, 1.25],
    [WIDE - 1.25, WIDE],
  ]) {
    b.use(grey(BRICK + 3));
    e.block([from, to], [CORNICE, 17.4], 0.12, -0.42, "upright");
    b.use(CREAM);
    e.block([from - 0.06, to + 0.06], [17.36, 17.6], 0.2, -0.5);
  }

  const [foot, radius] = [16.72, 1.24];
  b.use(0x484848, 0x101010);

  const curve = Array.from({ length: 13 }, (_, i): Span => {
    const angle = (Math.PI * i) / 12;

    return [middle + Math.cos(angle) * radius, foot + Math.sin(angle) * radius];
  });

  e.face(
    curve.map(([u, y]): Vec => [u, y, 0.02]),
    [0, 0, 1]
  );
  b.use(STEEL + 0x202020);

  for (let i = -3; i <= 3; i++) {
    const u = middle + i * 0.32;
    const high = Math.sqrt(radius ** 2 - (i * 0.32) ** 2);
    strip(e, [u - 0.06, u + 0.06], [foot, foot + high], 0.03);
  }

  b.use(CREAM);

  if (!stones) {
    e.band(curve.toReversed(), 0.3, 0.14, 0);
    e.block([middle - 1.6, middle + 1.6], [foot - 0.2, foot], 0.18);

    return;
  }

  // Its stones are long and short by turns, with a great one at the top.
  const count = 9;

  for (let i = 0; i < count; i++) {
    const [from, to] = [i + 0.08, i + 0.92].map((k) => (Math.PI * k) / count);
    const far = i === 4 ? radius + 1 : radius + (i % 2 ? 0.34 : 0.58);
    const lean = i === 4 ? 0.04 : 0;

    const at = (angle: number, size: number): Span => [
      middle + Math.cos(angle) * size,
      foot + Math.sin(angle) * size,
    ];

    e.shape(
      [
        at(from + lean, radius - 0.06),
        at(to - lean, radius - 0.06),
        at(to - lean, far),
        at(from + lean, far),
      ],
      i === 4 ? 0.3 : 0.18
    );
  }
}

/** The stairs, which stand out from the middle of the south-east front. */
function stairs(b: ModelBuilder, glass: PaneBuilder) {
  const [l, r] = [4.43, 8.9];
  const out = 2.73;
  const e = new Elevation(b, plan(l, -out), plan(r, -out));
  const wide = e.length;
  const middle = wide / 2;

  const top: Opening = {
    u: [middle - 0.46, middle + 0.46],
    y: [13.4, 14.86],
    rise: 0.46,
  };

  const slits: Opening[] = [
    { u: [middle - 0.24, middle + 0.24], y: [9.32, 10.75] },
    { u: [middle - 0.24, middle + 0.24], y: [5.24, 6.75] },
  ];

  const low: Opening = {
    u: [middle - 0.5, middle + 0.5],
    y: [0.8, 2.4],
    rise: 0.16,
  };

  b.use(grey(BRICK));
  e.skin([0, wide], [LEDGE, CORNICE], 0, [top, ...slits], -0.1);
  steel(e, glass, top, 4, 5, 0x80);
  arch(e, middle, 14.32, 0.6);
  b.use(CREAM);

  for (const at of [middle - 0.78, middle + 0.78]) {
    e.block([at - 0.2, at + 0.2], [13.72, 14.12], 0.13);
    e.block([at - 0.11, at + 0.11], [13.52, 13.72], 0.09);
  }

  sill(e, [top.u[0], top.u[1]], 13.4);

  for (const hole of slits) {
    steel(e, glass, hole, 2, 4, 0x80);
    sill(e, [hole.u[0] - 0.3, hole.u[1] + 0.3], hole.y[0]);
  }

  b.use(PLASTER);
  e.skin([0, wide], [-5.6, LEDGE], 0.05, [low], -0.06);
  steel(e, glass, low, 3, 3, 0x90);

  const sides = [
    new Elevation(b, plan(l, 0), plan(l, -out)),
    new Elevation(b, plan(r, -out), plan(r, 0)),
  ];

  for (const side of sides) {
    b.use(grey(BRICK));
    strip(side, [0, out], [LEDGE, CORNICE], 0);
    b.use(PLASTER);
    strip(side, [0, out], [-5.6, LEDGE], 0.05);
  }

  for (const [f, spans] of [
    [
      e,
      [
        [0, 1.16],
        [wide - 1.16, wide],
      ],
    ],
    [sides[0], [[out - 1.16, out]]],
    [sides[1], [[0, 1.16]]],
  ] as const) {
    const long = f.length;

    for (const [from, to] of spans) {
      b.use(grey(BRICK + 3));
      f.block([from, to], [LEDGE, CORNICE], 0.14, 0, "upright");
      b.use(PLASTER);
      f.block([from, to], [-5.6, LEDGE], 0.18, 0.05, "upright");
      b.use(CREAM);

      for (const band of BANDS) f.block([from, to], band, 0.19);

      const at = (from + to) / 2;
      panel(f, [at - 0.52, at - 0.06], 0.14);
      panel(f, [at + 0.06, at + 0.52], 0.14);
    }

    b.use(CREAM);

    for (const band of BANDS) f.block([0, long], band, 0.05);

    // The top one's doubled here, up at the sill.
    f.block([0, long], [12.86, 13.1], 0.05);
    b.use(PLASTER);
    f.moulding(
      [f === e ? -0.2 : 0, f === e ? long + 0.2 : long],
      [
        [0.05, LEDGE - 0.18],
        [0.3, LEDGE - 0.02],
        [0.3, LEDGE + 0.1],
        [0, LEDGE + 0.24],
      ]
    );
  }

  cornice(e, [-0.72, wide + 0.72], 0.04);
  cornice(sides[0], [0, out + 0.72], 0.04);
  cornice(sides[1], [-0.72, out], 0.04);
  b.use(TOPS);
  b.polygon(e.at([middle, 0, -1]), [
    e.at([-0.05, CORNICE + 0.74, 0.05]),
    e.at([wide + 0.05, CORNICE + 0.74, 0.05]),
    e.at([wide + 0.05, CORNICE + 0.95, -out]),
    e.at([-0.05, CORNICE + 0.95, -out]),
  ]);
}

/** The lower part behind, with a round window in the gable at each end. */
function rear(b: ModelBuilder, glass: PaneBuilder) {
  const middle = (TALL + LONG) / 2 + 0.05;

  for (const flip of [false, true]) {
    // Both are counted from the tall part, whichever way they run.
    const e = flip
      ? new Elevation(b, plan(0.1, LONG), plan(0.1, 0))
      : new Elevation(b, plan(WIDE - 0.1, 0), plan(WIDE - 0.1, LONG));

    const at = (deep: number) => (flip ? LONG - deep : deep);

    const across = (from: number, to: number): Span =>
      flip ? [at(to), at(from)] : [at(from), at(to)];

    const windows: Opening[] = [
      { u: across(14.95, 15.8), y: [9.4, 11.4], rise: 0.13 },
      ...(flip ? [] : [{ u: across(14.95, 15.8), y: [5.6, 7.3] } as const]),
    ];

    b.use(grey(BRICK));
    e.skin(across(TALL, LONG), [LEDGE, 13.2], 0, windows, -0.1);

    for (const hole of windows) {
      steel(e, glass, hole, 3, 5);
      sill(e, [hole.u[0], hole.u[1]], hole.y[0]);
    }

    b.use(PLASTER);
    strip(e, across(TALL, LONG), [-5.6, LEDGE], 0.02);
    b.use(CREAM);
    e.block(across(TALL, LONG), [LEDGE - 0.05, LEDGE + 0.14], 0.12);

    for (const band of BANDS) e.block(across(TALL, LONG), band, 0.06);

    e.moulding(across(TALL, LONG), [
      [0.02, 12.72],
      [0.2, 12.84],
      [0.24, 12.98],
      [0.02, 13.06],
    ]);

    const slope: Span[] = [
      [TALL, 13.4],
      [middle - 0.82, 16.05],
      [middle - 0.82, 16.6],
      [middle + 0.82, 16.6],
      [middle + 0.82, 16.05],
      [LONG - 1.2, 13.4],
    ];

    const line = slope.map(([deep, y]): Span => [at(deep), y]);
    gable(e, flip ? line.toReversed() : line, 13, 0.36);

    for (const span of [across(LONG - 1.2, LONG)]) {
      b.use(grey(BRICK + 3));
      e.block(span, [LEDGE, 14], 0.08, -0.36, "upright");
      b.use(CREAM);
      e.block([span[0] - 0.05, span[1] + 0.05], [13.98, 14.22], 0.2, -0.45);
    }

    // The eye, on a sill, with a stone at its top and sides.
    const u = at(middle);
    b.use(CREAM);
    e.disc(u, 14.5, 1.02, 0.12, { sides: 20, back: 0 });
    b.use(0x383838, 0x303030);
    e.disc(u, 14.5, 0.72, 0.13, { sides: 20 });
    b.use(STEEL);
    strip(e, [u - 0.72, u + 0.72], [14.48, 14.52], 0.14);
    strip(e, [u - 0.02, u + 0.02], [13.78, 15.22], 0.14);
    b.use(CREAM);
    e.block([u - 1.05, u + 1.05], [13.42, 13.62], 0.2);
    e.block([u - 0.16, u + 0.16], [15.36, 15.86], 0.22);

    for (const side of [-1, 1])
      e.block(
        [u + side * 1.08 - 0.16, u + side * 1.08 + 0.16],
        [14.38, 14.62],
        0.16
      );
  }

  // The plain wall over the supermarket's roof.
  const e = new Elevation(b, plan(WIDE - 0.1, LONG), plan(0.1, LONG));
  const long = e.length;
  b.use(grey(BRICK + 6));
  strip(e, [0, long], [-5.6, 14.05], 0);
  b.use(CREAM);
  e.block([-0.05, long + 0.05], [14.05, 14.22], 0.12, -0.4);
  e.block([0, long], [12.36, 12.5], 0.1);
  e.block([0, long], [11.9, 12.2], 0.06);
  e.block([0, long], [8, 8.4], 0.08);
  b.use(grey(BRICK - 8));

  for (const u of [3.9, 7.95])
    strip(e, [u - 0.03, u + 0.03], [8.4, 11.9], 0.01);

  for (const u of [0, long - 0.9]) {
    b.use(grey(BRICK + 9));
    e.block([u, u + 0.9], [8.4, 14], 0.08, 0, "upright");
  }

  const top = 15;
  const ridge = middle - 0.2;

  const at = (u: number, deep: number, y: number): Vec => {
    const [x, z] = plan(u, deep);

    return [x, y, z];
  };

  roof(
    b,
    [
      at(0.4, TALL, 13.15),
      at(WIDE - 0.4, TALL, 13.15),
      at(WIDE - 0.4, ridge, top),
      at(0.4, ridge, top),
    ],
    ROOF
  );
  roof(
    b,
    [
      at(0.4, ridge, top),
      at(WIDE - 0.4, ridge, top),
      at(WIDE - 0.4, LONG - 0.35, 13.1),
      at(0.4, LONG - 0.35, 13.1),
    ],
    ROOF
  );
}

/** The roof of the tall part, and the eight-sided vent on its ridge. */
function above(b: ModelBuilder) {
  const at = (u: number, deep: number, y: number): Vec => {
    const [x, z] = plan(u, deep);

    return [x, y, z];
  };

  const middle = WIDE / 2;

  for (const [p, q] of [
    [0.3, middle],
    [middle, WIDE - 0.3],
  ])
    roof(
      b,
      [
        at(p, 0.4, p < 1 ? 16.85 : 19.05),
        at(q, 0.4, q > middle ? 16.85 : 19.05),
        at(q, TALL - 0.4, q > middle ? 16.85 : 19.05),
        at(p, TALL - 0.4, p < 1 ? 16.85 : 19.05),
      ],
      ROOF
    );

  const [x, z] = [-0.62, 0.29];

  const ring = (radius: number, y: number): Vec[] =>
    Array.from({ length: 8 }, (_, i) => {
      const angle = ((i + 0.5) / 8) * Math.PI * 2 + 0.42;

      return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
    });

  b.use(0x7c7c7c);
  b.loft([ring(1.05, 18.4), ring(1.05, 20.9)], { caps: false });
  b.use(0x5c5c5c);

  for (const y of [19.5, 19.85, 20.2, 20.55])
    b.loft([ring(1.09, y), ring(1.09, y + 0.12)], { caps: false });

  b.use(0x8c8c8c);
  b.loft([ring(1.5, 20.9), ring(1.5, 21.02), ring(0.12, 22.1)]);
  b.use(PIPE);
  b.sides = 6;
  b.cylinder([x, 22, z], [x, 22.9, z], 0.05);
  b.cylinder([x, 22.35, z], [x, 22.5, z], 0.2);
  b.cylinder([x, 22.85, z], [x, 23.1, z], 0.13);
  b.sides = 8;
}

/** Three glass roofs that step down over the way into the supermarket. */
function canopies(b: ModelBuilder, e: Elevation) {
  for (const [near, far, high, out] of [
    [8.5, 13.3, 6.55, 2.5],
    [4.6, 8.4, 4.8, 2.4],
    [0.4, 4.5, 3.35, 2.6],
  ]) {
    const [l, r] = [LONG - far, LONG - near];
    const low = high - 1.95;

    for (const way of [1, -1]) {
      b.use(way > 0 ? 0x8c8c8c : 0x747474);
      e.face(
        [
          [l, low, out],
          [r, low, out],
          [r, high, 0.3],
          [l, high, 0.3],
        ],
        [0, way * (out - 0.3), way * 1.95]
      );
    }

    b.use(0xa8a8a8);
    const n = Math.round((r - l) / 0.6);

    for (let i = 0; i <= n; i++) {
      const u = l + ((r - l) * i) / n;
      rod(e, [u, low + 0.03, out], [u, high + 0.03, 0.3], 0.03);
    }

    b.use(0x646464);
    rod(e, [l, low, out], [r, low, out], 0.06);
    rod(e, [l, high, 0.3], [r, high, 0.3], 0.06);

    for (const u of [l + 0.1, r - 0.1]) {
      rod(e, [u, low, out], [u, low - 0.3, 0.3], 0.05);
      rod(e, [u, -5, out - 0.1], [u, low, out - 0.1], 0.05);
    }
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const south = new Elevation(b, plan(0, 0), plan(WIDE, 0));
  front(south, glass, [0, WIDE], {
    piers: [
      [[0, 1.25], 0.24],
      [[WIDE - 1.25, WIDE], 0.24],
    ],
    wide: [2.72, WIDE - 2.72],
  });

  for (const u of [2, 3.5, WIDE - 3.5, WIDE - 2]) {
    b.use(PLASTER);

    const hole: Opening = {
      u: [u - 0.45, u + 0.45],
      y: [0.8, 2.3],
      rise: 0.16,
    };

    e2(south, glass, hole);
  }

  cornice(south, [-0.9, WIDE + 0.9], 0.2);
  ends(b, south, true);
  stairs(b, glass);

  const east = new Elevation(b, plan(WIDE, 0), plan(WIDE, LONG));
  const middles = [2.68, 11];
  front(east, glass, [0, TALL], {
    piers: SIDE_PIERS,
    wide: middles,
    single: 6.92,
  });
  cornice(east, [-0.9, TALL + 0.3], 0.2);

  const west = new Elevation(b, plan(0, LONG), plan(0, 0));
  front(west, glass, [LONG - TALL, LONG], {
    piers: SIDE_PIERS.map(([[l, r], out]) => [[LONG - r, LONG - l], out]),
    wide: middles.map((deep) => LONG - deep),
    single: LONG - 6.92,
  });
  cornice(west, [LONG - TALL - 0.3, LONG + 0.9], 0.2);

  const tops = SIDE_PIERS.flatMap(([span, out]) => (out > 0.2 ? [span] : []));
  parapet(east, [0, TALL], tops);
  parapet(
    west,
    [LONG - TALL, LONG],
    tops.map(([l, r]): Span => [LONG - r, LONG - l])
  );

  // Its back wall, over the lower part's roof.
  const north = new Elevation(b, plan(WIDE, TALL), plan(0, TALL));
  b.use(grey(BRICK));
  strip(north, [0, WIDE], [12.8, CORNICE], 0);
  ends(b, north, false);

  // Downpipes on both long sides.
  b.use(PIPE);

  for (const [e, u] of [
    [east, 4.72],
    [west, LONG - 4.72],
    [west, LONG - TALL - 0.35],
  ] as const)
    e.block([u - 0.08, u + 0.08], [LEDGE, 15.1], 0.42, 0.28);

  rear(b, glass);
  above(b);
  canopies(b, west);

  return { solid: b.build(), glass: glass.build() };
}

/** A window in the plaster, set in a dark reveal over the wall's own face. */
function e2(e: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = e;
  b.use(0x7c7c7c);
  e.surround(hole, 0.06, 0.1, 0.04);
  light(e, glass, hole, { v: 0.1, across: 1, glow: 0x88 });
  b.use(STEEL);
  const [l, r] = hole.u;
  const [low, high] = hole.y;

  for (const t of [1 / 3, 2 / 3]) {
    const u = l + (r - l) * t;
    strip(e, [u - 0.018, u + 0.018], [low, high - 0.06], 0.112);
    const y = low + (high - low) * t;
    strip(e, [l, r], [y - 0.018, y + 0.018], 0.112);
  }
}

export const brewTower: Civic = {
  id: "brew-tower",
  name: "Thorndon Brew Tower",
  osm: 1160968188,
  site: [1748968.6, 5429252.8, 18.4],
  instead: "building",
  // The council has it in one block with the supermarket, which stays.
  joined: true,
  gone: [
    {
      outline: [
        plan(-4.1, -0.9),
        plan(4.2, -0.9),
        plan(4.2, -3),
        plan(9.2, -3),
        plan(9.2, -0.4),
        plan(WIDE + 0.5, -0.4),
        plan(WIDE + 0.5, LONG + 0.4),
        plan(-0.4, LONG + 0.4),
        plan(-0.4, 13.2),
        plan(-4.1, 10),
      ],
      high: 24,
    },
  ],

  create,
};
