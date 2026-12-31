import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { apart, course, moved } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { glaze, Panes, wallsOf } from "./quayParts";
import type { Look } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// One Market Lane on the corner of Taranaki and Cable Streets, of 2015, by
// Studio Pacific: seven floors of flats in white bands and glass, under thin
// dark roofs that lean out on timber, on a dark curved base of offices with a
// white grid at its Taranaki Street end. It's on the council's block, whose
// harbour wall over the base and far end on the lane are left out so that the
// balconies can go in.
//
// The harbour side is off an agent's photo (2015). The lane's curve, its leaning
// white panel, its doors, the slats and boards of the far end and the dusk are
// off the architects' own (2015). Heights and rhythm are off the council's
// photos from the air of 2022. Guessed: which windows are lit, how deep the
// balconies go, and what is behind the glass at the street.

const WHITE = 0xaaaaaa;
const DARK = 0x4a4a4a;
const MESH = 0x404040;
const METAL = 0x5c5c5c;
const LOUVRE = 0x7c7c7c;
const ROOF = 0x4c4c4c;
const TIMBER = 0x6c6c6c;
const FRAME = 0x707070;
const STONE = 0x828282;

const CLEAR: Look = { tone: 0.12, day: 0.3, night: 0.1, mesh: 0 };

/** How deep the balconies go. */
const DEEP = 1.7;

/** The foot and head of each white band round the flats. */
const BANDS = [21.2, 24.4, 27.6, 30.85, 34.05, 37.3].map((top): Span => [
  top - 0.95,
  top,
]);

/** The base's roof, and the strips of windows in it. */
const BASE = 18.62;

/** Its dark edge stands up past that: the survey's own wall does too. */
const COPING = 19;

const STRIPS: Span[] = [
  [14.05, 16.25],
  [10.4, 12.65],
];

const [CANOPY, STREET] = [4.25, -0.4];

/** Round the flats from their north-west end, along the lane, to the harbour. */
const FLATS: Place[] = [
  [-8.5, -16.9],
  [-17.4, -12.5],
  [-13.45, -5.4],
  [-10.4, -0.7],
  [-7.3, 3.6],
  [-0.6, 11.1],
  [3.5, 15.1],
  [7.4, 18.4],
  [14.2, 23.6],
  [22.2, 6.3],
  [18.2, 3.1],
  [28.4, -9.7],
];

const HARBOUR: readonly [Place, Place] = [
  [28.4, -9.7],
  [2.7, -30],
];

/** The dark base: along the lane, and round the corner to the harbour. */
const LANE: Place[] = [
  [-14.4, -4.6],
  [-11.5, -0.1],
  [-8.5, 4],
  [-3.6, 9.7],
  [2.5, 15.6],
  [7.6, 20.1],
  [12, 23.5],
];

const CORNER: Place[] = [
  [20.5, 5],
  [25, -4.8],
  [29.9, -11],
  [5.2, -30.6],
];

/** A length of wall as windows about so wide. */
function windows([l, r]: Span, y: Span, wide: number): Opening[] {
  const n = Math.max(1, Math.round((r - l) / wide));

  return Array.from({ length: n }, (_, i) => ({
    u: [l + ((r - l) * i) / n, l + ((r - l) * (i + 1)) / n],
    y,
  }));
}

/** From one white band up to the next: each floor's glass, the shops' first. */
const FLOORS = [18.7, ...BANDS.map(([, top]) => top)].map((low, i): Span => [
  low,
  BANDS[i]?.[0] ?? 39.95,
]);

/** A glass balustrade and its rail, on a band `v` m out. */
function balustrade(
  e: Elevation,
  panes: Panes,
  [l, r]: Span,
  y: number,
  v: number
) {
  panes.add(
    e,
    { u: [l, r], y: [y, y + 1] },
    v,
    Math.max(1, Math.round((r - l) / 1.4)),
    1,
    CLEAR
  );
  e.b.use(FRAME);
  bar(e, [l, r], [y + 1, y + 1.05], v + 0.02, v - 0.03);
}

