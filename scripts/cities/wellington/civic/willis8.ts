import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { fill } from "./glass";
import { around, bar, ends, lights, patch } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// 8 Willis Street, Architecture+'s for the corner behind Stewart Dawson's,
// finished in 2022: a bronze and glass block on Willis Street whose panes
// step in and out like a chessboard, over three floors behind bronze screens,
// and a blue glass box over the old fronts with black fins set aslant on it.
//
// The council's 2022 model has the walls and the roofs, as plain blocks. The
// floors, the bays, the screens and the canopy were measured off
// Architecture+'s photos of the front square on, and the rest was counted off
// their other photos, Architecture Now's (all after 2022) and the council's
// aerial photos (2022). The panels on the roof are from its 2025 one. How far
// things stand out is by eye, the screens' pattern is a simpler one, and which
// way each fin leans is right for the two sides over Lambton Quay and taken to
// be the same at the back. The shops are made up, and the end of the front by
// its neighbour to the south is guessed.

const BRONZE = 0x5a5a5a;
const DARK = 0x424242;
const REVEAL = 0xc6c6c6;
const LINE = 0x3c3c3c;
const FIN = 0x3a3a3a;
const PALE = 0x7c7c7c;

const GLASS: Look = { tone: 0.04, day: 0.6, night: 0.12, mesh: 0 };

/** From one floor to the next. */
const FLOOR = 3.61;

/** Where the pavement is, and the first full floor over the canopy. */
const GROUND = -6.75;
const FIRST = 1.04;

interface Sheet {
  v?: number;
  /** Panes in all, and how many there are to a room. */
  across: number;
  room?: number;
  lit?: number;
  /** The share of rooms with their blinds down. */
  blinds?: number;
  seed: number;
}

/** One floor's glass, lit or not by the room, with blinds down in some. */
function storey(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  { v = 0.12, across, room = 3, lit = 0.32, blinds = 0.5, seed }: Sheet
) {
  const wide = (r - l) / across;

  for (let i = 0; i < across; i += room) {
    const last = Math.min(i + room, across);
    const u: Span = [l + i * wide, l + last * wide];
    const own = seed * 31 + i;
    const chance = roll(own * 7 + 3);

    wall.glaze(
      glass,
      { u, y: [low, high] },
      {
        v,
        across: last - i,
        seed: own,
        lit,
        glow: 0x80,
        behind: 0x36 + Math.round(chance * 0x10),
        look: GLASS,
      }
    );

    if (chance > blinds) continue;
    wall.b.use(PALE, 0x0c0c0c);
    patch(
      wall,
      [u[0] + 0.06, u[1] - 0.06],
      [high - (high - low) * (0.25 + 0.35 * roll(own + 77)), high],
      v - 0.03
    );
  }
}

/** A bronze screen over half a bay: bars with short ties between them. */
function screen(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  seed: number
) {
  const { b } = wall;
  const wide = (r - l) / 5;
  const tall = high - low;

  b.use(0x8e8e8e);

  for (const u of [l, r - 0.06])
    wall.block([u, u + 0.06], [low, high], 0.26, 0.12, "upright");

  patch(wall, [l, r], [low, low + 0.06], 0.26);
  patch(wall, [l, r], [high - 0.06, high], 0.26);

  for (let i = 1; i < 5; i++) {
    b.use(i % 2 ? 0x929292 : 0x7c7c7c);
    patch(wall, around(l + wide * i, 0.022), [low, high], 0.24);
  }

  b.use(0x6e6e6e);

  for (let i = 0; i < 9; i++) {
    const at = (i * 2 + seed) % 5;
    const y = low + tall * ((i + 0.6) / 9);

    patch(wall, [l + wide * at, l + wide * (at + 1)], around(y, 0.045), 0.25);
  }
}

