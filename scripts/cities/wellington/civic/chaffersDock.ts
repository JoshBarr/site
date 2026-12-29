import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Chaffers Dock, Edmund Anscombe's Post and Telegraph building of 1939 on
// Herd Street, and flats since the mid-2000s: white bands between grey rows
// of windows, with round corners where the long fronts stand forward, and a
// fluted tower on the corner to the park, with a tall window of copper on it
// over a door in black granite. The newer flats on the harbour have a white
// slab at every floor.
//
// The council's 2022 model has the walls, how the fronts step in and out, and
// the penthouse. The heights of the bands and where the windows go were
// measured off the council's aerial photos (2022), and so was the sign. The
// tower and the door are from photos on Wikimedia Commons, by Gordon Haws
// (2005 and 2012, the second with its floodlights on) and Phillip Capper
// (2007), and the eaves and the paint from Paora's (2026). How far things
// stand out is by eye, and so are the slabs and posts of the newer flats,
// which were only seen from the air. The windows are read off the aerial
// photos by the city's own bake.

const WHITE = 0xcacaca;
const GREY = 0x8e8e8e;
const JOINT = 0x767676;
const PYLON = 0x9a9a9a;
const COPPER = 0x767676;
const GRANITE = 0x3c3c3c;
const FRAME = 0xc8c8c8;
const LETTER = 0x565656;
const PANEL = 0xb8b8b8;

const DOWN = -2.3;
const WALL_TOP = 24.55;

/** The wall's height on the photos' ruler, which goes down from there. */
const TOP = 26.95;

/** How far the white bands stand out, and how round their corners are. */
const OUT = 0.13;
const TURN = 0.42;

const around = (u: number, half: number): Span => [u - half, u + half];