/** Balconies let into a wall: glass at the back, sides, a timber ceiling. */
function balconies(
  e: Elevation,
  panes: Panes,
  spans: readonly Span[],
  y: Span,
  seed: number
) {
  const { b } = e;

  glaze(
    e,
    panes,
    spans.flatMap((u) => windows(u, y, 2.8)),
    { deep: DEEP, across: 3, lit: 0.4, glow: 0x8c, seed, behind: 0x36 }
  );

  for (const [l, r] of spans) {
    b.use(FRAME);

    for (const [u, side] of [
      [l, 1],
      [r, -1],
    ])
      e.face(
        [
          [u, y[0], -DEEP],
          [u, y[0], 0.05],
          [u, y[1], 0.05],
          [u, y[1], -DEEP],
        ],
        [side, 0, 0]
      );

    b.use(TIMBER);
    e.face(
      [
        [l, y[1] - 0.01, -DEEP],
        [r, y[1] - 0.01, -DEEP],
        [r, y[1] - 0.01, 0.3],
        [l, y[1] - 0.01, 0.3],
      ],
      [0, -1, 0]
    );
    balustrade(e, panes, [l, r], y[0], 0.26);
  }
}

/** The bands and glass round every side but the harbour's. */
function flats(b: ModelBuilder, panes: Panes) {
  const walls = wallsOf(b, FLATS);

  for (const [i, e] of walls.entries())
    for (const [k, y] of FLOORS.entries()) {
      // The far end has balconies up to where it turns into the lane.
      const from = i === 0 && k > 0 ? 6 : 0;

      if (from) balconies(e, panes, [[0.1, from]], y, 271 + k * 13);

      glaze(e, panes, windows([from, e.length], y, 2.6), {
        deep: -0.08,
        across: 2,
        lit: k === 0 ? 0.7 : 0.33,
        glow: k === 0 ? 0x70 : 0x8c,
        blinds: k === 0 ? 0 : 0.22,
        seed: i * 17 + k * 5 + 3,
        behind: 0x36,
      });

      // Every window has a low bar across it.
      if (k === 0 || k === FLOORS.length - 1) continue;
      b.use(FRAME);
      patch(e, [from, e.length], around(y[0] + 0.75, 0.03), 0.16);
    }

  for (const [low, high] of BANDS) {
    b.use(WHITE);
    course(
      b,
      FLATS,
      [
        [0, low],
        [0.42, low],
        [0.42, high],
        [0, high],
      ],
      { caps: false }
    );
  }

  // The block's far end is left out for its balconies, down to the next roof.
  const [end, lane, , , , , , , back] = walls;
  b.use(DARK);
  patch(end, [0, end.length], [16.9, FLOORS[0][0]], 0);
  patch(end, [0, end.length], [39.93, 40.68], 0.05);
  b.use(WHITE);

  for (const [low, high] of BANDS)
    for (const [y, side] of [
      [low, -1],
      [high, 1],
    ])
      end.face(
        [
          [0, y, -DEEP],
          [end.length, y, -DEEP],
          [end.length, y, 0.42],
          [0, y, 0.42],
        ],
        [0, side, 0]
      );

  // Rails: all round the top floor, and at the corner's balconies below it.
  for (const e of walls.slice(1))
    balustrade(e, panes, [0, e.length], 37.3, 0.36);

  for (const [, y] of BANDS.slice(0, -1))
    balustrade(back, panes, [0.2, back.length], y, 0.38);

  // A wide white panel near the lane's far end, and one that leans at the near.
  b.use(WHITE);
  lane.block([3, 7.9], [20.3, 37], 0.45);
  walls[7].shape(
    [
      [0.75, 20.3],
      [5.1, 20.3],
      [3.35, 37],
      [0.75, 37],
    ],
    0.45
  );

  // The lines its sheets of metal meet at.
  b.use(0x868686);

  for (let y = 21.1; y < 37; y += 0.8) {
    patch(lane, [3, 7.9], around(y, 0.015), 0.462);
    patch(
      walls[7],
      [0.75, 5.1 - ((y - 20.3) / 16.7) * 1.75],
      around(y, 0.015),
      0.462
    );
  }

  for (const [, y] of BANDS.slice(0, -1))
    balustrade(walls[7], panes, [5, 8.3], y, 0.36);

  // The dark upright where the two halves of the flats meet.
  b.use(METAL);
  walls[10].block([0.45, 1.5], [BASE, 40], 0.62);
}

