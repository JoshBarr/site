import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { type Front, painted, type Spot, wallFront } from "./joinery";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Royal Port Nicholson Yacht Club at the boat harbour in Oriental Bay: a
// long boarded clubhouse with its bar upstairs, a deck on piles over the
// beach, and its burgee on the wall.
//
// The block has the walls, the roofs and most of the windows. The harbour side
// is off a photo from the water on orientalbay.org.nz (2018), read against the
// block's corners and the city's aerial photo for where the deck and its white
// awning are, and a photo from the deck on encirclephotos.com for the doors,
// the benches and the steps. Guesses: the piles, which are out of sight behind
// boats, what's inside the glass, and where the last of the three bare poles is.
//
// The side to the road is off street photos on Panoramax by Alixun (February
// 2025), all taken along the wall, so the door, the posters and the notice
// board are placed by the council's own photo of that side (2022). Trees hide
// the east half there: the tall window, the small ones under the eaves and the
// lamps between them are placed by eye, and could be 2 m out. The two ends are
// in no photo, so nothing is added there.

const BATTEN = 0x4a4a4a;
const TIMBER = 0x5e5e5e;
const FRAME = 0x8c8c8c;
const DARK = 0x3a3a3a;
const DECKING = 0x8e8e8e;
const EDGE = 0x767676;
const PILE = 0x565656;
const WHITE = 0xdedede;
const SHEET = 0xe6e6e6;
const RAIL = 0xd2d2d2;
const BENCH = 0xa6a6a6;
const GOLD = 0xb6b6b6;
const BRICK = 0x545454;
const COPING = 0x646464;
const DARK_BLUE = 0x4c4c4c;
const LAMP_OFF = 0x808080;
const LAMP = 0xffffff;

const GLASS: Look = { tone: 0.05, day: 0.62, night: 0.2, mesh: 0 };

const DECK = -0.55;

/** The deck's edge over the water, east to west, and the wall behind it. */
const EDGE_START: Place = [20, -9.7];
const EDGE_END: Place = [-5, -8];

type Span = readonly [low: number, high: number];

function panes(
  front: Front,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  {
    across,
    rise,
    lit = 0x6c6c6c,
  }: { across: number; rise: number; lit?: number }
) {
  front.panel(0x303030, [l, r], [low, high], 0.03, lit);

  for (let i = 0; i < across; i++) {
    const [u, v] = [i, i + 1].map((k) => l + ((r - l) * k) / across);
    glass.bay(front.station(u), front.station(v), {
      bay: i,
      off: 0.07,
      foot: [low, low],
      head: [high, high],
      sill: low,
      rise,
      lookAt: GLASS,
    });
  }
}

/** The club's burgee in greys, over a board with its name. */
function burgee(b: ModelBuilder, front: Front) {
  const [l, low] = [5.1, 2.42];

  // It flies to the right, narrowing, with a wave in it.
  const at = (s: number, t: number): Spot => {
    const [foot, head] = [0.12 * s + 0.02, 1 - 0.1 * s + 0.12 * s * s];
    const pinch = 0.32 * s * s;

    return [
      l + 0.12 * (1 - t) + 2.1 * s,
      low + foot + pinch + (head - foot - 1.35 * pinch) * t,
    ];
  };

  const patch = (tone: number, [s0, s1]: Span, [t0, t1]: Span, off: number) => {
    const parts = 5;

    for (let i = 0; i < parts; i++) {
      const [p, q] = [i, i + 1].map((k) => s0 + ((s1 - s0) * k) / parts);
      front.shape(tone, [at(p, t0), at(q, t0), at(q, t1), at(p, t1)], off);
    }
  };

  patch(GOLD, [-0.025, 1.02], [-0.05, 1.05], 0.05);
  patch(DARK, [0, 0.34], [0.5, 1], 0.06);
  patch(0x8c8c8c, [0, 0.34], [0, 0.4], 0.06);
  patch(0x6a6a6a, [0.42, 1], [0.6, 1], 0.06);
  patch(0x6a6a6a, [0.42, 1], [0, 0.4], 0.06);
  patch(SHEET, [0, 1], [0.4, 0.6], 0.065);
  patch(SHEET, [0.34, 0.42], [0, 1], 0.07);

  // A crown.
  const [u, y] = at(0.17, 0.72);

  front.shape(
    GOLD,
    [
      [u - 0.13, y - 0.07],
      [u + 0.13, y - 0.07],
      [u + 0.17, y + 0.09],
      [u, y + 0.14],
      [u - 0.17, y + 0.09],
    ],
    0.075
  );

  front.box(GOLD, [4.98, 7.42], [2.12, 2.42], [0, 0.05]);
  front.box(DARK, [5.01, 7.39], [2.15, 2.39], [0.02, 0.06]);
  const text = "ROYAL PORT NICHOLSON YACHT CLUB";
  const size = 2.2 / widthOf(text);
  b.use(GOLD);
  painted(b, text, front.at(5.1, 2.27 - size / 2, 0.065), front.way, {
    size,
    weight: 0.2,
  });
}

