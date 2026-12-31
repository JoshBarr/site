import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { type Gable, pitched, slopeAt, strip } from "./chapelParts";
import { course, sashes, scroll } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { rod, sash } from "./shopParts";
import {
  casement,
  dormer,
  downpipe,
  gableEnd,
  gutter,
  lines,
  sheer,
} from "./suburbParts";
import type { Civic } from "./types";

// The old doctors' surgery at 27 Riddiford Street, a timber house of about
// 1876: wide pale boards under green iron, a gable to the street with brackets
// under its eaves and a canted bay below, and a lower wing beside it with two
// gabled windows over a glazed-in verandah.
//
// All of it is modelled. Its plan and its roofs are from the council's block
// of 2022, the front from Canley's photo of 2023 on Wikimedia Commons and
// Alixun's of April 2025 on Panoramax, and the back and north side from the
// council's aerial photos (2022). Its age is Heritage New Zealand's.
//
// Guessed: the windows of the back, some of which are behind trees, and the
// north side's lower ones, which look onto a narrow drive. The boards that
// the last tenants put up are left off.

const WALL = 0xc0c0c0;
const JOINT = 0x969696;
const TRIM = 0x9a9a9a;
const WHITE = 0xc4c4c4;
const IRON = 0x868686;
const RIB = 0x767676;
const FLAT = 0x707070;
const CONCRETE = 0xb0b0b0;

const CLAD = {
  wall: WALL,
  joint: JOINT,
  trim: TRIM,
  every: 0.3,
  corner: 0.2,
};

const PLAIN = { ...CLAD, trim: WHITE, corner: 0.12 };
const TILES = { paint: IRON, line: RIB, ribs: 0.4, under: 0x848484 };

const FOOT = -1.8;

/** The street wing's walls, and its roof, on the house's own lines. */
const WEST = -9.45;
const NORTH = -7.2;
const SOUTH = -1.4;

const MAIN: Gable = {
  middle: -4.3,
  top: 8.9,
  pitch: 0.49,
  reach: 3.72,
  out: 0.5,
};

const EAVE = MAIN.top - MAIN.reach * MAIN.pitch;
const HIP = -3.1;

/** The lower wing: its wall over the verandah, its end and its ridge. */
const WING = { west: -4.05, east: 1.85, end: 4.55, middle: -1.1, top: 7.65 };
const PORCH = { west: -7.8, end: 0.7 };
const GLAZED = { west: -5.5, end: 7.95 };

type House = ReturnType<typeof lines>;

/** The window over the bay, two sashes under one shallow point. */
function pairOver(west: Elevation, glass: PaneBuilder) {
  const { b } = west;
  const { middle } = MAIN;

  const holes = [-0.48, 0.48].map((du): Opening => ({
    u: around(middle + du, 0.33),
    y: [4.44, 6.5],
  }));

  b.use(TRIM);
  west.skin(around(middle, 1.05), [4.32, 6.62], 0.09, holes, 0.01);
  west.shape(
    [
      [middle - 1.1, 6.6],
      [middle + 1.1, 6.6],
      [middle + 1.1, 6.72],
      [middle, 6.95],
      [middle - 1.1, 6.72],
    ],
    0.13
  );
  ends(west, around(middle, 1.05), [4.32, 6.62], 0.09);
  west.block(around(middle, 1.18), [4.2, 4.32], 0.2);

  for (const du of [-0.95, 0, 0.95])
    west.block(around(middle + du, 0.07), [4.04, 4.2], 0.13, 0, "hung");

  for (const hole of holes)
    sashes(west, glass, hole, { v: 0.05, paint: WHITE, seed: 31, lit: 1 });
}

