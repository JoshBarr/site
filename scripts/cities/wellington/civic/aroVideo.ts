import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { framed, strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { CLEAR, pane, pendant, room } from "./havanaBar";
import { PaneBuilder } from "./shapes";
import {
  hanging,
  hipped,
  iron,
  painted,
  papers,
  prop,
  rod,
  sash,
  scallops,
  shopWalls,
  tiled,
} from "./shopParts";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Aro Video, at 97 Aro Street: boards that go up past the roof to a round
// top, a verandah of curved iron, and the name painted on green glass.
//
// The front's off a square-on photo of 2018 on flickr and RNZ's of 2022, and
// its sides off one from the corner on flickr and one of 1991 in the city
// library's collection. The roofs are off the council's survey, which has only
// a plain gable for the front.
//
// Guessed: the shelves inside, and the back.

const BOARDS = 0x92;
const TRIM = 0xbcbcbc;
const WHITE = 0xd6d6d6;
const DARK = 0x3e3e3e;
const POST = 0x7c7c7c;

const YAW = 276.2;
const FRONT = 5.55;
const [LEFT, RIGHT] = [-2.5, 4];
const MIDDLE = 0.75;
const BACK = -8;

/** The front's outline, from its left corner to where its round top starts. */
const SHOULDER = 1.86;
const NECK = 1.02;
const ROUND = 8.3;

const outline = (): Span[] => {
  const arch = Array.from({ length: 13 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / 12);

    return [MIDDLE + Math.cos(angle) * NECK, ROUND + Math.sin(angle) * NECK];
  });

  return [
    [LEFT, 6.72],
    [MIDDLE - SHOULDER, 7.5],
    [MIDDLE - SHOULDER, 8.12],
    [MIDDLE - NECK, 8.12],
    ...arch,
    [MIDDLE + NECK, 8.12],
    [MIDDLE + SHOULDER, 8.12],
    [MIDDLE + SHOULDER, 7.5],
    [RIGHT, 6.72],
  ];
};

/** How wide the front is at a height. */
const edges = (y: number): Span => {
  const half =
    y <= 6.72
      ? (RIGHT - LEFT) / 2
      : y < 7.5
        ? (RIGHT - LEFT) / 2 +
          ((SHOULDER - (RIGHT - LEFT) / 2) * (y - 6.72)) / 0.78
        : y < 8.12
          ? SHOULDER
          : y < ROUND
            ? NECK
            : Math.sqrt(Math.max(NECK ** 2 - (y - ROUND) ** 2, 0.0001));

  return [MIDDLE - half, MIDDLE + half];
};

const CURVE: Span[] = [
  [0, 3.78],
  [0.9, 3.55],
  [1.7, 3.26],
  [2.25, 2.98],
  [2.56, 2.7],
  [2.68, 2.42],
];

const ROOF = { paint: 0xb0b0b0, line: 0x9e9e9e, edge: 0xc6c6c6 };

function falseFront(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  for (const [low, high] of [
    [3.3, 6.72],
    [6.72, 7.5],
    [7.5, 8.12],
    [8.12, 9.3],
  ] satisfies Span[])
    painted(e, [low, high], edges, BOARDS, { seed: 3 + low * 10, every: 0.2 });

  // Its back shows over the roof.
  const levels = [
    6.4, 6.72, 7.5, 7.501, 8.12, 8.121, 8.3, 8.6, 8.9, 9.1, 9.25, 9.31,
  ];

  b.use(0x808080);

  for (let i = 1; i < levels.length; i++) {
    const [y, z] = [levels[i - 1], levels[i]];
    const [[p, q], [s, t]] = [edges(y), edges(z)];
    e.face(
      [
        [p, y, -0.1],
        [q, y, -0.1],
        [t, z, -0.1],
        [s, z, -0.1],
      ],
      [0, 0, -1]
    );
  }

  b.use(TRIM);
  const line = outline();

  const inner = line.map(([u, y]): Span => [
    MIDDLE + (u - MIDDLE) * 0.985,
    y - 0.1,
  ]);

  e.band(inner, 0.14, 0.09, -0.12);

  for (const [u, side] of [
    [LEFT, 1],
    [RIGHT, -1],
  ]) {
    e.block(
      [Math.min(u, u + side * 0.17), Math.max(u, u + side * 0.17)],
      [3.3, 6.76],
      0.07,
      -0.12
    );
    b.sides = 8;
    b.loft(
      [
        [0.05, 6.72],
        [0.05, 6.98],
        [0.1, 7.04],
        [0.12, 7.13],
        [0.1, 7.22],
        [0.03, 7.27],
      ].map(([radius, y]) =>
        Array.from({ length: 8 }, (_, i) => {
          const angle = ((i + 0.5) / 8) * Math.PI * 2;

          return e.at([
            u + side * 0.08 + Math.cos(angle) * radius,
            y,
            -0.02 + Math.sin(angle) * radius,
          ]);
        })
      )
    );
  }

  for (const [i, u] of (
    [
      [-0.94, 0.04],
      [1.46, 2.42],
    ] satisfies Span[]
  ).entries()) {
    sash(
      e,
      glass,
      { u, y: [4.36, 6.28] },
      { paint: WHITE, wide: 0.18, out: 0.1, across: 2, sill: 0.08 }
    );
    b.use(WHITE);
    e.block([u[0] - 0.24, u[1] + 0.24], [4.2, 4.28], 0.18);

    if (i === 0) {
      // Papered over inside.
      b.use(0xbcbcbc, 0x5a5a5a);
      strip(e, [u[0] + 0.05, u[1] - 0.05], [4.44, 5.72], 0.078);
    }
  }

  video(e);
}