/** The harbour side: bays of glass between deep balconies in a white frame. */
function harbour(b: ModelBuilder, panes: Panes) {
  const e = new Elevation(b, ...HARBOUR);

  const glass: Span[] = [
    [6.35, 9.3],
    [10.05, 13.15],
    [18.5, 21.4],
    [22.1, 29.7],
  ];

  const open: Span[] = [
    [0.05, 6.35],
    [13.15, 18.5],
    [29.7, e.length - 0.05],
  ];

  for (const [k, y] of FLOORS.entries()) {
    const top = k === FLOORS.length - 1;

    // The top floor is set back all along, and the lowest hardly at all.
    if (top || k === 0) {
      const high = (u: number) => (top ? 39.75 + (u / e.length) * 1.25 : y[1]);

      for (const [i, { u }] of windows([0, e.length], y, 2.75).entries())
        glaze(e, panes, [{ u, y: [y[0], high(u[0])] }], {
          deep: top ? DEEP : 0.4,
          across: 3,
          lit: top ? 0.4 : 0.7,
          glow: top ? 0x8c : 0x70,
          seed: 211 + k * 13 + i * 3,
          behind: 0x36,
        });

      continue;
    }

    glaze(
      e,
      panes,
      glass.flatMap((u) => windows(u, y, 2.6)),
      {
        deep: 0.05,
        across: 3,
        lit: 0.33,
        glow: 0x8c,
        blinds: 0.25,
        seed: 223 + k * 13,
        behind: 0x36,
      }
    );
    balconies(e, panes, open, y, 251 + k * 13);
    b.use(FRAME);

    // The bars that part each bay of glass.
    for (const u of [6.35, 13.15, 18.5, 29.7])
      patch(e, around(u, 0.09), y, 0.06);
  }

  b.use(WHITE);

  for (const y of BANDS) {
    bar(e, [-0.42, e.length + 0.3], y, 0.34, -DEEP);

    for (const [u, side] of [
      [-0.42, -1],
      [e.length + 0.3, 1],
    ])
      e.face(
        [
          [u, y[0], -DEEP],
          [u, y[0], 0.34],
          [u, y[1], 0.34],
          [u, y[1], -DEEP],
        ],
        [side, 0, 0]
      );
  }

  for (const u of [
    [9.3, 10.05],
    [21.4, 22.1],
  ] as const)
    e.block([...u], [20.3, 36.4], 0.35, -0.1, "upright");

  balustrade(e, panes, [0, e.length], 37.3, 0.3);
  b.use(FRAME);
  e.block([12.9, 13.1], [37.3, 40], 0.1, -DEEP);
}

