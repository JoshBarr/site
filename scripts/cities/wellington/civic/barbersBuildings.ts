import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { widthOf } from "./letters";
import { around, bar, patch } from "./officeFronts";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Barber's Buildings on Cuba Mall (Crichton and McKay, 1910), which James
// Barber built for his shops: two round windows like spectacles, under an
// arch with his name on it, in bands of red brick and white plaster.
//
// The council's block is behind it, with a new front and verandah on it. The
// front's off Heritage New Zealand's photos (2009, 2014 and 2018), and its
// heights are from the council's textured survey of 2022.
//
// Guessed: the shops, which change hands, and the garlands, which are only
// their outlines. No shop's name is on it.

const BRICK = 0x545454;
const PLASTER = 0xa8a8a8;
const PANEL = 0x9e9e9e;
const WHITE = 0xc4c4c4;
const WORN = 0x868686;
const FRAME = 0x484848;
const SHOP = 0x4c4c4c;

const PANES: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };

const { side, outline } = axes(203.8);

/** The front's ends, along the street from the north, and how far out it is. */
const NORTH = -10.85;
const SOUTH = -0.3;
const OUT = 13.62;

/** Its middle, along from its north end: it's the same on either side of it. */
const MIDDLE = 5.25;
const SIDES = [-1, 1];

const BASE = 5.4;
const EYES = 11.3;
const CORNICE = 14;

const about = (off: number, half: number) => around(MIDDLE + off, half);

/** The piers on either side of the pairs of windows, and between them. */
const PIERS = [-2.93, 0, 2.86];

function wallsOf(front: Elevation) {
  const { b, length } = front;
  const centre: Span = [MIDDLE - 3.28, MIDDLE + 3.28];

  b.use(BRICK);

  for (const way of SIDES) {
    const u = about(way * 4.1, 0.4);

    front.skin(
      way < 0 ? [0, centre[0]] : [centre[1], length],
      [BASE, 12.9],
      0,
      [
        { u, y: [10.06, 11.78] },
        { u, y: [6.28, 8.35], rise: 0.16 },
      ],
      -0.25
    );
  }

  const pairs = SIDES.map((way): Opening => ({
    u: about(way * 1.45, 0.56),
    y: [6.27, 8.3],
  }));

  front.skin(centre, [BASE, 9.9], 0, pairs, -0.25);
  b.use(PLASTER);
  front.skin(
    centre,
    [9.9, 12.9],
    0,
    SIDES.map((way): Opening => ({
      u: about(way * 1.45, 0.67),
      y: [EYES - 0.67, EYES + 0.67],
    })),
    -0.25
  );
  patch(front, [0, length], [12.9, CORNICE], 0);

  // Bands of plaster in the brick, and the panels over the windows.
  for (const y of [
    [9.1, 9.33],
    [8.38, 8.62],
    [7.69, 7.94],
    [6.98, 7.23],
    [6.3, 6.52],
  ] satisfies Span[])
    for (const off of [-2.42, -0.53, 0.53, 2.42])
      patch(front, about(off, 0.15), y, 0.012);

  for (const way of SIDES) {
    patch(front, about(way * 1.45, 0.64), [8.7, 9.95], 0.014);
    patch(front, about(way * 1.45, 0.82), [5.55, 6.15], 0.014);
    front.block(about(way * 4.1, 0.62), [8.75, 9.82], 0.05);
    b.use(PANEL);
    patch(front, about(way * 4.1, 0.46), [8.92, 9.65], 0.055);
    b.use(PLASTER);
  }
}

function piers(front: Elevation) {
  const { b } = front;

  for (const off of PIERS) {
    b.use(PLASTER);
    front.block(about(off, 0.38), [BASE, 12.9], 0.13, 0, "upright");
    b.use(BRICK);

    for (const y of [
      [9.43, 9.9],
      [8.72, 9.18],
    ] satisfies Span[])
      front.block(about(off, 0.382), y, 0.136, 0, "upright");
    b.use(PANEL);
    patch(front, about(off, 0.24), [6.15, 8.5], 0.136);
    patch(front, about(off, 0.24), [10.1, 10.85], 0.136);
    b.use(WORN);
    front.block(about(off, 0.46), [BASE, 5.9], 0.22);
    front.moulding(about(off, 0.5), [
      [0.13, 11.06],
      [0.2, 11.1],
      [0.3, 11.3],
      [0.3, 11.42],
      [0, 11.44],
    ]);
    front.disc(MIDDLE + off, 11.2, 0.13, 0.31, { sides: 8 });
  }
}