/** The wall itself: its boards, the doors, and the glass behind the balcony. */
function wall(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [20.3, -3.3], [-18.6, -1.2], 0.06);
  const end = front.length;

  // Boards, but for where the windows are.
  const windows: [number, number, number, number][] = [
    [0.7, 24.6, 3.4, 5.5],
    [27.6, 31.9, 3.4, 5.2],
    [32.5, 37.7, 3.4, 5.3],
    [0.7, 12.5, -0.6, 2.2],
    [13.2, 24.7, -0.6, 2.75],
  ];

  for (let y = -1.9; y < 5.4; y += 0.24) {
    const cuts = windows
      .filter(([, , low, high]) => y > low && y < high)
      .sort((p, q) => p[0] - q[0]);

    let from = 0;

    for (const [l, r] of [...cuts, [end, end]]) {
      if (l > from + 0.05)
        front.panel(BATTEN, [from, l], [y, y + 0.045], 0.005);
      from = Math.max(from, r);
    }
  }

  // The low lights under the long window, and its frame.
  for (const y of [3.42, 4.08, 5.42])
    front.box(DARK, [0.9, 12.4], [y - 0.05, y + 0.05], [0, 0.09]);

  // Doors onto the deck, in paler frames than the boards.
  for (const [l, r] of [
    [3.05, 4.45],
    [7.85, 9.15],
  ]) {
    panes(front, glass, [l, r], [DECK, 2.15], { across: 2, rise: 2.1 });

    for (const u of [l, r])
      front.box(FRAME, [u - 0.09, u + 0.09], [DECK, 2.25], [0, 0.1]);

    front.box(FRAME, [l, r], [1.5, 1.62], [0, 0.1]);
  }

  front.box(FRAME, [0.75, 12.4], [2.14, 2.27], [0, 0.11]);

  for (const [l, r] of [
    [0.75, 2.96],
    [4.54, 7.76],
    [9.24, 12.4],
  ])
    front.box(FRAME, [l, r], [0.2, 0.3], [0, 0.12]);

  // Open rooms under the awning, and the bar over them.
  panes(front, glass, [13.4, 24.4], [DECK, 2.1], { across: 8, rise: 2.7 });
  panes(front, glass, [12.7, 24.4], [2.9, 5.42], {
    across: 9,
    rise: 2.6,
    lit: 0x808080,
  });

  for (let i = 0; i <= 8; i++) {
    const u = 13.4 + (11 * i) / 8;
    front.box(
      i % 2 ? TIMBER : FRAME,
      [u - 0.07, u + 0.07],
      [DECK, 2.2],
      [0, 0.1]
    );
  }

  // A louvre and two small windows down by the path.
  front.box(FRAME, [29.55, 31.65], [0.75, 1.85], [0, 0.06]);

  for (let i = 0; i < 7; i++)
    front.panel(
      DARK,
      [29.63, 31.57],
      [0.82 + i * 0.145, 0.88 + i * 0.145],
      0.065
    );

  for (const [l, r] of [
    [32.6, 34.7],
    [35.05, 37.35],
  ])
    front.window([l, r], [0.8, 1.8], {
      trim: FRAME,
      wide: 0.1,
      across: 2,
      up: 1,
      lit: 0x4c4c4c,
      off: 0,
    });

  // Boards round those two, over a window of the city's that's lit at night.
  front.panel(BATTEN, [34.6, 35.15], [0.65, 2], 0.012);
  front.panel(BATTEN, [32.4, 37.55], [1.84, 2], 0.012);

  // Rainwater pipes.
  for (const u of [0.12, 26.75, end - 0.15])
    front.box(RAIL, [u - 0.05, u + 0.05], [-1.9, 5.35], [0.02, 0.12]);

  burgee(b, front);
}