/** The sign that's made as a television, with its name in neon. */
function video(e: Elevation) {
  const { b } = e;
  const [low, high] = [4.3, 5.02];
  b.use(0x5c5c5c);
  rod(e, [0.75, 5.02, 0.62], [0.75, 6, 0.02], 0.012, 3);
  rod(e, [0.75, high, 0.3], [0.75, 5.5, 0.02], 0.012, 3);
  b.use(0x686868);

  for (const face of hanging(e, 0.75, [0.12, 1.1], [low, high], 0.13)) {
    // The screen, and knobs beside it.
    b.use(0x3a3a3a);
    face.shape(
      [
        [0.1, low + 0.14],
        [0.18, low + 0.08],
        [0.68, low + 0.08],
        [0.76, low + 0.14],
        [0.76, high - 0.14],
        [0.68, high - 0.08],
        [0.18, high - 0.08],
        [0.1, high - 0.14],
      ],
      0.012
    );
    b.use(0x808080, 0xffffff);
    face.letters("VIDEO", [0.43, low + 0.26, 0.018], 0.185, {
      depth: 0,
      flat: true,
      weight: 0.13,
    });
    b.use(0xb0b0b0);

    for (const y of [low + 0.18, low + 0.36, low + 0.54])
      face.disc(0.87, y, 0.045, 0.012, { sides: 8 });

    b.use(0x686868);
  }
}

function verandah(e: Elevation, walls: ReturnType<typeof shopWalls>) {
  const { b } = e;
  const span: Span = [LEFT - 0.1, RIGHT + 0.12];
  iron(e, span, CURVE, { paint: 0xaeaeae, rib: 0x929292, under: 0x5a5a5a });
  b.use(0xc0c0c0);
  e.block([span[0], span[1]], [2.32, 2.44], 2.76, 2.62);
  b.use(POST);

  for (const [u, half] of [
    [0.76, 0.05],
    [3.82, 0.05],
  ])
    prop(e, [u, 2.6], [-0.7, 2.36], half);

  b.use(WHITE);
  rod(e, [LEFT, -0.8, 2.6], [LEFT, 2.36, 2.6], 0.05, 7);

  // Striped cloth closes its ends.
  const top = (v: number) => {
    const i = Math.max(
      1,
      CURVE.findIndex(([out]) => out >= v)
    );

    const [[p, y], [q, z]] = [CURVE[i - 1], CURVE[i]];

    return y + ((z - y) * (v - p)) / (q - p) - 0.03;
  };

  const stripes = [0xb4b4b4, 0x6c6c6c];
  scallops(walls.left, [0.05, 2.6], top, 2.42, 0.1, stripes, 0.17);
  scallops(
    walls.right,
    [-2.6, -0.05],
    (u) => top(-u),
    2.42,
    0.12,
    stripes,
    0.17
  );
}

