import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Wellington Harbour Board's Wharf Offices on Jervois Quay, now flats and
// the Academy of Fine Arts: dark brick under a great deal of white, with
// white pavilions along it, round-headed windows in toothed surrounds at the
// bottom, and a turret on the corner that hangs over the way in. It stands
// beside the board's bond store, which is Wellington Museum.
//
// The council's 2022 model has the walls, the slab of the cornice and the
// domes. Where the windows, bands and pavilions go, on both the long sides,
// was measured off the council's aerial photos (2022). The south end and the
// turret are from Ballofstring's photos on Wikimedia Commons (2014). The council's turret
// goes right down to the ground, so it's left out for this one, which hangs
// from its bowl. How far things stand out is by eye. The north end's rounded
// corners were only seen from above, so they're plain but for their bands.
// The square windows are read off the aerial photos by the city's own bake,
// and the floodlights are with the waterfront's other ones.

const WHITE = 0xc0c0c0;
const BRICK = 0x5e5e5e;
const PLINTH = 0x484848;
const PANEL = 0x505050;
const SLATE = 0x4c4c4c;
const LETTER = 0x5a5a5a;

const DOWN = -3;

/** Up the walls: between the bands is brick, or white in the pavilions. */
const GROUND: Span = [0.35, 4];
const FIRST: Span = [5.6, 10.4];
const SECOND: Span = [11.85, 14.15];
const EAVES = 15.4;
const PARAPET = 17.1;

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

/** What's between the spans on a wall. */
function between(
  wall: Elevation,
  spans: Span[],
  rise: Span,
  v: number,
  [l, r]: Span = [0, wall.length]
) {
  let from = l;

  for (const [left, right] of [...spans, [r, r]]) {
    if (left - from > 0.05) patch(wall, [from, left], rise, v);

    from = right;
  }
}

/** Flat stones round the head of an opening, and the wall in its corners. */
function arched(
  wall: Elevation,
  glass: PaneBuilder,
  u: number,
  half: number,
  [foot, top]: Span,
  {
    rise = half,
    wide = 0.26,
    across = 1,
    up = (top - foot) / 2,
    behind = WHITE,
    lit = 0.5,
    glow = 0x90,
  } = {}
) {
  const { b } = wall;
  const spring = top - rise;
  const flats = half > 1 ? 7 : 5;

  const line = (more: number) =>
    Array.from({ length: flats + 1 }, (_, i): Span => {
      const angle = (Math.PI * i) / flats;

      return [
        u - Math.cos(angle) * (half + more),
        spring + Math.sin(angle) * (rise + more),
      ];
    });

  const [inner, outer] = [line(0), line(wide)];

  wall.glaze(
    glass,
    { u: around(u, half), y: [foot, top] },
    { v: 0.1, across, rise: up, lit, glow }
  );

  for (let i = 1; i <= flats; i++) {
    const [p, q] = [inner[i - 1], inner[i]];
    const side = p[0] + q[0] < 2 * u + 0.01 ? u - half : u + half;

    b.use(behind);
    wall.face(
      [
        [side, top, 0.11],
        [p[0], p[1], 0.11],
        [q[0], q[1], 0.11],
      ],
      [0, 0, 1]
    );
    b.use(WHITE);
    wall.face(
      [p, q, outer[i], outer[i - 1]].map(([x, y]) => [x, y, 0.13] as const),
      [0, 0, 1]
    );
  }
}

/** A round-headed window in brick, between jambs of long and short stones. */
function toothed(
  wall: Elevation,
  glass: PaneBuilder,
  u: number,
  half: number,
  foot: number
) {
  const top = 3.55;
  const spring = top - half;

  arched(wall, glass, u, half, [foot, top], { behind: BRICK });

  for (const side of [-1, 1]) {
    const jamb = (from: number, to: number): Span =>
      side < 0 ? [u - to, u - from] : [u + from, u + to];

    patch(wall, jamb(half, half + 0.26), [GROUND[0], spring], 0.13);

    for (let y = GROUND[0] + 0.25; y < spring; y += 0.8)
      patch(wall, jamb(half + 0.26, half + 0.42), [y, y + 0.4], 0.13);
  }

  patch(wall, around(u, half), [GROUND[0], foot], 0.13);
}