/** The side to the road: boards over a brick wall, the way in, and posters. */
function road(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [-18, 7.2], [20.9, 5.1], 0.05);
  const end = front.length;
  const [ground, coping] = [0.5, 2.1];
  const door: Span = [7.7, 9.2];

  // Boards, but for where the tall window is.
  const tall: Span = [18.3, 20];

  for (let y = coping + 0.2; y < 5.35; y += 0.24)
    for (const [l, r] of y < 4.3
      ? [
          [0, door[0]],
          [door[1], tall[0]],
          [tall[1], end],
        ]
      : [[0, end]])
      front.panel(BATTEN, [l, r], [y, y + 0.045], 0.005);

  // The brick wall under them, in panels between piers.
  for (const [l, r] of [
    [0, door[0]],
    [door[1], end],
  ]) {
    front.box(BRICK, [l, r], [ground, coping - 0.12], [0, 0.12]);
    front.mould(
      COPING,
      [l, r],
      [
        [0, coping - 0.12],
        [0.34, coping - 0.12],
        [0.34, coping],
        [0, coping + 0.12],
      ]
    );
    front.box(BRICK, [l, r], [ground, ground + 0.62], [0.1, 0.24]);

    const bays = Math.round((r - l) / 2.1);

    for (let i = 0; i <= bays; i++) {
      const u = l + 0.17 + ((r - l - 0.34) * i) / bays;
      front.box(
        COPING,
        [u - 0.17, u + 0.17],
        [ground, coping - 0.12],
        [0.1, 0.26]
      );
    }
  }

  // The way in, up steps, with its doors folded back and a window over it.
  front.panel(DARK, door, [ground, 3.8], 0.02, 0x3c3c3c);

  for (let i = 0; i < 3; i++)
    front.box(EDGE, door, [ground, 1.05 + i * 0.17], [0, 0.34 - i * 0.1]);

  for (const [l, r] of [
    [6.92, door[0]],
    [door[1], 9.98],
  ]) {
    front.box(DARK_BLUE, [l, r], [0.95, 1.85], [0.36, 0.42]);
    front.box(WHITE, [l, r], [1.85, 3.72], [0.36, 0.42]);
    front.panel(DARK, [l + 0.14, r - 0.14], [2.98, 3.1], 0.43);
  }

  front.window([7.85, 9.05], [3.95, 4.95], {
    trim: BATTEN,
    across: 2,
    up: 1,
    lit: 0x6c6c6c,
    off: 0,
  });

  // Posters: a boat, the harbour school's, and the bar upstairs.
  for (const [l, r, low, high, tone] of [
    [0.5, 3, 3.3, 4.55, 0x7a7a7a],
    [3.55, 6.05, 3.3, 4.5, 0x8c8c8c],
    [11.4, 13.9, 3.25, 4.55, 0x5c5c5c],
  ]) {
    front.box(
      BATTEN,
      [l - 0.05, r + 0.05],
      [low - 0.05, high + 0.05],
      [0, 0.1]
    );
    front.panel(tone, [l, r], [low, high], 0.11);
  }

  front.panel(SHEET, [0.5, 3], [3.3, 3.52], 0.115);
  front.panel(SHEET, [11.4, 13.9], [3.25, 3.55], 0.115);
  front.panel(SHEET, [4.3, 5.3], [3.75, 4.25], 0.115);

  // The notice board, and two round signs.
  front.box(WHITE, [10.1, 11.4], [2.8, 3.8], [0, 0.12]);
  front.panel(0xb0b0b0, [10.18, 11.32], [2.88, 3.72], 0.125);

  for (const [l, r] of [
    [10.28, 10.6],
    [10.7, 11.2],
  ])
    front.panel(SHEET, [l, r], [3, 3.6], 0.13);

  for (const [u, y, half, tone] of [
    [10.3, 4.5, 0.45, WHITE],
    [15.1, 4.3, 0.5, 0x4e4e4e],
  ]) {
    const ring = (size: number) =>
      Array.from({ length: 14 }, (_, i): Spot => {
        const turn = (i / 14) * Math.PI * 2;

        return [u + size * Math.cos(turn), y + size * Math.sin(turn)];
      });

    front.shape(BATTEN, ring(half + 0.05), 0.16);
    front.shape(tone, ring(half), 0.17);
    front.panel(
      tone === WHITE ? 0x5a5a5a : SHEET,
      [u - half * 0.7, u + half * 0.7],
      [y - 0.06, y + 0.06],
      0.18
    );
  }

  // The tall window on the stair, and the small ones under the eaves.
  const style = { trim: 0x565656, lit: 0x6c6c6c, off: 0 };
  front.window(tall, [2.3, 4.6], { ...style, across: 2, up: 2 });

  for (const [l, r] of [
    [24, 24.7],
    [28, 28.7],
    [32.2, 32.9],
  ])
    front.window([l, r], [4.05, 5.15], { ...style, across: 2, up: 2 });

  // Lamps on swan necks, and a rainwater pipe.
  for (const u of [6.7, 11.4, 17.6, 21.6, 25.8, 30.2]) {
    front.box(DARK, [u - 0.03, u + 0.03], [4.12, 4.18], [0, 0.26]);
    front.box(LAMP_OFF, [u - 0.06, u + 0.06], [3.88, 4.12], [0.18, 0.3], LAMP);
  }

  front.box(BATTEN, [15.92, 16.02], [coping, 5.35], [0, 0.1]);
}