function shopfront(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const floor = -0.05;
  const head = 2.28;

  room(e, [LEFT + 0.1, RIGHT - 0.1], [floor, 3], [-6.4, -0.1], {
    wall: 0x5e5e5e,
    glow: 0x5a,
  });

  const [left, right]: Span[] = [
    [-2.18, -0.42],
    [1.86, 3.7],
  ];

  const porch: Span = [-0.2, 1.68];

  const windows = [left, right].flatMap(([l, r]): Opening[] => {
    const middle = (l + r) / 2;

    return [
      { u: [l, middle - 0.03], y: [0.5, head] },
      { u: [middle + 0.03, r], y: [0.5, head] },
    ];
  });

  b.use(WHITE);
  e.skin(
    [LEFT, RIGHT],
    [0.42, 3.4],
    0.02,
    [
      ...windows,
      { u: porch, y: [0.42, 2.62] },
      { u: left, y: [head + 0.08, 2.62] },
      { u: right, y: [head + 0.08, 2.62] },
    ],
    -0.08
  );

  for (const hole of windows) pane(e, glass, hole, -0.03, CLEAR);

  for (const u of [left, right])
    pane(e, glass, { u, y: [head + 0.08, 2.62] }, -0.03, CLEAR);

  for (const [l, r] of [
    [LEFT, porch[0]],
    [porch[1], RIGHT],
  ])
    tiled(e, [l, r], [-0.8, 0.42], 0.02, {
      paint: 0x9a9a9a,
      joint: 0x828282,
      size: [0.12, 0.1],
    });

  // Splayed windows lead in to the door.
  const deep = -1.15;

  for (const [from, to] of [
    [
      [porch[0], 0],
      [porch[0] + 0.42, deep],
    ],
    [
      [porch[1] - 0.42, deep],
      [porch[1], 0],
    ],
  ] satisfies [Span, Span][]) {
    const wall = new Elevation(b, e.place(...from), e.place(...to));
    const hole: Opening = { u: [0.1, wall.length - 0.1], y: [0.5, head] };
    b.use(WHITE);
    wall.skin([0, wall.length], [0.42, 3], 0, [hole], -0.06);
    pane(wall, glass, hole, -0.03, CLEAR);
    tiled(wall, [0, wall.length], [-0.4, 0.42], 0, {
      paint: 0x9a9a9a,
      joint: 0x828282,
      size: [0.12, 0.1],
    });
    papers(
      wall,
      [0.14, wall.length - 0.14],
      [0.6, 2.1],
      -0.05,
      2,
      77 + from[0] * 9,
      0.4
    );
  }

  b.use(0x5a5a5a);
  e.face(
    [
      [porch[0], floor, 0.02],
      [porch[1], floor, 0.02],
      [porch[1] - 0.42, floor, deep],
      [porch[0] + 0.42, floor, deep],
    ],
    [0, 1, 0]
  );
  b.use(0x6a6a6a);
  e.block([porch[0], porch[1]], [-0.8, floor], 0.04, 0);
  b.use(0x8a8a8a);
  e.face(
    [
      [porch[0], 2.64, 0],
      [porch[1], 2.64, 0],
      [porch[1] - 0.42, 2.64, deep],
      [porch[0] + 0.42, 2.64, deep],
    ],
    [0, -1, 0]
  );

  // The door, propped open on the dark shop.
  const [l, r] = [porch[0] + 0.42, porch[1] - 0.42];
  b.use(0x4c4c4c);
  e.block([l, r], [2.12, 2.24], deep + 0.02, deep - 0.06);
  e.block([l, l + 0.06], [floor, 2.64], deep + 0.02, deep - 0.06);
  e.block([r - 0.06, r], [floor, 2.64], deep + 0.02, deep - 0.06);
  e.block([r - 0.1, r - 0.06], [floor, 2.1], deep - 0.06, deep - 0.9);

  name(e, left);
  posters(e, right);

  // Lamps on each side of the door.
  for (const u of [-0.31, 1.77]) {
    b.use(0x4c4c4c);
    e.block([u - 0.05, u + 0.05], [2, 2.06], 0.14);
    b.use(0x808080, 0xffffff);
    e.block([u - 0.045, u + 0.045], [1.82, 2], 0.12);
  }

  shelves(e, floor);
}

/** The name on the green glass of the left window. */
function name(e: Elevation, [l, r]: Span) {
  const { b } = e;
  const v = -0.06;
  b.use(0x4e4e4e, 0x303030);
  strip(e, [l, r], [0.5, 2.28], v);

  for (const [text, u, y, size, lift] of [
    ["THE", l + 0.4, 1.78, 0.17, 0.03],
    ["ARO", l + 0.5, 1.42, 0.27, 0.03],
    ["ST.", l + 1.28, 1.5, 0.27, 0.04],
    ["VIDEO", l + 0.44, 0.98, 0.24, 0.04],
    ["SHOP", l + 1.36, 1.05, 0.25, 0.05],
  ] as const) {
    // A pale edge, with the letter's own grey over it.
    b.use(0xc0c0c0, 0x606060);
    e.letters(text, [u, y, v + 0.006], size, {
      depth: 0,
      flat: true,
      weight: 0.3,
    });
    b.use(0x727272, 0x3c3c3c);
    e.letters(text, [u, y, v + 0.006 + lift * 0.12], size, {
      depth: 0,
      flat: true,
      weight: 0.17,
    });
  }
}

