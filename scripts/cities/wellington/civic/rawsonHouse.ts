import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { balustrade, course, moved, scroll } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { arched, around, bar, patch } from "./officeFronts";
import { railing } from "./orientalParts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { windows } from "./terraceParts";
import type { Civic } from "./types";

// Rawson House at 97 The Terrace: rooms and a surgery of 1908 for a dentist,
// two floors to The Terrace and four down the hill on Woodward Street. It's
// red brick, with white dressings round every window and a white cornice deep
// enough to walk on, under a metal mansard added since. All of it's modelled
// here, up to the wall of the taller building it leans on.
//
// Off the photos with two adverts to let it, one from The Terrace and one
// from below on Woodward Street, and a look up that street by Nil NZ on
// Wikimedia Commons (2026). Heights and the dormers of the north and the east
// are off the council's photos of 2022.
//
// Guessed: the side to the lane at the back, which has only its bands, and
// what's behind the garden by the corner.

const BRICK = 0x626262;
const COURSE = 0x4c4c4c;
const WHITE = 0xbcbcbc;
const SHADE = 0xa2a2a2;
const METAL = 0x949494;
const SEAM = 0x7a7a7a;
const GUTTER = 0x545454;
const IRON = 0x3c3c3c;

/** The corner by the lane, and the ways west along the street and south. */
const FROM: Place = [11.05, -3.43];
const WEST: Place = [-0.981, -0.194];

/** `u` m west from the corner by the lane, and `v` m south. */
const at = (u: number, v: number): Place => [
  FROM[0] + u * WEST[0] + v * WEST[1],
  FROM[1] + u * WEST[1] - v * WEST[0],
];

/** Where the upper floors start, the corner that's cut off, and the back. */
const [UPPER, CUT, FRONT, TURN, BACK] = [3.65, 20.39, 21.55, 1.31, 11.42];

/** The band over the lower floors, the soffit, the gutter and the roof. */
const [BAND, SOFFIT, EAVES, ROOF] = [6.2, 11.4, 12.5, 15.25];

/** How far in the mansard's head is from its foot. */
const LEAN = 1.15;

/** Where the slope of the mansard is at a height. */
const slope = (y: number) =>
  -LEAN * Math.min(1, Math.max(0, (y - EAVES) / (ROOF - EAVES)));

interface Stack {
  u: Span;
  lights: number;
  /** What's under its upper window. */
  rail: "stone" | "iron";
  door?: boolean;
}

const ON_FRONT: Stack[] = [
  { u: [0.45, 1.85], lights: 1, rail: "stone" },
  { u: [2.7, 4.2], lights: 1, rail: "stone" },
  { u: [4.5, 6], lights: 1, rail: "stone" },
  { u: [7.5, 9.2], lights: 1, rail: "stone", door: true },
];

const ON_CUT: Stack[] = [{ u: [0.15, 1.6], lights: 1, rail: "stone" }];

const ON_STREET: Stack[] = [
  { u: [4.9, 7.1], lights: 2, rail: "stone" },
  { u: [8.05, 10.1], lights: 2, rail: "iron" },
  { u: [12.3, 15.4], lights: 3, rail: "iron" },
  { u: [18.7, 20.15], lights: 1, rail: "stone" },
];

/** The windows of a stack between its white posts, on both floors. */
function openings({ u: [l, r], lights, door }: Stack) {
  const [from, to] = [l + 0.27, r - 0.27];
  const wide = (to - from + 0.16) / lights;

  const spans = Array.from({ length: lights }, (_, i): Span => [
    from + i * wide,
    from + (i + 1) * wide - 0.16,
  ]);

  const upper = spans.map((u): Opening => ({ u, y: [9.72, 11.2] }));

  const lower = door ? [] : spans.map((u): Opening => ({ u, y: [6.35, 8.2] }));

  return { upper, lower, spans };
}

