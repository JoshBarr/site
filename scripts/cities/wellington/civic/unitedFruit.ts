import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { pilaster, sashes, scroll, shops, verandah } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 360 Lambton Quay, the Equitable Building and Investment Company's of about
// 1887 and later the United Fruit Company's: four windows wide, their round
// heads full of shells on the first floor, under a cornice with a curved
// gable. It was put back along with Stewart Dawson's, next door, by 2022.
//
// The council's 2022 model has the block behind, from when the front was
// wrapped in scaffolding. The front was measured off Michal Klajban's photo of
// it square on (2014, when it was red), against the council's aerial photos,
// and its cream paint, its verandah and its lettering are from Architecture+'s
// photo (after 2022). The first word of its name is too faint to read there,
// and is taken from who built it. How far things stand out is by eye, and
// what's in the shop's windows is made up.

const WALL = 0xa2a2a2;
const TRIM = 0xb0b0b0;
const SHADE = 0x7e7e7e;
const SASH = 0x424242;
const RED = 0x525252;

/** Along the front, from the end that's next to Stewart Dawson's. */
const END = 8.86;
const MIDDLE = 4.42;
const PIERS = [MIDDLE - 4.2, MIDDLE - 1.82, MIDDLE + 1.82, MIDDLE + 4.2];
const WINDOWS = [MIDDLE - 2.93, MIDDLE - 0.68, MIDDLE + 0.68, MIDDLE + 2.93];

/** Up the wall. */
const SILL = 6;
const GLASS = 8.02;
const SPRING = 8.42;
const UPPER: Span = [10.57, 12.45];
const CORNICE: Span = [13.72, 14.4];
const BLOCKING = 14.95;

/** How far back the block's own wall is, over its first floor. */
const BACK = -1.7;

/** The gable's curve, and how far it stands out along with the cornice. */
const GABLE: Opening = {
  u: around(MIDDLE, 2.28),
  y: [CORNICE[1], 15.36],
  rise: 0.96,
};

function lower(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;
  const hole: Opening = { u: around(u, 0.46), y: [SILL, GLASS] };

  sashes(wall, glass, hole, { paint: SASH, lit: 0.5 });

  // The panel over the glass, and the shell in the arch: ribs lit and shaded.
  const arch: Opening = {
    u: around(u, 0.52),
    y: [SILL, SPRING + 0.52],
    rise: 0.52,
  };

  const line = head(arch);

  b.use(TRIM);
  bar(wall, around(u, 0.52), [GLASS, SPRING], 0.02, -0.12);
  bar(wall, around(u, 0.54), [SPRING - 0.1, SPRING], 0.08, 0);

  for (let i = 1; i < line.length; i++) {
    b.use(i % 2 ? TRIM : SHADE);
    sheet(wall, [[u, SPRING], line[i - 1], line[i]], i % 2 ? 0.03 : 0.015);
  }

  b.use(TRIM);
  wall.band(line, 0.3, 0.09);
  wall.band(line, 0.14, 0.15, 0.08);
  scroll(wall, u, [SPRING + 0.46, 9.4], 0.15, 0.3);
}

function upper(wall: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = wall;
  const u = (hole.u[0] + hole.u[1]) / 2;

  sashes(wall, glass, hole, {
    paint: SASH,
    lit: 0.5,
    meet: 0.46,
  });
  b.use(TRIM);
  wall.band(head(hole), 0.36, 0.05);
  wall.band(head(hole), 0.16, 0.1, 0.04);
  wall.shape(
    [
      [u - 0.1, UPPER[1] - 0.05],
      [u + 0.1, UPPER[1] - 0.05],
      [u + 0.19, 13.12],
      [u - 0.19, 13.12],
    ],
    0.2
  );
}

/** What the arches stand on: little pilasters, one of them between the pair. */
function jambs(wall: Elevation) {
  const { b } = wall;

  for (const [u, half] of [
    [WINDOWS[0] - 0.68, 0.16],
    [WINDOWS[0] + 0.68, 0.16],
    [WINDOWS[1] - 0.68, 0.16],
    [MIDDLE, 0.17],
    [WINDOWS[2] + 0.68, 0.16],
    [WINDOWS[3] - 0.68, 0.16],
    [WINDOWS[3] + 0.68, 0.16],
  ]) {
    pilaster(wall, u, half, [SILL, SPRING - 0.1], 0.1, {
      tone: TRIM,
      order: "leaves",
    });
    b.use(TRIM);
    wall.block(around(u, half + 0.03), [SPRING - 0.1, SPRING], 0.15);

    // The upper floor's are plain.
    wall.block(around(u, half), [UPPER[0], 11.85], 0.07, 0, "upright");
    wall.block(around(u, half + 0.03), [11.85, 11.97], 0.12);
    wall.block(around(u, half + 0.03), [UPPER[0], 10.72], 0.12);
  }
}

