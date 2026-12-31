import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Span } from "./elevation";
import {
  box,
  flatRoof,
  type Frame,
  jointed,
  lightsIn,
  panel,
  shell,
} from "./hospitalGrounds";
import { bar, patch, post } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Ronald McDonald House, where families of children in the hospital across the
// street stay: four storeys of narrow bays by Archaus, opened in October 2012.
// Bright panels in dark frames, pale tiles, and white strips behind screens of
// slats take turns along Riddiford Street, over a verandah that steps.
//
// The sizes of both long sides are off the council's own aerial photos (2022),
// the plan and the verandah's steps off its blocks. What it's all made of is off
// Andrew Surgenor's photo on Wikimedia Commons (February 2016) and Alixun's on
// Panoramax (April 2025), when there was scaffolding up, which isn't drawn.
//
// Guessed: the shopfronts under the verandah and the drive through to the car
// park behind, which photos only show in shadow. The dark box over the door has
// small letters on its end that can't be read in any of them, so it's blank.

/** `u` is along Riddiford Street towards the north, `v` across it to the east. */
const ax = axes(-11.8);

const WHITE = 0xb4b4b4;
const TILE = 0x868686;
const SEAM = 0x6c6c6c;
const DARK = 0x484848;
const DARK_SEAM = 0x3c3c3c;
const BRIGHT = 0x9a9a9a;
const BRIGHT_SEAM = 0x7e7e7e;
const FRAME = 0xa8a8a8;
const CANOPY = 0xaaaaaa;

const TOP = 12.1;
const FOOT = -4;

/** Where the street front's left end is along `u`. */
const SOUTH = -31.8;

/** The drive that goes through under the north end. */
const DRIVE = { south: 17.2, north: 22.5, far: 24.9, high: 2.85 } as const;

const FRONT: readonly Place[] = [
  [SOUTH, 9.7],
  [-9, 9.7],
  [-9, 9.95],
  [1.1, 9.95],
  [1.1, 9.2],
  [5, 9.2],
  [5, 9.45],
  [8.7, 9.45],
  [8.7, 9.7],
  [16.8, 9.7],
  [16.8, 9.3],
  [22.6, 9.3],
  [22.6, 9.9],
  [25.4, 9.9],
];

const BACK: readonly Place[] = [
  [25.4, -5.75],
  [8.8, -5.9],
  [8.8, -3.2],
  [5.2, -3.2],
  [5.2, -5.1],
  [1.1, -5.1],
  [1.1, -5.95],
  [-7.4, -5.95],
  [-7.4, -5.75],
  [-15.7, -5.75],
  [-15.7, -5.95],
  [-19.8, -5.95],
  [-19.8, -5.7],
  [-24.4, -5.6],
];

const window: Frame = { paint: FRAME, bars: [0.5], glow: 0x68 };

/** Tiles over a stretch of wall, with their joints. */
function tiles(
  wall: Elevation,
  u: Span,
  y: Span,
  { paint, seam }: { paint: number; seam: number },
  { v = 0.02, across = 0.95, up = 0.42 } = {}
) {
  panel(wall, u, y, paint, v);
  jointed(wall, u, y, { paint: seam, across, up, v: v + 0.012 });
}

const PALE = { paint: TILE, seam: SEAM };
const BLACK = { paint: DARK, seam: DARK_SEAM };

/** A screen of level slats in front of a tall window's edge. */
function slats(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  const { b } = wall;
  const out = 0.42;
  box(wall, [l, r], [low, high], [0.02, out], 0x424242);
  b.use(0x8c8c8c);

  const n = Math.round((high - low) / 0.3);

  for (let i = 0; i < n; i++) {
    const y = low + ((high - low) * (i + 0.25)) / n;
    patch(wall, [l, r], [y, y + 0.15], out + 0.02);
  }

  // The pale post they're fixed to.
  box(wall, [r - 0.02, r + 0.12], [low - 0.1, high + 0.1], [0.02, 0.5], WHITE);
}