/** The harbour half's far end: slats over balconies, then a plain pale wall. */
function farEnd(b: ModelBuilder, panes: Panes) {
  const e = new Elevation(b, HARBOUR[1], [-5.5, -19.4]);
  b.use(DARK);
  patch(e, [0, e.length], [16.9, 18.75], 0.05);
  b.use(0x8c8c8c);
  patch(e, [4.7, e.length], [18.7, 40.3], 0.05);
  b.use(0x747474);

  for (let y = 20.1; y < 40; y += 1.6)
    patch(e, [4.7, e.length], around(y, 0.015), 0.06);

  for (const [k, y] of FLOORS.slice(1).entries()) {
    glaze(e, panes, windows([0, 4.2], y, 2.1), {
      deep: -0.08,
      across: 1,
      lit: 0.33,
      seed: 307 + k * 7,
      behind: 0x36,
    });

    // The two rows of windows are half a floor apart.
    glaze(
      e,
      panes,
      [0, 1].map((i) => ({
        u: [8 + i * 2.6, 8.95 + i * 2.6],
        y: [y[0] - 0.3 + i * 1.15, y[0] + 1.9 + i * 1.15],
      })),
      { deep: -0.09, across: 1, lit: 0.3, seed: 331 + k * 7 }
    );
    b.use(0x9a9a9a);
    e.row([0.35, 4.1], y, 0.36, 0.47, 0.14, 0.2);
  }

  b.use(WHITE);

  for (const y of BANDS) e.block([-0.3, 4.7], y, 0.42);

  e.block([-0.1, 0.08], [20.3, 40.4], 0.38);
  e.block([4.2, 4.7], [18.7, 40.4], 0.4);

  // Pale curved boards stand upright where the two halves meet.
  for (const wall of wallsOf(b, [
    [-5.5, -19.4],
    [-4.5, -18.6],
    [-6.9, -15.7],
    [-8.5, -16.9],
  ])) {
    b.use(0x5c5c5c);
    patch(wall, [0, wall.length], [18, 40.5], 0.05);
    b.use(0x949494);
    wall.row([0.05, wall.length], [18, 40.5], 0.16, 0.5, 0.36);
  }
}

/** The thin roof that leans out all round, with timber under it. */
function eaves(b: ModelBuilder) {
  const line: { at: Place; high: number }[] = [
    ...FLATS.map((at, i) => ({ at, high: i < 2 ? 40.75 : 40.05 })),
    { at: HARBOUR[1], high: 41.32 },
    { at: [-5.5, -19.4], high: 40.75 },
  ];

  const places = line.map(({ at }) => at);
  const outer = moved(places, 1.45);
  const inner = moved(places, -1.75);

  const up = ([x, z]: Place, y: number): Vec => [x, y, z];

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1].high, line[i].high];
    const middle = up(places[i], (p + q) / 2);
    const under: Vec = [middle[0], middle[1] + 9, middle[2]];
    const over: Vec = [middle[0], middle[1] - 9, middle[2]];
    const deep: Vec = up(inner[i], (p + q) / 2);
    b.use(ROOF);
    b.quad(
      over,
      up(inner[i - 1], p + 0.06),
      up(inner[i], q + 0.06),
      up(outer[i], q + 0.32),
      up(outer[i - 1], p + 0.32)
    );
    b.quad(
      deep,
      up(outer[i - 1], p - 0.18),
      up(outer[i], q - 0.18),
      up(outer[i], q + 0.32),
      up(outer[i - 1], p + 0.32)
    );
    b.use(TIMBER);
    b.quad(
      under,
      up(inner[i - 1], p - 0.12),
      up(inner[i], q - 0.12),
      up(outer[i], q - 0.18),
      up(outer[i - 1], p - 0.18)
    );
  }
}