/** A window up in brick: its white frame down to the band, and its hood. */
function framed(wall: Elevation, u: number, hood: boolean) {
  const { b } = wall;
  const half = 0.5;

  b.use(WHITE);

  // The upper one has ears at top and bottom.
  for (const side of [-1, 1]) {
    const at = u + side * (half + 0.17);

    patch(wall, around(at, 0.17), SECOND, 0.08);
    patch(wall, around(u + side * 0.92, 0.09), [13.3, 13.8], 0.08);
    patch(wall, around(u + side * 0.92, 0.09), [SECOND[0], 12.3], 0.08);
    patch(wall, around(at, 0.16), [6.05, 9.6], 0.1);
  }

  patch(wall, around(u, half), [13.45, SECOND[1]], 0.08);
  wall.moulding(
    around(u, 0.78),
    [
      [0, 5.86],
      [0.22, 5.86],
      [0.22, 6.08],
      [0, 6.08],
    ],
    false
  );

  if (!hood) {
    patch(wall, around(u, 0.83), [9.52, 9.95], 0.12);

    return;
  }

  wall.moulding(
    around(u, 0.95),
    [
      [0, 9.5],
      [0.12, 9.52],
      [0.32, 9.72],
      [0.32, 9.8],
    ],
    false
  );
  wall.face(
    [
      [u - 0.95, 9.8, 0.32],
      [u + 0.95, 9.8, 0.32],
      [u, 10.3, 0.32],
    ],
    [0, 0, 1]
  );
}

/** A panel with a festoon on it. */
function festoon(wall: Elevation, span: Span, [low, high]: Span, v: number) {
  const { b } = wall;
  const middle = (span[0] + span[1]) / 2;
  const half = (span[1] - span[0]) / 2 - 0.08;

  b.use(PANEL);
  patch(wall, span, [low, high], v);
  b.use(WHITE);
  wall.face(
    [
      [middle - half, high - 0.12, v + 0.02],
      [middle, low + 0.1, v + 0.02],
      [middle + half, high - 0.12, v + 0.02],
      [middle, low + 0.42, v + 0.02],
    ],
    [0, 0, 1]
  );
}

/** An office's window: lights over lights in one white strip, brick between. */
function strip(wall: Elevation, u: number, half: number) {
  const { b } = wall;

  b.use(WHITE);

  for (const side of [-1, 1]) {
    const at = u + side * (half + 0.13);

    patch(wall, around(at, 0.13), FIRST, 0.1);
    patch(wall, around(at, 0.13), SECOND, 0.1);
  }

  patch(wall, around(u, half), [13.95, SECOND[1]], 0.1);
  festoon(wall, around(u, half), [8.1, 8.95], 0.1);
}

/** A pilaster: its festooned foot, and its capital. */
function pilaster(wall: Elevation, u: number, half: number) {
  const { b } = wall;

  b.use(WHITE);

  for (const [low, high] of [FIRST, SECOND])
    wall.block(around(u, half), [low, high], 0.24, 0, "upright");

  wall.moulding(
    around(u, half + 0.07),
    [
      [0.24, 9.75],
      [0.36, 10],
      [0.36, 10.4],
    ],
    false
  );
  festoon(wall, around(u, half - 0.06), [6.1, 7.4], 0.25);
}