/** A bright panel in a dark frame, with narrow windows up one side of it. */
function bright(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [from, to]: Span,
  low: number,
  windows: Span,
  floors: readonly Span[]
) {
  tiles(wall, [l, r], [low, TOP], BLACK, { up: 0.42, across: 9 });

  const head = TOP - 0.9;
  panel(wall, [from, to], [low, head], BRIGHT, 0.05);
  jointed(wall, [from, to], [low, head], {
    paint: BRIGHT_SEAM,
    across: 9,
    up: 1.05,
    v: 0.062,
  });

  for (const y of floors)
    lightsIn(wall, glass, windows, y, { ...window, v: 0.1 });
}

/** The street front, counted from its south end. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  const at = (v: number) => ax.side(b, [SOUTH, v], [25.4, v]);

  const [flush, green, white, pier, north, last] = [
    9.7, 9.95, 9.2, 9.45, 9.3, 9.9,
  ].map(at);

  // From the south: a bright bay, then white with a screen, then tiles.
  bright(
    flush,
    glass,
    [0, 4.4],
    [1.2, 3.9],
    1.3,
    [1.6, 2.4],
    [
      [8.1, 10.5],
      [5.1, 7.5],
      [2.1, 4.4],
    ]
  );

  for (const y of [
    [8.1, 10.8],
    [5.1, 7.8],
    [1.6, 4.2],
  ] as const)
    lightsIn(flush, glass, [4.65, 5.95], y, window);

  slats(flush, [6.05, 7.25], [1.4, 10.8]);
  tiles(flush, [7.5, 16.6], [4.7, TOP], PALE);

  const high = [
    [9.35, 10.1],
    [6.35, 7.1],
  ] as const;

  for (const y of high) {
    lightsIn(flush, glass, [9.3, 11], y, window);
    lightsIn(flush, glass, [13, 14.6], y, window);
    lightsIn(flush, glass, [21.2, 22.6], y, window);
  }

  lightsIn(flush, glass, [8.3, 11.4], [1.7, 4.1], {
    ...window,
    bars: [],
    across: 3,
    thin: 0.14,
  });
  lightsIn(flush, glass, [12.7, 15.7], [1.7, 4.1], {
    ...window,
    bars: [],
    across: 3,
    thin: 0.14,
  });

  for (const y of [
    [7.9, 10.8],
    [5, 7.8],
  ] as const)
    lightsIn(flush, glass, [18.05, 19], y, window);

  slats(flush, [16.75, 17.9], [4.9, 10.9]);
  slats(flush, [19.1, 20.2], [4.9, 10.9]);
  tiles(flush, [20.4, 22.8], [4.7, TOP], PALE);
  lightsIn(flush, glass, [17.1, 22.4], [2.9, 4.1], {
    ...window,
    bars: [],
    across: 5,
    thin: 0.14,
  });
  tiles(flush, [15.9, 22.8], [1.2, 2.7], BLACK);

  // The middle: another bright bay, whose windows are on its other side.
  bright(
    green,
    glass,
    [22.8, 28.6],
    [24.4, 28.2],
    1.4,
    [27.2, 28],
    [
      [7.7, 10.1],
      [4.6, 6.9],
      [1.8, 3.9],
    ]
  );
  tiles(green, [28.6, 32.9], [4.8, TOP], PALE);

  for (const y of [
    [9.5, 10.2],
    [6.5, 7.2],
  ] as const)
    lightsIn(green, glass, [30.3, 32], y, window);

  lightsIn(green, glass, [29.5, 32.6], [2.55, 4.2], {
    ...window,
    bars: [],
    across: 4,
    thin: 0.12,
  });

  slats(white, [33.1, 34.5], [4.4, 10.5]);
  slats(white, [35.6, 36.6], [4.4, 10.5]);

  for (const y of [
    [7.7, 10.4],
    [4.6, 7.4],
  ] as const)
    lightsIn(white, glass, [34.6, 35.5], y, window);

  lightsIn(white, glass, [33.2, 36.3], [2.55, 3.6], {
    ...window,
    bars: [],
    across: 4,
    thin: 0.12,
  });

  // White, with a wide window to each floor, and the tallest screens.
  for (const y of [
    [8.5, 10.6],
    [5.5, 7.4],
    [2.1, 4.2],
  ] as const)
    lightsIn(pier, glass, [37.6, 40.1], y, {
      ...window,
      across: 2,
      bars: [0.25],
    });

  for (const u of [
    [41.3, 42.5],
    [43.7, 44.9],
  ] as const)
    slats(flush, u, [1.3, 10.6]);

  for (const y of [
    [8, 10.5],
    [5, 7.5],
    [1.5, 4.1],
  ] as const)
    lightsIn(flush, glass, [42.65, 43.6], y, window);

  tiles(flush, [45.2, 48.6], [4.6, TOP], PALE);

  for (const y of [
    [9.3, 9.95],
    [6.3, 6.95],
  ] as const)
    lightsIn(flush, glass, [46.3, 48], y, window);

  lightsIn(flush, glass, [45.6, 48.4], [1.5, 4], {
    ...window,
    across: 3,
    bars: [0.45],
  });

  // The north end: the last bright bay over the drive, and tiles beside it.
  bright(
    north,
    glass,
    [48.6, 54.4],
    [49.7, 53.3],
    DRIVE.high,
    [49.9, 50.6],
    [
      [7.5, 9.9],
      [4.6, 7],
    ]
  );
  tiles(last, [54.4, 57.2], [3.8, TOP], PALE);
  tiles(last, [54.4, 57.2], [FOOT, 3.8], BLACK);

  for (const y of [
    [8.2, 10.6],
    [5.2, 7.6],
  ] as const)
    lightsIn(last, glass, [55, 56], y, window);

  verandah(b, flush);
  shopfronts(flush, glass);
}

/** The verandah, in steps along the street, and the dark box in the middle. */
function verandah(b: ModelBuilder, wall: Elevation) {
  for (const [u, y, hex] of [
    [[0.9, 7.7], [0.6, 1.1], CANOPY],
    [[7.7, 28], [0.9, 1.4], CANOPY],
    [[36.8, 44.9], [0.4, 0.85], CANOPY],
    [[44.9, 49.2], [0.65, 1.05], DARK],
    [[49.2, 57.2], [2.35, 2.85], CANOPY],
  ] as const) {
    box(wall, u, y, [-0.5, 2.35], hex);
    b.use(0x7a7a7a);
    patch(wall, [u[0] + 0.02, u[1] - 0.02], [y[0], y[0] + 0.06], 2.37);
  }

  const u: Span = [28, 36.8];
  box(wall, u, [0.5, 2.5], [-0.5, 2.4], DARK);
  jointed(wall, u, [0.5, 2.5], {
    paint: DARK_SEAM,
    across: 0.6,
    up: 0.4,
    v: 2.412,
  });

  // A glass rail round the top of it.
  b.use(0x8a8a8a);
  bar(wall, u, [3.42, 3.47], 2.34, 2.3);

  for (let i = 0; i <= 6; i++) {
    const at = u[0] + 0.05 + ((u[1] - u[0] - 0.1) * i) / 6;
    wall.block([at - 0.02, at + 0.02], [2.5, 3.42], 2.34, 2.3, "upright");
  }

  // Posts at the kerb under the lighter end of it, and lamps along it.
  b.use(0x808080);

  for (const at of [38.2, 41.6, 44.8, 48.8])
    post(wall, [at, 2.1], [FOOT, at > 44.9 ? 0.7 : 0.45], 0.06, [-1, 0, 1]);

  b.use(0x808080, 0xb0b0b0);

  for (let at = 3; at < 48; at += 4.5) {
    const y =
      at > 28 && at < 36.8 ? 0.49 : at < 7.7 ? 0.59 : at < 28 ? 0.89 : 0.39;

    wall.face(
      [
        [at - 0.12, y, 1],
        [at + 0.12, y, 1],
        [at + 0.12, y, 1.24],
        [at - 0.12, y, 1.24],
      ],
      [0, -1, 0]
    );
  }
}