/** The two round windows, each under an arch of its own. */
function eyes(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const ring = (off: number, radius: number, from: number, to: number) =>
    Array.from({ length: 21 }, (_, i): Span => {
      const angle = Math.PI * (from + ((to - from) * i) / 20);

      return [
        MIDDLE + off - Math.cos(angle) * radius,
        EYES + Math.sin(angle) * radius,
      ];
    });

  for (const way of SIDES) {
    const off = way * 1.45;
    front.glaze(
      glass,
      { u: about(off, 0.68), y: [EYES - 0.68, EYES + 0.68] },
      { v: -0.17, across: 3, lit: 0.7, seed: way + 4, look: PANES }
    );
    b.use(FRAME);
    bar(front, about(off, 0.62), [EYES + 0.22, EYES + 0.29], -0.12, -0.17);

    b.use(WHITE);
    front.band(ring(off, 0.65, -0.03, 2.03), 0.31, 0.07, -0.2);
    b.use(PLASTER);
    front.band(ring(off, 1.08, 0, 1), 0.19, 0.1);
    front.band(ring(off, 1.2, 0, 1), 0.1, 0.15, 0.08);
    // The keystone, up into the frieze.
    b.use(WORN);
    front.shape(
      [
        [MIDDLE + off - 0.13, 12.15],
        [MIDDLE + off + 0.13, 12.15],
        [MIDDLE + off + 0.2, 13.1],
        [MIDDLE + off - 0.2, 13.1],
      ],
      0.26,
      0
    );
  }
}

/** Garlands hung from the keystones, and what hangs at their ends. */
function garlands(front: Elevation) {
  const { b } = front;
  b.use(0x747474);

  const swag = (from: number, to: number, dip: number) => {
    const line = Array.from({ length: 7 }, (_, i): Span => {
      const t = i / 6;

      return [MIDDLE + from + (to - from) * t, 12.72 - dip * 4 * t * (1 - t)];
    });

    front.band(line, 0.13, 0.12);

    for (const [i, radius] of [
      [2, 0.1],
      [3, 0.13],
      [4, 0.1],
    ])
      front.disc(line[i][0], line[i][1] + 0.05, radius, 0.17, {
        sides: 7,
        back: 0.1,
      });
  };

  for (const [from, to] of [
    [-3.1, -1.67],
    [-1.23, -0.1],
    [0.1, 1.23],
    [1.67, 3.1],
  ])
    swag(from, to, 0.2);

  for (const [off, low, half] of [
    [-3.02, 11.75, 0.1],
    [0, 11.62, 0.12],
    [3.02, 11.75, 0.1],
  ])
    front.shape(
      [
        [MIDDLE + off - half, 12.8],
        [MIDDLE + off - half * 1.4, 12.4],
        [MIDDLE + off, low],
        [MIDDLE + off + half * 1.4, 12.4],
        [MIDDLE + off + half, 12.8],
      ],
      0.15
    );
  front.disc(MIDDLE, 12.4, 0.26, 0.2, { sides: 9, back: 0 });

  for (const way of SIDES) {
    swag(way * 4.1 - 0.62, way * 4.1 + 0.62, 0.12);

    for (const u of [-0.62, 0.62])
      front.block(about(way * 4.1 + u, 0.05), [12.35, 12.8], 0.1);
  }
}

