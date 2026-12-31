import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The West Plaza Hotel at 110 Wakefield Street, of 1984: two pale wings to the
// street with a glass-fronted lobby between them, a longer wing along the lane
// behind, strips of windows under sloping white hoods, and a white frame of
// glass over the whole footpath. It's on the council's block, whose solid
// verandah is left out for the glass one.
//
// Nobody lets a photo of its outside be fetched, so all of it is off the
// council's own from the air: every side of 2022, and the roofs of 2025. The
// lobby's round white columns and tall glass are off the hotel's own photo of
// the inside. Guessed: how far the hoods stand out, the glass at the street and
// its doors. Its sign is left off, as none of these show where it is.

const WALL = 0x8c8c8c;
const WHITE = 0xa6a6a6;
const STEEL = 0xb0b0b0;
const DARK = 0x444444;
const GLAZED = 0x5a5a5a;

const PANES: Look = { tone: 0.04, day: 0.62, night: 0.14, mesh: 0 };

const LONG = 30.6;
const BAY = 1.95;

/** The heads of the strips of windows on each floor, and their depth. */
const HEADS = [15.05, 12.1, 9.5, 6.9];
const STRIP = 0.82;

/** Under each strip its hood slopes out to the head of the one below. */
function hoods(
  e: Elevation,
  glass: PaneBuilder,
  bays: readonly Span[],
  heads: readonly number[],
  v: number,
  out: number
) {
  const { b } = e;

  for (const [l, r] of bays)
    for (const [i, head] of heads.entries()) {
      const u: Span = [l, r];
      const y: Span = [head - STRIP, head];
      e.glaze(
        glass,
        { u, y },
        { v: v + 0.09, across: 1, lit: 0.36, glow: 0x88, look: PANES }
      );
      b.use(WHITE);

      if (r - l > 2.2)
        for (const at of [l + 0.62, r - 0.62])
          patch(e, around(at, 0.05), y, v + 0.11);

      const next = heads[i + 1];

      if (!next) continue;

      e.moulding(u, [
        [v, next],
        [v + out, next],
        [v + out, next + 0.24],
        [v, head - STRIP],
      ]);
    }
}

/** The two street wings over the verandah. */
function wings(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  // The left one: three big hoods, and small paired windows beside them.
  hoods(front, glass, [[2.65, 5.8]], [15.1, 12.72, 10.1, 7.45], 0.03, 0.95);

  for (const y of [13, 10.35, 7.75])
    for (const low of [y - 0.62, y]) {
      const hole: Opening = { u: [0.75, 1.42], y: [low, low + 0.4] };
      front.glaze(glass, hole, { v: 0.09, across: 1, look: PANES });
      b.use(WHITE);
      front.block([0.7, 1.47], [low - 0.09, low], 0.16);
    }

  // The right one is turned a little from the street, with a bay hung on it.
  const turned = new Elevation(b, [-0.26, -33.54], [-6.56, -36.72]);
  const [l, r, v] = [2.75, 7.05, 1.08];
  b.use(DARK);
  patch(turned, [l, r], [8.1, 14.25], v);
  b.use(WHITE);

  for (const y of [13.2, 10.72, 8.2])
    turned.block([l, r + 0.05], [y - 0.14, y + 0.14], v + 0.42, v);

  for (const [low, high] of [
    [8.55, 9.42],
    [11.15, 12],
    [13.42, 14.2],
  ] as const) {
    turned.glaze(
      glass,
      { u: [l + 0.1, r], y: [low, high] },
      { v: v + 0.1, across: 1, lit: 0.7, look: PANES }
    );
    b.use(WHITE);

    for (let u = l + 0.95; u < r; u += 0.95)
      patch(turned, around(u, 0.05), [low, high], v + 0.12);
  }

  // Dark glass leans out from each strip's head to the ledge over it.
  b.use(GLAZED);

  for (const [low, high] of [
    [9.44, 10.58],
    [12.02, 13.06],
  ])
    turned.moulding(
      [l + 0.1, r],
      [
        [v + 0.02, low],
        [v + 0.36, high],
      ],
      false
    );

  b.use(STEEL);
  turned.block([l - 0.16, l + 0.1], [6.95, 14.4], v + 0.5, 0);
  turned.block([l - 0.16, r + 0.06], [6.95, 7.2], v + 0.5, 0);
  turned.block([l - 0.16, r + 0.06], [14.22, 14.42], v + 0.5, 0);

  // The strip of windows along its first floor.
  front.glaze(
    glass,
    { u: [23.2, LONG - 0.2], y: [5.75, 6.5] },
    { v: 0.24, across: 8, lit: 1, glow: 0x50, look: PANES }
  );
}

