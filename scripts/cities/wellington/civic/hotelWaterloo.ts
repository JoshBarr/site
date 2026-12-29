import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import type { Place } from "./plan";
import {
  around,
  front,
  grid,
  outside,
  Panes,
  sweep,
  wallsOf,
} from "./quayParts";
import { rod } from "./shopParts";
import type { Civic } from "./types";

// The Hotel Waterloo of 1937, across from the railway station: pale green
// plaster with its windows in white strips, two wings to the quay and one to
// Bunny Street standing on a base with a rounded corner, and a frieze of
// suns and zigzags all the way round it. It's a backpackers' now, but the
// hotel's name still runs down two of its wings.
//
// The council's 2022 model has the walls, the roofs and the verandah. Where
// the windows, bands and letters go was measured off its aerial photos (2022).
// What they look like is from photos on Wikimedia Commons, of 2005, 2016, 2021
// and May 2026, and two on Heritage New Zealand's list. The corner is
// a true arc here, where the council's has five flats. The backpackers' sign
// over the way in was peeling off by 2026, so its stepped board is left bare,
// and the shops' own signs aren't there. The windows at the back, in the light
// wells beside the tower next door, weren't seen and aren't there.

const WALL = 0x868686;
const LOW = 0x7c7c7c;
const WHITE = 0xb6b6b6;
const CREAM = 0xaaaaaa;
const LETTER = 0x646464;
const BOARD = 0x404040;
const IRON = 0x484848;
const SHADE = 0x6c6c6c;

const DOWN = -1.6;
const BASE = 10.9;
const TOP = 23.2;
const OUT = 0.25;

const LONG: Span = [6.2, 8.9];
const SMALL: Span = [4.1, 4.8];
const FRIEZE: Span = [9.1, 10.2];

/** The four floors of rooms over the base. */
const ROOMS: Span[] = [
  [11.05, 12.25],
  [14.1, 15.4],
  [17.2, 18.5],
  [20.3, 21.6],
];

/** The rooms' walls, from the south corner to Bunny Street's far end. */
const UPPER: Place[] = [
  [-7.2, 23.3],
  [-2.2, 16.3],
  [-7.45, 12.6],
  [0.1, 2.2],
  [5.2, 5.9],
  [10.45, -1.35],
  [5.2, -4.8],
  [9.1, -10.15],
  [0.4, -17.3],
  [-3.9, -11.5],
  [-7.9, -14.55],
];

/** The corner's arc: its middle, radius and two ends. */
const CENTRE: Place = [5.11, -5.01];
const RADIUS = 6.4;
const ARC = [0.598, -0.918] as const;

/** How far round it each of its flats ends: windows fill some of them. */
const FLATS = [0, 0.14, 0.27, 0.37, 0.5, 0.63, 0.73, 0.86, 1];

const LOWER: Place[] = [
  [-7.2, 23.3],
  ...FLATS.map((t): Place => {
    const angle = ARC[0] + (ARC[1] - ARC[0]) * t;

    return [
      CENTRE[0] + Math.cos(angle) * RADIUS,
      CENTRE[1] + Math.sin(angle) * RADIUS,
    ];
  }),
  [-3.4, -20.3],
];

// ---- The rooms

interface Column {
  /** Its middle, and half a window's width. */
  at: number;
  half?: number;
  /** Two windows side by side, this far either side of the middle. */
  pair?: number;
}

/** A wall of rooms: green, with white strips that hold the windows. */
function rooms(
  e: Elevation,
  panes: Panes,
  columns: readonly Column[],
  seed: number,
  low = BASE
) {
  const { b, length } = e;

  const strips = columns.map(({ at, half = 0.42, pair = 0 }): Opening => ({
    u: around(at, half + pair + 0.24),
    y: [low, 21.85],
  }));

  const rows = ROOMS.filter(([sill]) => sill > low);
  b.use(WALL);
  e.skin([0, length], [low, TOP], 0, strips, -0.05);

  columns.forEach(({ at, half = 0.42, pair = 0 }, i) => {
    const middles = pair ? [at - pair, at + pair] : [at];
    front(
      e,
      panes,
      strips[i].u,
      strips[i].y,
      grid(
        middles.map((u) => around(u, half)),
        rows
      ),
      WHITE,
      {
        v: -0.05,
        deep: 0.16,
        across: 2,
        up: 2,
        blinds: 0.4,
        lit: 0.4,
        glow: 0x70,
        seed: seed + i,
      }
    );
  });

  // The wavy line under the parapet, and the parapet's lip.
  b.use(CREAM);
  const n = Math.round(length / 0.62);

  for (let i = 0; i < n; i++) {
    const [p, q] = [(length * i) / n, (length * (i + 1)) / n];
    e.face(
      [
        [p, 22.72, 0.03],
        [(p + q) / 2, 22.58, 0.03],
        [q, 22.72, 0.03],
        [q, 22.84, 0.03],
        [(p + q) / 2, 22.72, 0.03],
        [p, 22.84, 0.03],
      ],
      [0, 0, 1]
    );
  }
}