/** Willis Street, over the canopy. */
function willis(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const [l, r]: Span = [0.2, length - 0.2];
  const bays = 11;
  const bay = (r - l) / bays;
  const top = 37.5;

  const rows = [
    -2.45,
    ...Array.from({ length: 10 }, (_, i) => FIRST + FLOOR * i),
  ];

  b.use(BRONZE);
  patch(wall, [0, length], [-2.5, top], 0.03);

  rows.forEach((low, row) => {
    const high = rows[row + 1] ?? top;
    const screened = row < 3;
    const flush = screened || row === rows.length - 1;

    storey(wall, glass, [l, r], [low + 0.05, high - 0.05], {
      across: screened ? bays * 2 : bays,
      room: screened ? 4 : 2,
      blinds: screened ? 0.15 : 0.5,
      seed: row,
    });

    for (let i = 0; i < bays; i++) {
      const u = l + bay * i;

      if (screened) {
        const from = u + (row === 1 ? bay / 2 : 0);
        screen(
          wall,
          [from + 0.03, from + bay / 2 - 0.03],
          [low + 0.05, high - 0.05],
          i * 3 + row
        );
        continue;
      }

      if (flush || (i + row) % 2) continue;

      // Every other pane is a box that stands out, its sides catching the sun.
      const pane: Span = [u + 0.02, u + bay - 0.02];
      const up: Span = [low + 0.06, high - 0.06];

      wall.glaze(
        glass,
        { u: pane, y: up },
        {
          v: 0.5,
          across: 1,
          seed: row * 31 + Math.floor(i / 2),
          lit: 0.32,
          glow: 0x80,
          behind: 0x3a,
          look: GLASS,
        }
      );
      b.use(REVEAL);
      ends(wall, pane, up, 0.52, 0.1);
      b.use(DARK);
      patch(wall, pane, [up[0], up[0] + 0.05], 0.52);
      patch(wall, pane, [up[1] - 0.05, up[1]], 0.52);

      for (const [y, side] of [
        [up[0], -1],
        [up[1], 1],
      ])
        wall.face(
          [
            [pane[0], y, 0.1],
            [pane[1], y, 0.1],
            [pane[1], y, 0.52],
            [pane[0], y, 0.52],
          ],
          [0, side, 0]
        );
    }

    b.use(BRONZE);
    bar(wall, [0, length], [low - 0.06, low + 0.06], flush ? 0.3 : 0.2, 0.03);
  });

  // The frame's uprights: at every half bay behind the screens.
  b.use(0x6a6a6a);

  for (let i = 0; i <= bays; i++) {
    const u = l + bay * i;
    wall.block(around(u, 0.05), [-2.45, rows[3]], 0.28, 0.1, "upright");
    patch(wall, around(u, 0.04), [rows[3], top], 0.17);

    if (i < bays)
      patch(wall, around(u + bay / 2, 0.04), [-2.45, rows[3]], 0.17);
  }

  const last = rows[rows.length - 1];
  patch(wall, [l, r], around(top - (top - last) * 0.24, 0.04), 0.16);

  // The top edge, back to where the council's roof is as high.
  b.use(BRONZE);
  wall.block([-0.05, length + 0.05], [top, top + 0.3], 0.34, -1.7);

  for (const side of [
    [-0.03, 0.2],
    [length - 0.2, length + 0.03],
  ] satisfies Span[])
    wall.block(side, [-2.5, top], 0.3, -0.05, "upright");
}