/** A plainer bracket than a scroll, for the sides seen from further off. */
const bracket = (e: Elevation, u: number, [low, high]: Span, deep: number) =>
  e.moulding(around(u, 0.09), [
    [0, low],
    [deep * 0.45, low + (high - low) * 0.25],
    [deep, low + (high - low) * 0.75],
    [deep, high],
  ]);

/** What's white round a stack's windows, and the balcony between them. */
function dress(e: Elevation, glass: PaneBuilder, stack: Stack) {
  const { b } = e;
  const { u, rail, door } = stack;
  const [l, r] = u;
  const { upper, lower, spans } = openings(stack);
  windows(e, glass, upper, { v: -0.16, across: 1, lit: 0.5 });
  windows(e, glass, lower, { v: -0.16, across: 1, lit: 0.6 });
  b.use(WHITE);

  // Transoms, and the posts between lights that share a stack.
  for (const { u: hole, y } of [...upper, ...lower]) {
    const over = y[1] - 0.42;
    e.block(hole, [over, over + 0.12], -0.02, -0.16);
    bar(e, hole, [y[0], y[0] + 0.08], -0.08, -0.16);
    patch(
      e,
      hole,
      [y[0] + (over - y[0]) / 2, y[0] + (over - y[0]) / 2 + 0.06],
      -0.14
    );
  }

  const floors: Span[] = door
    ? [[9.7, SOFFIT]]
    : [
        [9.7, SOFFIT],
        [BAND, 8.55],
      ];

  for (const y of floors) {
    for (const post of [
      [l, l + 0.27],
      [r - 0.27, r],
    ] satisfies Span[])
      e.block(post, y, 0.1, 0, "upright");

    for (const [, end] of spans.slice(0, -1))
      e.block([end, end + 0.16], y, 0.07, -0.16, "upright");

    e.block([l, r], [y[1] - (y[1] > 9 ? 0.2 : 0.35), y[1]], 0.09, 0, "hung");

    for (const post of [l + 0.13, r - 0.13]) {
      const top = y[1] > 9 ? SOFFIT : 8.6;

      if (stack.lights > 1) bracket(e, post, [top - 0.62, top], 0.48);
      else scroll(e, post, [top - 0.62, top], 0.08, 0.4, 0.1);
    }
  }

  if (door) {
    for (const post of [l + 0.05, r - 0.05])
      scroll(e, post, [7.75, 8.6], 0.12, 0.42);

    e.shape(
      [
        [8.05, 8.6],
        [8.12, 8],
        [8.35, 7.75],
        [8.58, 8],
        [8.65, 8.6],
      ],
      0.14
    );
  }

  if (rail === "iron") return;
  e.moulding(
    [l - 0.12, r + 0.12],
    [
      [0, 8.55],
      [0.32, 8.6],
      [0.5, 8.75],
      [0.5, 8.86],
      [0, 8.92],
    ]
  );
  balustrade(e, [l - 0.02, r + 0.02], [8.9, 9.72], 0.44, {
    tone: WHITE,
    back: 0,
    every: 0.36,
    behind: SHADE,
  });
}

/** The two floors that both streets have, in brick with white bands. */
function floors(e: Elevation, glass: PaneBuilder, stacks: Stack[], from = 0) {
  const { b } = e;
  const holes = stacks.map(openings);
  b.use(BRICK);
  e.skin(
    [from, e.length],
    [BAND, SOFFIT],
    0,
    holes.flatMap(({ upper, lower }) => [...upper, ...lower]),
    -0.16
  );

  // The bands run between the stacks.
  const edges = [from, ...stacks.flatMap(({ u }) => [...u]), e.length];

  for (let i = 0; i < edges.length; i += 2) {
    const gap: Span = [edges[i], edges[i + 1]];

    if (gap[1] - gap[0] < 0.05) continue;
    b.use(WHITE);

    for (const [low, high] of [
      [10.78, 10.92],
      [9.35, 9.5],
      [8.62, 8.86],
    ])
      bar(e, gap, [low, high], 0.09);

    b.use(COURSE);

    for (const y of [6.75, 7.15, 7.55, 7.95, 8.35])
      patch(e, gap, [y, y + 0.035], 0.02);
  }

  for (const stack of stacks) dress(e, glass, stack);
}