/** Films' posters in the right window: faces and names only as blocks. */
function posters(e: Elevation, [l, r]: Span) {
  const { b } = e;
  const v = -0.07;

  for (const [from, to, low, high, ground, mark] of [
    [l + 0.08, l + 0.84, 1.42, 2.22, 0x72, 0xb8],
    [l + 0.1, l + 0.82, 0.56, 1.34, 0xb0, 0x5c],
    [l + 1, r - 0.08, 0.56, 2.2, 0x50, 0xc0],
  ]) {
    const [wide, tall] = [to - from, high - low];
    b.use(ground * 0x010101, 0x3c3c3c);
    strip(e, [from, to], [low, high], v);
    b.use(mark * 0x010101, 0x4c4c4c);

    // A head and shoulders, over lines of type.
    e.disc(from + wide * 0.56, low + tall * 0.62, wide * 0.15, v + 0.004, {
      sides: 9,
    });
    e.face(
      [
        [from + wide * 0.26, low + tall * 0.3, v + 0.004],
        [from + wide * 0.88, low + tall * 0.3, v + 0.004],
        [from + wide * 0.76, low + tall * 0.5, v + 0.004],
        [from + wide * 0.4, low + tall * 0.5, v + 0.004],
      ],
      [0, 0, 1]
    );

    for (const [y, share] of [
      [0.2, 0.8],
      [0.14, 0.6],
      [0.08, 0.7],
      [0.88, 0.7],
    ])
      strip(
        e,
        [from + wide * 0.1, from + wide * (0.1 + share)],
        [low + tall * y, low + tall * (y + 0.035)],
        v + 0.004
      );
  }
}

/** Rows of cases on shelves, a counter, and what's put out by the door. */
function shelves(e: Elevation, floor: number) {
  const { b } = e;

  for (const [l, r, v] of [
    [-2.3, 0.1, -3.2],
    [1.4, 3.8, -3.2],
    [-2.3, 3.8, -6.3],
  ])
    for (let k = 0; k < 5; k++) {
      const y = floor + 0.3 + k * 0.4;
      const n = Math.round((r - l) / 0.16);
      b.use(0x4c4c4c, 0x282828);
      e.block([l, r], [y - 0.03, y], v + 0.24, v);

      for (let i = 0; i < n; i++) {
        const u = l + ((r - l) * i) / n;
        const tone = Math.round(0x48 + 0x78 * roll(i * 7 + k * 41 + l * 13));
        b.use(tone * 0x010101, Math.round(tone * 0.6) * 0x010101);
        strip(e, [u + 0.01, u + 0.15], [y, y + 0.27], v + 0.2);
      }
    }

  pendant(e, [-1.2, 2.4, -1.4], 3);
  pendant(e, [2.7, 2.4, -1.4], 3);
  pendant(e, [0.75, 2.4, -2.2], 3);

  for (const [u, tone] of [
    [-0.95, 0x5c],
    [2.5, 0x54],
  ]) {
    b.use(tone * 0x010101);
    e.block([u - 0.4, u + 0.4], [-0.5, 0.36], 0.62, 0.12);

    for (let i = 0; i < 9; i++) {
      const from = u - 0.37 + i * 0.082;
      b.use(Math.round(0x58 + 0x68 * roll(i * 5 + u * 100)) * 0x010101);
      e.block([from, from + 0.07], [0.36, 0.48], 0.56, 0.2);
    }
  }

  // A blackboard by the door.
  b.use(DARK);
  e.face(
    [
      [1.18, -0.2, 0.5],
      [1.62, -0.2, 0.5],
      [1.62, 0.95, 0.3],
      [1.18, 0.95, 0.3],
    ],
    [0, 0, 1]
  );
  e.face(
    [
      [1.18, -0.2, 0.1],
      [1.62, -0.2, 0.1],
      [1.62, 0.95, 0.3],
      [1.18, 0.95, 0.3],
    ],
    [0, 0, -1]
  );
  b.use(0xb8b8b8);

  for (let i = 0; i < 6; i++) {
    const y = 0.02 + i * 0.15;
    const v = 0.5 - ((y + 0.2) / 1.15) * 0.2 + 0.006;
    strip(e, [1.24, 1.38 + 0.18 * roll(i * 9)], [y, y + 0.03], v);
  }
}

