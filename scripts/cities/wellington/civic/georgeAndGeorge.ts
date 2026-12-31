import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved, pilaster } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import {
  fascia,
  footway,
  fronts,
  PROUD,
  span as deck,
  strut,
} from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, plainWindows, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// The former George and George building on the corner of Cuba Street and Swan
// Lane (Joseph McClatchie Dawson, 1912), with the café Floriditas in it: cream
// plaster with fluted pilasters, windows in threes under flat arches, a
// parapet with rings cut in it, and two flats on the roof since 2019.
//
// The council's block is behind it, with its roofs. Both fronts are off the
// photos of the flats on the New Zealand Institute of Architects' page for
// them (2019), and the café's own photo of its corner. The sizes are from the
// council's aerial photos (2022), and the flag on the side over the roof next
// door is off those and Tom Ackroyd's photo of the street in 2023.
//
// Guessed: how deep the windows are, what's behind the glass, and the shop at
// the back's own front, which cars hide the foot of. Its board is left plain.

const CREAM = 0x9a9a9a;
const EDGE = 0xa8a8a8;
const TAN = 0x7c7c7c;
const SASH = 0xb0b0b0;
const DARK = 0x4a4a4a;
const CLAD = 0x444444;
const TIMBER = 0x606060;

/** The walls: down Swan Lane to the corner, then along Cuba Street. */
const LINE: Place[] = [
  [14.55, -2.65],
  [-9.3, -13.3],
  [-14.6, -1.4],
];

const STRING = 4.35;
const CORNICE = 12.55;
const RAIL = 14.07;

/** The windows of the two storeys: feet and heads. */
const FIRST: Span = [4.98, 7.4];
const SECOND: Span = [9.15, 11.75];

const lane = (u: number) => -1.25 - u * 0.004;
const cuba = (u: number) => -1.4 + u * 0.022;

/** Three windows side by side, the upper ones under one flat arch. */
function threes(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  seed: number
) {
  const { b } = wall;
  const wide = (r - l) / 3;
  const pier = 0.2;
  const arch: Opening = { u: [l, r], y: SECOND, rise: 0.72 };

  const low = [0, 1, 2].map((i): Opening => ({
    u: [l + i * wide + (i ? pier : 0), l + (i + 1) * wide - (i < 2 ? pier : 0)],
    y: FIRST,
    rise: 0.1,
  }));

  const line = head(arch);

  /** How high the arch is there. */
  const over = (u: number) => {
    const i = Math.max(
      1,
      line.findIndex(([x]) => x >= u)
    );

    const [[p, y], [q, z]] = [line[i - 1], line[i]];

    return y + ((z - y) * (u - p)) / Math.max(q - p, 1e-6);
  };

  const draw = () => {
    wall.glaze(glass, arch, {
      v: -0.2,
      across: 1,
      lit: 0.75,
      glow: 0x90,
      seed,
    });

    for (const [i, { u }] of low.entries()) {
      wall.glaze(glass, low[i], {
        v: -0.2,
        across: 1,
        lit: 0.35,
        seed: seed + i + 1,
      });
      b.use(SASH);

      for (const [foot, top, meet] of [
        [FIRST[0], FIRST[1], 6.3],
        [SECOND[0], 0, 10.45],
      ]) {
        const high = (x: number) => top || over(x);
        patch(wall, u, [foot, foot + 0.1], -0.17);
        patch(wall, u, around(meet, 0.04), -0.165);

        for (const x of [u[0] + 0.03, u[1] - 0.03])
          patch(wall, around(x, 0.03), [foot, high(x)], -0.17);

        for (const k of [1, 2]) {
          const x = u[0] + ((u[1] - u[0]) * k) / 3;
          patch(wall, around(x, 0.016), [meet, high(x)], -0.17);
        }

        const across = meet + (top ? 0.52 : 0.6);
        patch(wall, u, around(across, 0.016), -0.17);
      }

      b.use(EDGE);
      wall.block(
        [u[0] - 0.05, u[1] + 0.05],
        [FIRST[0] - 0.12, FIRST[0]],
        0.07,
        -0.2
      );
    }

    // The piers between them, up to the arch.
    b.use(CREAM);

    for (const i of [1, 2]) {
      const u = around(l + i * wide, pier);
      const mid = (u[0] + u[1]) / 2;
      wall.block(u, [FIRST[0] - 0.2, SECOND[0]], 0.05, 0, "upright");
      wall.block(u, [SECOND[0], over(mid) + 0.04], 0.05, -0.2, "upright");
    }

    b.use(EDGE);
    wall.block([l, r], [SECOND[0] - 0.12, SECOND[0]], 0.07, -0.2);
    wall.band(line, 0.14, 0.07, 0, false);
  };

  return { holes: [arch, ...low], draw };
}

