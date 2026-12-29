import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Wellington Free Ambulance's building of 1933 on Cable Street, beside
// Waitangi Park and the lagoon: white Art Deco with stepped tops, tall slots
// of windows between fluted piers, and the service's cross and name on three
// sides. The ambulances went in at the street's end. A bar and restaurant has
// the other end, under awnings.
//
// The council's 2022 model has the walls and the wing on the lawn. Where
// everything goes was measured off the council's aerial photos (2022). The
// lagoon's front is from Schwede66's photo on Wikimedia Commons (2025), the
// street door from Tom Ackroyd's there (2025), and the lawn's side and the
// street's from Heritage New Zealand's.
//
// Guessed: how far things stand out, how far back the link beside the Odlins
// Building goes, and which lamps still work: the two by the street door were
// lit in a photo of about 1940, and they're still there. The awnings say what
// they did in 2025. The windows, the doors and the street door's glass are
// read by the city's own bake. The side against the Odlins Building is blank,
// as no photo shows it.

const WHITE = 0x9e9e9e;
const LEDGE = 0xaaaaaa;
const RECESS = 0x888888;
const LINE = 0x787878;
const FRAME = 0x868686;
const PIPE = 0x949494;
const LETTER = 0x6a6a6a;
const AWNING = 0x5e5e5e;
const DARK = 0x3c3c3c;
const RAIL = 0x5a5a5a;
const LAMP_OFF = 0x808080;
const LAMP = 0xffffff;

/** Lower than any ground round it. */
const DOWN = -1.9;

/** How far out the walls stand: upstairs, their middles, and the bottom floor. */
const SIDE = 0.28;
const MIDDLE = 0.4;
const BASE = 0.55;

const around = (u: number, half: number): Span => [u - half, u + half];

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

/** A wall that stands out, with its openings, its ends and its top. */
function slab(
  wall: Elevation,
  span: Span,
  rise: Span,
  v: number,
  holes: Opening[] = [],
  back = 0
) {
  const [l, r] = span;
  const [low, high] = rise;

  wall.skin(span, rise, v, holes, back);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, low, back],
        [u, low, v],
        [u, high, v],
        [u, high, back],
      ],
      [side, 0, 0]
    );

  wall.face(
    [
      [l, high, back - 0.3],
      [r, high, back - 0.3],
      [r, high, v],
      [l, high, v],
    ],
    [0, 1, 0]
  );
}

/** Flutes in a pier or a panel: lines cut down it. */
function flutes(wall: Elevation, [l, r]: Span, rise: Span, v: number) {
  const count = Math.max(2, Math.round((r - l) / 0.13));

  wall.b.use(LINE);

  for (let i = 0; i < count; i++)
    patch(
      wall,
      around(l + ((r - l) * (i + 0.5)) / count, 0.018),
      rise,
      v + 0.006
    );
}

/** A sill that slopes up from the wall's face to the foot of a window. */
function splay(wall: Elevation, [l, r]: Span, y: number, v: number) {
  wall.b.use(LEDGE);
  wall.face(
    [
      [l, y, v],
      [r, y, v],
      [r, y + 0.22, 0.02],
      [l, y + 0.22, 0.02],
    ],
    [0, 1, 1]
  );
}

/**
 * A slot with a window at its top and another at its foot, and a fluted panel
 * between them. `sills` are the feet of the two.
 */
function slot(
  wall: Elevation,
  span: Span,
  [upper, lower]: Span,
  head: number,
  v: number
) {
  const { b } = wall;

  b.use(RECESS);
  wall.block(span, [head, upper - 0.14], 0.12);
  flutes(wall, span, [head + 0.05, upper - 0.2], 0.12);
  b.use(LEDGE);
  wall.block(span, [upper - 0.14, upper], 0.2);
  splay(wall, span, lower - 0.22, v);
}