/** What's behind the footpath: dark frames and glass between grey piers. */
function shopfronts(wall: Elevation, glass: PaneBuilder) {
  panel(wall, [0, 22.8], [FOOT, 1], 0x8a8a8a, 0.02);
  panel(wall, [22.8, 49], [FOOT, 1], 0x5a5a5a, 0.28);

  for (const [l, r, v] of [
    [2.3, 6.3, 0.02],
    [7.4, 11.6, 0.02],
    [13.4, 17.2, 0.02],
    [18.4, 22.2, 0.02],
    [23.6, 28, 0.28],
    [29.2, 32.6, 0.28],
    [41.2, 44.4, 0.28],
    [45.2, 48.2, 0.28],
  ]) {
    panel(wall, [l - 0.12, r + 0.12], [-2.9, 0.55], 0x424242, v + 0.02);
    lightsIn(wall, glass, [l, r], [-2.4, 0.4], {
      paint: 0x424242,
      across: 3,
      v: v + 0.09,
      lit: 0.8,
      glow: 0x60,
    });
  }

  // The front doors, under the box and beside it.
  for (const [l, r] of [
    [33.6, 36.4],
    [37.6, 40.1],
  ]) {
    panel(wall, [l - 0.2, r + 0.2], [FOOT, 0.6], WHITE, 0.3);
    lightsIn(wall, glass, [l, r], [-3, 0.3], {
      paint: 0x505050,
      across: 4,
      bars: [0.74],
      v: 0.38,
      lit: 1,
      glow: 0x90,
    });
  }
}