/** Rings and half rings cut in the parapet, three to a bay. */
function rings(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const every = (r - l) / 3;

  for (let i = 0; i < 3; i++) {
    const u = l + every * (i + 0.5);
    const y = 13.62;
    b.use(0x6c6c6c);
    patch(wall, around(u, every * 0.4), [y - 0.24, y + 0.24], 0.012);
    b.use(CREAM);
    wall.disc(u, y, 0.23, 0.02, { sides: 8 });

    for (const side of [-1, 1])
      sheet(
        wall,
        [
          [u + side * 0.16, y - 0.1],
          [u + side * 0.52, y - 0.24],
          [u + side * 0.36, y],
          [u + side * 0.52, y + 0.24],
          [u + side * 0.16, y + 0.1],
        ],
        0.016
      );
    b.use(0x626262);
    wall.disc(u, y, 0.12, 0.026, { sides: 8 });
  }
}

/** The parapet's pillars, with a sunk panel each. */
function pillar(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  b.use(CREAM);
  wall.block([l, r], [CORNICE + 0.55, 14.46], 0.1, -0.62);
  b.use(EDGE);
  wall.block([l - 0.04, r + 0.04], [14.42, 14.52], 0.15, -0.67);
}

function fluted(wall: Elevation, [l, r]: Span) {
  pilaster(wall, (l + r) / 2, (r - l) / 2, [STRING, CORNICE + 0.05], 0.09, {
    tone: CREAM,
    grooves: 5,
  });
}

/** Teeth under the cornice, as strips. */
function teeth(wall: Elevation, along: Span) {
  wall.b.use(0x666666);
  wall.row(along, [CORNICE - 0.12, CORNICE], 0.012, 0.26, 0.11);
}

function cubaFront(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const pillars: Span[] = [
    [0, 1.02],
    [6, 7.02],
    [length - 1.05, length],
  ];

  const bays: Span[] = [
    [1.42, 5.62],
    [7.42, length - 1.45],
  ];

  const groups = bays.map((bay, i) => threes(wall, glass, bay, 12 + i * 10));

  b.use(CREAM);
  wall.skin(
    [0, length],
    [STRING, RAIL - 0.02],
    0,
    groups.flatMap(({ holes }) => holes),
    -0.24
  );

  for (const { draw } of groups) draw();

  for (const at of pillars) {
    fluted(wall, at);
    pillar(wall, at);
  }

  for (const [i, u] of bays.entries()) {
    teeth(wall, [pillars[i][1] + 0.08, pillars[i + 1][0] - 0.08]);
    rings(wall, [u[0] - 0.2, u[1] + 0.2]);
  }

  b.use(CREAM);
  wall.block([0, length], [13.1, RAIL], 0, -0.55);

  shopRow(
    wall,
    glass,
    [
      { u: [0.75, 6.55], across: 3, show: "tables" },
      { u: [7.5, 9.35], door: true, across: 2 },
      { u: [9.6, 12.5], across: 4, show: "tables" },
    ],
    { foot: cuba, top: 1.85, up: STRING, tone: TAN, riser: 0.32, seed: 3 }
  );
  topLights(
    wall,
    glass,
    [
      [0.7, 2.45],
      [2.8, 4.6],
      [4.95, 6.6],
      [7.2, 8.85],
      [9.2, 10.7],
      [11.05, 12.5],
    ],
    5
  );
  frosted(wall, [0.8, 6.5], cuba(0) + 0.32, 3);
  frosted(wall, [9.65, 12.45], cuba(12) + 0.32, 2);
}