/** The deck on its piles, with a railing along the water. */
function deck(b: ModelBuilder, glass: PaneBuilder) {
  const top: Vec[] = [
    [20, DECK, -9.7],
    [-5, DECK, -8],
    [-5, DECK, -2],
    [20, DECK, -3.38],
  ];

  b.use(DECKING);
  b.slab(top, [0, -0.12, 0]);

  const edge = wallFront(b, glass, EDGE_START, EDGE_END, 0);
  const end = edge.length;

  // Lines between its boards, which run along it.
  for (let i = 1; i < 16; i++) {
    const t = i / 16;

    const [p, q] = [
      [0, 3],
      [1, 2],
    ].map(([from, to]) =>
      [0, 1, 2].map((k) => top[from][k] + (top[to][k] - top[from][k]) * t)
    );

    const y = DECK + 0.008;
    b.use(EDGE);
    b.quad(
      [0, -9, -5],
      [p[0], y, p[2]],
      [q[0], y, q[2]],
      [q[0], y, q[2] + 0.04],
      [p[0], y, p[2] + 0.04]
    );
  }

  edge.box(EDGE, [0, end], [DECK - 0.42, DECK], [-0.12, 0.02]);
  b.use(EDGE);
  b.box([19.9, DECK - 0.42, -9.7], [20.02, DECK, -3.4]);
  b.box([-5.02, DECK - 0.42, -8], [-4.9, DECK, -2]);

  for (const back of [-0.35, -2.9]) {
    edge.box(
      PILE,
      [0.1, end - 0.1],
      [DECK - 0.4, DECK - 0.13],
      [back - 0.1, back + 0.1]
    );

    for (let i = 0; i <= 10; i++) {
      const u = 0.35 + ((end - 0.7) * i) / 10;
      edge.bar(PILE, [u, -6, back], [u, DECK - 0.13, back], 0.13);
    }
  }

  // The railing, but for a gap where steps go down to the pier.
  const gap: Span = [6.4, 8.2];

  for (const [l, r] of [
    [0.1, gap[0]],
    [gap[1], end - 0.1],
  ]) {
    edge.box(RAIL, [l, r], [DECK + 0.93, DECK + 1], [-0.12, -0.04]);

    for (const y of [0.25, 0.48, 0.71])
      edge.box(FRAME, [l, r], [DECK + y, DECK + y + 0.02], [-0.09, -0.07]);

    const bays = Math.round((r - l) / 1.7);

    for (let i = 0; i <= bays; i++) {
      const u = l + ((r - l) * i) / bays;
      edge.box(
        FRAME,
        [u - 0.03, u + 0.03],
        [DECK, DECK + 0.95],
        [-0.12, -0.05]
      );
    }
  }

  for (let i = 0; i < 3; i++)
    edge.box(
      DECKING,
      gap,
      [DECK - 0.24 * (i + 1) - 0.08, DECK - 0.24 * (i + 1)],
      [0.02 + i * 0.32, 0.36 + i * 0.32]
    );

  // Bare poles that flags go up on.
  for (const u of [8.4, 9.9, 11.6])
    edge.bar(FRAME, [u, DECK - 0.4, 0.08], [u, 3.75, 0.08], 0.04);

  // Tables with a bench on both sides.
  for (const [x, z] of [
    [16.4, -7.4],
    [13.6, -6.2],
    [10.9, -7.5],
    [8.5, -6],
  ]) {
    b.use(BENCH);
    b.box([x - 0.95, DECK + 0.68, z - 0.36], [x + 0.95, DECK + 0.76, z + 0.36]);

    for (const side of [-1, 1]) {
      const at = z + side * 0.72;
      b.box(
        [x - 0.95, DECK + 0.38, at - 0.14],
        [x + 0.95, DECK + 0.45, at + 0.14]
      );
    }

    b.use(EDGE);

    for (const side of [-0.7, 0.7]) {
      b.box(
        [x + side - 0.05, DECK, z - 0.3],
        [x + side + 0.05, DECK + 0.68, z + 0.3]
      );
      b.box(
        [x + side - 0.05, DECK, z - 0.8],
        [x + side + 0.05, DECK + 0.38, z - 0.64]
      );
      b.box(
        [x + side - 0.05, DECK, z + 0.64],
        [x + side + 0.05, DECK + 0.38, z + 0.8]
      );
    }
  }
}