/** The canted bay, its lights arched, under a flat hood. */
function bay(l: House, b: ModelBuilder, glass: PaneBuilder) {
  const line: Place[] = [
    l.on(WEST, -6.5),
    l.on(-10.87, -5.3),
    l.on(-10.87, -3.4),
    l.on(WEST, -2.2),
  ];

  for (let i = 1; i < line.length; i++) {
    const face = new Elevation(b, line[i - 1], line[i]);
    const middle = face.length / 2;

    const hole: Opening = {
      u: around(middle, i === 2 ? 0.52 : 0.36),
      y: [0, 2.52],
      rise: i === 2 ? 0.24 : 0.2,
    };

    b.use(TRIM);
    face.skin([0, face.length], [FOOT, 3.1], 0, [hole], -0.1);
    sashes(face, glass, hole, {
      v: -0.07,
      paint: WHITE,
      meet: 0.52,
      seed: 37 + i,
      lit: 0.7,
    });
    b.use(WHITE);
    face.surround(hole, 0.07, 0.05);
    face.block([hole.u[0] - 0.14, hole.u[1] + 0.14], [-0.12, 0], 0.12, -0.08);

    // The panel under each, and a hood that follows the arch.
    b.use(0x949494);
    patch(face, [0.16, face.length - 0.16], [-0.72, -0.22], 0.012);
    b.use(0x8c8c8c);
    face.surround(
      {
        ...hole,
        u: [hole.u[0] - 0.13, hole.u[1] + 0.13],
        y: [1.9, 2.66],
      },
      0.05,
      0.07
    );
    b.use(WALL);

    for (const u of [0.05, face.length - 0.05])
      face.block(around(u, 0.05), [FOOT, 3.02], 0.05, 0, "upright");
  }

  b.use(TRIM);
  course(b, line, [
    [0, 2.94],
    [0.16, 2.99],
    [0.3, 3.1],
    [0.4, 3.14],
    [0.42, 3.27],
    [0.36, 3.32],
    [0, 3.4],
  ]);
  b.use(FLAT);
  b.polygon(
    l.at(-10, -4.3, 0),
    line.map(([x, z]) => [x, 3.4, z])
  );
}

/** Brackets in pairs under the eaves. */
function pairs(wall: Elevation, at: readonly number[], top: number) {
  wall.b.use(TRIM);

  for (const u of at)
    for (const du of [-0.14, 0.14])
      scroll(wall, u + du, [top - 0.68, top], 0.045, 0.46);
}

function street(l: House, b: ModelBuilder, glass: PaneBuilder) {
  const west = l.wall([WEST, NORTH], [WEST, SOUTH]);
  gableEnd(
    west,
    [NORTH, SOUTH],
    {
      foot: FOOT,
      eave: EAVE,
      top: MAIN.top,
      middle: MAIN.middle,
      reach: MAIN.reach,
      out: MAIN.out,
      barge: 0.26,
      edge: RIB,
    },
    CLAD,
    [{ u: around(MAIN.middle, 1.05), y: [4.3, 6.7] }]
  );
  pairOver(west, glass);
  bay(l, b, glass);
  b.use(TRIM);

  // The brackets at the gable's top and at its two feet.
  for (const du of [-2.62, -2.32, -0.18, 0.18, 2.32, 2.62]) {
    const u = MAIN.middle + du;
    const top = slopeAt(MAIN, u) - 0.22;
    scroll(west, u, [top - 0.7, top], 0.04, 0.46);
  }

  pitched(west, MAIN, WEST - HIP, {
    paint: IRON,
    line: RIB,
    under: 0x9a9a9a,
    ribs: 0.4,
  });

  // Its hip at the back, down to the flat roof behind.
  const [n, s] = [MAIN.middle - MAIN.reach, MAIN.middle + MAIN.reach];
  const tip: Vec = [HIP, MAIN.middle, MAIN.top];
  l.roof([tip, [HIP, n, EAVE], [-0.9, n, EAVE]], TILES);
  l.roof([tip, [HIP, s, EAVE], [-0.9, s, EAVE]], TILES);
  l.roof([tip, [-0.9, n, EAVE], [-0.9, s, EAVE]], TILES);

  const south = l.wall([WEST, SOUTH], [WING.west + 0.3, SOUTH]);
  sheer(south, [WEST, WING.west + 0.3], [FOOT, EAVE + 0.05], CLAD);
  pairs(south, [-9.05, -7.6, -6.15, -4.7], EAVE - 0.02);
  b.use(WHITE);
  gutter(south, [WEST - 0.5, WING.west], EAVE + 0.04, 0.86);
  downpipe(south, WEST + 0.12, [FOOT, EAVE - 0.3], 0.03);

  // The street number, on an oval.
  b.use(TRIM);
  south.disc(-8.75, 2.55, 0.34, 0.04, { sides: 14, back: 0 });
  b.use(WHITE);
  south.disc(-8.75, 2.55, 0.29, 0.046, { sides: 14 });
  b.use(0x484848);
  south.letters("27", [-8.75, 2.43, 0.05], 0.25, { depth: 0.01, flat: true });

  const north = l.wall([-0.3, NORTH], [WEST, NORTH]);

  const windows: Opening[] = [
    { u: [1.2, 1.95], y: [4.5, 6.2] },
    { u: [4.2, 5], y: [4.5, 6.2] },
    { u: [4.15, 5], y: [0.5, 2.3] },
    { u: [1.6, 3.5], y: [0.2, 2.5] },
  ];

  sheer(north, [0.3, -WEST], [FOOT, EAVE + 0.05], CLAD, windows);

  for (const hole of windows.slice(0, 3))
    sash(north, glass, hole, { paint: TRIM, frame: WHITE, wide: 0.13 });
  casement(north, glass, windows[3], { paint: WHITE, lights: 3, bars: [0.7] });
  b.use(TRIM);
  north.block([1.2, 3.9], [2.78, 2.98], 0.75);
  scroll(north, 1.4, [2.2, 2.78], 0.05, 0.55);
  scroll(north, 3.7, [2.2, 2.78], 0.05, 0.55);
  pairs(north, [0.8, 2.6, 5.9, 7.4, 9], EAVE - 0.02);
  b.use(WHITE);
  gutter(north, [0.9, -WEST + 0.5], EAVE + 0.04, 0.86);
  downpipe(north, 9.2, [FOOT, EAVE - 0.3], 0.03);
  downpipe(north, 8.1, [FOOT, EAVE - 0.3], 0.03);
}