/** Small panes over the canopy, amber from inside at night. */
function topLights(
  wall: Elevation,
  glass: PaneBuilder,
  spans: Span[],
  across: number
) {
  const { b } = wall;

  for (const [i, u] of spans.entries()) {
    const y: Span = [2.62, 3.34];
    wall.glaze(
      glass,
      { u, y },
      { v: 0.09, across: 1, lit: 1, glow: 0x88, seed: i }
    );
    b.use(DARK);

    for (let k = 0; k <= across; k++)
      patch(
        wall,
        around(u[0] + ((u[1] - u[0]) * k) / across, k % across ? 0.018 : 0.04),
        y,
        0.11
      );

    for (const [at, half] of [
      [y[0], 0.04],
      [(y[0] + y[1]) / 2, 0.018],
      [y[1], 0.04],
    ])
      patch(wall, u, around(at, half), 0.11);
  }
}

/** The pattern frosted on the lower half of the café's glass. */
function frosted(wall: Elevation, [l, r]: Span, foot: number, parts: number) {
  const { b } = wall;
  const wide = (r - l) / parts;
  b.use(0x808080, 0x3c3c3c);

  for (let i = 0; i < parts; i++) {
    const [p, q] = [l + wide * i + 0.05, l + wide * (i + 1) - 0.05];
    const top = foot + 1.02;

    sheet(
      wall,
      [
        [p, foot],
        [q, foot],
        [q, top],
        [(p + q) / 2, top + 0.16],
        [p, top],
      ],
      -0.112
    );

    for (const k of [-0.3, 0, 0.3])
      wall.disc(
        (p + q) / 2 + k * wide,
        top + (k ? 0.1 : 0.26),
        k ? 0.1 : 0.16,
        -0.11,
        { sides: 6 }
      );
    b.use(0x808080, 0x3c3c3c);
  }
}

/** An iron balcony before a glass door on Swan Lane. */
function balcony(wall: Elevation, [l, r]: Span, floor: number) {
  const { b } = wall;
  b.use(EDGE);
  wall.block([l, r], [floor - 0.24, floor], 0.72);
  b.use(DARK);
  wall.row([l, r], [floor, floor + 1.02], 0.68, 0.16, 0.03);
  wall.block([l, r], [floor + 1, floor + 1.06], 0.71, 0.65);

  for (const u of [l, r - 0.04])
    wall.block([u, u + 0.04], [floor + 1, floor + 1.06], 0.71, 0);
}