/** The back, over the car park, counted from its north end. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const at = (v: number) => ax.side(b, [25.4, v], [-24.4, v]);
  const [main, step] = [-5.96, -5.12].map(at);
  const grey = { paint: 0x6e6e6e, seam: 0x5e5e5e };

  tiles(main, [0, 7.8], [5, TOP], grey, { v: 0.03, up: 1.05, across: 9 });
  panel(main, [0.4, 7.4], [3.1, 5], 0x8c8c8c, 0.03);

  for (const y of [
    [9.1, 10.3],
    [6.2, 7.4],
  ] as const) {
    lightsIn(main, glass, [1.1, 2.9], y, { ...window, bars: [0.5], v: 0.1 });
    lightsIn(main, glass, [4.9, 6.8], [y[0] - 0.9, y[1] + 0.3], {
      ...window,
      v: 0.1,
    });

    for (const from of [8.9, 33.9]) {
      panel(main, [from, from + 6], y, 0x747474, 0.05);
      lightsIn(main, glass, [from, from + 1.7], y, window);
      lightsIn(main, glass, [from + 4.3, from + 6], y, window);
    }

    lightsIn(main, glass, [25.6, 27.2], y, window);
    lightsIn(main, glass, [46.4, 48.2], [y[0] - 0.7, y[1] + 0.5], window);
  }

  panel(main, [8, 16.2], [2.4, 5], 0x5a5a5a, 0.02);
  lightsIn(main, glass, [8.4, 15.7], [2.6, 4.7], {
    ...window,
    bars: [],
    across: 7,
  });

  tiles(step, [20.2, 24.3], [3, TOP], grey, { up: 1.05, across: 9 });

  for (const [low, high] of [
    [9.1, 10.6],
    [6.1, 7.4],
  ] as const)
    for (const l of [20.8, 22.5])
      lightsIn(step, glass, [l, l + 0.7], [low, high], { ...window, v: 0.1 });

  // Two of the bright bays show on this side too.
  for (const [l, r, from, to] of [
    [29.4, 32.8, 29.9, 31.5],
    [41.1, 45.2, 42.3, 44],
  ]) {
    panel(main, [l, r], [5.1, TOP], BRIGHT, 0.03);
    jointed(main, [l, r], [5.1, TOP], {
      paint: BRIGHT_SEAM,
      across: 9,
      up: 1.05,
      v: 0.042,
    });

    for (const y of [
      [9, 10.2],
      [6.2, 7.3],
    ] as const)
      lightsIn(main, glass, [from, to], y, { ...window, v: 0.1 });
  }

  // The first floor's over the bank, with a dark band along its head.
  panel(main, [24.3, 29.4], [4.1, 5.1], 0x6a6a6a, 0.02);

  for (const [l, r] of [
    [34.6, 36.7],
    [38.5, 40.4],
    [43.3, 45],
    [45.5, 47.1],
  ])
    lightsIn(main, glass, [l, r], [3.5, 4.8], {
      ...window,
      bars: [],
      across: 2,
    });
}

/** The way through to the car park, under the north end. */
function drive(b: ModelBuilder) {
  const { south, north, far, high } = DRIVE;

  b.use(0x5a5a5a);

  for (const [from, to] of [
    [
      [south, 9.7],
      [south, -5.9],
    ],
    [
      [far, -5.75],
      [far, 7.4],
    ],
    [
      [far, 7.4],
      [north, 7.4],
    ],
    [
      [north, 7.4],
      [north, 9.9],
    ],
  ] as const) {
    // Each is seen from inside the drive.
    const wall = ax.side(b, from, to);
    patch(wall, [0, wall.length], [FOOT, high], 0);
  }

  b.use(0x747474);
  ax.deck(b, [south, far], [-5.8, 9.4], high, false);

  b.use(0x808080, 0xa0a0a0);

  for (const v of [-2, 3, 7.5])
    ax.deck(b, [19.6, 20], [v - 0.5, v + 0.5], high - 0.02, false);

  // Its two ends are open, under these.
  for (const wall of [
    ax.side(b, [16.8, 9.3], [22.6, 9.3]),
    ax.side(b, [25.4, -5.76], [south, -5.88]),
  ]) {
    b.use(DARK);
    patch(wall, [0, wall.length], [high, 4], 0.01);
  }
}

