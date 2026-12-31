import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { bar, patch, post } from "./officeFronts";
import { BentWall, clad, panes, rooms, spread } from "./officeGlass";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Asteron Centre, 55 Featherston Street, by Warren and Mahoney, 2010: a
// white wing that curves round the corner by the station, and a dark one
// along Bunny Street behind stone fins, with a glass stair between them.
//
// The council's block has the shape of it, and the canopies too. This adds
// what it hasn't: the fins and the white wing's ribbons of windows, set out
// from the council's own photos of 2022; the louvres and columns under both
// wings and the glass at the street, from the pictures the architects and
// Trends magazine showed of it in 2011; and the finer grid on the side by the
// old post office, which nobody has a good photo of below its middle.
//
// How far the fins stand out, and which rooms are lit, are guesses. The sign on
// the curve is left off.

const FOOT = -1.6;
const CANOPY = 4.1;
const LOUVRES = 4.7;
const UNDER = 10.3;
const TOP = 58.1;
const STOREY = 3.66;

/** The white wing's top, and its highest ribbon of windows. */
const CROWN = 60.5;
const RIBBON: Span = [54.05, 56.15];
const RIBBONS = 12;
const FLOOR = 3.75;

const FIN = 0xb2b2b2;
const DARK = 0x3c3c3c;
const SLAT = 0x747474;
const COLUMN = 0x9a9a9a;
const WHITE = 0xc4c4c4;
const PANEL = 0xb6b6b6;

/** Round the corner from Bunny Street, as it's seen from outside. */
const CORNER: readonly Place[] = [
  [8.12, -7.56],
  [-5, -9.06],
  [-6.7, -8.96],
  [-8.12, -8.76],
  [-9.32, -8.46],
  [-11.04, -7.56],
  [-12.65, -6.44],
  [-13.65, -5.24],
  [-14.46, -4.02],
];

/** Where the white wing stops on Featherston Street, and the block does. */
const STEP: Place = [-34.15, 38.08];
const SOUTH: Place = [-38.86, 48.1];

/** Where one tier of fins ends and the next begins, from the top. */
const TIERS = [TOP, 50.1, 42.5, 35.2, 28, 20.4, UNDER];

/** Dark glass, floor over floor, with a few offices lit behind it. */
function offices(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  seed: number,
  pane: number
) {
  const floors = Math.round((TOP - UNDER) / STOREY);
  const rise = (TOP - UNDER) / floors;

  for (let i = 0; i < floors; i++)
    rooms(wall, [l, r], [UNDER + rise * i, UNDER + rise * (i + 1)], {
      seed: seed + i,
      wide: 6,
    });

  panes(wall, glass, [l, r], [UNDER, TOP], { pane, rise, v: 0.06 });
}

function bunnyStreet(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [47.24, 23.66], [14.26, -2.06]);
  const { length } = wall;

  offices(wall, glass, [0, length], 11, 1.5);

  // Every other fin ends lower than its neighbours, but for the top tier's,
  // which are twice as far apart.
  const fins = 28;

  for (let i = 0; i <= fins; i++) {
    const u = 0.12 + ((length - 0.24) * i) / fins;
    const drop = i % 2 ? 1.5 : 0;

    b.use(FIN);

    for (let k = 1; k < TIERS.length; k++) {
      if (k === 1 && i % 2) continue;

      const high = TIERS[k - 1] - (k === 1 ? 0 : drop) - 0.12;
      const low = TIERS[k] - (k === TIERS.length - 1 ? 0 : k === 1 ? 0 : drop);
      wall.block([u - 0.1, u + 0.1], [low, high], 0.5, 0.05, "upright");
    }
  }

  b.use(FIN);
  wall.block([0, length], [50, 50.12], 0.3, 0.05);
  b.use(DARK);
  wall.block([-0.05, length + 0.05], [TOP - 0.2, TOP + 0.15], 0.3, -0.3);
  wall.block([-0.05, length + 0.05], [UNDER - 0.3, UNDER], 0.3, 0, "hung");
}