/** The pavement: shops, the way in to the offices, and a canopy of glass. */
function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const head = -3.05;
  const sill = -6.45;
  const [p, q] = [wall.place(0, 0), wall.place(1, 0)];

  const rooms: { panes: Span[]; doors: Span[]; deep: number }[] = [
    {
      panes: [
        [0.3, 2.25],
        [3.85, 5.7],
        [5.78, 7.6],
      ],
      doors: [[2.35, 3.7]],
      deep: 5,
    },
    { panes: [], doors: [[8, 11.3]], deep: 11 },
    {
      panes: [
        [11.7, 13.52],
        [13.6, 15.4],
        [15.48, 17.3],
        [19.6, 21.3],
      ],
      doors: [[17.45, 19.4]],
      deep: 5,
    },
  ];

  const low = GROUND + 0.05;

  b.use(DARK);
  wall.skin(
    [0, length],
    [GROUND - 1.5, -2.4],
    0,
    rooms.flatMap(({ panes, doors }) => [
      ...panes.map((u) => ({ u, y: [sill, head] satisfies Span })),
      ...doors.map((u) => ({ u, y: [low, head] satisfies Span })),
    ]),
    -0.3
  );

  rooms.forEach(({ panes, doors, deep }, i) => {
    const shown = [
      ...panes.map((u) => [...u, sill, head] as const),
      ...doors.flatMap((u) =>
        lights(u, u[1] - u[0] > 2 ? 4 : 2, 0.02).map(
          (leaf) => [...leaf, low, head] as const
        )
      ),
    ];

    fill(
      b,
      glass,
      {
        at: [p[0], p[1]],
        right: [q[0] - p[0], q[1] - p[1]],
        width: length,
        foot: GROUND,
        roof: [-2.5, -2.5],
        deep,
        panes: shown.map((pane) => [...pane]),
        doors: [],
      },
      { lit: 0.85, seed: 41 + i * 13 }
    );
  });

  // Slim bronze jambs, and the numbers over the doors.
  b.use(0x686868);

  for (const { panes, doors } of rooms)
    for (const u of [...panes, ...doors].flat())
      wall.block(around(u, 0.04), [low, head], 0.07, -0.05, "upright");

  b.use(BRONZE);
  wall.block([0, length], [head + 0.05, -2.45], 0.16);
  b.use(0xb0b0b0);

  for (const [number, u] of [
    ["12", 3.02],
    ["8", 9.65],
    ["4", 18.4],
  ] as const)
    wall.letters(number, [u, -3, 0.165], 0.36, { depth: 0.015, flat: true });

  // The canopy's beams slope up to its edge. Over the way in it's solid, and
  // the rest is glass, which only its edge shows.
  const [near, far]: Span = [0.1, 3.1];
  const rise = (v: number) => -2.72 + ((v - near) / (far - near)) * 0.55;
  const beams = 21;
  const solid: Span = [7.3, 12.1];

  for (let i = 0; i <= beams; i++) {
    const u = 0.1 + ((length - 0.2) * i) / beams;

    b.use(DARK);

    for (const side of [-1, 1])
      wall.face(
        [
          [u + side * 0.05, rise(near) - 0.1, near],
          [u + side * 0.05, rise(far) - 0.06, far],
          [u + side * 0.05, rise(far) + 0.12, far],
          [u + side * 0.05, rise(near) + 0.16, near],
        ],
        [side, 0, 0]
      );

    wall.face(
      [
        [u - 0.05, rise(near) - 0.1, near],
        [u + 0.05, rise(near) - 0.1, near],
        [u + 0.05, rise(far) - 0.06, far],
        [u - 0.05, rise(far) - 0.06, far],
      ],
      [0, -1, 0]
    );
  }

  const slope = ([l, r]: Span, [v, w]: Span, over: number, side: 1 | -1) =>
    wall.face(
      [
        [l, rise(v) + over, v],
        [r, rise(v) + over, v],
        [r, rise(w) + over, w],
        [l, rise(w) + over, w],
      ],
      [0, side, 0]
    );

  for (const side of [1, -1] as const) {
    b.use(side > 0 ? 0x6e6e6e : 0x747474);
    slope(solid, [near, far], 0.13, side);
    b.use(0x9a9a9a);

    for (const span of [
      [0, solid[0]],
      [solid[1], length],
    ] satisfies Span[]) {
      slope(span, [far - 0.55, far], 0.14, side);
      slope(span, [near, near + 0.3], 0.14, side);
    }
  }

  b.use(0x8a8a8a);
  wall.block(
    [0, length],
    [rise(far) - 0.02, rise(far) + 0.16],
    far + 0.05,
    far
  );
  b.use(0x808080, 0xf0f0f0);

  for (const u of [solid[0] + 0.12, 9.7, solid[1] - 0.12])
    slope(around(u, 0.05), [near + 0.3, far - 0.2], 0.1, -1);
}

