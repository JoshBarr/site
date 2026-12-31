import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, bar, ends, lights, patch, post, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import {
  awning,
  frontage,
  hangingSign,
  ledge,
  part,
  windows,
} from "./warehouseParts";

// The produce warehouses of 1905 and 1906 that go through from Blair Street to
// Allen Street, restaurants and offices since the markets left in the 1990s.
// They have a front on each: white piers three floors high, and between them
// grey walls with windows in threes, or in twos in the narrow bay.
//
// The council's block has the walls and roofs. Both fronts were measured off
// its aerial photos (2022), and they look as they do in the photos taken from
// the air for sales of the buildings beside it (Bayleys, 2019, and CBRE, 2025).
//
// Guessed: how far the piers stand out, the bars in the windows, and most of
// what's at the street, which only those photos show. Monsoon Poon is the one
// restaurant that's named.

const PIER = 0xb4b4b4;
const LEDGE = 0xbababa;
const INFILL = 0x8a8a8a;
const PANEL = 0x7c7c7c;
const SASH = 0x4c4c4c;
const RED = 0x5c5c5c;
const PALE = 0xa4a4a4;

const TOP = 14.86;
const FACE = 0.2;
const OUT = 0.42;
const GLASS = 0.1;

const UPPER: Span = [11.2, 13.08];
const LOWER: Span = [7.05, 9.52];
const BEAM: Span = [4.85, 5.75];

interface Front {
  start: Place;
  way: Place;
  length: number;
  /** The middle of each pier. */
  piers: readonly number[];
}

const HALF = 0.42;

const BLAIR: Front = {
  start: [19.5, 22.8],
  way: [0.4078, -0.9131],
  length: 30.7,
  piers: [0.78, 6.93, 13.12, 18.0, 24.17, 30.26],
};

const ALLEN: Front = {
  start: [-14.09, -26.8],
  way: [-0.4244, 0.9055],
  length: 30.55,
  piers: [0.46, 6.62, 12.8, 17.72, 23.88, 30.06],
};

const baysOf = (piers: readonly number[]) =>
  piers.slice(1).map((u, i): Span => [piers[i] + HALF, u - HALF]);

/** The two upper floors, and what goes across them. */
function floors(wall: Elevation, glass: PaneBuilder, { piers, length }: Front) {
  const { b } = wall;
  const bays = baysOf(piers);

  const holes = bays.flatMap(([l, r]) =>
    lights([l + 0.1, r - 0.1], r - l > 4.6 ? 3 : 2, 0.4).flatMap((u) => [
      { u, y: UPPER },
      { u, y: LOWER },
    ])
  );

  b.use(INFILL);
  wall.skin([0, length], [BEAM[1], 13.2], FACE, holes, 0.05);
  windows(wall, glass, holes, {
    v: GLASS,
    paint: SASH,
    meet: 0.7,
    across: 2,
    frame: 0.06,
    lit: 0.4,
  });

  for (const [l, r] of bays) {
    b.use(LEDGE);
    ledge(wall, [l, r], [10.86, 11.2], FACE + 0.16, FACE, false);
    ledge(wall, [l, r], [6.66, 7.05], FACE + 0.16, FACE, false);
    bar(wall, [l, r], [9.56, 9.72], FACE + 0.08, FACE);
    b.use(PANEL);
    patch(wall, [l + 0.12, r - 0.12], [5.92, 6.48], FACE + 0.012);
  }

  b.use(PIER);
  bar(wall, [0, length], BEAM, OUT - 0.06);
  bar(wall, [0, length], [13.9, TOP], FACE + 0.06, -0.3);
  b.use(LEDGE);
  ledge(wall, [0, length], [13.2, 13.9], OUT - 0.02, FACE);
  ledge(wall, [0, length], [TOP - 0.2, TOP + 0.02], FACE + 0.16, 0);

  for (const u of piers) {
    b.use(PIER);
    wall.block(around(u, HALF), [-0.7, 14.05], OUT);
    // Each has a round cap, up over the ledge.
    b.use(LEDGE);
    post(wall, [u, FACE], [14.05, 14.42], HALF * 0.95);
    wall.face(
      [-1, -0.62, 0, 0.62, 1].map((t) => [
        u + t * HALF * 0.95,
        14.42,
        FACE + Math.sqrt(1 - t * t) * HALF * 0.95,
      ]),
      [0, 1, 0]
    );
  }

  b.use(PIER);
  ends(wall, [0, length], [-0.7, TOP], FACE, -0.1);
}