/** The bands round a stretch of wall, its plinth and its parapet. */
function bands(wall: Elevation, ends: boolean) {
  const { b, length } = wall;
  const whole: Span = [0, length];

  b.use(PLINTH);
  patch(wall, whole, [DOWN, GROUND[0]], 0.1);
  b.use(WHITE);
  wall.moulding(
    whole,
    [
      [0.03, GROUND[1]],
      [0.2, 4.2],
      [0.2, 4.55],
      [0.38, 4.75],
      [0.38, 4.95],
      [0.12, 5.05],
      [0.12, FIRST[0]],
      [0, FIRST[0]],
    ],
    ends
  );
  wall.moulding(
    whole,
    [
      [0.05, FIRST[1]],
      [0.14, 10.95],
      [0.4, 11.15],
      [0.4, 11.35],
      [0.12, 11.45],
      [0.12, SECOND[0]],
      [0, SECOND[0]],
    ],
    ends
  );
  wall.moulding(
    whole,
    [
      [0.05, SECOND[1]],
      [0.12, 14.7],
      [0.42, 15],
      [0.5, EAVES],
    ],
    ends
  );
  patch(wall, whole, [15.72, PARAPET], 0.03);
}

interface Stretch {
  /** Its ends, left to right as seen from outside. */
  ends: [Place, Place];
  /** Windows in brick with a hood or without, or offices' in white strips. */
  kind: "hood" | "head" | "strip" | "pavilion";
  windows: number[];
  /** Round-headed windows below: narrow in white walls, toothed in brick. */
  arches?: number[];
  /** Wide low arches, with doors in them. */
  wide?: number[];
  /** White or brick at the bottom. */
  base: "white" | "brick";
}

function stretch(b: ModelBuilder, glass: PaneBuilder, it: Stretch) {
  const wall = new Elevation(b, it.ends[0], it.ends[1]);
  const { length } = wall;

  bands(wall, it.kind === "pavilion");

  if (it.kind === "pavilion") {
    const columns = it.windows.map((u) => around(u, 0.3));

    b.use(WHITE);
    between(wall, columns, [FIRST[0], SECOND[1]], 0.02);

    for (const u of it.windows)
      for (const rise of [
        [FIRST[0], 5.95],
        [9.35, 12],
        [13.5, SECOND[1]],
      ] satisfies Span[])
        patch(wall, around(u, 0.3), rise, 0.02);

    for (const u of it.windows)
      for (const side of [-1, 1]) {
        const at = side < 0 ? (u - 0.3) / 2 : (length + u + 0.3) / 2;

        pilaster(wall, at, 0.24);
      }
  } else {
    const half = it.kind === "strip" ? 0.68 : 0.8;

    b.use(BRICK);
    between(
      wall,
      it.windows.map((u) => around(u, half)),
      [FIRST[0], SECOND[1]],
      0.03
    );

    for (const u of it.windows)
      if (it.kind === "strip") strip(wall, u, 0.44);
      else framed(wall, u, it.kind === "hood");
  }

  const { arches = [], wide = [] } = it;
  b.use(it.base === "white" ? WHITE : BRICK);
  patch(wall, [0, length], GROUND, 0.03);

  for (const u of arches)
    if (it.base === "brick") toothed(wall, glass, u, 0.5, 0.95);
    else arched(wall, glass, u, 0.38, [0.95, 3.6], { wide: 0.1 });

  for (const u of wide) {
    arched(wall, glass, u, 1.35, [-0.5, 3.5], {
      rise: 0.75,
      across: 6,
      up: 1.33,
      behind: it.base === "white" ? WHITE : BRICK,
      lit: 0.8,
    });
    b.use(WHITE);
    wall.block(around(u, 1.35), [2.05, 2.2], 0.16, 0.1);

    for (const off of [-0.45, 0.45])
      patch(wall, around(u + off, 0.09), [-0.5, 3.4], 0.14);

    if (it.base === "brick")
      for (const side of [-1, 1])
        patch(wall, around(u + side * 1.49, 0.14), [GROUND[0], 2.75], 0.13);
  }
}