/** The hotel's name down a wall, a letter at a time. */
function name(e: Elevation, u: number) {
  const { b } = e;
  b.use(LETTER);

  [..."HOTEL WATERLOO"].forEach((letter, i) => {
    if (letter !== " ")
      e.letters(letter, [u, 21.1 - i * 0.77, 0.02], 0.56, {
        weight: 0.19,
        depth: 0.1,
      });
  });
}

/** The ribbed tabs in the middle of a wing, up past the roof, and its flagpole. */
function fin(e: Elevation, u: number) {
  const { b } = e;
  b.use(CREAM);
  e.block(around(u, 0.3), [21.9, 23.85], 0.14, -0.3);

  for (let i = 0; i < 5; i++)
    e.block(around(u, 0.24), [22.05 + i * 0.34, 22.25 + i * 0.34], 0.2, 0.1);

  e.block(around(u, 0.26), [23.2, 26.3], -0.9, -1.6);
  e.block(around(u, 0.12), [23.2, 26.75], -0.8, -1.5);
  b.use(SHADE);
  rod(e, [u, 26.7, -1.2], [u, 30.4, -1.2], 0.04);
}

/** An iron rail along the edge of the roof. */
function railing(e: Elevation, [l, r]: Span) {
  const { b } = e;
  b.use(IRON);
  const n = Math.round((r - l) / 0.3);

  for (let i = 0; i <= n; i++)
    e.block(
      around(l + ((r - l) * i) / n, 0.018),
      [TOP - 0.1, 24.3],
      -0.42,
      -0.46,
      "upright"
    );

  for (const y of [23.45, 24.28]) e.block([l, r], [y, y + 0.05], -0.41, -0.47);
}

/** The set-back top floor over a wing: `walls` go round it. */
function attic(
  b: ModelBuilder,
  panes: Panes,
  points: readonly Place[],
  seed: number
) {
  wallsOf(b, points).forEach((e, i) => {
    const n = Math.max(1, Math.round(e.length / 3.2));

    front(
      e,
      panes,
      [0, e.length],
      [TOP - 0.3, 25.5],
      Array.from({ length: n }, (_, k) => ({
        u: around((e.length * (k + 0.5)) / n, 0.45),
        y: [23.75, 24.7],
      })),
      WALL,
      { deep: 0.08, across: 2, seed: seed + i }
    );
  });
  b.use(CREAM);
  sweep(b, points, [
    [0, 25.2],
    [0.1, 25.3],
    [0.1, 25.55],
    [0.18, 25.6],
    [0.18, 25.95],
    [-0.4, 25.95],
  ]);
}

// ---- The base

/** A flat ribbon along a line, `wide` m tall. */
function ribbon(e: Elevation, line: readonly Span[], wide: number, v = 0.05) {
  for (let i = 1; i < line.length; i++) {
    const [[p, y], [q, z]] = [line[i - 1], line[i]];
    e.face(
      [
        [p, y, v],
        [q, z, v],
        [q, z + wide, v],
        [p, y + wide, v],
      ],
      [0, 0, 1]
    );
  }
}