/** What stands on a sill behind a shop's glass is guessed, and nobody's. */
const foot = () => -0.25;

function blairStreet(b: ModelBuilder, glass: PaneBuilder) {
  const wall = frontage(b, BLAIR.start, BLAIR.way, BLAIR.length);
  floors(wall, glass, BLAIR);

  const [first, second, narrow, fourth, last] = baysOf(BLAIR.piers).map((bay) =>
    part(wall, bay)
  );

  const kind = { foot, top: 4.5, v: 0.3, back: -0.2 };

  shops(first, glass, [{ span: [0.3, 5.0], door: [2.1, 3.3], seed: 11 }], {
    ...kind,
    top: 3.9,
    tone: RED,
    riser: 1,
  });
  shops(second, glass, [{ span: [0.3, 5.05], over: 4, seed: 23 }], {
    ...kind,
    tone: RED,
    riser: 0.7,
  });
  b.use(0x747474);
  second.block([0, second.length], [3.15, 3.8], 0.62, 0.3);

  for (const u of [0, 1, 2].map((i) => BLAIR.piers[i])) {
    b.use(RED);
    wall.block(around(u, HALF + 0.03), [-0.7, 4.7], OUT + 0.03);
  }

  // The way in to the floors above, between two square columns.
  shops(narrow, glass, [{ span: [1.35, 2.75], seed: 37 }], {
    ...kind,
    top: 3.3,
    tone: INFILL,
    riser: 0.05,
  });
  b.use(LEDGE);
  ledge(narrow, [0.55, 3.55], [3.65, 4.1], 0.85, 0.3);
  b.use(PANEL);

  for (const u of [0.95, 3.15])
    narrow.block(around(u, 0.24), [-0.6, 3.65], 0.72, 0.3);

  shops(fourth, glass, [{ span: [0.35, 4.95], door: [2.9, 4.4], seed: 41 }], {
    ...kind,
    tone: 0x8a8a8a,
    riser: 0.8,
  });

  // Sashes with pale frames, in two rows.
  const rows = lights([0.35, last.length - 0.35], 3, 0.35).flatMap((u) => [
    { u, y: [2.6, 4.4] as const },
    { u, y: [0.5, 2.0] as const },
  ]);

  b.use(PALE);
  last.skin([0, last.length], [-0.7, BEAM[0]], 0.3, rows, 0.05);
  windows(last, glass, rows, {
    v: 0.15,
    paint: PALE,
    meet: 0,
    grid: [2, 2],
    lit: 0.9,
    glow: 0x74,
  });
  b.use(LEDGE);

  for (const y of [0.42, 2.42])
    bar(last, [0.2, last.length - 0.2], [y - 0.1, y + 0.06], 0.42, 0.3);

  // A chain's, so there's nothing on it.
  hangingSign(wall, [13.12, 5.9], {
    from: OUT + 0.1,
    wide: 1.25,
    tall: 1.3,
    board: 0xa8a8a8,
  });
  hangingSign(wall, [18, 5.2], {
    from: OUT + 0.15,
    wide: 1.3,
    tall: 1.6,
    board: 0x4a4a4a,
  });
}