/** Both long sides, from the north end down the quay and back up the wharf. */
const STRETCHES: Stretch[] = [
  {
    ends: [
      [-6.9, -48.36],
      [-7.25, -46.27],
    ],
    kind: "pavilion",
    windows: [0.87],
    base: "white",
  },
  {
    ends: [
      [-7.24, -46.28],
      [-8.4, -39.33],
    ],
    kind: "strip",
    windows: [0.8, 2.66, 4.5, 6.35],
    arches: [0.8, 2.66, 4.5, 6.35],
    base: "brick",
  },
  {
    ends: [
      [-8.4, -39.33],
      [-8.82, -36.78],
    ],
    kind: "pavilion",
    windows: [1.32],
    base: "white",
  },
  {
    ends: [
      [-8.82, -36.78],
      [-9.26, -34.06],
    ],
    kind: "hood",
    windows: [1.4],
    arches: [1.4],
    base: "brick",
  },
  {
    ends: [
      [-9.51, -33.92],
      [-11.25, -19.62],
    ],
    kind: "hood",
    windows: [2.1, 5.5, 8.8, 12.2],
    arches: [2.1, 8.8, 12.2],
    wide: [5.5],
    base: "brick",
  },
  {
    ends: [
      [-11.72, -19.7],
      [-11.86, -17.42],
    ],
    kind: "pavilion",
    windows: [0.95],
    base: "white",
  },
  {
    ends: [
      [-11.41, -17.31],
      [-11.58, -14.26],
    ],
    kind: "hood",
    windows: [1.4],
    arches: [1.4],
    base: "brick",
  },
  {
    ends: [
      [-12.03, -14.05],
      [-12.43, -3.31],
    ],
    kind: "hood",
    windows: [1.95, 5.15, 8.15],
    arches: [1.95, 8.15],
    wide: [5.1],
    base: "white",
  },
  {
    ends: [
      [-12.01, -3.26],
      [-12.32, 0.06],
    ],
    kind: "hood",
    windows: [1.5],
    arches: [1.5],
    base: "brick",
  },
  {
    ends: [
      [-12.73, 0],
      [-12.74, 2.16],
    ],
    kind: "pavilion",
    windows: [1],
    base: "white",
  },
  {
    ends: [
      [-12.35, 2.25],
      [-11.57, 17.35],
    ],
    kind: "hood",
    windows: [1.4, 4.4, 7.4, 10.4, 13.5],
    arches: [1.4, 4.4, 10.4, 13.5],
    wide: [7.4],
    base: "brick",
  },
  {
    ends: [
      [-12.05, 17.57],
      [-11.66, 19.8],
    ],
    kind: "pavilion",
    windows: [0.87],
    arches: [0.87],
    base: "white",
  },
  {
    ends: [
      [-11.31, 19.63],
      [-10.12, 25.91],
    ],
    kind: "strip",
    windows: [0.85, 3.05, 5.15],
    arches: [0.85, 3.05, 5.15],
    base: "white",
  },
  {
    ends: [
      [-10.63, 26.02],
      [-10.4, 28.27],
    ],
    kind: "pavilion",
    windows: [1],
    arches: [1],
    base: "white",
  },
  {
    ends: [
      [10.21, 23.56],
      [8.36, 12.62],
    ],
    kind: "strip",
    windows: [1.5, 4.3, 6.6, 9.5],
    arches: [1.5, 4.3, 6.6, 9.5],
    base: "white",
  },
  {
    ends: [
      [8.72, 12.52],
      [8.19, 10.23],
    ],
    kind: "pavilion",
    windows: [1.35],
    base: "white",
  },
  {
    ends: [
      [7.8, 10.31],
      [5.99, -1.97],
    ],
    kind: "head",
    windows: [2.1, 4.9, 7.9, 10.7],
    arches: [2.1],
    wide: [6.4, 10.6],
    base: "brick",
  },
  {
    ends: [
      [8.35, -2.34],
      [7.89, -4.66],
    ],
    kind: "pavilion",
    windows: [],
    base: "white",
  },
  {
    ends: [
      [7.55, -4.6],
      [4.99, -19.99],
    ],
    kind: "head",
    windows: [1.67, 4.87, 8.07, 11.22, 14.42],
    wide: [2.05, 6, 9.95, 14.1],
    base: "white",
  },
  {
    ends: [
      [5.36, -20.04],
      [4.9, -22.69],
    ],
    kind: "pavilion",
    windows: [],
    base: "white",
  },
  {
    ends: [
      [4.5, -22.66],
      [1.62, -39.96],
    ],
    kind: "head",
    windows: [1.6, 4.6, 7.6, 10.9, 14.1],
    wide: [1.85, 5.9, 10.2],
    base: "white",
  },
  {
    ends: [
      [-0.74, -39.49],
      [-1.99, -47.5],
    ],
    kind: "strip",
    windows: [1.3, 3.3, 5.2, 7.1],
    arches: [1.3, 3.3, 5.2, 7.1],
    base: "brick",
  },
  {
    ends: [
      [-1.99, -47.5],
      [-2.32, -49.58],
    ],
    kind: "pavilion",
    windows: [],
    base: "white",
  },
];