/** The end of the Willis Street block, which looks over the City Meat's roof. */
function gable(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const foot = 6.9;
  const top = 37.7;
  const strip: Span = [0.05, 1.45];
  const main: Span = [2.15, 11.9];
  const louvres = 31.4;

  b.use(BRONZE);
  patch(wall, [0, length], [foot, top], 0.03);

  const floors = Array.from({ length: 9 }, (_, i) => FIRST + FLOOR * (i + 1));

  floors.forEach((low, row) => {
    const high = Math.min(low + FLOOR, 37.5);
    const seed = 60 + row;

    storey(wall, glass, strip, [low + 0.12, high - 0.12], {
      across: 1,
      seed,
    });
    b.use(REVEAL);

    for (const u of [strip[0], strip[1] - 0.06])
      patch(wall, [u, u + 0.06], [low + 0.06, high - 0.06], 0.17);

    b.use(DARK);
    bar(wall, strip, [low - 0.08, low + 0.08], 0.24, 0.03);

    if (low + 1 > louvres) return;
    const head = Math.min(high, louvres);

    storey(wall, glass, main, [low, head], {
      across: 10,
      room: 3,
      seed: seed + 20,
    });

    // A pale band in front of each floor.
    b.use(0x747474);
    patch(wall, main, [low - 0.35, low + 0.75], 0.128);
  });

  b.use(LINE);

  for (let i = 0; i <= 10; i++)
    patch(
      wall,
      around(main[0] + ((main[1] - main[0]) * i) / 10, 0.035),
      [foot, louvres],
      0.15
    );

  // The plant behind its louvres, each leaning out over the next.
  const slats = 15;
  const every = (top + 0.25 - louvres) / slats;

  for (let i = 0; i < slats; i++) {
    const y = louvres + every * i;

    b.use(0x767676);
    wall.face(
      [
        [main[0], y + 0.06, 0.42],
        [main[1], y + 0.06, 0.42],
        [main[1], y + every, 0.24],
        [main[0], y + every, 0.24],
      ],
      [0, 0.3, 1]
    );
    b.use(DARK);
    patch(wall, main, [y, y + 0.06], 0.4);
  }

  b.use(BRONZE);
  ends(wall, main, [louvres, top + 0.25], 0.42);
  wall.block([1.5, 2.12], [foot, top + 0.2], 0.3, 0, "upright");
  bar(wall, main, [top + 0.2, top + 0.3], 0.44, -0.4);

  // Bronze panels to where the glass box starts.
  b.use(0x646464);
  patch(wall, [main[1] + 0.05, length], [foot, top], 0.05);
  b.use(DARK);

  for (const low of floors)
    patch(wall, [main[1] + 0.05, length], around(low, 0.03), 0.06);
}

/** A side of the glass box: thin lines, with a fin aslant in every other pane. */
function box(
  wall: Elevation,
  glass: PaneBuilder,
  {
    columns,
    foot,
    seed,
    turn = 1,
  }: { columns: number; foot: number; seed: number; turn?: 1 | -1 }
) {
  const { b, length } = wall;
  const top = 35.35;
  const wide = length / columns;
  const levels: number[] = [];

  for (let y = top; y > foot + 0.5; y -= FLOOR) levels.push(y);

  levels.forEach((high, row) => {
    const low = Math.max(high - FLOOR, foot);

    storey(wall, glass, [0, length], [low, high], {
      across: columns,
      room: 4,
      lit: 0.34,
      seed: seed + row,
    });
    b.use(LINE);
    patch(wall, [0, length], around(low, 0.035), 0.15);

    if (high - low < 2) return;

    for (let i = 0; i < columns; i++) {
      const [l, r] = [i, i + 1].map((k) => k * wide);

      if (i % 2 === (turn > 0 ? 0 : 1)) {
        // A glazing bar that runs up to the next fin, or away from it.
        const y = low + [0.25, 1.35, 0.8][Math.floor(i / 2) % 3];

        b.use(LINE);
        const [from, to] = turn > 0 ? [y, y + 1.05] : [y + 1.05, y];

        wall.face(
          [
            [l, from, 0.15],
            [r, to, 0.15],
            [r, to + 0.06, 0.15],
            [l, from + 0.06, 0.15],
          ],
          [0, 0, 1]
        );
        continue;
      }

      const y = low + [0.55, 0.05, 1.75][Math.floor(i / 2) % 3];
      const [from, to] = turn > 0 ? [y + 1.2, y] : [y, y + 1.2];

      b.use(FIN);
      wall.shape(
        [
          [l + 0.04, from],
          [r - 0.04, to],
          [r - 0.04, to + 0.2],
          [l + 0.04, from + 0.2],
        ],
        0.42,
        0.12
      );
    }
  });

  b.use(LINE);

  for (let i = 0; i <= columns; i++)
    patch(wall, around(i * wide, 0.03), [foot, top], 0.145);

  b.use(DARK);
  wall.block([-0.12, length + 0.12], [top - 0.05, top + 0.12], 0.2, -0.4);
}