/** The lower wing, over its verandah, with its two gabled windows. */
function wing(l: House, b: ModelBuilder, glass: PaneBuilder) {
  const west = l.wall([WING.west, SOUTH], [WING.west, WING.end]);

  const windows = [-0.55, 2.3].map((s): Opening => ({
    u: around(s, 0.4),
    y: [3.85, 5.68],
  }));

  sheer(west, [SOUTH, WING.end], [3.1, 5.98], CLAD, windows);

  for (const middle of [-1.2, 2.3])
    dormer(
      west,
      { middle, half: 1.78, foot: 5.98, top: 7.36, back: 2.75, out: 0.42 },
      CLAD,
      TILES
    );

  for (const [i, hole] of windows.entries()) {
    sash(west, glass, hole, {
      paint: TRIM,
      frame: WHITE,
      wide: 0.15,
      glow: i ? 0x70 : 0x10,
    });
    b.use(TRIM);
    const [u, r] = hole.u;
    west.shape(
      [
        [u - 0.2, 5.8],
        [r + 0.2, 5.8],
        [r + 0.2, 5.88],
        [(u + r) / 2, 6.06],
        [u - 0.2, 5.88],
      ],
      0.12
    );
  }

  const south = l.wall([WING.west, WING.end], [WING.east, WING.end]);

  const gable: Gable = {
    middle: WING.middle,
    top: WING.top,
    pitch: 0.58,
    reach: 3.2,
    out: 0.32,
  };

  gableEnd(
    south,
    [WING.west, WING.east],
    {
      foot: 3.5,
      eave: gable.top - gable.reach * gable.pitch,
      top: gable.top,
      middle: gable.middle,
      reach: gable.reach,
      out: gable.out,
      barge: 0.2,
      edge: RIB,
    },
    CLAD
  );
  pitched(south, gable, -5.7, {
    paint: IRON,
    line: RIB,
    under: 0x9a9a9a,
    ribs: 0.4,
  });

  const east = l.wall([WING.east, WING.end], [WING.east, 0]);
  sheer(east, [-WING.end, 0], [3.5, 5.85], CLAD);
}