/** The south end: white all over, with pilasters, and the way in. */
function southEnd(b: ModelBuilder, glass: PaneBuilder) {
  const parts: {
    ends: [Place, Place];
    windows: number[];
    pilasters: number[];
  }[] = [
    {
      ends: [
        [-9.73, 28.6],
        [-7.05, 28.2],
      ],
      windows: [1.3],
      pilasters: [0.25, 2.42],
    },
    {
      ends: [
        [-7.09, 27.65],
        [-3.82, 27.19],
      ],
      windows: [0.85, 2.55],
      pilasters: [],
    },
    {
      ends: [
        [-3.78, 27.69],
        [4.48, 26.3],
      ],
      windows: [1.4, 3.4, 5, 7.1],
      pilasters: [0.5, 2.5, 6.15, 8.1],
    },
    {
      ends: [
        [4.41, 25.77],
        [7.76, 25.22],
      ],
      windows: [0.9, 2.5],
      pilasters: [],
    },
  ];

  const [west, left, middle, right] = parts.map(
    ({ ends, windows, pilasters }) => {
      const wall = new Elevation(b, ends[0], ends[1]);
      const columns = windows.map((u) => around(u, 0.44));

      bands(wall, pilasters.length > 0);
      b.use(WHITE);
      patch(wall, [0, wall.length], GROUND, 0.03);
      between(wall, columns, [FIRST[0], SECOND[1]], 0.03);
      windows.forEach((u) => strip(wall, u, 0.44));
      b.use(BRICK);

      // Slips of brick show between them.
      for (const u of windows)
        for (const side of [-1, 1])
          for (const rise of [FIRST, SECOND])
            patch(wall, around(u + side * 0.79, 0.08), rise, 0.09);

      pilasters.forEach((u) => pilaster(wall, u, 0.32));

      return wall;
    }
  );

  // Three lights under a wide arch either side of the door.
  for (const wall of [left, right]) {
    arched(wall, glass, wall.length / 2, 1.42, [0.6, 3.68], {
      rise: 1.35,
      across: 3,
      up: 1.55,
      wide: 0.12,
      lit: 1,
    });
    b.use(WHITE);

    for (const off of [-0.55, 0.55])
      patch(
        wall,
        around(wall.length / 2 + off, 0.1),
        [0.6, 3.55 - Math.abs(off) * 0.3],
        0.14
      );
  }

  for (const [wall, u] of [
    [west, 1.4],
    [middle, 1.35],
    [middle, 7.15],
  ] as const) {
    arched(wall, glass, u, 0.4, [1.3, 4], { rise: 0.18, wide: 0.08 });
    b.use(WHITE);
    patch(wall, around(u, 0.4), [2.5, 2.8], 0.14);
  }

  // The doors, under a dark hood of canvas like a quarter of a ball.
  const door = 4.2;

  middle.glaze(
    glass,
    { u: around(door, 1.3), y: [-0.6, 2.5] },
    { v: 0.1, across: 4, rise: 2.3, lit: 1, glow: 0xb0 }
  );
  b.use(PANEL);

  const rib = (i: number, k: number): Vec => {
    const turn = (Math.PI * i) / 6;
    const up = (Math.PI * k) / 6;

    return [
      door - Math.cos(turn) * Math.cos(up) * 1.7,
      2.5 + Math.sin(up) * 1.75,
      0.1 + Math.sin(turn) * Math.cos(up) * 1.6,
    ];
  };

  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 3; k++) {
      const middleOf = rib(i + 0.5, k + 0.5);

      middle.face(
        k < 2
          ? [rib(i, k), rib(i + 1, k), rib(i + 1, k + 1), rib(i, k + 1)]
          : [rib(i, k), rib(i + 1, k), rib(i, 3)],
        [middleOf[0] - door, middleOf[1] - 2.5, middleOf[2] - 0.1]
      );
    }

  middle.block(around(door, 1.7), [2.32, 2.5], 0.5, 0.1);

  b.use(LETTER);
  middle.letters("HARBOUR BOARD", [4.2, 10.52, 0.12], 0.4, {
    flat: true,
    depth: 0.05,
    weight: 0.2,
  });
  middle.letters("WHARF OFFICES", [4.2, 14.24, 0.1], 0.36, {
    flat: true,
    depth: 0.05,
    weight: 0.2,
  });
}