/** Half a sun, and the bars that run from it to the next zigzag. */
function sun(e: Elevation, u: number, reach: number) {
  const radius = 0.46;
  const y = FRIEZE[0] + 0.2;
  const steps = 6;

  const arc = (r: number) =>
    Array.from({ length: steps + 1 }, (_, i): Span => {
      const angle = Math.PI - (Math.PI * i) / steps;

      return [u + Math.cos(angle) * r, y + Math.sin(angle) * r];
    });

  const [inner, outer] = [arc(radius), arc(radius + 0.16)];

  for (let i = 0; i < steps; i++)
    e.face(
      [inner[i], inner[i + 1], outer[i + 1], outer[i]].map(
        ([x, z]) => [x, z, 0.05] as const
      ),
      [0, 0, 1]
    );

  e.face(
    arc(0.17).map(([x, z]) => [x, z, 0.05] as const),
    [0, 0, 1]
  );

  for (const side of [-1, 1])
    for (const rise of [0.08, 0.3]) {
      const [p, q] = [u + side * (radius + 0.12), u + side * reach];
      strip(
        e,
        [Math.min(p, q), Math.max(p, q)],
        [y + rise, y + rise + 0.1],
        0.05
      );
    }
}

/** A zigzag of two lines. */
function zigzag(e: Elevation, u: number, half: number) {
  const y = FRIEZE[0] + 0.2;

  for (const rise of [0.08, 0.3])
    ribbon(
      e,
      [
        [u - half, y + rise],
        [u - half * 0.5, y + rise],
        [u, y + rise + 0.32],
        [u + half * 0.5, y + rise],
        [u + half, y + rise],
      ],
      0.1
    );
}

/** The frieze along a wall. */
function frieze(e: Elevation, motifs: number, first: 0 | 1 = 0) {
  const { b, length } = e;
  b.use(WHITE);
  e.block([0, length], [FRIEZE[0], FRIEZE[0] + 0.12], 0.09, 0, "all");
  e.block([0, length], [FRIEZE[1] - 0.12, FRIEZE[1]], 0.09, 0, "all");

  const step = length / motifs;

  for (let i = 0; i < motifs; i++) {
    const u = step * (i + 0.5);

    if ((i + first) % 2) zigzag(e, u, step / 2);
    else sun(e, u, step / 2);
  }
}

/** A long side of the base: tall windows over small ones, and the shops. */
function side(
  e: Elevation,
  panes: Panes,
  tall: readonly number[],
  doors: readonly Span[],
  seed: number
) {
  const { b, length } = e;

  const holes = grid(
    tall.map((u) => around(u, 0.6)),
    [SMALL, LONG]
  );

  front(e, panes, [0, length], [3.4, BASE], holes, WALL, {
    deep: 0.2,
    across: 3,
    up: 3,
    lit: 0.5,
    seed,
  });
  front(
    e,
    panes,
    [0, length],
    [DOWN, 3.4],
    doors.map((u) => ({ u, y: [0.35, 2.7] })),
    LOW,
    { deep: 0.2, across: 3, lit: 0.8, glow: 0x90, seed: seed + 9 }
  );
  b.use(WALL);
  e.block([0, length], [10.55, BASE + 0.05], 0.06);
}

/** The rounded corner, one flat at a time, and the way in under it. */
function corner(walls: readonly Elevation[], panes: Panes) {
  walls.forEach((e, i) => {
    const { b, length } = e;
    const middle = i === 3 || i === 4;
    const window = middle || i === 1 || i === 6;

    front(
      e,
      panes,
      [0, length],
      [3.4, BASE],
      window
        ? [
            {
              u: [i === 4 ? 0 : 0.06, i === 3 ? length : length - 0.06],
              y: LONG,
            },
          ]
        : [],
      WALL,
      { deep: 0.18, across: middle ? 3 : 2, up: 3, lit: 1, seed: 90 + i }
    );
    front(
      e,
      panes,
      [0, length],
      [DOWN, 3.4],
      middle ? [{ u: [0, length], y: [DOWN, 2.6] }] : [],
      LOW,
      { deep: 0.2, across: 2, up: 1, lit: 1, glow: 0xa0, seed: 95 }
    );
    frieze(e, 1, middle ? 0 : i % 2 ? 1 : 0);
    b.use(WALL);

    // The parapet steps up to the three ribs in the middle.
    const steps = middle
      ? 3
      : i === 2 || i === 5
        ? 2
        : i === 1 || i === 6
          ? 1
          : 0;

    e.block([0, length], [10.55, BASE + 0.05 + steps * 0.22], 0.06, -0.35);
  });

  const { b } = walls[3];
  b.use(WHITE);

  for (const [e, u] of [
    [walls[3], walls[3].length - 0.3],
    [walls[3], walls[3].length - 0.04],
    [walls[4], 0.26],
  ] as const)
    e.block(around(u, 0.08), [FRIEZE[1] - 0.3, 11.95], 0.2, -0.1);
}