/** The cross in a ring that the service has as its badge. */
function badge(wall: Elevation, u: number, y: number, v: number) {
  const { b } = wall;

  b.use(LETTER);
  wall.disc(u, y, 0.44, v + 0.04, { sides: 18, back: v });
  b.use(WHITE);
  wall.disc(u, y, 0.36, v + 0.05, { sides: 18 });
  b.use(LETTER);

  // Four arms that widen as they go out.
  for (const [x, z] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ])
    wall.face(
      [
        [0.03, 0.04],
        [0.13, 0.31],
        [-0.13, 0.31],
        [-0.03, 0.04],
      ].map(([across, out]) => [
        u + across * z + out * x,
        y - across * x + out * z,
        v + 0.06,
      ]),
      [0, 0, 1]
    );
}

/** The raised middle of a parapet, with the badge and a name under it. */
function crest(
  wall: Elevation,
  [l, r]: Span,
  top: number,
  v: number,
  name: { text: string; wide: number; y: number }
) {
  const { b } = wall;
  const u = (l + r) / 2;
  const half = (r - l) / 2;

  b.use(WHITE);
  wall.block([l, r], [top - 0.05, top + 0.28], v, v - 0.55);
  wall.block(around(u, half * 0.72), [top + 0.28, top + 0.42], v, v - 0.55);
  wall.block(around(u, half * 0.46), [top + 0.42, top + 0.56], v, v - 0.55);

  badge(wall, u, top - 0.1, v);

  const { text, wide, y } = name;
  const size = wide / widthOf(text);

  b.use(RECESS);
  patch(wall, around(u, wide / 2 + 0.3), [y - 0.13, y + size + 0.13], v + 0.01);
  b.use(LEDGE);
  wall.block(around(u, wide / 2 + 0.36), [y - 0.2, y - 0.13], v + 0.07, v);
  b.use(LETTER);
  wall.letters(text, [u, y, v + 0.015], size, {
    weight: 0.15,
    depth: 0.02,
    flat: true,
  });
}

/** A rainwater pipe and the box at its head. */
function pipe(wall: Elevation, u: number, [low, high]: Span, v: number) {
  wall.b.use(PIPE);
  wall.block(around(u, 0.07), [low, high - 0.3], v + 0.14, v, "upright");
  wall.block(around(u, 0.15), [high - 0.32, high], v + 0.22, v);
}

/** A thin rail along the roof of the bottom floor. */
function rail(wall: Elevation, [l, r]: Span, y: number, v: number) {
  const { b } = wall;
  const posts = Math.max(1, Math.round((r - l) / 1.8));

  b.use(RAIL);
  wall.block([l, r], [y + 0.5, y + 0.55], v, v - 0.05);
  wall.block([l, r], [y + 0.25, y + 0.28], v - 0.01, v - 0.04);

  for (let i = 0; i <= posts; i++)
    wall.block(
      around(l + ((r - l) * i) / posts, 0.025),
      [y, y + 0.5],
      v,
      v - 0.05,
      "upright"
    );
}

const FRONT: [Place, Place] = [
  [16.8, -1.88],
  [3.82, -11.91],
];

/** From the ruler on the photo of the lagoon's front, head first, to heights. */
const lagoonUp = (top: number, foot: number): Span => [12 - foot, 12 - top];