/** The way in from The Terrace: an arch in the brick, with iron gates. */
function doorway(e: Elevation) {
  const { b } = e;
  const door: Opening = { u: [7.68, 9.02], y: [3.9, 7.7], rise: 0.67 };
  b.use(BRICK);
  e.skin(
    [7, e.length],
    [2, BAND],
    0,
    [{ ...door, y: [3.9, BAND], rise: 0 }],
    -0.4
  );
  b.use(IRON, 0x141414);
  patch(e, door.u, [3.9, BAND], -0.4);
  b.use(IRON);

  const over: Opening = { ...door, y: [BAND, 7.7] };
  const round: Span[] = [[over.u[0], BAND], ...head(over), [over.u[1], BAND]];
  e.shape(round.toReversed(), 0.03, 0);
  b.use(0x5a5a5a);
  railing(e, door.u, [4, 6.9], -0.1, { every: 0.17, rail: 0.07 });
  b.use(COURSE);

  for (const y of [4.4, 4.9, 5.4, 5.9])
    for (const u of [
      [7, 7.6],
      [9.1, e.length],
    ] satisfies Span[])
      patch(e, u, [y, y + 0.035], 0.02);
}

/** Under the ledge on The Terrace: brick, its brackets and a white foot. */
function basement(e: Elevation, [l, r]: Span, low: number) {
  const { b } = e;
  b.use(BRICK);
  patch(e, [l, r], [low, BAND], 0);
  b.use(WHITE);
  e.block([l, r], [low, 4.55], 0.06, 0, "upright");
  const n = Math.max(2, Math.round((r - l) / 0.95));

  for (let i = 0; i < n; i++)
    bracket(e, l + ((r - l) * (i + 0.5)) / n, [5.3, 5.85], 0.34);
}