/** The dark base: bands of metal, strips of glass, mesh, and the street. */
function base(b: ModelBuilder, panes: Panes) {
  for (const [n, line] of [LANE, CORNER].entries()) {
    for (const [i, e] of wallsOf(b, line).entries()) {
      for (const [k, y] of STRIPS.entries())
        glaze(e, panes, windows([0, e.length], y, 2.4), {
          deep: -0.08,
          across: 2,
          lit: 0.66,
          glow: 0x7c,
          seed: 401 + n * 97 + i * 13 + k * 5,
          behind: 0x36,
        });

      // The lane has its own doors and walls, but for the shops' end of it.
      if (n === 0 && i < 4) continue;

      glaze(e, panes, windows([0, e.length], [STREET, CANOPY + 0.1], 2.6), {
        deep: -0.08,
        across: 2,
        lit: 0.75,
        glow: 0x74,
        seed: 503 + n * 97 + i * 13,
        behind: 0x3a,
      });
      b.use(LOUVRE);

      for (const { u } of windows([0, e.length], [0, 1], 5.2))
        e.block(around(u[0], 0.22), [STREET - 0.5, CANOPY], 0.3, 0, "upright");
    }

    for (const [low, high, tone, v] of [
      [16.25, COPING, DARK, 0.26],
      [12.65, 14.05, DARK, 0.26],
      [9.5, 10.4, DARK, 0.26],
      [CANOPY, 9.5, MESH, 0.16],
    ]) {
      b.use(tone);
      course(
        b,
        line,
        [
          [0, low],
          [v, low],
          [v, high],
          [-0.5, high],
        ],
        { caps: false }
      );
    }

    // The mesh is of long slats.
    b.use(DARK);

    for (let y = 5.3; y < 9.4; y += 0.52)
      course(
        b,
        line,
        [
          [0.18, y - 0.05],
          [0.18, y + 0.05],
        ],
        { caps: false }
      );
  }

  // A post stands where each strip of glass meets the white walls.
  const [shut, turn] = [
    new Elevation(b, LANE[5], LANE[6]),
    new Elevation(b, CORNER[0], CORNER[1]),
  ];

  b.use(DARK);
  shut.block(
    [shut.length - 0.1, shut.length + 0.16],
    [STREET, STRIPS[0][1]],
    0.27
  );

  // The lane's wall steps back behind its post, to the white one.
  const step = new Elevation(b, LANE[6], [12.5, 22.3]);
  patch(step, [-0.2, step.length], [STREET - 0.5, COPING], 0.12);
  turn.block([-0.04, 0.1], [STREET, STRIPS[0][1]], 0.27);

  // Pale louvres in half of the harbour side's lower strip.
  const side = new Elevation(b, CORNER[2], CORNER[3]);
  b.use(LOUVRE);
  patch(side, [17.4, 30.2], STRIPS[1], 0.2);
  b.use(DARK);
  side.row([17.4, 30.2], STRIPS[1], 0.21, 1.1, 0.05);
  patch(side, [30.2, side.length], [CANOPY, BASE], 0.262);

  const near = new Elevation(b, LANE[0], LANE[1]);
  b.use(DARK);
  patch(near, [0, 0.7], [CANOPY, BASE], 0.262);
  b.use(LOUVRE);
  patch(near, [0.7, 4.6], STRIPS[1], 0.2);
  b.use(DARK);
  near.row([0.7, 4.6], STRIPS[1], 0.21, 0.43, 0.03);

  // Its name, along the mesh.
  b.use(0xb4b4b4);
  shut.letters("ONE MARKET LANE", [2.75, 6.65, 0.3], 0.5, {
    weight: 0.13,
    depth: 0.05,
  });

  // The flats' lowest floor looks out over a rail on the base's edge.
  for (const line of [CORNER, LANE])
    for (const e of wallsOf(b, moved(line, -0.1)))
      balustrade(e, panes, [0, e.length], BASE, 0);
}