function lagoon(b: ModelBuilder) {
  const wall = new Elevation(b, ...FRONT);
  const up = lagoonUp;

  const slots: Span[] = [
    [1.4, 2.6],
    [3.3, 4.5],
    [12.3, 13.5],
    [14.3, 15.5],
  ];

  b.use(WHITE);

  for (const span of [
    [0, 5.25],
    [11.35, 16.4 + SIDE],
  ] satisfies Span[])
    slab(
      wall,
      span,
      up(0, 7.5),
      SIDE,
      slots.flatMap((u) =>
        u[0] > span[0] && u[0] < span[1] ? [{ u, y: up(1.6, 7.4) }] : []
      )
    );

  for (const span of slots)
    slot(wall, span, [12 - 3.62, 12 - 7.05], 12 - 5.05, SIDE);

  for (const pair of [
    [2.6, 3.3],
    [13.5, 14.3],
  ] satisfies Span[]) {
    b.use(WHITE);
    flutes(wall, pair, up(1.65, 7.35), SIDE);
  }

  // The middle: a wide window over a pair of doors with a rail of its own.
  const upper: Opening = { u: [6.35, 10.4], y: up(1.65, 3.95) };
  const lower: Opening = { u: [6.35, 10.4], y: up(5.15, 8.1) };

  b.use(WHITE);
  slab(wall, [5.25, 11.35], up(0, 4.3), MIDDLE, [upper]);
  slab(wall, [5.25, 11.35], up(4.22, 8.4), BASE, [lower]);

  for (const { u: hole, y } of [upper, lower]) {
    const [l, r] = hole;

    b.use(RECESS);

    for (const [from, to] of [
      [l, 7],
      [9.75, r],
    ]) {
      wall.block([from, to], y, 0.14, 0, "upright");
      flutes(wall, [from + 0.12, to - 0.12], [y[0] + 0.1, y[1] - 0.3], 0.14);
    }

    b.use(RECESS);
    wall.block(hole, [y[1] - 0.2, y[1]], 0.24, 0, "hung");
    b.use(LINE);
    wall.row([l + 0.05, r - 0.05], [y[1] - 0.16, y[1] - 0.05], 0.25, 0.16);
  }

  splay(wall, upper.u, upper.y[0], MIDDLE);
  b.use(FRAME);
  wall.block([7, 9.75], up(7.2, 8.02), 0.1);
  wall.block([7, 9.75], up(6.02, 6.14), 0.09, 0, "hung");

  for (let i = 0; i <= 4; i++)
    wall.block(around(7.04 + i * 0.665, 0.045), up(5.4, 8.02), 0.12);

  b.use(LEDGE);
  wall.block([6.95, 9.8], up(8.02, 8.16), BASE + 0.12);

  crest(wall, [5.25, 11.35], 12, MIDDLE, {
    text: "FREE AMBULANCE",
    wide: 3.5,
    y: 12 - 1.02,
  });

  b.use(LEDGE);
  b.cylinder(wall.at([8.3, 12.4, -0.35]), wall.at([8.3, 16.1, -0.35]), 0.05);

  bar(wall);
}

