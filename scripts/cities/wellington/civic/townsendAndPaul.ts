import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { around, arched, bar, ends, patch, rim } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { frontage, ledge, windows } from "./warehouseParts";

// The warehouse at 18 to 24 Allen Street that's named after Townsend and Paul,
// who sold fruit in the street from the 1880s: a plain white floor with seven
// round-headed windows in it, over a dark one with a great arch at one end.
// The Cavern Club is through the arch. The small white front next to it is in
// the same block of the council's, so it's here too.
//
// The council's block has the walls and roofs. The front was measured off its
// aerial photos (2022), and what's in it is off Bayleys' photo of the street
// (2018) and one of the arch from when a flat there was for sale.
//
// Guessed: how far things stand out, and the shops, apart from the arch. Only
// the street number over the door is lettered.

const WHITE = 0xb8b8b8;
const TRIM = 0xc2c2c2;
const FRIEZE = 0x888888;
const DARK = 0x606060;
const TRACE = 0x545454;
const SASH = 0x5a5a5a;
const DOOR = 0x505050;

const DOWN = -0.6;
const TOP = 11.16;

/** The dark floor's, up to where the white starts. */
const FLOOR = 5.1;

const ARCHES: Opening[] = [
  [2.72, 3.86],
  [7.06, 8.2],
  [9.36, 10.5],
  [11.68, 12.82],
  [13.98, 15.12],
  [16.3, 17.44],
  [20.72, 21.86],
].map(([l, r]) => ({ u: [l, r], y: [5.98, 9.18], rise: 0.57 }));

const PILASTERS: Span[] = [
  [0.02, 1.72],
  [4.66, 5.84],
  [18.5, 19.72],
  [22.62, 24.2],
];

function upper(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  b.use(WHITE);
  wall.skin([0, length], [FLOOR, TOP], 0.22, ARCHES, 0.03);

  for (const [i, hole] of ARCHES.entries()) {
    arched(wall, glass, hole, 0.1, WHITE, {
      across: 1,
      lit: 0.45,
      seed: i * 7 + 2,
    });
    b.use(SASH);
    const [l, r] = hole.u;
    rim(wall, head(hole), -0.07, 0.125);
    patch(wall, [l, l + 0.07], [6.3, 8.61], 0.125);
    patch(wall, [r - 0.07, r], [6.3, 8.61], 0.125);
    bar(wall, hole.u, [7.42, 7.5], 0.15, 0.1);
    // The sill slopes a long way.
    b.use(TRIM);
    wall.moulding(
      hole.u,
      [
        [0.24, 5.9],
        [0.24, 5.98],
        [0.09, 6.42],
      ],
      false
    );
  }

  b.use(FRIEZE);
  patch(wall, [0, length], [10.3, 10.8], 0.235);
  b.use(TRIM);

  for (const span of PILASTERS) {
    wall.block(span, [5.75, 10.3], 0.36, 0.22);
    bar(wall, [span[0], span[1]], [10.12, 10.3], 0.42, 0.22);
  }

  bar(wall, [0, length], [10.3, 10.36], 0.27, 0.22);
  b.use(FRIEZE);
  ledge(wall, [0, length], [10.72, TOP], 0.5);
  b.use(TRIM);
  ledge(wall, [0, length], [5.42, 5.78], 0.5, 0.2);
  b.use(TRACE);

  // Little brackets under the ledge, but for where a beam's been put in.
  for (const span of [
    [0.1, 5.5],
    [19, 24.1],
  ] satisfies Span[])
    wall.row(span, [5.02, 5.42], 0.38, 0.42, 0.2, 0.2);

  b.use(TRIM);
  bar(wall, [5.7, 18.75], [5.12, 5.3], 0.44, 0.2);
  bar(wall, [5.7, 18.75], [4.5, 4.86], 0.44, 0.2);
  b.use(TRACE);
  bar(wall, [5.7, 18.75], [4.86, 5.12], 0.34, 0.2);
}