function windows(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  for (const way of SIDES) {
    // Casements in pairs, with small lights over them.
    const pair: Opening = { u: about(way * 1.45, 0.56), y: [6.27, 8.3] };
    front.glaze(glass, pair, {
      v: -0.17,
      across: 2,
      lit: 0.7,
      seed: way + 9,
      look: PANES,
    });
    b.use(FRAME);
    bar(front, pair.u, [7.66, 7.76], -0.1, -0.17);
    front.block(about(way * 1.45, 0.05), pair.y, -0.11, -0.17, "upright");
    front.row(
      [pair.u[0] + 0.1, pair.u[1] - 0.1],
      [7.76, 8.3],
      -0.16,
      0.28,
      0.03
    );
    b.use(WHITE);
    front.surround(pair, 0.27, 0.07);
    b.use(WORN);
    front.block(about(way * 1.45, 0.88), [6.12, 6.27], 0.18);
    front.moulding(about(way * 1.45, 0.86), [
      [0.12, 9.18],
      [0.3, 9.24],
      [0.36, 9.42],
      [0, 9.46],
    ]);

    for (const u of [-0.68, 0.68])
      front.shape(
        [
          [MIDDLE + way * 1.45 + u - 0.11, 9.2],
          [MIDDLE + way * 1.45 + u - 0.07, 8.72],
          [MIDDLE + way * 1.45 + u + 0.07, 8.72],
          [MIDDLE + way * 1.45 + u + 0.11, 9.2],
        ],
        0.26,
        0
      );

    const u = about(way * 4.1, 0.4);
    const high: Opening = { u, y: [10.06, 11.78] };
    const low: Opening = { u, y: [6.28, 8.35], rise: 0.16 };

    for (const [hole, rail] of [
      [high, 11],
      [low, 7.35],
    ] as const) {
      front.glaze(glass, hole, {
        v: -0.17,
        across: 1,
        lit: 0.5,
        seed: rail + way,
        look: PANES,
      });
      b.use(FRAME);
      bar(front, u, [rail - 0.04, rail + 0.04], -0.11, -0.17);
      front.row(
        [u[0] + 0.24, u[1] - 0.2],
        [rail, hole.y[1]],
        -0.16,
        0.26,
        0.03
      );
      bar(front, u, [rail + 0.42, rail + 0.45], -0.155, -0.17);
      b.use(WHITE);
      front.surround(hole, 0.27, 0.08);
    }

    b.use(WHITE);
    front.block(about(way * 4.1, 0.67), [12.05, 12.36], 0.08);
    front.block(about(way * 4.1, 0.72), [12.36, 12.44], 0.16);
    b.use(WORN);

    for (const [foot, top] of [
      [11.95, 12.95],
      [8.42, 8.78],
    ])
      front.shape(
        [
          [MIDDLE + way * 4.1 - 0.1, foot],
          [MIDDLE + way * 4.1 + 0.1, foot],
          [MIDDLE + way * 4.1 + 0.16, top],
          [MIDDLE + way * 4.1 - 0.16, top],
        ],
        0.24,
        0
      );
    front.block(about(way * 4.1, 0.76), [9.86, 10.05], 0.2);
    front.block(about(way * 4.1, 0.74), [6.1, 6.26], 0.18);
  }
}