/** Along the lane at the street: stone, a goods door, and the way in. */
function wayIn(b: ModelBuilder, panes: Panes) {
  const walls = wallsOf(b, LANE.slice(0, 5));
  const [, side, goods, front] = walls;
  const y: Span = [STREET, 3.5];

  const lit: Opening[] = [
    { u: [0.7, 1.3], y },
    { u: [1.75, 2.75], y },
    { u: [2.85, 4.85], y },
    { u: [4.95, 5.6], y },
    { u: [6.15, 8.35], y: [STREET, 4.1] },
  ];

  const metal: Opening = { u: [3.4, 5.6], y };
  const door: Opening = { u: [3.3, 4.3], y: [STREET, 2.2] };
  b.use(STONE);

  for (const e of walls)
    e.skin(
      [-0.04, e.length + 0.04],
      [STREET - 0.5, CANOPY + 0.1],
      0.34,
      e === front ? lit : e === goods ? [metal] : e === side ? [door] : [],
      0.18
    );

  // The block's own wall bows out here by as much as 0.17 m.
  glaze(front, panes, lit, {
    deep: -0.19,
    across: 1,
    lit: 1,
    glow: 0xb8,
    seed: 701,
    behind: 0x60,
  });

  // The lobby's glass is in two sheets, with a trough of plants along it.
  b.use(0x3e3e3e, 0x101010);
  patch(front, [6.15, 8.35], [STREET, 0.25], 0.26);

  for (let u = 6.38; u < 8.2; u += 0.245) {
    const tall = 0.75 + roll(u * 90) * 0.6;

    sheet(
      front,
      [
        [-0.11, 0],
        [0.11, 0],
        [0.17, 0.14],
        [0.07, 0.29],
        [-0.09, 0.26],
        [-0.17, 0.12],
      ].map(([x, y]) => [u + x, 0.25 + y * tall]),
      0.26
    );
  }

  b.use(FRAME);
  bar(front, around(7.3, 0.04), [STREET, 4.1], 0.34, 0.2);
  b.use(METAL);
  patch(goods, metal.u, y, 0.2);
  patch(side, door.u, door.y, 0.2);
  b.use(DARK);

  for (let at = 0.2; at < 3.4; at += 0.45)
    patch(goods, metal.u, around(at, 0.03), 0.21);

  // The doors have a bar over them, and a ledge with a light along its top.
  b.use(FRAME);
  bar(front, [1.75, 5.6], [2.35, 2.45], 0.32, 0.2);
  b.use(TIMBER);
  front.row([1.32, 1.72], y, 0.56, 0.13, 0.07, 0.3);
  b.use(METAL);
  front.block([0.5, 6], [3.5, 3.72], 1.5);
  b.use(0x808080, 0xffffff);
  front.face(
    [
      [0.6, 3.76, 1.4],
      [5.9, 3.76, 1.4],
      [5.9, 3.9, 1.34],
      [0.6, 3.9, 1.34],
    ],
    [0, 0, 1]
  );
}

/** White edges on the council's canopies, and timber with lamps under them. */
function canopies(b: ModelBuilder) {
  for (const [line, low, high] of [
    [
      [
        [21.2, 3.6],
        [23.9, 5.1],
        [31.8, -12.4],
        [7.1, -32.1],
        [5.7, -30.1],
      ],
      4.28,
      4.95,
    ],
    [
      [
        [1.7, 14.9],
        [0, 17.1],
        [2.76, 19.56],
        [8.53, 24.25],
        [13.2, 27.8],
        [14.6, 24.8],
      ],
      4.48,
      5.13,
    ],
    [
      [
        [-14.3, -4.7],
        [-15.9, -2.8],
        [-12.61, 1.98],
        [-8.4, 7.5],
        [-6.9, 5.8],
      ],
      4.98,
      5.63,
    ],
    [
      [
        [-6.4, 6.5],
        [-8.3, 8.7],
        [-4.94, 12.54],
        [-0.8, 16.6],
        [1.2, 14.5],
      ],
      4.98,
      5.63,
    ],
  ] as const) {
    const edge = line.map(([x, z]): Place => [x, z]);
    b.use(WHITE);
    course(
      b,
      edge,
      [
        [-0.35, low],
        [0.06, low],
        [0.06, high],
        [-0.35, high],
      ],
      { caps: false }
    );

    // Timber underneath, washed by its own lamps after dark.
    const under = low - 0.004;
    b.use(TIMBER, 0x3c3c3c);
    b.polygon(
      [edge[1][0], 9, edge[1][1]],
      edge.map(([x, z]): Vec => [x, under, z])
    );

    // Lamps down the middle of it.
    const inner = moved(edge, -1);
    b.use(0x808080, 0xffffff);

    for (let i = 1; i < inner.length; i++) {
      const long = apart(inner[i - 1], inner[i]);

      if (long < 4) continue;
      const e = new Elevation(b, inner[i - 1], inner[i]);

      for (const { u } of windows([0, long], [0, 1], 3.4))
        e.block(
          around((u[0] + u[1]) / 2, 0.12),
          [low - 0.05, low - 0.005],
          0.12,
          -0.12,
          "hung"
        );
    }
  }
}