/** The bottom floor on the lagoon, which the bar has, and its three awnings. */
function bar(wall: Elevation) {
  const { b } = wall;
  const up = lagoonUp;

  const windows: Span[] = [
    [-1.6, -0.45],
    [1.1, 2.6],
    [13.85, 15.35],
    [16.7, 17.75],
    [18.15, 19.2],
  ];

  const doors: Span[] = [
    [3.0, 4.45],
    [6.0, 7.7],
    [8.7, 10.4],
    [11.95, 13.45],
  ];

  const window = up(8.9, 10.8);

  b.use(WHITE);
  slab(wall, [-2.1, 19.8 + SIDE], [DOWN, 4.55], BASE, [
    ...windows.map((u) => ({ u, y: window })),
    ...doors.map((u): Opening => ({ u, y: [DOWN, 12 - 8.95] })),
  ]);
  wall.block([-2.1, 0], [DOWN, 4.53], 0, -4);
  b.use(DARK, 0x303030);
  patch(wall, windows[0], window, 0.04);
  b.use(DARK);

  for (const [l, r] of windows) {
    b.use(DARK);
    wall.block([l, r], [window[1] - 0.62, window[1] - 0.55], 0.1);
    wall.block(around((l + r) / 2, 0.035), window, 0.1, 0, "upright");
    splay(wall, [l, r], window[0], BASE);
  }

  for (const [l, r] of doors) {
    const head = 3.05;

    b.use(DARK);
    wall.block([l, r], [head - 0.14, head], 0.16, 0, "hung");
    wall.block([l, r], [2.2, 2.3], 0.14);

    for (const u of [l + 0.06, (l + r) / 2, r - 0.06])
      wall.block(around(u, 0.06), [DOWN, head], 0.14, 0, "upright");
  }

  for (const [l, r, words] of [
    [2.8, 4.75, ["STJOHNS"]],
    [6.0, 10.6, ["RESTAURANT", "STJOHNS", "BAR"]],
    [11.8, 13.75, ["STJOHNS"]],
  ] satisfies [number, number, string[]][]) {
    const [foot, edge] = [2.62, BASE + 1.15];

    b.use(AWNING);
    wall.moulding(
      [l, r],
      [
        [edge, foot - 0.24],
        [edge, foot],
        [BASE, 3.24],
      ],
      false
    );

    for (const [u, side] of [
      [l, -1],
      [r, 1],
    ])
      wall.face(
        [
          [u, foot - 0.24, edge],
          [u, foot, edge],
          [u, 3.24, BASE],
          [u, foot - 0.24, BASE],
        ],
        [side, 0, 0]
      );

    // Its underside, lit by the lamps over the doors.
    b.use(AWNING, 0x505050);
    wall.face(
      [
        [l, foot - 0.02, edge - 0.02],
        [r, foot - 0.02, edge - 0.02],
        [r, 3.2, BASE + 0.01],
        [l, 3.2, BASE + 0.01],
      ],
      [0, -1, -0.5]
    );
    b.use(LEDGE);

    for (const [i, word] of words.entries())
      wall.letters(
        word,
        [l + ((r - l) * (i + 0.5)) / words.length, foot - 0.19, edge + 0.01],
        0.13,
        { depth: 0.005, flat: true }
      );
  }

  // The bar's round sign, on a bracket by the first window.
  b.use(LEDGE, 0x606060);

  // It has two faces, square to the wall.
  const near = wall.place(0.35, BASE + 0.4);
  const far = wall.place(0.35, BASE + 1);

  for (const face of [new Elevation(b, near, far), new Elevation(b, far, near)])
    face.disc(0.3, 3.1, 0.36, 0.06, {
      sides: 16,
      back: 0,
    });

  rail(wall, [-1.9, -0.1], 4.55, BASE - 0.05);
  rail(wall, [16.8, 19.75], 4.55, BASE - 0.05);
}

/** From the ruler on the other two sides' photos to heights. */
const up = (top: number, foot: number): Span => [27.63 - foot, 27.63 - top];

const LAWN: Place = [-0.613, 0.7901];

const lawnWall = (b: ModelBuilder, [x, z]: Place) =>
  new Elevation(b, [x, z], [x + LAWN[0], z + LAWN[1]]);

/** One of the two blocks on the lawn, three bays wide, from `from` on. */
function lawnBlock(
  wall: Elevation,
  [start, end]: Span,
  slots: Span[],
  [head, sill, next, foot]: [number, number, number, number]
) {
  const { b } = wall;
  const [first, second, third, last] = slots;
  const edges = [first[1] + 0.75, third[1] + 0.85];
  const rise = up(15.75, 23.25);

  const holes = (some: Span[]) => some.map((u) => ({ u, y: up(head, 23.1) }));

  b.use(WHITE);
  slab(wall, [start, edges[0]], rise, SIDE, holes([first]));
  slab(wall, [edges[0], edges[1]], rise, MIDDLE, holes([second, third]));
  slab(wall, [edges[1], end], rise, SIDE, holes([last]));

  for (const span of slots)
    slot(
      wall,
      span,
      [27.63 - sill, 27.63 - foot],
      27.63 - next,
      span === second || span === third ? MIDDLE : SIDE
    );

  b.use(WHITE);
  flutes(wall, [second[1], third[0]], up(head + 0.05, 23.05), MIDDLE);

  crest(wall, [edges[0], edges[1]], 11.88, MIDDLE, {
    text: "FREE AMBULANCE",
    wide: 2.9,
    y: 27.63 - 16.75,
  });

  for (const u of [edges[0] - 0.15, edges[1] + 0.35])
    pipe(wall, u, up(16.7, 23.2), SIDE);
}