/** The balcony upstairs, and the white awning that comes down from it. */
function awning(b: ModelBuilder, glass: PaneBuilder) {
  // The balcony stands out from the wall to here.
  const front = wallFront(b, glass, [6.7, -5], [-4.8, -4.3], 0);
  const end = front.length;
  const back = -2.35;
  front.box(TIMBER, [0, end], [2.68, 2.92], [back, 0]);
  front.box(TIMBER, [0, end], [2.68, 3.8], [-0.12, 0]);

  for (const u of [0, end - 0.12])
    front.box(TIMBER, [u, u + 0.12], [2.68, 3.8], [back, 0]);

  for (let y = 2.86; y < 3.75; y += 0.22)
    front.panel(BATTEN, [0, end], [y, y + 0.045], 0.01);

  front.box(FRAME, [-0.05, end + 0.05], [3.8, 3.86], [-0.16, 0.04]);

  // Umbrellas, folded.
  for (const u of [2, 6.6, 10.4]) {
    const [x, z] = front.place(u, -0.75);

    const ring = (y: number, half: number): Vec[] =>
      Array.from({ length: 6 }, (_, i): Vec => {
        const turn = (i / 6) * Math.PI * 2;

        return [x + half * Math.cos(turn), y, z + half * Math.sin(turn)];
      });

    b.use(SHEET);
    b.loft(
      [ring(3.55, 0.05), ring(3.7, 0.2), ring(4, 0.15), ring(5.35, 0.04)],
      {
        caps: false,
      }
    );
  }

  // Flat sheets between dark rafters, sloping to the front.
  const roof = (off: number) => 2.62 - (off * 0.62) / 3.6;

  for (let i = 0; i < 3; i++) {
    const [l, r] = [i, i + 1].map((k) => (end * k) / 3);
    front.mould(
      SHEET,
      [l + 0.08, r - 0.08],
      [
        [0.05, roof(0)],
        [3.6, roof(3.6)],
        [3.6, roof(3.6) - 0.04],
        [0.05, roof(0) - 0.04],
      ],
      0x2c2c2c
    );
  }

  for (let i = 0; i <= 3; i++) {
    const u = (end * i) / 3;
    front.bar(BATTEN, [u, roof(0), 0.05], [u, roof(3.6), 3.6], 0.06);
    front.bar(BATTEN, [u, DECK, 3.55], [u, 1.9, 3.55], 0.07);
  }

  front.box(WHITE, [-0.08, end + 0.08], [1.52, 2.02], [3.6, 3.68]);

  // Its west end is closed at the top, with a low sheet along the deck.
  const west = wallFront(
    b,
    glass,
    front.place(end + 0.06, 3.66),
    front.place(end + 0.06, 0),
    0
  );

  west.shape(
    WHITE,
    [
      [0, 1.52],
      [west.length, 1.52],
      [west.length, 2.6],
      [0, 2],
    ],
    0
  );
  west.panel(WHITE, [0.1, west.length], [DECK + 0.02, DECK + 0.95], 0);
  west.box(RAIL, [0, west.length], [DECK + 0.95, DECK + 1.02], [-0.03, 0.03]);

  // The block has the awning again, lower, as a hut down to the beach: from
  // here it's the clear blinds between the posts, and shade under the deck.
  const hut: Place[] = [
    [6.11, -5.27],
    [5.9, -8.26],
    [-4.82, -7.54],
    [-4.62, -4.55],
  ];

  for (let i = 1; i < hut.length; i++) {
    const side = wallFront(b, glass, hut[i - 1], hut[i], 0.05);
    const wide = side.length;
    side.panel(DARK, [0, wide], [-4.7, DECK - 0.1], 0);
    panes(side, glass, [0, wide], [DECK, 0.98], {
      across: Math.round(wide / 1.3),
      rise: 1.6,
      lit: 0x5c5c5c,
    });
    side.box(
      BATTEN,
      [-0.42, wide + 0.42],
      [0.9, 1.15 + (i === 2 ? 0 : 0.12)],
      [0.2, i === 2 ? 0.5 : 0.46]
    );
  }

  // A white beam that goes on past it, along the path.
  b.use(WHITE);
  b.box([-9.1, 1.45, -4], [-4.8, 1.9, -3.88]);
  b.use(BATTEN);
  b.box([-9.1, -2.6, -4], [-8.98, 1.45, -3.88]);
}