/** The first floor's balcony over Bunny Street, with its glass rail. */
function balcony(e: Elevation, panes: Panes) {
  const { b } = e;
  const [l, r] = [0.9, 9.7];
  b.use(BOARD);
  e.block([l, r], [5.75, 5.98], 1.5);

  for (const u of [l + 0.4, (l + r) / 2, r - 0.4])
    rod(e, [u, 4.6, 0.02], [u, 5.8, 1.4], 0.05);

  panes.add(e, { u: [l, r], y: [6, 6.95] }, 1.46, 7, 1, {
    tone: 0.3,
    day: 0.35,
    night: 0.2,
    mesh: 0,
  });
  b.use(IRON);
  e.block([l, r], [6.95, 7.02], 1.5, 1.42);

  for (const u of [l, r])
    e.block(around(u, 0.03), [5.98, 7], 1.5, 0, "upright");
}

/** The edge of the council's own verandah, round from the south. */
const EDGE: Place[] = [
  [-5.9, 26.3],
  [-4.67, 25.59],
  [13.01, 0.65],
  [13.75, -1.04],
  [14.15, -3.2],
  [14.12, -5.43],
  [13.68, -7.63],
  [12.8, -9.9],
  [11.73, -11.55],
  [-1.55, -22.84],
];

/** The verandah's board, stepped up over the way in at the corner. */
function verandah(b: ModelBuilder) {
  b.use(BOARD);
  sweep(b, EDGE, [
    [-0.1, 2.95],
    [0.08, 2.95],
    [0.08, 4],
    [-0.3, 4],
  ]);

  const [, quay, ...walls] = wallsOf(b, outside(EDGE, 0.08));
  const bunny = walls[walls.length - 1];
  const bow = walls.slice(0, -1);
  const middle = bow.reduce((sum, { length }) => sum + length, 0) / 2;

  for (let i = 1; i < 6; i++) {
    const reach = middle + 0.5 - i * 1.02;
    let from = -middle;

    for (const e of bow) {
      const u: Span = [
        Math.max(0, -reach - from),
        Math.min(e.length, reach - from),
      ];

      if (u[1] > u[0] + 0.05)
        e.block(u, [3.8 + (i - 1) * 0.2, 4 + i * 0.2], 0.04, -0.12);

      from += e.length;
    }
  }

  // It hangs from the wall on thin rods.
  b.use(IRON);

  for (const [e, spots] of [
    [quay, [2, 6.6, 11.2, 15.8, 20.4, 25, 29.6]],
    [bunny, [2, 6.5, 11, 15.5]],
  ] as const)
    for (const u of spots) rod(e, [u, 4, -0.3], [u, 5.5, -2.8], 0.025);
}