function lawn(b: ModelBuilder) {
  const main = lawnWall(b, [4.19, -12.38]);

  lawnBlock(
    main,
    [0.7 - SIDE, 12.1],
    [
      [1.85, 3.2],
      [4.75, 6.0],
      [6.65, 7.9],
      [9.7, 11.0],
    ],
    [17.45, 19.42, 20.95, 22.85]
  );
  lawnBlock(
    main,
    [22.55, 33.8 + SIDE],
    [
      [23.7, 25.0],
      [26.6, 27.8],
      [28.4, 29.65],
      [31.2, 32.45],
    ],
    [17.2, 19.4, 20.85, 22.85]
  );

  // The bottom floor under the far block, and its door.
  const door: Opening = { u: [27, 29.05], y: [DOWN, 27.63 - 24.2] };

  const low = ([l, r]: Span): Opening => ({ u: [l, r], y: up(24.4, 26.4) });
  const far = [low([23.7, 25.0]), low([31.25, 32.5])];

  b.use(WHITE);
  slab(main, [22.55, 33.8 + SIDE], [DOWN, 27.63 - 23.2], BASE, [door, ...far]);

  for (const { u, y } of far) splay(main, u, y[0], BASE);

  b.use(RECESS);
  main.block([27, 27.2], [DOWN, 3.43], 0.3, 0, "upright");
  main.block([28.85, 29.05], [DOWN, 3.43], 0.3, 0, "upright");
  main.block([27, 29.05], [2.55, 2.95], 0.25);
  b.use(LEDGE);
  main.block([27, 29.05], [DOWN, -0.25], BASE + 0.35);

  for (const u of [25.45, 31.05]) {
    b.use(PIPE);
    main.block(around(u, 0.07), [DOWN, 4.4], BASE + 0.12, BASE, "upright");
  }

  // The wall between the near block and the wing.
  const nook = low([9.75, 10.85]);

  b.use(WHITE);
  slab(main, [9.4, 12.1], [DOWN, 27.63 - 23.2], SIDE + 0.12, [nook]);
  splay(main, nook.u, nook.y[0], SIDE + 0.12);

  wing(lawnWall(b, [1.52, -14.45]));
  between(lawnWall(b, [4.68, -12.0]));
}

/** The bottom floor's wing, out on the lawn. */
function wing(wall: Elevation) {
  const { b } = wall;

  const holes = (
    [
      [1.85, 3.35],
      [4.7, 6.2],
      [6.65, 8.15],
    ] satisfies Span[]
  ).map((u): Opening => ({ u, y: up(24.2, 26.15) }));

  const v = 0.25;

  b.use(WHITE);
  slab(wall, [0.6 - BASE, 9.4 + v], [DOWN, 4.55], v, holes);

  for (const { u, y } of holes) {
    splay(wall, u, y[0], v);
    b.use(DARK);

    for (const x of [u[0] + 0.5, u[1] - 0.5])
      wall.block(around(x, 0.025), y, 0.09, 0, "upright");
  }

  rail(wall, [0.7, 9.3], 4.55, v - 0.05);
}

