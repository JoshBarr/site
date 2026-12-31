import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { applied, edged, flank } from "./courtenayParts";
import { course, moved } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { fronts, strut } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, shopRow } from "./upperCubaParts";
import { hangingSign } from "./warehouseParts";
import { roll } from "./weathered";
import type { Civic } from "./types";

// 148 Cuba Street, on the corner of Garrett Street: seven floors of pale
// plaster with long dark windows over deep sloping sills, a low gable on the
// parapet, and another over the way in on Garrett Street. The army surplus
// shop is on the corner, and R & S Satay Noodle House is beside the Vic.
//
// The council's block is behind it, with its roof and its verandah. Nearly all
// of it's from the council's aerial photos (2022), with the lattice over the
// verandah and the noodle house's hanging sign off a photo on Panoramio of the
// late 2000s, now on Wikimedia Commons; it's still there in Tom Ackroyd's of
// March 2023.
//
// Guessed: the shopfronts and the way in, which are in the dark.

const LINE: Place[] = [
  [5, 11.5],
  [12.1, -4.4],
  [10.65, -8.2],
  [-12.4, -18.6],
];

/** The edge of the council's verandah, all the way round. */
const KERB: Place[] = [
  [7.18, 12.42],
  [14.68, -4.08],
  [12.8, -9.02],
  [-11.8, -19.98],
];

const WALL = 0x969696;
const SILL = 0xa6a6a6;
const LINED = 0x7a7a7a;
const FRAME = 0x404040;
const NAVY = 0x424242;

const SLAB: Span = [3.15, 3.95];
const TOP = 24.6;

const FLOORS: Span[] = [
  [8.45, 9.72],
  [11.9, 13.14],
  [15.3, 16.5],
  [18.8, 19.95],
  [22.2, 23.4],
];

/** How far a sill slopes down from its window. */
const SLOPE = 0.46;

interface Bay {
  u: Span;
  /** Its mullions are pale, and the wall's own. */
  pale?: boolean;
}

const CUBA: Bay[] = [
  { u: [0.55, 4.9] },
  { u: [5.5, 9.75] },
  { u: [10.5, 14.85], pale: true },
  { u: [15.5, 16.85], pale: true },
];

const CORNER: Bay[] = [{ u: [0.3, 3.7], pale: true }];

const GARRETT: Bay[] = [
  { u: [0.55, 1.65], pale: true },
  { u: [2.3, 6.3], pale: true },
  { u: [6.95, 10.85] },
  { u: [11.55, 15.55], pale: true },
  { u: [16.2, 20.2], pale: true },
  { u: [20.9, 24.85] },
];

/** The windows of every floor over the first, and the walls between. */
function storeys(
  wall: Elevation,
  glass: PaneBuilder,
  bays: readonly Bay[],
  first: readonly Opening[]
) {
  const { b, length } = wall;

  const holes = FLOORS.flatMap(([low, high]) =>
    bays.map(({ u, pale }) => ({
      pale,
      sill: low,
      hole: { u, y: [low - SLOPE, high + (pale ? 0 : 0.14)] } satisfies Opening,
    }))
  );

  b.use(WALL);
  wall.skin(
    [0, length],
    [SLAB[0], TOP],
    0,
    [...first, ...holes.map(({ hole }) => hole)],
    -0.26
  );

  for (const { pale, sill, hole } of holes) {
    const [l, r] = hole.u;
    b.use(SILL);
    wall.face(
      [
        [l, sill - SLOPE, 0],
        [r, sill - SLOPE, 0],
        [r, sill, -0.24],
        [l, sill, -0.24],
      ],
      [0, 1, 1]
    );

    const parts = Math.max(1, Math.round((r - l) / 2));

    for (let i = 0; i < parts; i++) {
      const u: Span = [
        l + ((r - l) * i) / parts,
        l + ((r - l) * (i + 1)) / parts,
      ];

      wall.glaze(
        glass,
        { u, y: [sill, hole.y[1]] },
        {
          v: -0.17,
          across: 1,
          lit: 0.34,
          glow: 0x6c,
          seed: 148 + u[0] * 13 + sill * 7 + length,
        }
      );
    }

    const many = Math.max(2, Math.round((r - l) / 1.02));
    b.use(pale ? WALL : FRAME);

    for (let i = 1; i < many; i++)
      patch(
        wall,
        around(l + ((r - l) * i) / many, pale ? 0.055 : 0.03),
        [sill, hole.y[1]],
        -0.13
      );
    b.use(FRAME);
    patch(wall, [l, r], [sill, sill + 0.05], -0.135);
    patch(wall, [l, r], [hole.y[1] - 0.05, hole.y[1]], -0.135);
  }
}