function rest(
  b: ModelBuilder,
  e: Elevation,
  glass: PaneBuilder,
  walls: ReturnType<typeof shopWalls>
) {
  const eaves = 6.76;
  const { left, right, back } = walls;
  const plain = { every: 0.2 };
  painted(left, [-0.9, eaves], [BACK, 0], BOARDS, { seed: 91, ...plain });
  painted(right, [-0.7, eaves], [0, 11.2], BOARDS, { seed: 97, ...plain });
  painted(back, [-0.2, eaves], [0.7, -LEFT], BOARDS, { seed: 103, ...plain });

  // An arched window by the footpath on both sides, and a pair upstairs.
  for (const [wall, at] of [
    [left, (from: number, to: number): Span => [-to, -from]],
    [right, (from: number, to: number): Span => [from, to]],
  ] as const) {
    framed(
      wall,
      glass,
      { u: at(0.62, 1.62), y: [0.55, 2.62], rise: 0.24 },
      { paint: WHITE, wide: 0.13, out: 0.09, across: 2, glow: 0x50 }
    );
    b.use(WHITE);
    strip(wall, at(0.62, 1.62), [1.5, 1.56], 0.085);

    for (const [p, q] of [
      [4.2, 4.95],
      [5.05, 5.8],
    ])
      sash(wall, glass, { u: at(p, q), y: [4.4, 6] }, { paint: WHITE });

    b.use(TRIM);
    wall.block(at(0, 0.16), [-0.7, 6.7], 0.05);
    b.use(0xb0b0b0);
    wall.block(at(0.2, 0.28), [-0.7, 6.6], 0.1, 0.03);
  }

  // The painted board up on the corner's side.
  b.use(0xc4c4c4);
  right.block([1.1, 3.6], [3.5, 4.9], 0.06);
  b.use(0x9c9c9c);

  for (const [y, r] of [
    [4.62, 3.1],
    [4.36, 3.3],
    [4.1, 2.7],
    [3.84, 3],
  ])
    strip(right, [1.3, r], [y, y + 0.07], 0.066);

  hipped(
    e,
    { middle: MIDDLE - 0.03, top: 8.95, pitch: 0.6, reach: 3.7 },
    [-4.55, -0.1],
    [-8.35, -0.1],
    ROOF
  );

  // The wing behind, and the lean-to in its corner.
  const wing = shopWalls(b, YAW, {
    left: -0.4,
    right: RIGHT,
    front: FRONT,
    back: -11.2,
  });

  painted(wing.left, [-0.4, eaves], [-11.2, BACK], BOARDS, {
    seed: 107,
    ...plain,
  });
  painted(wing.back, [0, eaves], [-RIGHT, 0.4], BOARDS, {
    seed: 109,
    ...plain,
  });
  sash(wing.back, glass, { u: [-2.4, -1.4], y: [4.4, 5.9] }, { paint: WHITE });
  sash(wing.back, glass, { u: [-1.6, -0.7], y: [1, 2.4] }, { paint: WHITE });
  hipped(
    e,
    { middle: 1.82, top: 8.3, pitch: 0.6, reach: 2.6 },
    [-9.55, -5.6],
    [-11.65, -5.6],
    ROOF
  );

  const lean = shopWalls(b, YAW, {
    left: LEFT,
    right: -0.4,
    front: FRONT,
    back: -9,
  });

  painted(lean.left, [-0.4, 5.2], [-9, BACK], BOARDS, { seed: 113, ...plain });
  b.use(BOARDS * 0x010101);
  lean.back.face(
    [
      [0.4, -0.4, 0],
      [-LEFT, -0.4, 0],
      [-LEFT, 5.2, 0],
      [0.4, 6.3, 0],
    ],
    [0, 0, 1]
  );
  b.use(ROOF.paint);
  e.face(
    [
      [LEFT - 0.35, 5.14, BACK],
      [-0.4, 6.4, BACK],
      [-0.4, 6.4, -9.2],
      [LEFT - 0.35, 5.14, -9.2],
    ],
    [0, 1, 0]
  );
}

export const aroVideo: Civic = {
  id: "aro-video",
  name: "Aro Video",
  osm: 645740451,
  site: [1747917.8, 5426938.7, 32.6],
  instead: "building",

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const walls = shopWalls(b, YAW, {
      left: LEFT,
      right: RIGHT,
      front: FRONT,
      back: BACK,
    });

    const { front } = walls;

    falseFront(b, front, glass);
    verandah(front, walls);
    shopfront(front, glass);
    rest(b, front, glass, walls);

    return { solid: b.build(), glass: glass.build() };
  },
};