/** Between the blocks: portholes, and a glazed storey put on top. */
function between(wall: Elevation) {
  const { b } = wall;
  const span: Span = [12.1, 22.55];
  const v = 0.2;

  const holes: Opening[] = [
    { u: [12.7, 13.75], y: up(24.15, 26.6) },
    { u: [15.3, 16.45], y: [DOWN, 27.63 - 24.2] },
    { u: [18.05, 19.15], y: [DOWN, 27.63 - 24.2] },
    { u: [20.8, 21.9], y: up(24.15, 26.6) },
  ];

  b.use(WHITE);
  slab(wall, span, [DOWN, 27.63 - 20.9], v, holes);
  wall.block(span, up(19.45, 20.9), 0.08);
  b.use(LEDGE);
  wall.block(span, up(19.4, 19.55), 0.16);
  b.use(LINE);
  patch(wall, span, up(22.3, 22.36), v + 0.006);

  for (const hole of [holes[0], holes[3]]) splay(wall, hole.u, hole.y[0], v);

  for (const u of [13.2, 15.85, 18.65, 21.35]) {
    b.use(LEDGE);
    wall.disc(u, 27.63 - 23.15, 0.56, v + 0.05, { sides: 18, back: v });
    b.use(DARK, 0x484848);
    wall.disc(u, 27.63 - 23.15, 0.45, v + 0.06, { sides: 18 });
    b.use(FRAME);
    patch(wall, around(u, 0.02), up(22.72, 23.58), v + 0.065);
    patch(wall, around(u, 0.43), up(23.13, 23.17), v + 0.065);
  }

  pipe(wall, 17.3, [DOWN, 27.63 - 21.6], v);

  // The thin roof over the glass.
  b.use(RAIL);
  wall.block([span[0], span[1]], up(17.2, 17.42), 0.4, -0.3);
}

/** Cable Street's end, with the way in that the ambulances had. */
function street(b: ModelBuilder) {
  const wall = new Elevation(b, [-19.16, 12.27], [-18.3689, 12.8817]);

  const sides: Span[] = [
    [4.8, 6.35],
    [17.05, 18.7],
  ];

  const three: Span[] = [
    [8.35, 9.95],
    [10.8, 12.45],
    [13.35, 14.95],
  ];

  b.use(WHITE);

  for (const [i, span] of (
    [
      [3.4 - SIDE, 7.35],
      [16.05, 20],
    ] satisfies Span[]
  ).entries()) {
    slab(wall, span, up(15.75, 23), SIDE, [
      { u: sides[i], y: up(17.05, 22.9) },
    ]);
    slab(
      wall,
      [i ? 16.05 : 3.4 - BASE, i ? 20 : 7.35],
      [DOWN, 27.63 - 22.95],
      BASE,
      [{ u: i ? [16.55, 18.8] : [4.35, 6.65], y: up(24.05, 26.25) }]
    );
  }

  for (const span of sides)
    slot(wall, span, [27.63 - 19.25, 27.63 - 22.75], 27.63 - 20.65, SIDE);

  for (const u of [
    [16.55, 18.8],
    [4.35, 6.65],
  ] satisfies Span[])
    splay(wall, u, 27.63 - 26.25, BASE);

  b.use(WHITE);
  slab(
    wall,
    [7.35, 16.05],
    up(15.75, 19.8),
    MIDDLE,
    three.map((u) => ({ u, y: up(17.2, 19.62) }))
  );

  for (const span of three) splay(wall, span, 27.63 - 19.62, MIDDLE);

  for (const pier of [
    [9.95, 10.8],
    [12.45, 13.35],
  ] satisfies Span[])
    flutes(wall, pier, up(17.25, 19.55), MIDDLE);

  crest(wall, [7.35, 16.05], 11.88, MIDDLE, {
    text: "WELLINGTON DISTRICT AMBULANCE",
    wide: 6.4,
    y: 27.63 - 16.68,
  });

  portal(wall);

  // A lamp on the wall at each side of it.
  for (const u of [7.1, 15.55]) {
    b.use(RAIL);
    wall.block(around(u, 0.05), up(24.9, 25.25), BASE + 0.14, BASE);
    b.use(LAMP_OFF, LAMP);
    wall.block(around(u, 0.12), up(24.62, 24.9), BASE + 0.26, BASE + 0.02);
  }

  b.use(LETTER);
  patch(wall, [5.05, 5.95], up(26.85, 27.45), BASE + 0.01);
}