/** Crossed laths over something dark. */
function lattice(wall: Elevation, { u: [l, r], y: [low, high] }: Opening) {
  const { b } = wall;
  const tall = high - low;
  b.use(0x464646);
  patch(wall, [l, r], [low, high], -0.22);
  b.use(0x9c9c9c);

  for (const way of [1, -1])
    for (let from = l - tall + 0.2; from < r; from += 0.42) {
      const [start, end] = [Math.max(0, l - from), Math.min(tall, r - from)];

      if (end - start < 0.05) continue;

      const at = (t: number) => (way > 0 ? from + t : l + r - from - t);
      sheet(
        wall,
        [
          [at(start) - 0.06, low + start],
          [at(start) + 0.06, low + start],
          [at(end) + 0.06, low + end],
          [at(end) - 0.06, low + end],
        ],
        way > 0 ? -0.09 : -0.1
      );
    }
}

/** The first floor on Garrett Street: a strip of glass over a sloping wall. */
function landing(wall: Elevation, glass: PaneBuilder, hole: Opening) {
  const [l, r] = hole.u;
  const middle = 5.3;
  wall.b.use(SILL);
  wall.face(
    [
      [l, hole.y[0], 0],
      [r, hole.y[0], 0],
      [r, middle, -0.24],
      [l, middle, -0.24],
    ],
    [0, 1, 1]
  );
  wall.glaze(
    glass,
    { u: hole.u, y: [middle, hole.y[1]] },
    { v: -0.17, across: 1, lit: 0.4, glow: 0x60, seed: l + 9 }
  );
  wall.b.use(FRAME);
  const many = Math.max(2, Math.round((r - l) / 1.3));

  for (let i = 1; i < many; i++)
    patch(
      wall,
      around(l + ((r - l) * i) / many, 0.03),
      [middle, hole.y[1]],
      -0.13
    );
}

/** A low gable on the parapet, its raking edge run down past the wall's top. */
function gable(wall: Elevation, [l, r]: Span, foot: number, peak: number) {
  const { b } = wall;
  const middle = (l + r) / 2;
  const slope = (peak - foot) / (middle - l);
  const reach = (TOP - foot) / slope;
  b.use(WALL);

  if (reach < middle - l)
    wall.shape(
      [
        [l + reach, TOP - 0.02],
        [r - reach, TOP - 0.02],
        [middle, peak],
      ],
      0,
      -0.3
    );
  b.use(SILL);
  wall.band(
    [
      [l, foot - 0.3],
      [middle, peak - 0.3],
      [r, foot - 0.3],
    ],
    0.3,
    0.13
  );
}

/** The frame of pale steel under the gable over the way in. */
function entrance(edge: Elevation) {
  const { b } = edge;
  const [l, middle, r]: [number, number, number] = [12.55, 17.35, 22.05];
  const [foot, peak] = [3.98, 6.2];
  b.use(0x4a4a4a);
  sheet(
    edge,
    [
      [l, foot],
      [r, foot],
      [middle, peak],
    ],
    0.1
  );
  b.use(0xb0b0b0);
  edge.band(
    [
      [l - 0.15, foot - 0.06],
      [middle, peak - 0.06],
      [r + 0.15, foot - 0.06],
    ],
    0.17,
    0.2
  );
  edge.block([l, r], [foot - 0.06, foot + 0.06], 0.17, 0.1);

  for (const [p, q] of [
    [
      [middle, foot],
      [middle, peak],
    ],
    [
      [middle, foot],
      [(l + middle) / 2, (foot + peak) / 2],
    ],
    [
      [middle, foot],
      [(r + middle) / 2, (foot + peak) / 2],
    ],
  ] satisfies [Span, Span][])
    strut(edge, [p[0], p[1], 0.14], [q[0], q[1], 0.14], 0.07);
}

function street(walls: readonly Elevation[], glass: PaneBuilder) {
  const [cuba, corner, garrett] = walls;
  const { b } = cuba;

  const look = { top: 2.7, up: SLAB[0], frame: FRAME, riser: 0.4, line: 2.15 };

  shopRow(
    cuba,
    glass,
    [
      { u: [0.6, 3.3], across: 2, over: 2, show: "tables" },
      { u: [3.6, 4.7], door: true, over: 1 },
      { u: [5.5, 9.7], across: 3, over: 3, show: "tables" },
      { u: [10.5, 11.6], door: true, over: 1 },
      { u: [11.8, 14.8], across: 2, over: 2 },
      { u: [15.5, 17], across: 1, over: 1 },
    ],
    {
      ...look,
      foot: (u) => 0.1 - u * 0.035,
      tone: 0x5c5c5c,
      seed: 152,
    }
  );
  shopRow(
    corner,
    glass,
    [
      { u: [0.35, 1.25], across: 1, over: 1 },
      { u: [1.4, 2.6], door: true, over: 1 },
      { u: [2.75, 3.65], across: 1, over: 1 },
    ],
    { ...look, foot: () => -0.52, tone: 0x5c5c5c, seed: 150 }
  );
  shopRow(
    garrett,
    glass,
    [
      { u: [0.6, 1.7], across: 1, over: 1 },
      { u: [2.3, 6.3], across: 3, over: 3 },
      { u: [6.95, 10.9], across: 3, over: 3 },
      { u: [12.2, 13.9], across: 1, over: 1, show: "nothing" },
      { u: [14.1, 17.6], door: true, across: 4, over: 4 },
      { u: [17.8, 19.6], across: 1, over: 1, show: "nothing" },
      { u: [20.9, 24.7], dark: true },
    ],
    { ...look, foot: (u) => -0.6 + u * 0.013, tone: 0x5c5c5c, seed: 148 }
  );

  // White tiled piers.
  b.use(0xb0b0b0);

  for (const u of [0.27, 5.12, 10.12, 15.17, cuba.length - 0.2])
    cuba.block(around(u, 0.2), [-1.1, SLAB[0]], 0.09, 0, "upright");

  for (const u of [2, 6.62, 11.5, 20.25, 25.05])
    garrett.block(around(u, 0.2), [-1.1, SLAB[0]], 0.09, 0, "upright");

  lamps(cuba, [0.8, cuba.length - 0.4], SLAB[0], 1.1, 2.8);
  lamps(corner, [0.5, corner.length - 0.5], SLAB[0], 1.1, 2);
  lamps(garrett, [0.8, 24.6], SLAB[0], 0.7, 2.9);
}