function allenStreet(b: ModelBuilder, glass: PaneBuilder) {
  const wall = frontage(b, ALLEN.start, ALLEN.way, ALLEN.length);
  floors(wall, glass, ALLEN);

  const [first, second, narrow, fourth, last] = baysOf(ALLEN.piers).map((bay) =>
    part(wall, bay)
  );

  const kind = { foot, top: 4.6, v: 0.3, back: -0.2, tone: PIER };

  const tall = lights([0.3, first.length - 0.25], 3, 0.4).flatMap((u) => [
    { u, y: [1.85, 4.05] as const },
    { u, y: [4.25, 4.7] as const },
  ]);

  b.use(PIER);
  first.skin([0, first.length], [-0.7, BEAM[0]], 0.3, tall, 0.05);
  windows(first, glass, tall, { v: 0.15, meet: 0, lit: 0.8, glow: 0x70 });
  b.use(LEDGE);
  bar(first, [0.1, first.length - 0.1], [1.66, 1.8], 0.4, 0.3);

  shops(second, glass, [{ span: [0.5, 3.2], door: [1.1, 2.6], seed: 5 }], {
    ...kind,
    top: 3.9,
    riser: 0.2,
  });
  b.use(PANEL);
  second.block([0.4, 3.4], [4.05, 4.6], 0.36, 0.3);
  const high: Opening = { u: [3.9, 5.05], y: [2.75, 4.65] };
  windows(second, glass, [high], { v: 0.36, meet: 0, across: 2, lit: 0.8 });

  // A door with a flat canopy, that's been hung over it since.
  shops(narrow, glass, [{ span: [0.3, 3.75], door: [1.4, 2.6], seed: 7 }], {
    ...kind,
    top: 3.6,
    tone: INFILL,
    riser: 0.1,
  });
  b.use(0x6e6e6e);
  narrow.block([-0.3, narrow.length + 0.2], [4.05, 4.4], 1.35, 0.3);

  shops(fourth, glass, [{ span: [0.2, 5.1], door: [1.8, 3.4], seed: 9 }], {
    ...kind,
    top: 3.5,
    riser: 0.35,
  });
  b.use(PALE);
  fourth.block([0.1, fourth.length - 0.1], [4.35, 4.85], 0.4, 0.3);
  awning(fourth, [0, fourth.length], {
    from: 0.32,
    high: 4.3,
    out: 1.35,
    low: 3.35,
    fringe: 0.22,
    tone: 0x4e4e4e,
  });

  shops(
    last,
    glass,
    [{ span: [0.25, 5.05], door: [1.95, 3.3], over: 3, seed: 13 }],
    { ...kind, top: 4.7, riser: 0.95 }
  );
}

/** The walls over the lower roofs: a glazed gable between the two halves. */
function overTheRoofs(b: ModelBuilder, glass: PaneBuilder) {
  const wall = frontage(b, [-27.1, 1.05], [0.9128, 0.4084], 50.8);
  b.use(PIER);

  // The block's own wall runs out from this line, further at its far end.
  for (const u of [3.3, 5.9, 8.8, 11.8, 14.8, 17.7, 20.6])
    wall.block(around(u, 0.17), [8, 14.1], 0.42);

  for (const u of [31.4, 34, 37, 45.6])
    wall.block(around(u, 0.17), [8, 14.1], 0.86);

  const [l, r, sill, eaves, peak] = [23.1, 28.4, 11.0, 13.1, 14.35];
  const mid = (l + r) / 2;

  const gable: Span[] = [
    [l, sill],
    [mid, sill + 0.75],
    [r, sill],
    [r, eaves],
    [mid, peak],
    [l, eaves],
  ];

  b.use(LEDGE);
  wall.band(
    [
      [r, sill],
      [r, eaves],
      [mid, peak],
      [l, eaves],
      [l, sill],
    ],
    -0.22,
    0.72
  );
  b.use(0x3a3a3a, 0x3c3c3c);
  sheet(wall, [gable[0], gable[1], gable[4], gable[5]], 0.54);
  sheet(wall, [gable[1], gable[2], gable[3], gable[4]], 0.54);
  b.use(LEDGE);

  for (let i = 1; i < 8; i++) {
    const u = l + ((r - l) * i) / 8;
    const share = 1 - Math.abs(u - mid) / (mid - l);
    patch(
      wall,
      around(u, 0.045),
      [sill + 0.75 * share, eaves + (peak - eaves) * share],
      0.57
    );
  }

  const small: Opening = { u: [39.2, 40.1], y: [12.2, 13.3] };
  windows(wall, glass, [small], { v: 0.72, meet: 0.5 });
}

export const blairWarehouses: Civic = {
  id: "blair-warehouses",
  name: "Blair Street Warehouses",
  osm: 258024516,
  site: [1749279.6, 5427182.7, 2.3],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    blairStreet(b, glass);
    allenStreet(b, glass);
    overTheRoofs(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