/** Where the turret stands, over the corner. */
const TURRET: Place = [10.72, 25.12];

/** It from its bowl up: how far out, and how high. */
const TURRET_RISE: Span[] = [
  [0.35, 2.7],
  [0.5, 2.95],
  [0.95, 3.5],
  [1.6, 4.25],
  [1.95, 4.7],
  [2.1, 4.95],
  [2.1, 5.2],
  [1.86, 5.35],
  [1.86, 10.6],
  [1.98, 10.95],
  [2.2, 11.15],
  [2.2, 11.35],
  [1.86, 11.5],
  [1.86, 14.3],
  [2, 14.6],
  [2.5, 15.1],
  [2.55, 15.45],
  [1.95, 15.7],
  [1.95, 16.7],
  [2.08, 16.85],
  [2.08, 17.05],
  [1.6, 17.3],
  [1.5, 17.5],
];

function turret(b: ModelBuilder, glass: PaneBuilder) {
  // Eight sides, one of them square to the south.
  const corner = (i: number, r: number): Place => {
    const angle = (Math.PI / 4) * (i - 0.5) - 0.07;
    const far = r / Math.cos(Math.PI / 8);

    return [
      TURRET[0] + Math.sin(angle) * far,
      TURRET[1] + Math.cos(angle) * far,
    ];
  };

  const ring = (rise: Span[]) => {
    for (let k = 1; k < rise.length; k++)
      for (let i = 0; i < 8; i++) {
        const [[r, y], [q, z]] = [rise[k - 1], rise[k]];
        const [p0, p1] = [corner(i, r), corner(i + 1, r)];
        const [p2, p3] = [corner(i + 1, q), corner(i, q)];

        // From inside its own slope, so that ledges face up.
        const slope = Math.atan2(q - r, z - y);
        const at = (r + q) / 2 - Math.cos(slope);

        const middle = [0, 1].map(
          (c) => (corner(i, at)[c] + corner(i + 1, at)[c]) / 2
        );

        b.quad(
          [middle[0], (y + z) / 2 + Math.sin(slope), middle[1]],
          [p0[0], y, p0[1]],
          [p1[0], y, p1[1]],
          [p2[0], z, p2[1]],
          [p3[0], z, p3[1]]
        );
      }
  };

  b.use(WHITE);
  ring(TURRET_RISE);
  b.use(SLATE);
  ring(
    [0, 18, 38, 58, 76, 90].map((degrees): Span => {
      const angle = (degrees * Math.PI) / 180;

      return [
        Math.max(Math.cos(angle) * 1.42, 0.02),
        17.45 + Math.sin(angle) * 1.5,
      ];
    })
  );
  b.box(
    [TURRET[0] - 0.03, 18.8, TURRET[1] - 0.03],
    [TURRET[0] + 0.03, 21.8, TURRET[1] + 0.03]
  );

  // The five sides that show: a round-headed light, and two more below.
  for (let i = -1; i < 4; i++) {
    const wall = new Elevation(b, corner(i, 1.86), corner(i + 1, 1.86));
    const u = wall.length / 2;

    arched(wall, glass, u, 0.44, [12.15, 14.2], { wide: 0.1 });

    for (const [low, high] of [
      [9, 10.55],
      [5.75, 8.05],
    ])
      wall.glaze(
        glass,
        { u: around(u, 0.44), y: [low, high] },
        { v: 0.08, across: 1, rise: (high - low) * 0.62 }
      );

    festoon(wall, around(u, 0.44), [8.2, 8.88], 0.06);
  }

  // The corner under it.
  const point: Place = [10.42, 24.78];

  for (const [from, to] of [
    [[7.76, 25.22], point],
    [point, [10.21, 23.56]],
  ] satisfies [Place, Place][]) {
    const wall = new Elevation(b, from, to);

    b.use(PLINTH);
    patch(wall, [-0.1, wall.length + 0.1], [DOWN, GROUND[0]], 0.1);
    b.use(WHITE);
    patch(wall, [-0.03, wall.length + 0.03], [GROUND[0], PARAPET], 0.03);
  }
}