/** An outline of [out, up], from its foot round to its top, run round corners. */
function sweep(b: ModelBuilder, points: Place[], outline: Span[]) {
  const n = points.length;
  const last = n - 1;

  const outward = Array.from({ length: last }, (_, i): Place => {
    const [p, q] = [points[i], points[i + 1]];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

    return [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
  });

  const corner = (i: number, v: number, y: number): Vec => {
    const before = outward[Math.max(i - 1, 0)];
    const after = outward[Math.min(i, last - 1)];
    const sum = [before[0] + after[0], before[1] + after[1]];
    const k = (2 * v) / (sum[0] ** 2 + sum[1] ** 2);
    const [x, z] = points[i];

    return [x + sum[0] * k, y, z + sum[1] * k];
  };

  for (let i = 0; i < last; i++)
    for (let k = 1; k < outline.length; k++) {
      const [[v, y], [w, z]] = [outline[k - 1], outline[k]];
      const [p, q] = [corner(i, v, y), corner(i + 1, v, y)];
      const [r, s] = [corner(i + 1, w, z), corner(i, w, z)];

      const [x, up, along] = [0, 1, 2].map(
        (c) => (p[c] + q[c] + r[c] + s[c]) / 4
      );

      b.quad(
        [
          x - outward[i][0] * (z - y),
          up - (v - w),
          along - outward[i][1] * (z - y),
        ],
        p,
        q,
        r,
        s
      );
    }

  for (const [i, other] of [
    [0, 1],
    [n - 1, n - 2],
  ])
    b.polygon(
      corner(other, 0, outline[0][1]),
      outline.map(([v, y]) => corner(i, v, y))
    );
}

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

/** The front of something long, and its underside. */
const bar = (wall: Elevation, span: Span, [low, high]: Span, v: number) =>
  wall.moulding(
    span,
    [
      [0, low],
      [v, low],
      [v, high],
    ],
    false
  );

type Stretch = {
  start: Place;
  end: Place;
  /** Where the wall starts on the photos' ruler. */
  from: number;
  windows: Span[];
  /** The rows of windows, down from the top. */
  rows: Span[];
  /** Windows at the bottom, where they were seen. */
  ground?: Span;
  /** It stands forward, with round corners. */
  forward?: boolean;
  /** Where the wall's bottom is, over a lower roof. */
  foot?: number;
};

const SOUTH: Span[] = [
  [4.63, 6.28],
  [8.8, 10.4],
  [12.66, 14.2],
  [16.4, 18],
  [20.2, 21.8],
];

const EAST: Span[] = [
  [4.3, 5.9],
  [8.4, 10],
  [12.3, 13.9],
  [16.2, 17.7],
  [20.2, 21.6],
];

const STRETCHES: Stretch[] = [
  // Along Herd Street, from the tower.
  {
    start: [-48.46, 21.34],
    end: [-45.11, 21.81],
    from: 0,
    windows: [[0.4, 1.65]],
    rows: SOUTH,
    ground: [23.7, 25.6],
  },
  {
    start: [-45.14, 22.32],
    end: [7.4, 30.67],
    from: 3.44,
    windows: [
      [5.76, 8.75],
      [9.98, 12.97],
      [14.3, 17.3],
      [18.5, 21.5],
      [22.8, 26.3],
      [27.6, 31.2],
      [32.5, 36.1],
      [37.4, 41],
      [42.3, 45.8],
      [47.1, 50.7],
      [52.1, 55.6],
    ],
    rows: SOUTH,
    ground: [23.7, 25.6],
    forward: true,
  },
  {
    start: [7.42, 30.14],
    end: [12.2, 30.89],
    from: 56.57,
    windows: [[57.5, 60]],
    rows: SOUTH,
    ground: [23.7, 25.6],
  },
  // The east end.
  {
    start: [12.2, 30.89],
    end: [13.45, 22.74],
    from: 5.07,
    windows: [
      [6.2, 8.9],
      [9.9, 11.8],
    ],
    rows: EAST,
  },
  {
    start: [13.49, 22.44],
    end: [14.5, 15.89],
    from: 13.56,
    windows: [[13.6, 19.3]],
    rows: EAST.slice(0, 4),
    foot: 7,
  },
  // Round the yard, over its roofs. The two lower rows are mostly hidden there,
  // and go by the ones over them.
  {
    start: [14.5, 15.89],
    end: [-19.24, 10.5],
    from: 16.55,
    windows: [
      [17.65, 21.2],
      [22.4, 25.8],
      [27.1, 30.8],
      [32.1, 35.6],
      [36.9, 40.4],
      [41.9, 45.3],
      [46.7, 50.2],
    ],
    rows: [
      [4.6, 6.8],
      [8.8, 10.9],
      [12.5, 14.7],
      [16.4, 18.5],
    ],
    foot: 7,
  },
  {
    start: [-19.24, 10.5],
    end: [-22.82, 5.43],
    from: 12.35,
    windows: [[14.1, 17]],
    rows: [
      [4.6, 6.4],
      [8.6, 10.4],
      [12.4, 14.2],
      [16.3, 18.1],
    ],
    foot: 7,
  },
  {
    start: [-22.83, 5.43],
    end: [-19.74, -14.27],
    from: 20.2,
    windows: [
      [21.3, 24.9],
      [26.4, 29.5],
      [30.9, 34],
      [35.5, 39.1],
    ],
    rows: [
      [4.4, 6.7],
      [8.4, 10.7],
      [12.3, 14.7],
      [16, 18.5],
    ],
    foot: 7,
  },
  // The north end.
  {
    start: [-19.74, -14.27],
    end: [-35.65, -16.76],
    from: 54.9,
    windows: [
      [56.6, 59.2],
      [60.5, 63.5],
      [64.8, 67.75],
      [69.05, 70.1],
    ],
    rows: [
      [4.6, 6.8],
      [8.8, 11],
      [12.5, 14.7],
      [16.4, 18.5],
      [20.1, 21.6],
    ],
    ground: [23.7, 26.3],
  },
  // Along the lagoon, back to the tower.
  {
    start: [-35.65, -16.76],
    end: [-37.65, -12.01],
    from: 9.35,
    windows: [[10.7, 13.7]],
    rows: [
      [4.9, 6.6],
      [9.1, 10.6],
      [13, 14.5],
      [16.8, 18.3],
      [20.6, 22.1],
    ],
    ground: [24, 26.5],
  },
  {
    start: [-38.34, -12.31],
    end: [-49.96, 13.97],
    from: 14.5,
    windows: [
      [15.9, 19.4],
      [20.6, 24.3],
      [25.7, 29.5],
      [30.7, 34.5],
      [35.8, 40.3],
    ],
    rows: [
      [5, 6.5],
      [9, 10.6],
      [12.9, 14.5],
      [16.7, 18.3],
      [20.5, 22],
    ],
    ground: [24.1, 26.5],
    forward: true,
  },
  {
    start: [-49.41, 14.22],
    end: [-50.7, 17.14],
    from: 43.24,
    windows: [[44.5, 45.7]],
    rows: [
      [5.2, 6.6],
      [9.3, 10.7],
      [13.1, 14.6],
      [17, 18.4],
      [20.8, 22.2],
    ],
  },
];

/** A row of wall with windows in it that the bake has the glass of. */
function row(
  wall: Elevation,
  windows: Span[],
  [low, high]: Span,
  [sill, head]: Span
) {
  patch(wall, [0, wall.length], [low, sill], 0.02);
  patch(wall, [0, wall.length], [head, high], 0.02);

  let from = 0;

  for (const [l, r] of windows) {
    patch(wall, [from, l], [sill, head], 0.02);
    from = r;
  }

  patch(wall, [from, wall.length], [sill, head], 0.02);
}

/** The way round the front of a stretch that stands forward, `v` m out. */
function forward(wall: Elevation, v: number): Place[] {
  const { length } = wall;

  const turn = (u: number, side: 1 | -1) =>
    [0, 1, 2, 3].map((i): Place => {
      const angle = (Math.PI * i) / 6;

      return wall.place(
        u + side * (TURN - v - TURN * Math.cos(angle)),
        v - TURN + TURN * Math.sin(angle)
      );
    });

  return [
    wall.place(-v, -0.55),
    ...turn(0, 1),
    ...turn(length, -1).toReversed(),
    wall.place(length + v, -0.55),
  ];
}

function stretch(b: ModelBuilder, it: Stretch) {
  const wall = new Elevation(b, it.start, it.end);
  const { length } = wall;
  const up = ([top, foot]: Span): Span => [TOP - foot, TOP - top];
  const windows = it.windows.map(([l, r]): Span => [l - it.from, r - it.from]);
  const foot = it.foot ?? DOWN;
  const rows = it.rows.map(up);

  // Under its own band each row is grey, down to the top of the next.
  const bands = rows.map(([, head], i): Span => [
    head + 0.09,
    i ? rows[i - 1][0] - 0.06 : WALL_TOP,
  ]);

  for (const [i, hole] of rows.entries()) {
    const next = i + 1 < bands.length ? bands[i + 1][1] : hole[0] - 0.3;

    b.use(GREY);
    row(wall, windows, [next, bands[i][0]], hole);
    b.use(WHITE);

    if (it.forward) {
      const line: Span[] = [
        [-OUT, bands[i][0]],
        [0, bands[i][0]],
        [0, bands[i][1]],
        [-OUT, bands[i][1]],
      ];

      sweep(b, forward(wall, OUT), line);
    } else
      wall.moulding(
        [0, length],
        [
          [0, bands[i][0]],
          [OUT - 0.04, bands[i][0]],
          [OUT - 0.04, bands[i][1]],
          [0, bands[i][1]],
        ],
        false
      );
  }

  // A roll along the bottom of the second band.
  if (it.forward) {
    const [low] = bands[1];

    sweep(b, forward(wall, OUT), [
      [0, low],
      [0.17, low + 0.05],
      [0.17, low + 0.2],
      [0, low + 0.32],
    ]);

    // Its short sides, back to the walls either side.
    b.use(GREY);

    for (const [u, side] of [
      [0, -1],
      [length, 1],
    ])
      wall.face(
        [
          [u + side * 0.02, DOWN, 0.02],
          [u + side * 0.02, DOWN, -0.6],
          [u + side * 0.02, WALL_TOP, -0.6],
          [u + side * 0.02, WALL_TOP, 0.02],
        ],
        [side, 0, 0]
      );

    // The vents under the windows.
    b.use(PYLON);

    for (const [low, high] of bands)
      for (const [l, r] of windows)
        patch(
          wall,
          around((l + r) / 2, 0.17),
          around(low + (high - low) * 0.32, 0.13),
          OUT + 0.02
        );
  }

  const base = rows[rows.length - 1][0] - 0.3;

  if (!it.ground) {
    b.use(GREY);

    if (base > foot) patch(wall, [0, length], [foot, base], 0.02);

    return;
  }

  bottom(wall, windows, up(it.ground), base);
}

/** The bottom floor, with ribs along it and flutes over the windows. */
function bottom(wall: Elevation, windows: Span[], hole: Span, base: number) {
  const { b, length } = wall;

  b.use(GREY);
  row(wall, windows, [DOWN, base], hole);

  for (const y of [3.75, 4.12, 4.49])
    bar(wall, [0, length], [y, y + 0.12], 0.07);

  b.use(JOINT);

  for (const [l, r] of windows)
    for (const off of [-0.3, -0.1, 0.1, 0.3])
      patch(wall, around((l + r) / 2 + off, 0.05), [3.8, 4.5], 0.09);
}

const CORNER: [Place, Place] = [
  [-51.14, 17.42],
  [-49.37, 20.96],
];

/** How bright the floodlights leave the tower, going up. */
const FLOOD: [Span, number][] = [
  [[5.2, 13], 0x303030],
  [[13, 19.5], 0x2a2a2a],
  [[19.5, 24.8], 0x202020],
];

/** The tower on the corner: two round pylons with flutes between them. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, ...CORNER);
  const middle = wall.length / 2;

  for (const side of [-1, 1]) {
    const u = middle + side * (middle - 0.52);

    const ring = (y: number, back: number) =>
      Array.from({ length: 6 }, (_, i) => {
        const angle = (Math.PI * i) / 5;

        return [
          u - Math.cos(angle) * 0.56,
          y,
          0.06 + Math.sin(angle) * 0.5 * (1 - back) - back * 0.6,
        ] as const;
      });

    const course = (
      [low, from]: [number, number],
      [high, to]: [number, number]
    ) => {
      const [p, q] = [ring(low, from), ring(high, to)];

      for (let i = 1; i < p.length; i++)
        wall.face([p[i - 1], p[i], q[i], q[i - 1]], [p[i][0] - u, 0.2, 1]);
    };

    for (const [[low, high], glow] of FLOOD) {
      b.use(PYLON, glow);
      course([low, 0], [high, 0]);
    }

    // The tops go over in a curve, back to the roof.
    b.use(PYLON);
    course([24.8, 0], [25.35, 0.25]);
    course([25.35, 0.25], [25.65, 0.8]);
    wall.block(around(u, 0.56), [24.4, 25.6], -0.35, -1.2);
  }

  for (const [rise, glow] of FLOOD) {
    b.use(PYLON, glow);
    patch(wall, around(middle, 0.95), rise, 0.08);

    for (const off of [-0.8, -0.4, 0, 0.4, 0.8])
      for (const side of [-1, 1])
        wall.face(
          [
            [middle + off + side * 0.13, rise[0], 0.08],
            [middle + off, rise[0], 0.2],
            [middle + off, rise[1], 0.2],
            [middle + off + side * 0.13, rise[1], 0.08],
          ],
          [side, 0, 1]
        );
  }

  b.use(PYLON);
  wall.block(around(middle, 1), [24.4, 25.3], 0.18, -1.2);
  b.use(WHITE);
  wall.face(
    [
      [0, 24.4, -1.2],
      [wall.length, 24.4, -1.2],
      [wall.length, 25.4, -1.2],
      [0, 25.4, -1.2],
    ],
    [0, 0, -1]
  );

  oriel(wall, glass, middle);
  portal(wall, glass, middle);
}

/** The floors of the copper window: glass where there's `true`. */
const COPPERWORK: [Span, boolean][] = [
  [[5.5, 9.15], false],
  [[9.15, 11], true],
  [[11, 13.1], false],
  [[13.1, 14.9], true],
  [[14.9, 17.1], false],
  [[17.1, 18.9], true],
  [[18.9, 20.7], false],
];

/** The tall copper window, which comes to an edge up its middle. */
function oriel(wall: Elevation, glass: PaneBuilder, middle: number) {
  const { b } = wall;
  const [edge, front] = [0.22, 0.72];

  const faces = [
    new Elevation(
      b,
      wall.place(middle - 0.68, edge),
      wall.place(middle, front)
    ),
    new Elevation(
      b,
      wall.place(middle, front),
      wall.place(middle + 0.68, edge)
    ),
  ];

  for (const face of faces) {
    const { length } = face;

    for (const [[low, high], open] of COPPERWORK) {
      if (open) {
        face.glaze(
          glass,
          { u: [0.05, length - 0.04], y: [low, high] },
          { v: 0.05, across: 1, rise: 1, seed: low, lit: 1, glow: 0x90 }
        );
        b.use(COPPER);

        for (const u of [0.05, length / 3, (length * 2) / 3, length - 0.05])
          patch(face, around(u, 0.03), [low, high], 0.07);

        for (const k of [1, 2, 3])
          patch(
            face,
            [0, length],
            around(low + ((high - low) * k) / 4, 0.02),
            0.07
          );
      } else {
        b.use(COPPER, 0x303030);
        patch(face, [0, length], [low, high], 0);
        b.use(COPPER);
        face.block([0, length], [high - 0.12, high], 0.07);
      }
    }

    b.use(COPPER);
    face.block([0, length], [20.55, 20.95], 0.12, 0);
  }

  // The lid, and the finial on its edge.
  b.polygon(
    wall.at([middle, 19, 0.3]),
    [
      [middle - 0.72, 20.95, 0.1],
      [middle - 0.72, 20.95, edge + 0.1],
      [middle, 20.95, front + 0.14],
      [middle + 0.72, 20.95, edge + 0.1],
      [middle + 0.72, 20.95, 0.1],
    ].map(([u, y, v]): Vec => wall.at([u, y, v]))
  );
  wall.block(around(middle, 0.07), [18.8, 21.3], front + 0.2, front - 0.2);

  for (const side of [-1, 1])
    wall.block(
      around(middle + side * 0.13, 0.06),
      [19.6, 21],
      front + 0.1,
      front - 0.2
    );
}

/** The door in its black granite, which steps back to it, under a tablet. */
function portal(wall: Elevation, glass: PaneBuilder, middle: number) {
  const { b } = wall;

  b.use(GRANITE);

  for (const side of [-1, 1]) {
    wall.block(around(middle + side * 1.75, 0.4), [DOWN, 5.1], 0.62, -0.4);
    wall.block(around(middle + side * 1.12, 0.24), [DOWN, 5.35], 0.74, 0);
  }

  wall.block(around(middle, 0.9), [3.1, 5.35], 0.74, 0);
  wall.block(around(middle, 0.62), [5.35, 5.5], 0.7, 0);

  // Ribs over the door, and either side of the tablet with the year.
  for (const y of [4.55, 4.75, 4.95])
    wall.block(around(middle, 0.6), [y, y + 0.1], 0.79, 0.74);

  for (const y of [3.2, 3.36, 3.52])
    wall.block(around(middle, 1.14), [y, y + 0.09], 0.86, 0.74);

  wall.block(around(middle, 0.78), [3.12, 3.7], 0.94, 0.74);
  b.use(0x9a9a9a);
  wall.letters("1939", [middle, 3.28, 0.95], 0.26, {
    weight: 0.17,
    flat: true,
  });

  // The frame and its two doors, with glass behind their bars.
  wall.glaze(
    glass,
    { u: around(middle, 0.88), y: [DOWN, 3.1] },
    { v: 0.14, across: 2, rise: 2.15, from: 0, lit: 1, glow: 0xa8 }
  );
  b.use(FRAME);

  for (const side of [-1, 1]) {
    patch(wall, around(middle + side * 0.79, 0.09), [DOWN, 3.1], 0.2);
    patch(wall, around(middle + side * 0.36, 0.34), [DOWN, 0.75], 0.18);
    patch(wall, around(middle + side * 0.06, 0.05), [0, 2.15], 0.18);

    for (const y of [1, 1.25, 1.5])
      patch(wall, around(middle + side * 0.36, 0.34), [y, y + 0.09], 0.18);
  }

  patch(wall, around(middle, 0.88), [2.12, 2.4], 0.2);
  patch(wall, around(middle, 0.88), [2.96, 3.1], 0.2);

  // The floodlights, on top of the granite.
  for (const side of [-1, 1]) {
    const u = middle + side * 1.3;

    b.use(GRANITE);
    wall.block(around(u, 0.13), [5.35, 5.72], 0.66, 0.4);
    b.use(0x808080, 0xffffff);
    wall.face(
      [
        [u - 0.1, 5.73, 0.43],
        [u + 0.1, 5.73, 0.43],
        [u + 0.1, 5.73, 0.63],
        [u - 0.1, 5.73, 0.63],
      ],
      [0, 1, 0]
    );
  }
}

/** The newer flats' walls: round from the east end by the harbour. */
const HARBOUR: Place[] = [
  [33.47, -5.32],
  [34.98, -8.84],
  [27.18, -9.65],
  [22.65, -10.58],
  [17.93, -11.08],
  [3.56, -13.79],
  [-5.84, -14.49],
  [-10.34, -3.74],
];

/** A white slab at every floor, with posts between, and a wide flat roof. */
function harbour(b: ModelBuilder) {
  b.use(WHITE);

  for (const [low, high] of [
    [3.15, 3.95],
    [6.65, 7.4],
    [10.2, 10.95],
  ])
    sweep(b, HARBOUR, [
      [0, low],
      [0.6, low + 0.1],
      [0.6, high],
      [0, high],
    ]);

  sweep(b, HARBOUR, [
    [0, 13.8],
    [0.95, 14.25],
    [0.95, 14.7],
    [0, 14.78],
  ]);

  const floors: Span[] = [
    [DOWN, 3.15],
    [3.95, 6.65],
    [7.4, 10.2],
    [10.95, 13.8],
  ];

  for (let i = 1; i < HARBOUR.length - 1; i++) {
    const wall = new Elevation(b, HARBOUR[i], HARBOUR[i + 1]);
    const n = Math.max(1, Math.round(wall.length / 7));

    if (i === HARBOUR.length - 2) {
      // Screens of slats on the end that looks up the harbour.
      for (const [low] of [floors[1], floors[3]])
        for (let k = 0; k < 6; k++)
          bar(
            wall,
            [2.4, 5.6],
            [low + 0.2 + k * 0.44, low + 0.42 + k * 0.44],
            0.3
          );

      continue;
    }

    for (let k = 0; k < n; k++)
      for (const floor of floors)
        wall.block(
          around((wall.length * k) / n + 0.09, 0.09),
          floor,
          0.3,
          0,
          "upright"
        );
  }

  // The plain end wall, over an open bottom floor.
  const end = new Elevation(b, [29.97, 2.88], [34.98, -8.84]);

  b.use(PANEL);

  const holes: Span[] = [
    [5.14, 6.12],
    [7.95, 9.5],
    [11.4, 12.5],
  ];

  let from = 3.4;

  for (const [sill, head] of [...holes, [14.7, 14.7]]) {
    patch(end, [0, 8.85], [from, sill], 0.02);
    from = head;

    if (sill === head) continue;

    patch(end, [0, 2.85], [sill, head], 0.02);
    patch(end, [4.25, 8.85], [sill, head], 0.02);
  }
}

/** The edge of the penthouse's roof, which goes well out past its glass. */
const PENTHOUSE: Place[] = [
  [-33.62, 22.06],
  [10.91, 28.97],
  [12.57, 18.62],
  [6.54, 16.16],
  [-22.69, 11.44],
  [-24.08, 5.38],
  [-22.47, -10.89],
  [-35.35, -14.38],
  [-46.27, 9.17],
];

export const chaffersDock: Civic = {
  id: "chaffersDock",
  name: "Chaffers Dock",
  osm: 256666627,
  site: [1749466.7, 5427432.9, 2.8],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const one of STRETCHES) stretch(b, one);

    tower(b, glass);
    harbour(b);

    // The round shaft where the east end steps.
    b.use(GREY);
    b.cylinder([13.6, DOWN, 22.6], [13.6, 25.2, 22.6], 0.45);

    b.use(PANEL);
    sweep(b, PENTHOUSE, [
      [0, 26.62],
      [1.1, 26.8],
      [1.1, 26.98],
      [0, 27.05],
    ]);

    b.use(LETTER);
    new Elevation(b, [-45.14, 22.32], [7.4, 30.67]).letters(
      "CHAFFERS DOCK APARTMENTS",
      [23.7, 7.5, OUT + 0.02],
      0.6,
      { weight: 0.15, flat: true }
    );
    new Elevation(b, [13.49, 22.44], [14.5, 15.89]).letters(
      "CHAFFERS DOCK APARTMENTS",
      [3.25, 7.45, OUT],
      0.33,
      { weight: 0.15, flat: true }
    );

    return { solid: b.build(), glass: glass.build() };
  },
};