/** The club's flagstaff, with a yard across it, up from the balcony. */
function flagstaff(b: ModelBuilder) {
  const [x, z] = [1.4, -3.1];
  b.use(0x747474);
  b.cylinder([x, 2.9, z], [x, 6.8, z], 0.12);
  b.use(WHITE);
  b.cylinder([x, 6.8, z], [x, 13.4, z], 0.08);
  b.cylinder([x - 1.35, 10.8, z], [x + 1.35, 10.8, z], 0.04);

  for (const side of [-1, 1])
    b.cylinder([x + side * 1.3, 10.8, z], [x, 9.6, z], 0.02);

  // The flag, in the burgee's quarters.
  for (const [tone, l, r, low, high] of [
    [DARK, 0.1, 0.45, 12.6, 12.95],
    [0x545454, 0.45, 1.05, 12.6, 12.9],
    [SHEET, 0.1, 1.05, 12.48, 12.6],
    [0x787878, 0.1, 0.45, 12.15, 12.48],
    [0x545454, 0.45, 1.05, 12.2, 12.48],
  ]) {
    b.use(tone);
    b.quad(
      [x, 12.5, z + 3],
      [x - l, low, z],
      [x - r, low, z - 0.1],
      [x - r, high, z - 0.1],
      [x - l, high, z]
    );
  }
}

function create() {
  const b = new ModelBuilder();
  b.sides = 6;
  const glass = new PaneBuilder();
  wall(b, glass);
  road(b, glass);
  deck(b, glass);
  awning(b, glass);
  flagstaff(b);

  return { solid: b.build(), glass: glass.build() };
}

export const yachtClub: Civic = {
  id: "yacht-club",
  name: "Royal Port Nicholson Yacht Club",
  osm: 1043330523,
  site: [1749707.2, 5427349.4, 2.5],
  create,
};