/** The bands round the north end, at the council's own corners. */
const NORTH: Place[] = [
  [-2.53, -50.36],
  [-2.92, -50.8],
  [-3.56, -51.26],
  [-4.27, -51.57],
  [-4.99, -51.59],
  [-5.84, -51.25],
  [-6.44, -50.63],
  [-6.92, -49.64],
];

export const harbourBoardOffices: Civic = {
  id: "harbourBoardOffices",
  name: "Wellington Harbour Board Offices",
  osm: 250855232,
  site: [1748889, 5428127.3, 2.8],
  // The turret, all the way down: the one here hangs over the corner.
  gone: [
    {
      outline: [
        [7.7, 25.2],
        [7.85, 25.72],
        [8.8, 26.5],
        [9.9, 27.3],
        [11.5, 27.3],
        [12.8, 26],
        [12.6, 24.2],
        [10.9, 23.1],
        [10.15, 23.45],
        [10.3, 24.6],
      ],
      high: 19.5,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const it of STRETCHES) stretch(b, glass, it);

    southEnd(b, glass);
    turret(b, glass);

    for (let i = 1; i < NORTH.length; i++) {
      const wall = new Elevation(b, NORTH[i - 1], NORTH[i]);

      b.use(WHITE);

      for (const [low, high] of [
        [5.35, FIRST[0]],
        [10.95, 11.4],
        [14.7, EAVES],
      ])
        wall.block([0, wall.length], [low, high], 0.2);

      patch(wall, [0, wall.length], [FIRST[0], EAVES], 0.02);
    }

    b.use(LETTER);
    new Elevation(b, [10.21, 23.56], [8.36, 12.62]).letters(
      "WHARF OFFICES",
      [5.5, 14.24, 0.1],
      0.36,
      { flat: true, depth: 0.05, weight: 0.2 }
    );

    return { solid: b.build(), glass: glass.build() };
  },
};