function laneFront(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const end = length;

  const pillars: Span[] = [
    [19.72, 20.72],
    [end - 1.12, end],
  ];

  const bays: Span[] = [
    [15.8, 19.4],
    [21.1, end - 1.5],
  ];

  const groups = bays.map((bay, i) => threes(wall, glass, bay, 41 + i * 9));

  const wide: Span[] = [
    [3.2, 4.25],
    [5.4, 6.45],
    [7.55, 8.6],
  ];

  const slim: Span[] = [
    [11.25, 12.2],
    [13.25, 14.2],
  ];

  const doors: Span = [1.3, 2.3];

  const plain = [FIRST, SECOND].flatMap(([low, high]): Opening[] => [
    { u: doors, y: [low - 0.4, high - 0.1] },
    ...[...wide, ...slim].map((u): Opening => ({ u, y: [low, high - 0.1] })),
  ]);

  b.use(CREAM);
  wall.skin(
    [0, end],
    [STRING, RAIL - 0.02],
    0,
    [...plain, ...groups.flatMap(({ holes }) => holes)],
    -0.24
  );

  for (const { draw } of groups) draw();

  for (const [i, hole] of plain.entries()) {
    const door = i % 6 === 0;
    const small = i % 6 > 3;
    wall.glaze(glass, hole, { v: -0.2, across: 1, lit: 0.4, seed: i * 13 + 5 });
    b.use(SASH);
    const meet = hole.y[0] + (hole.y[1] - hole.y[0]) * (small ? 0.55 : 0.74);
    patch(wall, hole.u, [hole.y[0], hole.y[0] + 0.1], -0.17);
    patch(wall, hole.u, around(meet, 0.04), -0.165);

    for (const u of [hole.u[0] + 0.035, hole.u[1] - 0.035])
      patch(wall, around(u, 0.035), hole.y, -0.17);

    if (door) patch(wall, around(1.8, 0.05), [hole.y[0], meet], -0.17);

    if (small)
      for (const k of [1, 2])
        patch(
          wall,
          around(hole.u[0] + ((hole.u[1] - hole.u[0]) * k) / 3, 0.016),
          [meet, hole.y[1]],
          -0.17
        );

    if (door) continue;
    b.use(EDGE);
    wall.block(
      [hole.u[0] - 0.12, hole.u[1] + 0.12],
      [hole.y[0] - 0.14, hole.y[0]],
      0.1,
      -0.2
    );
  }

  for (const floor of [FIRST[0] - 0.4, SECOND[0] - 0.4])
    balcony(wall, [0.95, 2.65], floor);

  for (const at of pillars) {
    fluted(wall, at);
    pillar(wall, at);
  }

  teeth(wall, [15.3, 19.64]);
  teeth(wall, [20.8, end - 1.2]);

  for (const u of [
    [15.5, 19.6],
    [20.9, end - 1.25],
  ] satisfies Span[])
    rings(wall, u);

  b.use(CREAM);
  wall.block([0, end], [13.1, RAIL], 0, -0.55);

  // Where the front half steps out a little, and two rainwater pipes.
  wall.block([15.12, 15.32], [STRING, CORNICE], 0.05, 0, "upright");
  b.use(EDGE);

  for (const u of [0.4, 9.35]) {
    wall.block(around(u, 0.05), [STRING, 12], 0.1, 0, "upright");
    wall.block(around(u, 0.16), [11.95, 12.5], 0.2);
  }

  shopRow(
    wall,
    glass,
    [
      { u: [0.55, 4.55], across: 4, over: 4 },
      { u: [5.05, 9.05], across: 4, over: 4 },
    ],
    {
      foot: lane,
      top: 3.25,
      up: STRING,
      line: 1.3,
      tone: TAN,
      frame: 0x707070,
      seed: 21,
      along: [0, 9.4],
    }
  );
  shopRow(
    wall,
    glass,
    [
      { u: [11.1, 12.15], dark: true },
      { u: [13.2, 14.2], dark: true },
      { u: [15.3, 19.7], across: 2, show: "tables" },
      { u: [20.8, 25.45], across: 2, show: "tables" },
    ],
    {
      foot: lane,
      top: 1.85,
      up: STRING,
      tone: TAN,
      riser: 0.32,
      seed: 25,
      along: [9.4, end],
    }
  );
  topLights(
    wall,
    glass,
    [
      [15.35, 17.3],
      [17.7, 19.65],
      [20.7, 22.9],
      [23.3, 25.5],
    ],
    6
  );
  frosted(wall, [20.85, 25.4], lane(23) + 0.32, 2);

  // The two doors, their lights and the hood over them on its brackets.
  for (const [u, tone] of [
    [[11.1, 12.15], 0x505050],
    [[13.2, 14.2], 0x767676],
  ] as const) {
    b.use(tone);
    wall.block(u, [lane(12), 0.95], -0.14, -0.23);
    b.use(0x5c5c5c, 0x505050);
    patch(wall, u, [1.02, 1.8], -0.2);
  }

  b.use(EDGE);
  wall.moulding(
    [10.35, 14.65],
    [
      [0, 2.02],
      [0.95, 2.12],
      [0.95, 2.26],
      [0.3, 2.42],
      [0, 2.72],
    ]
  );
  b.use(TAN);

  for (const u of [10.75, 12.55, 12.95, 14.4])
    wall.moulding(around(u, 0.07), [
      [0, 0.75],
      [0.2, 1.05],
      [0.3, 1.6],
      [0.7, 2.06],
      [0, 2.06],
    ]);

  // The other shop's flat steel canopy.
  b.use(0x8a8a8a);
  wall.block([0.05, 9.4], [3.42, 3.86], 1.15);
}