/** The glass at the street, with the hotel's doors in the middle of it. */
function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const bays = Array.from({ length: 7 }, (_, i) => 0.55 + i * 4.24);

  // Doors in the middle bay, and glass from the floor up in the others.
  const holes = bays.flatMap((l, i): Opening[] => [
    { u: [l, l + 3.9], y: [2.75, 3.5] },
    ...(i === 3
      ? [
          { u: [l, l + 0.85] as const, y: [0, 2.65] as const },
          { u: [l + 0.95, l + 2.95] as const, y: [-0.28, 2.65] as const },
          { u: [l + 3.05, l + 3.9] as const, y: [0, 2.65] as const },
        ]
      : [{ u: [l, l + 3.9] as const, y: [0, 2.65] as const }]),
  ]);

  b.use(0x7c7c7c);
  front.skin([0, LONG], [-0.8, 3.8], 0.24, holes, 0.02);

  for (const [i, hole] of holes.entries()) {
    const wide = hole.u[1] - hole.u[0];
    front.glaze(glass, hole, {
      v: 0.09,
      across: Math.max(1, Math.round(wide / 1.3)),
      lit: 1,
      glow: 0x84,
      seed: 101 + i * 7,
      look: PANES,
    });
    b.use(STEEL);

    for (const at of [hole.y[0] + 0.03, hole.y[1] - 0.03])
      patch(front, hole.u, around(at, 0.03), 0.12);
  }

  b.use(WALL);
  front.skin([0, LONG], [3.8, 4.85], 0.24, []);
  bar(front, [0, LONG], [4.7, 4.85], 0.24, -0.2);
  ends(front, [0, LONG], [-0.8, 4.85], 0.24, -0.2);

  // A sliver of its side shows past the hostel next door: plain wall.
  const side = new Elevation(b, [15.83, -16.72], [16.2, -17.55]);
  patch(side, [0, side.length + 0.05], [-0.8, 16.1], 0.03);
  b.use(WHITE);

  for (const l of bays)
    b.cylinder(
      front.at([l - 0.17, -0.5, 0.5]),
      front.at([l - 0.17, 3.9, 0.5]),
      0.16
    );
}

/** Glass on white frames from high on the wall down over the footpath. */
function verandah(front: Elevation) {
  const { b } = front;

  const line: Span[] = [
    [0.24, 4.7],
    [0.8, 4.86],
    [1.55, 4.5],
    [2.15, 3.85],
    [2.62, 3],
  ];

  const last = line.length - 1;

  for (let i = 1; i <= last; i++) {
    const [[v, y], [w, z]] = [line[i - 1], line[i]];

    for (const side of [1, -1]) {
      b.use(side > 0 ? 0x707070 : 0x606060);
      front.face(
        [
          [0, y, v],
          [LONG, y, v],
          [LONG, z, w],
          [0, z, w],
        ],
        [0, side * (w - v), side * (y - z)]
      );
    }
  }

  const n = Math.round(LONG / BAY);

  for (let k = 0; k <= n; k++) {
    const u = 0.06 + (k * (LONG - 0.12)) / n;
    b.use(STEEL);

    for (let i = 1; i <= last; i++) {
      const [[v, y], [w, z]] = [line[i - 1], line[i]];

      // Each rib stands over the glass and hangs a little under it.
      for (const [lift, side] of [
        [0.05, 1],
        [-0.09, -1],
      ])
        front.face(
          [
            [u - 0.05, y + lift, v],
            [u + 0.05, y + lift, v],
            [u + 0.05, z + lift, w],
            [u - 0.05, z + lift, w],
          ],
          [0, side * (w - v), side * (y - z)]
        );

      for (const side of [-1, 1])
        front.face(
          [
            [u + side * 0.05, y - 0.09, v],
            [u + side * 0.05, y + 0.05, v],
            [u + side * 0.05, z + 0.05, w],
            [u + side * 0.05, z - 0.09, w],
          ],
          [side, 0, 0]
        );
    }

    // Every other one has a stay from higher up the wall.
    if (k % 2 || (u > 8.4 && u < 22.6)) continue;
    b.sides = 4;
    b.cylinder(front.at([u, 6.4, 0.1]), front.at([u, 4.5, 1.6]), 0.03);
    b.sides = 8;
  }

  for (const i of [1, 2, 3]) {
    const [v, y] = line[i];
    bar(front, [0, LONG], [y - 0.05, y + 0.07], v + 0.05, v - 0.05);
  }

  front.block([0, LONG], [2.9, 3.08], 2.7, 2.58);
}