function verandah(b: ModelBuilder, cuba: Elevation) {
  edged(b, KERB, [SLAB[0] - 0.03, SLAB[1] + 0.04], NAVY);

  entrance(new Elevation(b, KERB[2], KERB[3]));

  // Its stays, up to the piers.
  b.use(0x5a5a5a);

  for (const u of [0.27, 5.12, 10.12, 15.17])
    strut(cuba, [u, 5.5, 0], [u, SLAB[1], 1.9], 0.035);

  hangingSign(cuba, [3.1, 5], {
    from: 0.35,
    wide: 1.5,
    tall: 1.95,
    board: 0xb4b4b4,
  });
}

/** The two sides over the neighbours' roofs, whose windows are plainer. */
function sides(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, [-12.4, -18.6], [-20.7, 0.1]);
  const south = new Elevation(b, [-20.7, 0.1], [7.1, 12.5]);

  for (const y of [
    [12.15, 13.6],
    [15.45, 16.95],
    [18.75, 20.35],
    [22.25, 23.8],
  ] satisfies Span[])
    for (const [u, across] of [
      [[0.7, 4.7], 4],
      [[5.6, 14.6], 9],
      [[15.5, 17.4], 2],
    ] satisfies [Span, number][])
      applied(
        west,
        glass,
        { u, y },
        {
          paint: FRAME,
          sill: SILL,
          across,
          lit: 0.4,
          glow: 0x60,
          seed: u[0] * 3 + y[0],
        }
      );

  for (const [i, y] of (
    [
      [22.4, 23.4],
      [19, 20.05],
      [15.7, 16.7],
      [12.35, 13.35],
    ] satisfies Span[]
  ).entries())
    for (const u of [2.6, 7.2, 11.8, 16.4, 21, 25.7].slice(0, i > 2 ? 3 : 6))
      applied(
        south,
        glass,
        { u: around(u, 0.68), y },
        {
          paint: 0x5a5a5a,
          sill: SILL,
          across: 2,
          rails: [0.5],
          lit: roll(u * 9 + i) < 0.35 ? 1 : 0,
          glow: 0x78,
        }
      );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const walls = fronts(b, LINE);
  const [cuba, corner, garrett] = walls;

  const panels = CUBA.map(({ u }): Opening => ({ u, y: [4.4, 6.38] }));
  const landings = GARRETT.map(({ u }): Opening => ({ u, y: [4.45, 6.3] }));
  const turning: Opening = { u: CORNER[0].u, y: [4.45, 6.3] };
  storeys(cuba, glass, CUBA, panels);
  storeys(corner, glass, CORNER, [turning]);
  storeys(garrett, glass, GARRETT, landings);

  for (const panel of panels) lattice(cuba, panel);

  for (const hole of landings) landing(garrett, glass, hole);
  landing(corner, glass, turning);

  // The joints where one part of the front is a little back from the next.
  b.use(LINED);
  patch(cuba, around(9.95, 0.035), [SLAB[1], TOP], 0.006);

  for (const u of [6.62, 11.05, 20.55])
    patch(garrett, around(u, 0.03), [SLAB[1], TOP], 0.006);

  const line = moved(LINE, 0.28);
  b.use(SILL);
  course(
    b,
    line,
    [
      [-0.02, TOP - 0.22],
      [0.07, TOP - 0.2],
      [0.07, TOP + 0.06],
      [-0.4, TOP + 0.06],
    ],
    { back: -0.4 }
  );
  gable(garrett, [11.05, 20.75], 23.75, 26.2);
  gable(corner, [0, corner.length], 24.45, 26.5);

  b.use(WALL);
  flank(cuba, 0, -1, [-1, TOP], 0, -0.3);
  flank(garrett, garrett.length, 1, [-1, TOP], 0, -0.3);
  street(walls, glass);
  verandah(b, cuba);
  sides(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba148: Civic = {
  id: "cuba-148",
  name: "148 Cuba Street",
  osm: 257034257,
  site: [1748632, 5427098.1, 11.4],
  create,
};