/** The floors down the hill: windows, two shop windows and two ways in. */
function downhill(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const sashes: Opening[] = [
    { u: [1.75, 3.1], y: [2.2, 4.05] },
    { u: [6, 6.9], y: [2.45, 4.05] },
    { u: [9.3, 10.2], y: [2.6, 4.2] },
    { u: [11.7, 12.5], y: [2.75, 4.3] },
    { u: [14.4, 15.3], y: [2.9, 4.4] },
  ];

  const shops: Opening[] = [
    { u: [3.15, 4.75], y: [-2.35, 0.55], rise: 0.35 },
    { u: [5.85, 7.35], y: [-2.1, 0.65], rise: 0.35 },
  ];

  const ways: Opening[] = [
    { u: [10.2, 11.4], y: [-2.6, 0.95] },
    { u: [12.6, 13.8], y: [-1.9, 0.95] },
  ];

  const holes = [...sashes, ...shops, ...ways];
  b.use(BRICK);
  e.skin([0, CUT], [-4.7, BAND], 0, holes, -0.2);
  windows(e, glass, sashes, {
    v: -0.16,
    across: 1,
    rows: 2,
    lit: 0.6,
    sill: WHITE,
  });

  for (const hole of shops)
    arched(e, glass, hole, -0.15, WHITE, {
      across: 1,
      lit: 1,
      glow: 0x98,
      behind: 0x48,
    });

  b.use(0x505050, 0x404040);

  for (const { u, y } of ways) patch(e, u, y, -0.2);
  b.use(WHITE);

  // Grooves in the brick between the windows.
  b.use(COURSE);

  const gaps: Span[] = [
    [0, 1.55],
    [3.3, 5.8],
    [7.1, 9.1],
    [10.4, 11.5],
    [12.7, 14.2],
    [15.5, CUT],
  ];

  for (const u of gaps)
    for (const y of [2.6, 3, 3.4, 3.8]) patch(e, u, [y, y + 0.035], 0.02);

  b.use(WHITE);

  // Plain white lintels, and a hood that swells over each shop window.
  e.block([1.55, 4], [4.1, 4.8], 0.05);
  e.block([5.85, 8.5], [4.15, 4.8], 0.05);
  e.block([10.1, 11.5], [0.95, 1.25], 0.05);
  e.block([12.5, 13.9], [0.95, 1.25], 0.05);

  const crest: Span[] = [
    [1.2, 0.3],
    ...shops.flatMap(({ u: [l, r] }) =>
      head({ u: [l - 0.35, r + 0.35], y: [-2, 1.05], rise: 0.55 })
    ),
    [8.4, 0.45],
  ];

  e.band(
    crest.map(([u, y]): Span => [u, y - 0.42]),
    0.42,
    0.05
  );

  for (const {
    u: [l, r],
    y,
  } of shops) {
    e.block([l - 0.1, l], y, 0.06, 0, "upright");
    e.block([r, r + 0.1], y, 0.06, 0, "upright");
  }

  // The foot steps up with the street.
  for (const [l, r, top] of [
    [0, 3, -2.1],
    [3, 8, -2.1],
    [8, 10.2, -1.6],
    [11.4, 12.6, -1.1],
    [13.8, 17, -0.2],
    [17, CUT, 1.4],
  ])
    e.block([l, r], [-4.7, top], 0.06);

  e.moulding(
    [0, 16.8],
    [
      [0, 1.3],
      [0.12, 1.42],
      [0.16, 1.85],
      [0.34, 2],
      [0.34, 2.12],
      [0, 2.18],
    ]
  );
  e.block([0.05, 0.85], [1, 1.35], 0.26);

  // The iron balcony along two of the stacks, on its brackets.
  e.block([7.85, 15.75], [5.98, 6.14], 0.95);
  e.row([8, 15.6], [5.45, 5.98], 0.7, 0.75, 0.14, 0);

  for (const l of [8.1, 12.4])
    e.shape(
      head({ u: [l, l + 2], y: [5.05, 5.5], rise: 0.35 }).toReversed(),
      0.08
    );

  b.use(IRON);
  railing(e, [7.9, 15.7], [6.14, 7.05], 0.9, { every: 0.27, rail: 0.05 });

  for (const u of [7.9, 15.7]) {
    const end = new Elevation(b, e.place(u, 0.02), e.place(u, 0.9));
    railing(end, [0, end.length], [6.14, 7.05], 0, { every: 0.3 });
  }
}

/** A dormer with a flat top and `lights` windows, in the mansard's slope. */
function dormer(
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  lights: number
) {
  const { b } = e;
  const [front, foot, top] = [-0.12, 12.62, 14.72];
  b.use(METAL);
  patch(e, [l, r], [EAVES, top], front);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    e.face(
      [
        [u, foot, front],
        [u, top, front],
        [u, top, slope(top)],
      ],
      [side, 0, 0]
    );

  b.use(GUTTER);
  e.block([l - 0.12, r + 0.12], [top, top + 0.2], front + 0.16, -LEAN);

  const pitch = (r - l) / lights;

  windows(
    e,
    glass,
    Array.from({ length: lights }, (_, i): Opening => ({
      u: around(l + (i + 0.5) * pitch, Math.min(0.32, pitch / 2 - 0.12)),
      y: [12.95, 14.6],
    })),
    { v: front + 0.05, across: 1, rows: 2, lit: 0.5 }
  );
}