/** The café's canopy, cut off at the corner, on rods from the wall. */
function canopy(b: ModelBuilder, [side, front]: Elevation[]) {
  const from = side.place(14.55, 0);
  const corner = side.place(side.length, 0);
  const far = front.place(front.length, 0);

  const edge: Place[] = [
    side.place(14.55, 1.45),
    side.place(side.length - 0.35, 1.45),
    front.place(0.35, 2.65),
    front.place(front.length, 2.65),
  ];

  const inner = [from, corner, far];
  const [low, high]: Span = [2.02, 2.38];
  b.use(0x888888);
  deck(b, inner, edge, [high - 0.02, high - 0.06]);
  b.use(0x747474);
  deck(b, inner, edge, [low + 0.06, low + 0.06], false);
  b.use(EDGE);
  fascia(b, inner, edge, [low, high]);

  lamps(front, [0.8, front.length - 0.3], low + 0.05, 2.4, 1.75);
  lamps(side, [14.9, side.length - 0.5], low + 0.05, 1.2, 1.75);
  b.use(0x8c8c8c);

  for (const [wall, out, along] of [
    [side, 1.35, [15.1, 17.5, 20.2, 23.1, 25.7]],
    [front, 2.5, [0.55, 2.65, 4.8, 6.9, 9, 11.1]],
  ] as const)
    for (const u of along)
      strut(wall, [u, 3.62, 0.02], [u + 0.5, high, out], 0.03);
}

/** The flats' walls, dark over long windows, and their slatted eaves. */
function flats(b: ModelBuilder, glass: PaneBuilder) {
  const walls = fronts(
    b,
    [
      [2.95, -5.15],
      [-8, -10.1],
      [-10.75, -4.15],
    ],
    0.06
  );

  const back = fronts(
    b,
    [
      [14.35, -2.45],
      [9.25, 8.85],
    ],
    0
  )[0];

  const rear = new Elevation(b, [13.5, 0.15], [4.75, -3.75]);

  for (const [i, wall] of [...walls, rear].entries()) {
    const all: Span = [0, wall.length];
    const y: Span = [14, 15.2];
    wall.glaze(
      glass,
      { u: all, y },
      {
        v: i === 2 ? 0.09 : 0.03,
        across: Math.round(wall.length / 1.7),
        lit: 1,
        glow: 0x78,
        seed: i,
      }
    );
    b.use(CLAD);
    patch(wall, [0, 0.35], y, 0.05);
    patch(wall, [wall.length - 0.35, wall.length], y, 0.05);
    patch(wall, [wall.length * 0.42, wall.length * 0.58], y, 0.055);
    patch(wall, all, [15.2, 16.43], 0.03);
    b.use(0x545454);
    wall.row(all, [15.5, 16.42], 0.045, 0.62, 0.05);

    // The eaves, slatted under.
    const out: Span = [i === 1 ? -1 : 0, wall.length + (i === 0 ? 1 : 0)];
    b.use(CLAD);
    wall.block(out, [15.32, 15.5], 1.05);
    b.use(TIMBER, 0x101010);
    wall.face(
      [
        [out[0], 15.31, 0.03],
        [out[1], 15.31, 0.03],
        [out[1], 15.31, 0.98],
        [out[0], 15.31, 0.98],
      ],
      [0, -1, 0]
    );
  }

  // The lift's tower, in grey panels, and the bay window beside it.
  const tower = new Elevation(b, [6.75, -6.24], [3.72, -7.6]);
  b.use(0x747474);
  tower.block([0, tower.length], [13.3, 16.06], PROUD + 0.03);
  b.use(0x5e5e5e);

  for (const y of [14.05, 14.7, 15.35])
    patch(tower, [0, tower.length], around(y, 0.015), PROUD + 0.036);

  const bay: Span = [tower.length + 0.02, tower.length + 3.4];
  b.use(CLAD);
  tower.block(bay, [14, 15.6], -0.35, -3);
  tower.block([bay[0] - 0.4, bay[1] + 0.35], [15.6, 15.82], 0.34, -3.2);
  tower.glaze(
    glass,
    { u: [bay[0] + 1, bay[1] - 0.12], y: [14.1, 15.5] },
    { v: -0.27, across: 1, lit: 1, glow: 0x88, seed: 5 }
  );

  b.use(CREAM);
  back.block([0, back.length], [13.95, 14.05], 0.02, -0.3);
}