/** Pilasters between the bays, which break forward the courses over them. */
function piers(wall: Elevation) {
  const { b } = wall;

  for (const u of PIERS) {
    pilaster(wall, u, 0.2, [SILL, 9.44], 0.17, {
      tone: TRIM,
      grooves: 4,
      order: "leaves",
    });
    b.use(TRIM);
    wall.block(around(u, 0.24), [5.3, SILL - 0.05], 0.2);
    wall.block(around(u, 0.24), [UPPER[0], 11], 0.2);
    wall.block(around(u, 0.19), [11, 13.1], 0.15, 0, "upright");
    wall.block(around(u, 0.25), [13.1, 13.26], 0.22);
    b.use(SHADE);
    patch(wall, around(u, 0.11), [11.2, 12.95], 0.156);
  }
}

function courses(wall: Elevation) {
  const { b } = wall;
  b.use(TRIM);

  for (const outline of [
    [
      [0, 4.95],
      [0.1, 5],
      [0.26, 5.12],
      [0.26, 5.24],
      [0, 5.28],
    ],
    [
      [0, SILL - 0.16],
      [0.16, SILL - 0.12],
      [0.16, SILL - 0.02],
      [0, SILL],
    ],
    [
      [0, 9.42],
      [0.2, 9.46],
      [0.2, 9.62],
      [0, 9.66],
    ],
    [
      [0, 10.1],
      [0.18, 10.14],
      [0.18, 10.26],
      [0.4, 10.36],
      [0.46, 10.54],
      [0.4, 10.58],
      [0, 10.6],
    ],
    [
      [0, 13.24],
      [0.24, 13.28],
      [0.24, 13.42],
      [0.1, 13.46],
      [0.1, 13.78],
      [0.24, 13.8],
      [0.24, 13.96],
      [0.62, 14.02],
      [0.72, 14.3],
      [0.72, CORNICE[1]],
      [0, 14.44],
    ],
  ] satisfies Span[][])
    wall.moulding([0.02, END], outline);

  // The middle breaks forward from the rest, over its own two pilasters.
  const centre: Span = [MIDDLE - 2.08, MIDDLE + 2.08];

  for (const [low, high, v] of [
    [9.66, 10.1, 0.12],
    [10.36, 10.56, 0.56],
    [13.46, 13.78, 0.2],
    [14.06, 14.42, 0.82],
  ])
    wall.block(centre, [low, high], v);

  // Dentils under both cornices, and the blocks under the upper one.
  for (const [span, v] of [
    [[0.05, centre[0]], 0.25],
    [centre, 0.3],
    [[centre[1], END - 0.05], 0.25],
  ] satisfies [Span, number][]) {
    wall.row(span, [10.14, 10.27], v, 0.27, 0.14, 0.15);
    wall.row(span, [13.64, 13.78], v, 0.27, 0.14, 0.09);
    wall.row(span, [13.84, 14.04], v + 0.32, 0.4, 0.16, 0.2);
  }

  // The panels under the windows, and the brackets behind the verandah.
  for (const u of WINDOWS) {
    b.use(SHADE);
    patch(wall, around(u, 0.46), [5.42, 5.74], 0.012);
    b.use(TRIM);

    for (const side of [-0.46, 0.46])
      wall.block(around(u + side, 0.1), [4.62, 4.98], 0.14, 0, "hung");
  }
}

/** The curved gable on the cornice, and the shell and scrolls on its top. */
function gable(wall: Elevation) {
  const { b } = wall;
  const line = head(GABLE);

  b.use(WALL);
  wall.shape([...line].reverse(), 0.12, -0.5);
  b.use(TRIM);
  wall.band(line, 0.1, 0.42, -0.5);
  wall.band(
    head({
      u: [GABLE.u[0] - 0.06, GABLE.u[1] + 0.06],
      y: [CORNICE[1], GABLE.y[1] + 0.1],
      rise: 1.06,
    }),
    0.17,
    0.8,
    -0.5
  );

  // Blocks under its curve, square to it.
  for (let i = -5; i <= 5; i++) {
    const [[u, y]] = [curveAt(i / 5.8)];

    wall.block(around(u, 0.08), [y - 0.2, y + 0.02], 0.66, 0.12, "hung");
  }

  b.use(0x6a6a6a);
  wall.letters("ESTABLISHED 1877", [MIDDLE, 14.56, 0.12], 0.17, {
    depth: 0.02,
    weight: 0.16,
    flat: true,
  });

  // A leaf between two scrolls.
  const top = GABLE.y[1] + 0.24;

  b.use(TRIM);
  wall.shape(
    [
      [MIDDLE - 0.22, top - 0.05],
      [MIDDLE + 0.22, top - 0.05],
      [MIDDLE + 0.27, top + 0.24],
      [MIDDLE + 0.17, top + 0.48],
      [MIDDLE, top + 0.64],
      [MIDDLE - 0.17, top + 0.48],
      [MIDDLE - 0.27, top + 0.24],
    ],
    0.6,
    0.36
  );
  b.use(SHADE);

  for (const turn of [-0.95, -0.48, 0, 0.48, 0.95]) {
    const [x, y] = [Math.sin(turn), Math.cos(turn)];

    sheet(
      wall,
      [
        [MIDDLE + x * 0.08, top + 0.06 + y * 0.08],
        [MIDDLE + x * 0.3 + y * 0.028, top + 0.1 + y * 0.38 - x * 0.028],
        [MIDDLE + x * 0.3 - y * 0.028, top + 0.1 + y * 0.38 + x * 0.028],
      ],
      0.606
    );
  }

  b.use(TRIM);

  for (const side of [-1, 1]) {
    wall.shape(
      (
        [
          [0.2, 0.02],
          [0.95, -0.12],
          [0.72, 0.14],
          [0.42, 0.24],
          [0.2, 0.16],
        ] satisfies Span[]
      ).map(([u, y]) => [MIDDLE + side * u, top + y]),
      0.56,
      0.36
    );
    wall.disc(MIDDLE + side * 0.46, top + 0.1, 0.13, 0.62, {
      sides: 8,
      back: 0.36,
    });
  }
}