/** The white grid on Taranaki Street, down to its posts. */
function whiteGrid(b: ModelBuilder, panes: Panes) {
  const e = new Elevation(b, [14.2, 23.6], [22.2, 6.3]);
  const v = 0.42;
  const middles = [1.9, 5.05, 8.25, 11.45, 14.7, 17.8];

  const rows: Span[] = [
    [14.2, 16.3],
    [10.85, 12.75],
    [5.4, 9.3],
  ];

  const holes = middles.flatMap((u) =>
    rows.map((y): Opening => ({ u: around(u, 1.02), y }))
  );

  b.use(WHITE);
  e.skin([-0.1, e.length + 0.1], [3.75, FLOORS[0][0]], v, holes, 0.06);

  for (const [y, side] of [
    [3.75, -1],
    [FLOORS[0][0], 1],
  ])
    e.face(
      [
        [0, y, 0],
        [e.length, y, 0],
        [e.length, y, v],
        [0, y, v],
      ],
      [0, side, 0]
    );

  glaze(
    e,
    panes,
    holes.filter(({ y }) => y[0] > 10),
    {
      deep: -0.08,
      across: 1,
      lit: 0.6,
      glow: 0x7c,
      seed: 607,
      behind: 0x36,
    }
  );

  // The tall row has louvres in place of glass.
  for (const u of middles) {
    b.use(MESH);
    patch(e, around(u, 1.02), rows[2], 0.07);
    b.use(METAL);

    for (let y = 5.75; y < 9.2; y += 0.52)
      patch(e, around(u, 1.02), around(y, 0.1), 0.12);
  }

  glaze(e, panes, windows([0.3, e.length - 0.3], [STREET, 3.75], 3.1), {
    deep: -0.05,
    across: 2,
    lit: 0.6,
    glow: 0x60,
    seed: 613,
    behind: 0x3a,
  });
  b.use(WHITE);

  for (const u of [0.45, 3.45, 6.65, 9.85, 13.05, 16.3, e.length - 0.35])
    e.block(around(u, 0.42), [STREET - 0.6, 3.75], v, 0, "upright");

  // It turns both corners as plain white walls.
  for (const [from, to] of [
    [
      [12.5, 22.3],
      [14.2, 23.6],
    ],
    [
      [22.2, 6.3],
      [20.5, 5],
    ],
  ] as const) {
    const side = new Elevation(b, from, to);

    const u: Span =
      from[0] < 20 ? [0, side.length + 0.42] : [-0.42, side.length];

    side.block(u, [STREET - 0.6, FLOORS[0][0]], 0.1);
  }
}

function create() {
  const b = new ModelBuilder();
  const panes = new Panes();

  flats(b, panes);
  harbour(b, panes);
  farEnd(b, panes);
  eaves(b);
  base(b, panes);
  canopies(b);
  whiteGrid(b, panes);
  wayIn(b, panes);

  return { solid: b.build(), glass: panes.build() };
}

export const oneMarketLane: Civic = {
  id: "one-market-lane",
  name: "One Market Lane",
  osm: 1160956649,
  site: [1749008.8, 5427459.5, 1.9],
  // The flats' harbour wall and the lane's far end, with balconies let in.
  gone: [
    {
      outline: [
        [28.88, -9.83],
        [28.39, -9.2],
        [2.18, -29.9],
        [2.67, -30.53],
      ],
      high: 41.4,
    },
    {
      outline: [
        [-8.4, -17.1],
        [-8.2, -16.8],
        [-17.35, -12.3],
        [-17.5, -12.6],
      ],
      high: 40.9,
    },
  ],
  create,
};