/** The deep notch between the wings, with the stairs in it behind glass. */
function notch(b: ModelBuilder, glass: PaneBuilder) {
  const dark = new Elevation(b, [14.24, -2.06], [10.5, 2.62]);
  const stair = new Elevation(b, [10.5, 2.62], [5.32, -1.56]);

  b.use(DARK);
  patch(dark, [0, dark.length], [LOUVRES, TOP], 0.02);
  panes(dark, glass, [1.6, dark.length - 0.5], [UNDER, TOP - 1], {
    pane: 1.9,
    rise: STOREY,
  });

  for (let i = 0; i < 12; i++) {
    const low = LOUVRES + 0.3 + ((TOP - LOUVRES - 0.3) * i) / 12;
    const high = low + (TOP - LOUVRES - 0.3) / 12;
    rooms(stair, [0, stair.length], [low, high], {
      seed: 41 + i,
      wide: 7,
      lit: 0.7,
    });
  }

  panes(stair, glass, [0, stair.length], [LOUVRES + 0.3, TOP], {
    pane: 1.65,
    rise: STOREY / 2,
  });
}

/** Louvres over the street, between round columns, and glass under them. */
function foot(
  wall: Elevation,
  glass: PaneBuilder,
  length: number,
  columns: readonly number[],
  seed: number
) {
  const { b } = wall;
  b.use(DARK);
  spread(wall, [0, length], [CANOPY, UNDER], 0.06);
  b.use(SLAT);

  // Each bay's screens hang a little higher or lower than the next one's.
  const edges = [0, ...columns, length];

  for (let i = 1; i < edges.length; i++) {
    const [l, r] = [edges[i - 1], edges[i]];

    if (r - l < 1.5) continue;

    const parts = Math.max(1, Math.round((r - l) / 2.3));

    for (let j = 0; j < parts; j++) {
      const from = l + ((r - l) * j) / parts + 0.12;
      const to = l + ((r - l) * (j + 1)) / parts - 0.12;

      for (let k = 0; k < 9; k++) {
        const y = LOUVRES + 0.35 + k * 0.6 + ((i * 2 + j) % 3) * 0.12;
        patch(wall, [from, to], [y, y + 0.26], 0.12);
      }
    }
  }

  b.use(COLUMN);

  for (const u of columns)
    post(wall, [u, 0], [FOOT, UNDER], 0.42, [-1, -0.7, 0, 0.7, 1]);

  rooms(wall, [0, length], [FOOT, CANOPY], {
    seed,
    lit: 0.65,
    tone: 0x42,
    wide: 6,
  });
  panes(wall, glass, [0, length], [-0.2, CANOPY], { pane: 1.6, rise: 2.9 });
}