/** The wing along the lane: thirteen bays of hoods, over a dark lower floor. */
function lane(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-22.8, -5.1], [15, 32.7]);

  hoods(
    e,
    glass,
    [
      [2.15, 3.65],
      [4.75, 7.35],
      [8.45, 11.25],
      [12.3, 15.1],
      [16.1, 18.9],
      [19.95, 22.7],
      [23.75, 26.5],
      [27.6, 30.35],
      [31.45, 34.2],
      [35.3, 38.1],
    ],
    HEADS,
    0.12,
    0.42
  );
  hoods(
    e,
    glass,
    [
      [42.95, 45.7],
      [46.85, 49.6],
      [50.55, 52.3],
    ],
    HEADS.slice(1),
    0.12,
    0.42
  );

  // The stairs' windows, half a floor off the rooms'.
  for (const [u, v, y] of [
    [[-1.7, 0.5], 0.72, 12.9],
    [[-1.7, 0.5], 0.72, 10.3],
    [[-1.7, 0.5], 0.72, 7.7],
    [[39.65, 41.9], 0.52, 12.9],
    [[39.65, 41.9], 0.52, 10.3],
    [[39.65, 41.9], 0.52, 7.7],
  ] as const) {
    e.glaze(
      glass,
      { u, y: [y - 0.5, y] },
      { v: v + 0.07, across: 4, lit: 1, glow: 0x60, look: PANES }
    );
  }

  // White gridded skylights down the edge of the lower roof.
  for (const u of [6.3, 15.4, 24.5, 33.7, 42.8]) {
    const roof: Span[] = [
      [1.1, 5.62],
      [2.5, 5.5],
      [3.95, 3.6],
    ];

    b.use(WHITE);

    for (let i = 1; i < roof.length; i++) {
      const [[v, y], [w, z]] = [roof[i - 1], roof[i]];
      const facing = [0, w - v, y - z] as const;

      for (let k = 0; k <= 5; k++) {
        const at = u + (k - 2.5) * 0.7;
        e.face(
          [
            [at - 0.05, y, v],
            [at + 0.05, y, v],
            [at + 0.05, z, w],
            [at - 0.05, z, w],
          ],
          facing
        );
      }

      for (const t of [0, 0.5, 1]) {
        const [m, h] = [v + (w - v) * t, y + (z - y) * t];
        const [dv, dy] = [(w - v) * 0.04, (z - y) * 0.04];
        e.face(
          [
            [u - 1.8, h + 0.01 - dy, m - dv],
            [u + 1.8, h + 0.01 - dy, m - dv],
            [u + 1.8, h + 0.01 + dy, m + dv],
            [u - 1.8, h + 0.01 + dy, m + dv],
          ],
          facing
        );
      }
    }
  }
}

/** The walls that face each other over the lobby, and the one at the side. */
function courts(b: ModelBuilder, glass: PaneBuilder) {
  const heads = HEADS.slice(1);

  for (const [e, from] of [
    [new Elevation(b, [-11.5, -4.7], [0.45, -31.8]), 8.4],
    [new Elevation(b, [10, -23.7], [-2.5, 4.4]), 1.2],
  ] as const) {
    const bays = Array.from({ length: 5 }, (_, i): Span => [
      from + i * 3.86,
      from + 2.75 + i * 3.86,
    ]);

    hoods(e, glass, bays, [15.05, ...heads], 0.06, 0.6);
  }

  const side = new Elevation(b, [-6.8, -36.8], [-18.2, -11.1]);

  for (const y of [15.2, 12.7, 10.2])
    for (const u of [
      [4.4, 6.8],
      [12, 14.4],
      [19.6, 21.2],
    ] as const) {
      side.glaze(
        glass,
        { u, y: [y - 0.45, y] },
        { v: 0.1, across: 3, look: PANES }
      );
    }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [16, -17.7], [-5.7, -39.4]);

  wings(front, glass);
  street(front, glass);
  verandah(front);
  lane(b, glass);
  courts(b, glass);

  // A dark gutter along the low roof between the wings.
  b.use(DARK);
  course(
    b,
    [front.place(8.7, 0.1), front.place(22.4, 0.12)],
    [
      [0, 5.95],
      [0.1, 5.98],
      [0.1, 6.24],
      [-0.2, 6.26],
    ]
  );

  return { solid: b.build(), glass: glass.build() };
}

export const westPlaza: Civic = {
  id: "west-plaza",
  name: "West Plaza Hotel",
  osm: 256928900,
  site: [1748766.3, 5427557.7, 2],
  // The verandah, a solid block in the survey, and the wall under it.
  gone: [
    {
      outline: [
        [16.1, -17.5],
        [18, -19.5],
        [-3.7, -41.3],
        [-5.9, -39.5],
      ],
      high: 4.75,
    },
  ],
  create,
};