export const ronaldMcDonaldHouse: Civic = {
  id: "ronald-mc-donald-house",
  name: "Ronald McDonald House",
  osm: 561924362,
  site: [1748847.4, 5425434.3, 19.8],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const place = ([u, v]: Place) => ax.place(u, v);
    const ring = [...FRONT, ...BACK].map(place);

    shell(b, ring, [4, TOP], WHITE);
    shell(b, FRONT.slice(0, 11).map(place), [FOOT, 4], WHITE, { open: true });
    shell(b, FRONT.slice(11).map(place), [FOOT, 4], DARK, { open: true });
    shell(
      b,
      [[DRIVE.south, -5.88] as const, ...BACK.slice(1), FRONT[0]].map(place),
      [FOOT, 4],
      WHITE,
      { open: true }
    );
    shell(b, [FRONT[13], BACK[0]].map(place), [FOOT, 4], WHITE, { open: true });
    flatRoof(b, ring, [11.4, TOP], { kerb: 0xa8a8a8, roof: 0xb0b0b0 });

    // Seams across the roof, and the few things that stand on it.
    b.use(0xa2a2a2);

    for (let u = -22; u < 25; u += 4.2)
      ax.deck(b, [u, u + 0.12], [-5.3, 9], 11.42);

    for (const [u, v, half, high] of [
      [21.5, -1.5, 0.25, 0.5],
      [14.8, 3.4, 0.4, 0.6],
      [9.4, 2, 0.7, 0.9],
      [-6, 1.5, 0.5, 0.7],
      [-16, 3.5, 0.4, 0.6],
    ]) {
      b.use(0x8a8a8a);
      ax.block(
        b,
        [u - half, u + half],
        [v - half, v + half],
        [11.4, 11.4 + high]
      );
    }

    street(b, glass);
    back(b, glass);
    drive(b);

    // One window up the south end, near the street.
    const south = ax.side(b, [-24.4, -5.6], [SOUTH, 9.7]);
    lightsIn(south, glass, [15.2, 15.9], [8.3, 10.6], window);

    return { solid: b.build(), glass: glass.build() };
  },
};