/** The arched way in, coursed like stone, with a studded hood round it. */
function greatArch(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const centre = 21.45;
  const spring = 2.2;

  const hole: Opening = {
    u: around(centre, 1.72),
    y: [DOWN, spring + 1.72],
    rise: 1.72,
  };

  const curve = (radius: number, from = 0, to = 1) =>
    Array.from({ length: 13 }, (_, i): Span => {
      const angle = Math.PI * (from + ((to - from) * i) / 12);

      return [
        centre - Math.cos(angle) * radius,
        spring + Math.sin(angle) * radius,
      ];
    });

  arched(wall, glass, hole, 0.1, DARK, { across: 3, lit: 1, glow: 0x9c });
  b.use(DOOR);
  bar(wall, hole.u, [spring - 0.1, spring + 0.12], 0.18, 0.1);

  for (const u of [centre - 0.58, centre + 0.58])
    wall.block(around(u, 0.05), [DOWN, spring], 0.18, 0.1, "upright");
  patch(wall, [centre + 0.62, centre + 1.7], [0.1, 2.05], 0.13);
  b.use(0xb8b8b8, 0x6a6a6a);
  patch(wall, around(centre, 1.52), [spring + 0.14, spring + 0.3], 0.13);
  wall.shape(
    [...curve(1.55, 0.07, 0.93)].map(([u, y]): Span => [
      u,
      Math.max(y, spring + 0.14),
    ]),
    0.13,
    0.12
  );
  b.use(0x3c3c3c);
  wall.letters("18-24", [centre, spring + 0.84, 0.135], 0.3, {
    flat: true,
    depth: 0.02,
  });
  wall.letters("ALLEN STREET", [centre, spring + 0.42, 0.135], 0.19, {
    flat: true,
    depth: 0.02,
  });

  b.use(TRACE);
  wall.band(curve(1.72), 0.2, 0.3, 0.2);
  b.use(DARK);
  wall.band(curve(1.92), 0.42, 0.36, 0.2);
  b.use(TRACE);
  wall.band(curve(2.34, 0.06, 0.94), 0.22, 0.52, 0.2);

  for (const [u, y] of curve(2.44, 0.08, 0.92))
    wall.disc(u, y, 0.075, 0.56, { sides: 6 });

  // The piers it stands on.
  for (const side of [-1, 1]) {
    const span: Span =
      side < 0 ? [centre - 2.6, centre - 1.72] : [centre + 1.72, centre + 2.7];

    b.use(DARK);
    wall.block(span, [DOWN, 1.42], 0.52);
    b.use(TRACE);
    ledge(wall, span, [1.42, 1.7], 0.56, 0.2);
    b.use(DARK);

    for (let y = 1.76; y < 2.9; y += 0.42)
      wall.block(span, [y, y + 0.38], 0.36, 0.2);
  }
}

function lower(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  // A narrow round-headed one, a wide one with timber doors, and the arch.
  const slot: Opening = { u: [0.8, 1.9], y: [DOWN, 4.05], rise: 0.55 };
  const doors: Opening = { u: [2.55, 4.85], y: [DOWN, 3.75], rise: 1.15 };
  const arch: Opening = { u: [19.72, 23.18], y: [DOWN, 3.92], rise: 1.72 };

  const shown: Opening[] = [
    { u: [6.65, 8.35], y: [1.95, 4.15] },
    { u: [8.95, 10.75], y: [1.95, 4.15] },
  ];

  const over: Opening[] = [
    { u: [11.75, 14.35], y: [3.0, 4.0] },
    { u: [15.05, 17.65], y: [3.0, 4.0] },
  ];

  const ways: Opening[] = [
    { u: [11.75, 14.35], y: [DOWN, 2.8] },
    { u: [15.05, 17.65], y: [DOWN, 2.8] },
  ];

  b.use(DARK);
  wall.skin(
    [0, length],
    [DOWN, FLOOR],
    0.2,
    [slot, doors, arch, ...shown, ...over, ...ways],
    0.03
  );

  arched(wall, glass, slot, 0.1, DARK, { across: 1, lit: 0.6 });
  b.use(0x565656);
  patch(wall, doors.u, doors.y, 0.06);
  arched(wall, glass, { ...doors, y: [2.5, 3.75] }, 0.09, DARK, { lit: 0.8 });
  b.use(0x6a6a6a);

  for (let i = 0; i < 4; i++) {
    const u = 2.62 + i * 0.56;
    patch(wall, [u, u + 0.48], [0, 1.1], 0.07);
    patch(wall, [u, u + 0.48], [1.18, 2.42], 0.07);
  }

  b.use(TRACE);

  for (const hole of [slot, doors]) wall.band(head(hole), 0.2, 0.3, 0.2);
  bar(wall, [0, 0.78], [2.3, 2.55], 0.36, 0.2);
  bar(wall, [1.95, 2.5], [2.3, 2.55], 0.36, 0.2);
  b.use(0x808080, 0xffffff);
  wall.block(around(3.7, 0.09), [4.0, 4.25], 0.5, 0.34);

  windows(wall, glass, shown, { v: 0.1, paint: TRACE, meet: 0, lit: 0.9 });
  windows(wall, glass, over, {
    v: 0.1,
    paint: TRACE,
    meet: 0,
    grid: [6, 2],
    lit: 1,
  });
  windows(wall, glass, ways, {
    v: 0.08,
    paint: DOOR,
    meet: 0.36,
    across: 4,
    lit: 1,
    glow: 0x78,
  });
  b.use(0x8a8a8a);
  ledge(wall, [6.3, 11.3], [1.6, 1.95], 0.52, 0.2);
  b.use(TRACE);
  bar(wall, [6.4, 11.2], [2.85, 2.9], 0.16, 0.1);

  for (const u of [6.1, 11.35, 14.7, 18.1])
    wall.block(around(u, 0.24), [DOWN, 4.5], 0.34, 0.2, "upright");
  greatArch(wall, glass);
}