/** The glazed-in verandah, and the porch between it and the street wing. */
function verandah(l: House, b: ModelBuilder, glass: PaneBuilder) {
  const west = l.wall([GLAZED.west, PORCH.end], [GLAZED.west, GLAZED.end]);
  const lights: Opening = { u: [0.98, 4.4], y: [0.86, 2.82] };
  sheer(west, [PORCH.end, GLAZED.end], [FOOT, 3.05], PLAIN, [lights]);
  casement(west, glass, lights, {
    paint: WHITE,
    lights: 6,
    bars: [0.8],
    wide: 0.09,
  });

  // The small coloured panes over them, dark by day.
  b.use(0x5c5c5c, 0x202020);

  for (let i = 0; i < 6; i++)
    strip(west, [1.04 + i * 0.57, 1.5 + i * 0.57], [2.47, 2.76], 0.065);

  const end = l.wall([GLAZED.west, GLAZED.end], [WING.west, GLAZED.end]);
  sheer(end, [GLAZED.west, WING.west], [FOOT, 3], PLAIN);
  b.use(WALL);
  sheet(
    end,
    [
      [GLAZED.west, 3],
      [WING.west, 3],
      [WING.west, 3.48],
    ],
    0
  );
  l.roof(
    [
      [WING.west, SOUTH + 0.1, 3.52],
      [WING.west, GLAZED.end + 0.2, 3.52],
      [GLAZED.west - 0.36, GLAZED.end + 0.2, 2.98],
      [GLAZED.west - 0.36, SOUTH + 0.1, 2.98],
    ],
    TILES
  );
  b.use(WHITE);
  gutter(west, [PORCH.end, GLAZED.end + 0.2], 3.01, 0.44);
  downpipe(west, GLAZED.end - 0.15, [FOOT, 2.9], 0.02);

  // The porch: a lean-to off the street wing's side, its end to the street.
  const front = l.wall([PORCH.west, SOUTH], [PORCH.west, PORCH.end]);

  const slope = (s: number) => 3.62 - ((s - SOUTH) * 0.8) / 2.3;

  const door: Opening = { u: [-1, 0.05], y: [-0.35, 1.95] };
  b.use(WALL);
  front.skin([SOUTH, PORCH.end], [FOOT, 2.85], 0, [door], -0.16);
  sheet(
    front,
    [
      [SOUTH, 2.85],
      [PORCH.end, 2.85],
      [SOUTH, slope(SOUTH)],
    ],
    0
  );
  sashes(front, glass, door, {
    v: -0.12,
    paint: WHITE,
    meet: 0.36,
    across: 2,
    lit: 1,
    glow: 0x90,
    frame: 0.1,
  });
  b.use(TRIM);
  front.surround(door, 0.1, 0.05);
  l.roof(
    [
      [PORCH.west - 0.35, SOUTH, 3.66],
      [GLAZED.west, SOUTH, 3.66],
      [GLAZED.west, PORCH.end + 0.3, 2.76],
      [PORCH.west - 0.35, PORCH.end + 0.3, 2.76],
    ],
    TILES
  );
  b.use(WHITE);
  front.face(
    [
      [SOUTH, 3.68, 0.38],
      [PORCH.end + 0.32, 2.78, 0.38],
      [PORCH.end + 0.32, 2.54, 0.38],
      [SOUTH, 3.44, 0.38],
    ],
    [0, 0, 1]
  );

  const side = l.wall([PORCH.west, PORCH.end], [GLAZED.west, PORCH.end]);

  const pair: Opening = { u: [-7.3, -5.95], y: [0.7, 2.2] };
  sheer(side, [PORCH.west, GLAZED.west], [FOOT, 2.86], PLAIN, [pair]);
  casement(side, glass, pair, { paint: WHITE, lights: 2, bars: [0.75] });
}

/**
 * A flat-roofed part, from its north-west corner to its south-east one. The
 * walls in `hidden` (west, south, east, north) stand against another part.
 */
function flat(
  l: House,
  b: ModelBuilder,
  [west, north]: Place,
  [east, south]: Place,
  top: number,
  hidden: readonly number[] = []
) {
  const corners: Place[] = [
    [west, north],
    [west, south],
    [east, south],
    [east, north],
  ];

  const walls = corners.map((p, i) => {
    const q = corners[(i + 1) % 4];
    const wall = l.wall(p, q);

    // Along each as l.wall() counts: south, east, then less south, less east.
    const along = [
      [north, south],
      [west, east],
      [-south, -north],
      [-east, -west],
    ] satisfies Span[];

    if (hidden.includes(i)) {
      b.use(WALL);
      wall.skin(along[i], [FOOT, top], 0, []);
    } else sheer(wall, along[i], [FOOT, top], PLAIN);

    b.use(WHITE);
    wall.block(along[i], [top - 0.02, top + 0.1], 0.07, -0.16);

    return wall;
  });

  b.use(FLAT);
  b.polygon(
    l.at((west + east) / 2, (north + south) / 2, -9),
    corners.map(([e, s]) => l.at(e, s, top - 0.12))
  );

  return walls;
}