/** The flag hung on the side over the roof next door, in greys. */
function flag(wall: Elevation) {
  const { b } = wall;
  const [l, r]: Span = [0.12, 2.5];
  const [low, high]: Span = [9.35, 13.3];
  const wide = (r - l) / 5;
  b.use(0x9c9c9c);
  wall.block([l - 0.06, r + 0.06], [low - 0.06, high + 0.06], 0.07);

  for (let i = 0; i < 5; i++) {
    b.use(i % 2 ? 0xa8a8a8 : 0x484848);
    patch(wall, [l + i * wide, l + (i + 1) * wide], [low, high], 0.08);
  }

  b.use(0x5c5c5c);
  sheet(
    wall,
    [
      [l, high],
      [(l + r) / 2, high - 2.35],
      [r, high],
    ],
    0.092
  );
  b.use(0xb4b4b4);

  // A star: five points round a middle.
  const [u, y] = [(l + r) / 2, high - 0.74];

  const at = (turn: number, reach: number): Span => {
    const angle = (turn / 10) * Math.PI * 2 + 0.2;

    return [u + Math.sin(angle) * reach, y + Math.cos(angle) * reach];
  };

  for (let i = 0; i < 10; i += 2)
    sheet(wall, [[u, y], at(i - 1, 0.17), at(i, 0.44), at(i + 1, 0.17)], 0.1);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const walls = fronts(b, LINE);
  const [side, front] = walls;

  laneFront(side, glass);
  cubaFront(front, glass);
  returns(side, CREAM, [-2, RAIL], [0, side.length]);
  returns(front, CREAM, [-2, RAIL], [0, front.length]);

  const face = moved(LINE, PROUD);
  b.use(EDGE);
  course(b, face, [
    [0, CORNICE],
    [0.1, CORNICE + 0.04],
    [0.12, CORNICE + 0.2],
    [0.36, CORNICE + 0.36],
    [0.36, CORNICE + 0.5],
    [0, CORNICE + 0.6],
  ]);
  course(b, face, [
    [0, STRING - 0.45],
    [0.1, STRING - 0.4],
    [0.12, STRING - 0.26],
    [0.26, STRING - 0.14],
    [0.26, STRING],
    [0, STRING + 0.08],
  ]);

  canopy(b, walls);
  flats(b, glass);

  const party = new Elevation(b, [-14.6, -1.4], [9.4, 9.3]);
  flag(party);
  plainWindows(
    party,
    glass,
    [
      [20.1, 21.05],
      [22, 22.95],
      [23.7, 24.6],
    ].flatMap(([l, r]): Opening[] => [
      { u: [l, r], y: [9.2, 11.35] },
      { u: [l, r], y: [5.4, 7.6] },
    ]),
    { paint: SASH, sill: EDGE }
  );

  return { solid: b.build(), glass: glass.build() };
}

export const georgeAndGeorge: Civic = {
  id: "george-and-george",
  name: "George and George Building",
  osm: 261173690,
  site: [1748670.3, 5427090.1, 12.1],
  // The canopies as the council's survey has them.
  gone: [{ outline: footway(LINE, 3), high: 4.4 }],
  create,
};