/** The back, over the lane: bronze and glass by turns above, glass below. */
function lane(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const columns = 14;
  const wide = length / columns;
  const top = 40.1;
  const foot = 14.9;

  b.use(DARK);
  patch(wall, [0, length], [-9.5, foot], 0.03);

  for (let row = 0; row < 7; row++) {
    const high = top - FLOOR * row;
    const low = Math.max(high - FLOOR, foot);

    storey(wall, glass, [0, length], [low, high], {
      across: columns,
      room: 3,
      seed: 200 + row,
    });
    b.use(LINE);
    patch(wall, [0, length], around(low, 0.05), 0.16);

    if (row > 3) continue;

    for (let i = 0; i < columns; i++) {
      if ((i + row) % 2 || (row === 3 && i > 5)) continue;
      b.use((i * 5 + row) % 3 ? BRONZE : 0x6c6c6c);
      wall.block(
        [i * wide + 0.03, (i + 1) * wide - 0.03],
        [low + 0.05, high - 0.05],
        0.18,
        0.1
      );
    }
  }

  b.use(LINE);

  for (let i = 0; i <= columns; i++)
    patch(wall, around(i * wide, 0.035), [foot, top], 0.15);

  b.use(BRONZE);
  wall.block([-0.05, length + 0.05], [top, top + 0.15], 0.2, -0.3);
}

/** The long side: bronze sheet, in floors, over the building next door. */
function side(wall: Elevation) {
  const { b, length } = wall;

  for (const [l, r, top] of [
    [0, 25, 40.2],
    [25, 43.1, 37.9],
    [43.1, length, 37.8],
  ]) {
    b.use(0x626262);
    wall.block([l, r], [-9, top], 0.05, -0.4);
    b.use(0x4c4c4c);

    for (let y = 40.1 - FLOOR; y > 0; y -= FLOOR)
      if (y < top) patch(wall, [l, r], around(y, 0.03), 0.06);
  }
}

/** Rows of solar panels, tilted, on the two flat roofs. */
function panels(b: ModelBuilder) {
  const rows = new Elevation(b, [14.1, 34.8], [22.9, 15]);

  b.use(0x444444);

  const row = (
    wall: Elevation,
    [l, r]: Span,
    v: number,
    y: number,
    deep: number
  ) =>
    wall.face(
      [
        [l, y + 0.1, v],
        [r, y + 0.1, v],
        [r, y + 0.4, v - deep],
        [l, y + 0.4, v - deep],
      ],
      [0, 1, 0]
    );

  for (let i = 0; i < 5; i++)
    for (const span of [
      [2.6, 7.6],
      [8.6, 13.6],
      [14.4, 19],
    ] satisfies Span[])
      row(rows, span, -3 - i * 1.75, 37.7, 1.05);

  const north = new Elevation(b, [9.1, 8.3], [16.2, -7.6]);

  for (let i = 0; i < 6; i++)
    for (const span of [
      [1.5, 5.2],
      [6, 9.5],
    ] satisfies Span[])
      row(north, span, -3 - i * 3.6, 35.25, 2.1);
}

export const willis8: Civic = {
  id: "willis-8",
  name: "8 Willis Street",
  osm: 1082235408,
  site: [1748701.5, 5427927, 8.3],
  // The canopy the council drew as a wedge over the street, and the shops'
  // wall, which shares its corners: both are put back below.
  gone: [
    {
      outline: [
        [13.7, 34.6],
        [22.7, 14.5],
        [27, 16],
        [27, 42],
        [13.2, 42],
      ],
      high: 0,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const south: Place = [14.1, 34.8];
    const east: Place = [22.95, 15.05];
    const inner: Place = [9.1, 8.3];
    const prow: Place = [16.3, -7.7];
    const north: Place = [-13.5, -21.25];
    const west: Place = [-20.7, -5.4];
    const neck: Place = [-17.3, -4.6];
    const back: Place = [-26.8, 16.3];

    const front = new Elevation(b, south, east);

    willis(front, glass);
    street(front, glass);
    gable(new Elevation(b, east, inner), glass);
    box(new Elevation(b, inner, prow), glass, {
      columns: 11,
      foot: 6.9,
      seed: 90,
    });
    box(new Elevation(b, prow, north), glass, {
      columns: 21,
      foot: 8.6,
      seed: 120,
    });
    box(new Elevation(b, north, west), glass, {
      columns: 11,
      foot: 17.3,
      seed: 150,
    });
    lane(new Elevation(b, neck, back), glass);
    side(new Elevation(b, back, south));

    const under = new Elevation(b, north, west);
    b.use(DARK);
    patch(under, [0, under.length], [-9, 17.3], 0.04);
    const step = new Elevation(b, west, neck);
    patch(step, [0, step.length], [-9, 35.35], 0.04);
    panels(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