function back(l: House, b: ModelBuilder, glass: PaneBuilder) {
  const plain = { paint: WHITE, wide: 0.1 };
  const [, , east, north] = flat(l, b, [-0.4, -7.7], [9.4, 0.1], 6.42);
  casement(
    east,
    glass,
    { u: [0.9, 3.5], y: [2.2, 4.4] },
    { paint: TRIM, lights: 2, wide: 0.14 }
  );
  casement(
    east,
    glass,
    { u: [0.7, 4.2], y: [5.35, 5.95] },
    { paint: WHITE, lights: 4 }
  );
  sash(east, glass, { u: [5.9, 6.8], y: [2.4, 3.9] }, plain);
  sash(north, glass, { u: [-4.7, -3.8], y: [0.8, 2.4] }, plain);

  for (const u of [-7.2, -4.7])
    casement(
      north,
      glass,
      { u: around(u, 0.55), y: [4.5, 5.6] },
      { paint: WHITE, lights: 2 }
    );

  const [west, south] = flat(l, b, [WING.west, 0.1], [3.9, 8.4], 4.1, [3]);
  b.use(WALL);
  strip(west, [WING.end, 8.4], [3.4, 4], 0.01);
  casement(
    south,
    glass,
    { u: [-3.4, -2.2], y: [1.6, 2.5] },
    { paint: WHITE, lights: 2 }
  );
  flat(l, b, [3.7, 0.05], [8.2, 2.5], 4.12, [0, 3]);
  flat(l, b, [3.8, 2.4], [7.1, 8.35], 3, [0, 3]);
}

/** The picket fence, and the ramp's white walls beside the steps. */
function garden(l: House, b: ModelBuilder) {
  const fence = l.wall([-11.75, -8.2], [-11.75, 0]);
  const [low, top] = [-0.95, 0.22];
  b.use(WHITE);

  for (let u = -8.15; u < -1; u += 0.155) {
    const pale: Span[] = [
      [u, low],
      [u + 0.075, low],
      [u + 0.075, top - 0.05],
      [u + 0.0375, top],
      [u, top - 0.05],
    ];

    for (const [v, way] of [
      [0.02, 1],
      [-0.005, -1],
    ])
      fence.face(
        pale.map(([x, y]) => [x, y, v] as const),
        [0, 0, way]
      );
  }

  for (const y of [-0.6, -0.05])
    fence.block([-8.2, -1], around(y, 0.035), -0.006, -0.05);

  for (const u of [-8.2, -4.6, -1])
    fence.block(around(u, 0.06), [-1.2, top + 0.08], 0.06, -0.07);

  // The steps, from the footpath up to the porch.
  b.use(0x909090);

  for (let i = 0; i < 4; i++)
    fence.block([-0.85, 0.85], [-1.4, -0.86 + i * 0.13], -i * 0.32, -3.95);

  // The ramp: its floor, a wall to the street and one to the car park.
  b.use(0x8a8a8a);
  fence.block([0.85, 4.3], [-1.4, -0.48], -0.1, -6.2);
  b.use(CONCRETE);
  fence.block([0.9, 3.4], [-1.4, 0.06], 0.1, -0.06);
  fence.block([0.9, 3.4], [-1.4, 0.06], -0.9, -1.04);
  fence.block([4.2, 4.4], [-1.4, -0.1], 0.1, -5.9);
  fence.block([4.4, 6.4], [-1.4, -0.24], 0.1, -0.06);

  // What's planted between the two walls.
  b.use(0x5a5a5a);
  fence.block([0.95, 3.35], [-1.4, 0.16], -0.12, -0.88);

  // White rails up the ramp.
  b.use(WHITE);

  for (const v of [-1.3, -5.6])
    for (const u of [1.2, 4.1]) rod(fence, [u, -0.6, v], [u, 0.5, v], 0.025);

  for (const y of [0.05, 0.5]) {
    rod(fence, [1.2, y, -1.3], [4.1, y, -1.3], 0.022);
    rod(fence, [4.1, y, -1.3], [4.1, y, -5.6], 0.022);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const l = lines(b, 12.4);

  street(l, b, glass);
  wing(l, b, glass);
  verandah(l, b, glass);
  back(l, b, glass);
  garden(l, b);

  return { solid: b.build(), glass: glass.build() };
}

export const johnStSurgery: Civic = {
  id: "john-st-surgery",
  name: "John Street Doctors’ Surgery",
  osm: 522783929,
  site: [1748869.5, 5425536.2, 18],
  instead: "building",
  create,
};