export const hotelWaterloo: Civic = {
  id: "hotel-waterloo",
  name: "Hotel Waterloo",
  osm: 888007208,
  site: [1749064.5, 5428592, 1.8],
  create: () => {
    const b = new ModelBuilder();
    const panes = new Panes();

    const [quayA, returnA, well, returnB, quayB, cornerA, cornerB, bunny, end] =
      wallsOf(b, outside(UPPER, OUT));

    const wing: Column[] = [2.35, 4.45, 6.6].map((at) => ({ at }));

    rooms(quayA, panes, wing, 100);
    rooms(returnA, panes, [{ at: 1.9 }, { at: 4.3 }], 110);
    rooms(
      well,
      panes,
      [
        { at: 1.1, half: 0.55 },
        { at: 3.6, half: 0.55 },
        { at: 6.4, half: 0.22, pair: 0.45 },
        { at: 9.3, half: 0.55 },
        { at: 11.7, half: 0.55 },
      ],
      120
    );
    rooms(returnB, panes, [{ at: 2.2 }, { at: 4.6 }], 130);
    rooms(
      quayB,
      panes,
      wing.map(({ at }) => ({ at: at + 0.15 })),
      140
    );
    rooms(cornerA, panes, [{ at: 2.3 }, { at: 4.7 }], 150);
    rooms(cornerB, panes, [{ at: 1.4, half: 0.55 }, { at: 4.4 }], 160);
    rooms(
      bunny,
      panes,
      [{ at: 2.6 }, { at: 5.75, half: 0.33, pair: 0.45 }, { at: 9 }],
      170
    );
    rooms(end, panes, [{ at: 1.7 }, { at: 4.7 }], 180);

    name(quayA, 0.75);
    name(bunny, 10.6);

    for (const [e, u] of [
      [quayA, quayA.length / 2],
      [quayB, quayB.length / 2],
      [bunny, 5.75],
    ] as const)
      fin(e, u);

    for (const [e, u] of [
      [quayA, [5.6, 8.3]],
      [quayB, [0.4, 2.4]],
      [quayB, [6.4, quayB.length - 0.4]],
      [cornerB, [cornerB.length - 2.6, cornerB.length - 0.4]],
      [bunny, [0.4, 2.9]],
      [bunny, [8, 10.9]],
    ] as const)
      railing(e, [u[0], u[1]]);

    // The sitting room built out over the base, between the two wings.
    const [box, ...cheeks] = wallsOf(
      b,
      outside(
        [
          [-0.9, 14.6],
          [4, 7.7],
        ],
        0.12
      )
    ).concat(
      wallsOf(b, [
        [-6.2, 10.6],
        [-0.8, 14.75],
      ]),
      wallsOf(b, [
        [4.15, 7.65],
        [-1.2, 3.8],
      ])
    );

    front(
      box,
      panes,
      [0, box.length],
      [BASE, 13.55],
      [1.45, 3.65, 5.9, 7.6].map((u) => ({
        u: around(u, 0.6),
        y: [11.1, 12.4],
      })),
      WALL,
      { deep: 0.1, across: 3, up: 2, blinds: 0.5, seed: 190 }
    );
    b.use(WALL);

    for (const e of cheeks) strip(e, [0, e.length], [BASE, 13.55], 0);

    attic(
      b,
      panes,
      [
        [-9.5, 20.2],
        [-7.3, 21.8],
        [-3.7, 16.8],
        [-8.5, 13.2],
      ],
      200
    );
    attic(
      b,
      panes,
      [
        [-0.6, 1.5],
        [5.1, 4.3],
        [8.9, -0.9],
        [3.7, -4.6],
        [7.3, -10],
        [1.1, -15.2],
        [-2.5, -10.4],
      ],
      220
    );

    const [quay, ...round] = wallsOf(b, outside(LOWER, 0.36));
    const street = round[round.length - 1];

    side(
      quay,
      panes,
      [2, 4.25, 6.45, 9.3, 11.55, 13.75, 16.1, 18.35, 20.6, 23.55, 25.7, 27.9],
      [
        [1.3, 3.2],
        [4.8, 6.6],
        [9, 10.7],
        [11.6, 16],
        [17, 18.4],
        [19.6, 21],
        [23, 24.4],
        [26.6, 28],
      ],
      300
    );
    frieze(quay, 24);
    side(
      street,
      panes,
      [2.5, 5.75, 8.9, 12.4, 14.7],
      [
        [0.8, 4],
        [5, 6.6],
        [7.8, 11],
        [12, 15.3],
      ],
      330
    );
    frieze(street, 13);
    corner(round.slice(0, -1), panes);
    balcony(street, panes);
    verandah(b);

    // Rainwater pipes down from their hoppers.
    b.use(LOW);

    for (const [e, u, y] of [
      [quay, 8.2, 9.2],
      [quay, 21.9, 9.2],
      [quay, 30, 9.2],
      [street, 15.8, 9.2],
      [cornerA, 0.7, 22.3],
      [cornerB, 6, 22.3],
    ] as const) {
      const foot = y > 20 ? BASE : 3.4;
      e.block(around(u, 0.06), [foot, y], 0.16, 0, "upright");
      e.block(around(u, 0.18), [y, y + 0.32], 0.26);
    }

    return { solid: b.build(), glass: panes.build() };
  },
};