/** On the gable's curve, `t` of the way from its middle to an end. */
function curveAt(t: number): Span {
  const half = (GABLE.u[1] - GABLE.u[0]) / 2;
  const rise = GABLE.rise ?? 0;
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const u = t * half;

  return [MIDDLE + u, GABLE.y[1] - radius + Math.sqrt(radius ** 2 - u ** 2)];
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  shops(
    wall,
    glass,
    [
      { span: [0.75, 1.65], door: [0.75, 1.65], seed: 5 },
      { span: [2, 3.3], seed: 9 },
      { span: [3.5, 8.05], door: [4.9, 6.2], seed: 14 },
    ],
    { foot: () => -0.3, top: 2.7, v: 0, tone: RED, frame: 0x444444 }
  );

  // Stone piers with a cap at both ends.
  for (const u of [0.36, 8.46]) {
    b.use(WALL);
    wall.block(around(u, 0.34), [-0.8, 0.25], 0.26);
    wall.block(around(u, 0.28), [0.25, 2.9], 0.2, 0, "upright");
    b.use(TRIM);
    wall.block(around(u, 0.36), [2.7, 2.95], 0.28);
    b.use(SHADE);
    patch(wall, around(u, 0.16), [0.5, 2.5], 0.206);
  }

  verandah(wall, [0.02, END + 0.05], {
    out: 2.6,
    edge: [3.25, 3.95],
    soffit: 3.34,
    board: RED,
    top: 0x5c5c5c,
    under: 0x6e6e6e,
    rods: [0.3, 2.35, MIDDLE, 6.5, 8.55].map((u) => [u, 5.55] as const),
    lamps: [1.6, 4.42, 7.2],
  });
  b.use(0x666666);

  for (const y of [3.25, 3.88])
    bar(wall, [0.02, END + 0.05], [y, y + 0.07], 2.7, 2.6);

  for (const u of [0.07, 3.05, 5.95, END])
    wall.block(around(u, 0.06), [3.2, 4.02], 2.74, 2.6);
}

export const unitedFruit: Civic = {
  id: "united-fruit",
  name: "United Fruit Company Building",
  osm: 1082235411,
  site: [1748716.8, 5427941.4, 2.8],
  // The scaffolding's skirts, and the block's wall under the first floor,
  // which shares their corners: it's put back below.
  gone: [
    {
      outline: [
        [8.45, 1.15],
        [5, -7.6],
        [5, -7.9],
        [9, -9],
        [13, 1],
        [9.4, 1.6],
      ],
      high: 6.9,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = new Elevation(b, [9.1, 1], [5.8, -7.7]);

    const above = WINDOWS.map((u): Opening => ({
      u: around(u, 0.49),
      y: UPPER,
      rise: 0.49,
    }));

    b.use(WALL);
    wall.skin(
      [0, END],
      [3, CORNICE[0]],
      0,
      [
        ...WINDOWS.map((u): Opening => ({
          u: around(u, 0.46),
          y: [SILL, GLASS],
        })),
        ...above,
      ],
      -0.2
    );

    for (const u of WINDOWS) lower(wall, glass, u);

    for (const hole of above) upper(wall, glass, hole);

    jambs(wall);
    piers(wall);
    courses(wall);

    // The parapet, its middle a little higher, and what's behind it.
    b.use(WALL);
    ends(wall, [0, END], [3, CORNICE[0]], 0, BACK);
    wall.block([0.02, END], [CORNICE[0], BLOCKING - 0.1], 0.1, BACK);
    wall.block([MIDDLE - 2.9, MIDDLE + 2.9], [14.4, 15.05], 0.16, -0.5);
    b.use(TRIM);
    wall.block([0, END + 0.02], [BLOCKING - 0.1, BLOCKING], 0.18, BACK);
    b.use(SHADE);
    wall.face(
      [
        [0, 6, BACK],
        [END, 6, BACK],
        [END, BLOCKING, BACK],
        [0, BLOCKING, BACK],
      ],
      [0, 0, -1]
    );
    gable(wall);

    street(wall, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