/** The cornice, which steps out over the middle, and the parapet on it. */
function crown(front: Elevation) {
  const { b, length } = front;

  for (const [span, more] of [
    [[-0.05, MIDDLE - 3.7], 0],
    [[MIDDLE - 3.7, MIDDLE + 3.7], 0.2],
    [[MIDDLE + 3.7, length + 0.05], 0],
  ] as const) {
    b.use(PLASTER);
    front.moulding(span, [
      [0, 13.05],
      [0.1 + more / 2, 13.12],
      [0.1 + more / 2, 13.34],
      [0, 13.36],
    ]);
    b.use(WORN);
    front.row(
      [span[0] + 0.12, span[1] - 0.12],
      [13.38, 13.62],
      0.42 + more,
      0.5,
      0.18,
      0
    );
    front.moulding(span, [
      [0, 13.6],
      [0.45 + more, 13.62],
      [0.5 + more, 13.78],
      [0.62 + more, 13.92],
      [0.62 + more, CORNICE],
      [-0.2, CORNICE + 0.06],
    ]);
  }

  const back = -0.72;
  b.use(PLASTER);

  for (const span of [
    [0, MIDDLE - 3.3],
    [MIDDLE + 3.3, length],
  ] satisfies Span[]) {
    front.block(span, [CORNICE, 14.55], 0.02, back);
    b.use(WORN);
    front.block(span, [14.55, 14.72], 0.12, back);
    b.use(PLASTER);
  }

  for (const way of SIDES) {
    front.block(about(way * 2.88, 0.43), [CORNICE, 15.1], 0.16, back);
    b.use(WORN);
    front.block(about(way * 2.88, 0.52), [14.72, 14.86], 0.26, back);
    front.block(about(way * 2.88, 0.36), [15.1, 15.28], 0.1, back);
    b.use(PLASTER);
  }

  const half = 2.45;
  /** How far up its arch is, `off` from the middle. */
  const rise = (off: number) => 14.82 + 0.68 * (1 - (off / half) ** 2);

  const arch = Array.from({ length: 13 }, (_, i): Span => {
    const off = -half + (2 * half * i) / 12;

    return [MIDDLE + off, rise(off)];
  });

  front.shape(
    [[MIDDLE - half, CORNICE], [MIDDLE + half, CORNICE], ...arch.toReversed()],
    0.02,
    back
  );
  b.use(WORN);
  front.band(arch, 0.14, 0.2, back);
  b.use(WHITE);
  front.band(
    arch.map(([u, y]) => [MIDDLE + (u - MIDDLE) * 0.93, y - 0.2]),
    0.06,
    0.06,
    0.02,
    true
  );
  front.block([MIDDLE - half, MIDDLE + half], [CORNICE, 14.16], 0.1, 0);

  // His name goes up and over with the arch.
  const text = "BARBER'S BUILDINGS";
  const size = 3.8 / widthOf(text);
  b.use(0x545454);

  [...text].forEach((letter, i) => {
    if (letter === " ") return;

    const from = widthOf(text.slice(0, i)) * size;
    const to = widthOf(text.slice(0, i + 1)) * size;
    const off = (from + to) / 2 - 1.9;
    front.letters(
      letter,
      [MIDDLE + off, 14.33 + 0.2 * (1 - (off / 1.9) ** 2), 0.02],
      size,
      { depth: 0.05, weight: 0.2 }
    );
  });
}

/** The verandah over the footpath, hung off the wall on rods. */
function verandah(b: ModelBuilder, front: Elevation) {
  const { length } = front;
  const out = 2.55;
  const [low, high] = [3.45, 4.12];
  b.use(0x5e5e5e);
  front.block([0, length], [4.6, 5.02], 0.1);
  b.use(WORN);
  front.moulding(
    [0, length],
    [
      [0, 5],
      [0.12, 5.04],
      [0.34, 5.22],
      [0.34, 5.36],
      [0, 5.42],
    ]
  );
  b.use(0x6a6a6a);

  const corners = (y: number) => [
    front.at([0, y, 0]),
    front.at([length, y, 0]),
    front.at([length, y, out]),
    front.at([0, y, out]),
  ];

  sheet(b, corners(3.95));
  b.use(0x9c9c9c);
  sheet(b, corners(3.7), false);

  // A sign for each of the shops, with nobody's name on it.
  for (const [span, tone] of [
    [[0, MIDDLE - 0.05], 0x8c8c8c],
    [[MIDDLE + 0.05, length], 0x5a5a5a],
  ] as const) {
    b.use(tone);
    front.block(span, [low, high], out + 0.08, out - 0.06);
  }

  b.use(0x5e5e5e);

  for (const u of [0, length - 0.06])
    front.block([u, u + 0.06], [low, high], out);
  b.sides = 5;
  b.use(0x9a9a9a);

  for (const u of [1.1, 3.9, 6.6, 9.4])
    b.cylinder(front.at([u, 5.6, 0]), front.at([u, 4, out - 0.2]), 0.025);
  b.sides = 8;
  b.use(0x808080, 0xffffff);

  for (const u of [1.6, 4.1, 6.4, 8.9])
    front.block(around(u, 0.3), [3.66, 3.71], 1.5, 1.38);
}