/** A tall round-headed dormer, its roof a barrel that runs back to the slope. */
function hooded(e: Elevation, glass: PaneBuilder, u: number) {
  const { b } = e;
  const front = -0.02;
  const hole: Opening = { u: around(u, 0.36), y: [12.85, 15], rise: 0.36 };

  const over = head({ u: around(u, 0.56), y: [12.6, 15.25], rise: 0.56 });
  const line: Span[] = [[u - 0.56, EAVES], ...over, [u + 0.56, EAVES]];
  b.use(METAL);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    e.face(
      [
        [p[0], p[1], front],
        [q[0], q[1], front],
        [q[0], q[1], Math.min(slope(q[1]), front)],
        [p[0], p[1], Math.min(slope(p[1]), front)],
      ],
      [p[1] - q[1], q[0] - p[0], 0]
    );
  }

  b.use(WHITE);
  e.shape(line.toReversed(), front + 0.02, front);
  arched(e, glass, hole, front + 0.05, WHITE, {
    across: 1,
    rise: 1.05,
    lit: 0.6,
    look: { tone: 0.04, day: 0.62, night: 0.16, mesh: 0 },
  });
}

export const rawsonHouse: Civic = {
  id: "rawson-house",
  name: "Rawson House",
  osm: 918576121,
  site: [1748660, 5428407.6, 8.8],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: [at(-0.7, -1.4), at(23, -1.4), at(23, 10.95), at(-0.7, 10.95)],
      high: 16.8,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const wall = (p: Span, q: Span) =>
      new Elevation(b, at(p[0], p[1]), at(q[0], q[1]));

    const street = wall([0, 0], [CUT, 0]);
    const cut = wall([CUT, 0], [FRONT, TURN]);
    const front = wall([FRONT, TURN], [FRONT, BACK]);
    const lane = wall([0, BACK], [0, 0]);
    const back = wall([UPPER, BACK], [UPPER, 0]);

    floors(street, glass, ON_STREET, UPPER);
    floors(cut, glass, ON_CUT);
    floors(front, glass, ON_FRONT);
    downhill(street, glass);
    basement(cut, [0, cut.length], -0.5);
    basement(front, [0, 7], 1.5);
    course(
      b,
      [at(CUT, 0), at(FRONT, TURN), front.place(7, 0)],
      [
        [0, 5.75],
        [0.3, 5.85],
        [0.42, 6],
        [0.42, BAND],
        [0, 6.32],
      ]
    );
    doorway(front);

    // The band over the lower floors, and the terrace behind it.
    b.use(BRICK);
    patch(lane, [0, lane.length], [-5, BAND - 0.5], 0);
    patch(back, [0, back.length], [5.5, EAVES], 0);
    patch(wall([UPPER, BACK], [0, BACK]), [0, UPPER], [-5, 5.6], 0);
    b.use(WHITE);

    const terrace = [at(0, BACK), at(0, 0), at(UPPER, 0)];
    course(b, terrace, [
      [0, 5.2],
      [0.12, 5.25],
      [0.12, 5.5],
      [0.34, 5.65],
      [0.34, 5.82],
      [-0.25, 5.88],
      [-0.25, 5.6],
    ]);
    bar(street, [UPPER, CUT], [5.72, 5.98], 0.14, 0);
    bar(street, [15.9, CUT], [5.98, BAND], 0.38, 0);
    b.use(0x5a5a5a);
    flat(b, [at(0, BACK), at(0, 0), at(UPPER, 0), at(UPPER, BACK)], 5.6);
    b.use(IRON);

    for (const [e, u] of [
      [street, [0.75, UPPER]],
      [lane, [0, lane.length - 0.75]],
    ] satisfies [Elevation, Span][])
      railing(e, u, [5.86, 6.75], 0.02, { every: 0.3, rail: 0.06 });

    b.use(BRICK);
    street.block([0, 0.72], [5.8, 6.7], 0.02, -0.7);
    b.use(WHITE);
    street.block([-0.06, 0.8], [6.7, 6.88], 0.1, -0.78);

    // The back's bands, and its doors to the terrace.
    for (const y of [10.7, 8.9, 8.45, 7.3])
      bar(back, [0, back.length], [y, y + 0.16], 0.09);

    windows(
      back,
      glass,
      [
        { u: [2.2, 3.1], y: [5.75, 7.2] },
        { u: [4.6, 5.4], y: [5.75, 7.2] },
        { u: [5.9, 6.8], y: [5.75, 7.2] },
        { u: [2.2, 2.9], y: [9.1, 10.6] },
        { u: [4.6, 6.6], y: [9.1, 10.6] },
      ],
      { v: 0.08, across: 1, rows: 2, sill: WHITE, face: 0.02 }
    );

    // The cornice, deep over The Terrace and shallower down the hill.
    const deep = [at(18.45, 0), at(CUT, 0), at(FRONT, TURN), at(FRONT, BACK)];
    b.use(SHADE);
    course(b, deep, [
      [0, SOFFIT],
      [0.62, SOFFIT],
    ]);
    b.use(WHITE);
    course(b, deep, [
      [0.62, SOFFIT],
      [0.76, SOFFIT + 0.06],
      [0.8, SOFFIT + 0.3],
      [0.62, SOFFIT + 0.42],
      [0.5, SOFFIT + 0.75],
      [0.34, SOFFIT + 0.82],
    ]);
    course(
      b,
      [at(UPPER, BACK), at(UPPER, 0), at(18.45, 0)],
      [
        [0, SOFFIT - 0.15],
        [0.14, SOFFIT],
        [0.18, SOFFIT + 0.5],
        [0.34, SOFFIT + 0.82],
      ]
    );

    for (const {
      u: [l, r],
    } of ON_STREET.slice(0, 3))
      street.moulding(
        [l - 0.15, r + 0.15],
        [
          [0, SOFFIT],
          [0.55, SOFFIT],
          [0.64, SOFFIT + 0.25],
          [0.5, SOFFIT + 0.6],
          [0.3, SOFFIT + 0.72],
        ]
      );

    const eaves = [
      at(UPPER, BACK),
      at(UPPER, 0),
      at(CUT, 0),
      at(FRONT, TURN),
      at(FRONT, BACK),
    ];

    b.use(GUTTER);
    course(b, eaves, [
      [0.3, SOFFIT + 0.8],
      [0.42, SOFFIT + 0.86],
      [0.42, EAVES],
      [-0.02, EAVES + 0.03],
    ]);

    // The mansard, its seams, and the flat roof on it.
    b.use(METAL);
    course(
      b,
      eaves,
      [
        [0, EAVES],
        [-LEAN, ROOF],
      ],
      { caps: false }
    );
    flat(b, moved(eaves, -LEAN), ROOF);
    b.use(SEAM);

    for (const e of [street, front, back]) {
      const from = e === street ? UPPER : 0;

      for (let u = from + 0.5; u < e.length; u += 0.85) {
        // Short of the top by the corner that both slopes lean from.
        const near =
          e === front ? LEAN : e === street ? u - from : e.length - u;

        const y = EAVES + (ROOF - EAVES) * Math.min(1, near / LEAN);
        e.face(
          [
            [u - 0.02, EAVES, 0.03],
            [u + 0.02, EAVES, 0.03],
            [u + 0.02, y, slope(y) + 0.03],
            [u - 0.02, y, slope(y) + 0.03],
          ],
          [0, 0.4, 1]
        );
      }
    }

    dormer(street, glass, [4.95, 8.85], 3);
    dormer(street, glass, [9.6, 12.1], 2);
    dormer(street, glass, [12.95, 16.8], 3);
    hooded(street, glass, 19.55);
    hooded(cut, glass, cut.length / 2);
    hooded(front, glass, 1.05);
    dormer(front, glass, [3.1, 5.7], 2);
    dormer(front, glass, [7.4, 8.6], 1);
    dormer(back, glass, [1.4, 2.7], 1);
    dormer(back, glass, [4.2, 6.9], 2);
    dormer(back, glass, [8.3, 9.6], 1);

    // Machinery in a frame, up against the wall next door.
    b.use(0x8c8c8c);
    wall([9, 7], [14.2, 7]).block([0, 5.2], [ROOF, ROOF + 1.1], 0, -3);

    return { solid: b.build(), glass: glass.build() };
  },
};