/** The way in: a stepped frame round a wall of glass and two pairs of doors. */
function portal(wall: Elevation) {
  const { b } = wall;
  const v = BASE + 0.06;

  b.use(WHITE);
  slab(wall, [7.35, 16.05], [DOWN, 27.63 - 19.75], v, [
    { u: [8.2, 15], y: [DOWN, 27.63 - 20.85] },
  ]);

  // Its edge is stepped, one rib inside another.
  for (const [i, inset] of [0.12, 0.24].entries())
    for (const [l, r] of [
      [8.2, 8.2 + inset],
      [15 - inset, 15],
    ])
      wall.block(
        [l, r],
        [DOWN, 27.63 - 20.85],
        v - 0.13 - i * 0.13,
        0,
        "upright"
      );

  b.use(RECESS);

  for (const u of [8.48, 9.82, 13.38, 14.72])
    wall.block(around(u, u > 9 && u < 14 ? 0.17 : 0.07), [DOWN, 6.78], 0.2);

  for (const u of [9.82, 13.38])
    flutes(wall, around(u, 0.14), [-0.2, 6.6], 0.2);

  b.use(WHITE);
  wall.block([8.44, 14.76], up(22.72, 23.6), 0.24);
  b.use(LEDGE);
  wall.block([8.44, 14.76], up(22.72, 22.82), 0.32);
  wall.block([8.44, 14.76], up(23.48, 23.6), 0.29);

  b.use(FRAME);

  for (const span of [
    [8.55, 9.65],
    [13.55, 14.65],
  ] satisfies Span[]) {
    wall.block(span, up(24.35, 24.75), 0.12);
    wall.block(span, [DOWN, 27.63 - 27.3], 0.12);
    lattice(wall, span, up(24.75, 27.3), FRAME);
  }

  // One pair of the doors is black and the other white.
  for (const [l, r, tone] of [
    [10, 11.58, DARK],
    [11.62, 13.2, WHITE],
  ]) {
    const middle = (l + r) / 2;

    b.use(FRAME);
    wall.block([l, r], up(24.35, 24.62), 0.14);
    b.use(tone);

    for (const u of [l + 0.05, middle, r - 0.05])
      wall.block(
        around(u, u === middle ? 0.1 : 0.06),
        [DOWN, 27.63 - 24.62],
        0.12,
        0,
        "upright"
      );

    wall.block([l, r], up(24.62, 24.76), 0.12);
    wall.block([l, r], [DOWN, 27.63 - 27.35], 0.12);

    for (const leaf of [
      [l + 0.11, middle - 0.1],
      [middle + 0.1, r - 0.11],
    ] satisfies Span[])
      lattice(wall, leaf, up(24.76, 27.35), tone);
  }

  b.use(FRAME);
  wall.block(around(11.6, 0.04), up(23.6, 28.6), 0.16, 0, "upright");

  // Bars that cross in the lights over the doors.
  for (const from of [10.1, 10.85, 11.7, 12.45])
    for (const [p, q] of [
      [3.32, 3.94],
      [3.94, 3.32],
    ])
      wall.band(
        [
          [from, p],
          [from + 0.66, q],
        ],
        0.02,
        0.07,
        0.05
      );
}

/** The doors' glazing bars: two close together at each edge, and four across. */
function lattice(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  tone: number
) {
  wall.b.use(tone);

  for (const u of [l + 0.09, l + 0.18, r - 0.18, r - 0.09])
    patch(wall, around(u, 0.012), [low, high], 0.07);

  for (const t of [0.12, 0.2, 0.5, 0.8, 0.88]) {
    const y = low + (high - low) * t;

    patch(wall, [l, r], around(y, 0.012), 0.07);
  }
}

export const freeAmbulance: Civic = {
  id: "freeAmbulance",
  name: "Wellington Free Ambulance Building",
  osm: 62153744,
  site: [1748983.7, 5427566.7, 2.1],
  create: () => {
    const b = new ModelBuilder();

    lagoon(b);
    lawn(b);
    street(b);

    return { solid: b.build() };
  },
};