/** Two shops, and the door between them to the floors above. */
function shops(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;
  const head = 3.3;
  const door: Opening = { u: about(0, 0.5), y: [0.05, 2.5] };

  const shown: Opening[] = [
    { u: [0.3, 2], y: [0.5, 2.55] },
    { u: [3.15, 4.5], y: [0.5, 2.55] },
    { u: [6, 7.25], y: [0.5, 2.55] },
    { u: [8.4, 10.25], y: [0.5, 2.55] },
  ];

  const doors: Opening[] = [
    { u: [2.1, 3.05], y: [0.05, 2.55] },
    { u: [7.35, 8.3], y: [0.05, 2.55] },
  ];

  const over: Opening[] = [
    { u: [0.3, 4.5], y: [2.7, head] },
    { u: [6, 10.25], y: [2.7, head] },
  ];

  const holes = [...shown, ...doors, ...over, door];
  b.use(SHOP);
  front.skin([0, length], [-0.4, 4.6], -0.02, holes, -0.27);
  b.use(WHITE);
  front.block(about(0, 0.72), [2.55, 3.3], 0.03);

  for (const u of [-0.62, 0.62])
    front.block(about(u, 0.1), [-0.2, 2.55], 0.06, -0.02, "upright");

  holes.forEach((hole, i) => {
    const wide = hole.u[1] - hole.u[0];

    front.glaze(glass, hole, {
      v: -0.12,
      across: Math.max(1, Math.round(wide / 1.1)),
      lit: i === holes.length - 1 ? 0.4 : 1,
      glow: hole.y[0] > 2 ? 0x9a : 0x78,
      seed: i + 30,
      look: PANES,
    });
  });

  // What's on show, as shapes on shelves against the light.
  shown.forEach(({ u, y }, i) => {
    for (const [k, shelf] of [y[0], y[0] + 0.7, y[0] + 1.25].entries()) {
      b.use(0x4a4a4a, 0x141414);
      patch(front, u, [shelf, shelf + 0.04], -0.155);

      for (let from = u[0] + 0.12; from < u[1] - 0.2;) {
        const turn = Math.abs(Math.sin(from * 7.3 + i + k * 2.1));
        const wide = 0.09 + 0.16 * turn;
        b.use(
          turn > 0.5 ? 0x6e6e6e : 0x545454,
          turn > 0.6 ? 0x3a3a3a : 0x1c1c1c
        );
        patch(
          front,
          [from, from + wide],
          [shelf + 0.04, shelf + 0.18 + 0.28 * Math.abs(Math.cos(from * 5.1))],
          -0.154
        );
        from += wide + 0.08 + 0.3 * Math.abs(Math.sin(from * 3.7));
      }
    }
  });

  b.use(0x747474);

  for (const { u } of shown) front.block(u, [-0.2, 0.4], 0.02, -0.02);
}

export const barbersBuildings: Civic = {
  id: "barbersBuildings",
  name: "Barber's Buildings",
  osm: 430288870,
  site: [1748720, 5427202, 8.5],
  // The survey's verandah, which is only a plain slab.
  gone: [
    {
      outline: outline([
        [-11.3, 13.2],
        [0.1, 13.2],
        [0.1, 16.5],
        [-11.3, 16.5],
      ]),
      high: 5,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = side(b, [NORTH, OUT], [SOUTH, OUT]);
    wallsOf(front);
    piers(front);
    eyes(front, glass);
    garlands(front);
    windows(front, glass);
    crown(front);
    verandah(b, front);
    shops(front, glass);

    // Its edges, where it stands out from the council's block.
    b.use(BRICK);

    for (const [u, way] of [
      [0, -1],
      [front.length, 1],
    ])
      front.face(
        [
          [u, -0.4, -0.3],
          [u, -0.4, 0],
          [u, CORNICE, 0],
          [u, CORNICE, -0.3],
        ],
        [way, 0, 0]
      );

    return { solid: b.build(), glass: glass.build() };
  },
};