/** The small front beside it: three windows, and doors that fold back. */
function nextDoor(b: ModelBuilder, glass: PaneBuilder) {
  const wall = frontage(b, [14.83, -3.32], [0.4205, -0.9072], 6.5);
  const { length } = wall;

  const holes: Opening[] = [
    { u: [1.15, 1.8], y: [6.7, 8.8] },
    { u: [2.25, 4.4], y: [6.7, 8.8] },
    { u: [4.85, 5.5], y: [6.7, 8.8] },
  ];

  b.use(WHITE);
  wall.skin([0, length], [5.7, 10.02], 0.2, holes, 0.03);
  windows(wall, glass, holes, { v: 0.1, paint: SASH, meet: 0.7, lit: 0.5 });
  b.use(TRIM);
  ledge(wall, [0, length], [5.72, 6.1], 0.42);
  ledge(wall, [0, length], [9.78, 10.05], 0.32);

  for (const { u } of holes) wall.block(u, [6.55, 6.7], 0.3, 0.1);

  b.use(DARK);
  patch(wall, [0, length], [4.75, 5.72], 0.24);

  const lit: Span[] = [
    [0.6, 2.5],
    [2.75, 5.9],
  ];

  windows(
    wall,
    glass,
    lit.map((u): Opening => ({ u, y: [3.75, 4.55] })),
    { v: 0.24, paint: DOOR, meet: 0, across: 2, lit: 1 }
  );
  shops(wall, glass, [{ span: [0.55, 5.95], door: [2.4, 4.1], seed: 19 }], {
    foot: () => -0.3,
    top: 2.85,
    v: 0.2,
    tone: DARK,
    riser: 0.3,
    back: -0.15,
  });
  b.use(DARK);
  patch(wall, [0, length], [3.15, 4.8], 0.21);
  b.use(0x9a9a9a);
  wall.block([1.7, 4.9], [2.98, 3.4], 0.34, 0.2);
  b.use(DOOR);

  for (const u of [0.2, length - 0.25])
    wall.block(around(u, 0.2), [DOWN, 4.75], 0.36, 0, "upright");
  ends(wall, [0, length], [DOWN, 10.02], 0.2);
}

export const townsendAndPaul: Civic = {
  id: "townsend-and-paul",
  name: "Townsend and Paul Warehouse",
  osm: 293131745,
  site: [1749215.5, 5427178.7, 2.4],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const start: Place = [4.43, 18.78];
    const wall = frontage(b, start, [0.424, -0.9056], 24.32);
    upper(wall, glass);
    lower(wall, glass);
    b.use(WHITE);
    ends(wall, [0, wall.length], [FLOOR, TOP], 0.22);
    b.use(DARK);
    ends(wall, [0, wall.length], [DOWN, FLOOR], 0.2);
    nextDoor(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