/** The white wing: ribbons of windows, and a plainer bay at its far end. */
function ribbons(b: ModelBuilder, glass: PaneBuilder) {
  const line = [...CORNER, STEP];
  const last = line.length - 1;

  for (let i = 1; i <= last; i++) {
    const wall = new Elevation(b, line[i - 1], line[i]);
    const { length } = wall;
    const [l, r] = [i > 1 ? 0 : 2, i < last ? length : length - 2.1];
    const foot = RIBBON[0] - FLOOR * (RIBBONS - 1);

    // The block's own windows don't match these, so they're covered.
    b.use(DARK);
    patch(wall, [0, length], [UNDER, CROWN - 0.2], 0.04);
    b.use(PANEL);
    patch(wall, [0, length], [RIBBON[1], CROWN], 0.12);
    patch(wall, [0, length], [UNDER, foot], 0.12);

    if (l) patch(wall, [0, l], [foot, RIBBON[1]], 0.12);

    if (r < length) patch(wall, [r, length], [foot, RIBBON[1]], 0.12);

    for (let k = 0; k < RIBBONS; k++) {
      const [low, high] = RIBBON.map((y) => y - FLOOR * k);

      rooms(wall, [l, r], [low, high], {
        seed: 101 + i * 17 + k,
        wide: 4.4,
        v: 0.05,
      });

      if (k) {
        b.use(PANEL);
        patch(wall, [l, r], [high, high + FLOOR - 2.1], 0.12);
      }
    }

    panes(wall, glass, [l, r], [foot, RIBBON[1]], { pane: 1.52, v: 0.09 });
  }

  // Its end, by the stair.
  b.use(PANEL);
  clad(
    b,
    [
      [6.7, -0.4],
      [9.85, -7.1],
      [8.12, -7.45],
    ],
    [12.9, 57.9],
    0.1
  );
  clad(
    b,
    [
      [9.85, -7.1],
      [8.12, -7.45],
    ],
    [57.9, CROWN],
    0.1
  );

  // Beyond it the floors' edges stand out, and there are columns in front.
  const wall = new Elevation(b, STEP, SOUTH);
  const { length } = wall;
  const low = 11.2;

  for (let k = 0; k <= RIBBONS; k++) {
    const y = RIBBON[1] - FLOOR * k;

    if (k < RIBBONS)
      rooms(wall, [0, length], [y - 2.3, y], { seed: 301 + k, v: 0.05 });

    b.use(COLUMN);
    bar(wall, [0, length], [y, Math.min(y + 1.45, TOP)], 0.35);
  }

  panes(wall, glass, [0, length], [low, RIBBON[1]], { pane: 1.6, v: 0.09 });
  b.use(COLUMN);

  for (const u of [4.6, length - 0.4])
    post(wall, [u, 0.2], [low, TOP], 0.4, [-1, -0.7, 0, 0.7, 1]);

  clad(b, [STEP, SOUTH], [UNDER, low], 0.1);
}

/** The side toward the harbour: pale mullions in tiers, in a dark frame. */
function harbourSide(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [22.98, 55.24], [47.64, 23.92]);
  const { length } = wall;
  const [l, r] = [1.9, length - 1.6];

  offices(wall, glass, [l, r], 71, 2.2);
  b.use(DARK);
  patch(wall, [0, l], [UNDER, TOP], 0.1);
  patch(wall, [r, length], [UNDER, TOP], 0.1);

  for (let y = TOP; y > UNDER; y -= STOREY * 2)
    wall.block([l, r], [y - 0.8, y], 0.16, 0, "hung");

  b.use(FIN);
  wall.row([l, r], [UNDER, TOP], 0.13, 1.1, 0.1);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  bunnyStreet(b, glass);
  notch(b, glass);
  harbourSide(b, glass);
  ribbons(b, glass);

  const bunny = new Elevation(b, [47.24, 23.66], [14.26, -2.06]);
  foot(bunny, glass, bunny.length, [5.4, 12.3, 19.2, 26.1, 33, 39.9], 51);

  // Round the corner and down Featherston Street.
  const corner = new BentWall(b, [...CORNER, SOUTH]);

  foot(
    corner,
    glass,
    corner.round,
    [1.4, 7.6, 13.8, 20.4, 27, 33.8, 40.6, 47.4, 54.2, 61, 67.8, 74.6],
    61
  );

  // The white edge of the round canopy at the corner.
  const canopy = new BentWall(b, [
    [5.95, -12.7],
    [2.32, -15.55],
    [0.7, -16.44],
    [-0.7, -17.04],
    [-2.2, -17.44],
    [-4.2, -17.54],
    [-6.32, -17.44],
    [-8.22, -16.84],
    [-10.12, -15.94],
    [-11.43, -15.04],
    [-13.23, -13.44],
    [-14.54, -11.62],
    [-15.14, -10.3],
  ]);

  b.use(WHITE);
  spread(canopy, [0, canopy.round], [3.58, 4.14], 0.03);

  return { solid: b.build(), glass: glass.build() };
}

export const asteronCentre: Civic = {
  id: "asteron-centre",
  name: "Asteron Centre",
  osm: 888007203,
  site: [1749012.4, 5428636.8, 1.8],
  create,
};
