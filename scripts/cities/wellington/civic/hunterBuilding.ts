import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { edging, headAt, leaded, wallAt } from "./stMarysKarori";
import type { Civic } from "./types";

// The Hunter Building, the first of Victoria University's in Kelburn: Gothic
// in red brick with pale stone dressings, by Penty and Blake, opened in 1906,
// with later wings.
//
// The entrance with its oriel and two turrets, the south wing's gable, the
// west side's lintels and the north gable are from photos of 2013 to 2026 on
// Wikimedia Commons and Heritage New Zealand's list. The other gables, the
// bands and buttresses, and where each thing is, are off the council's aerial
// photos of 2022. Guessed: how far the buttresses stand out, and the tracery's
// smaller curves. The parapets stand further out than in life, to cover the
// eaves of the council's block.

const BRICK = 0x404040;
const STONE = 0xb4b4b4;
const WORN = 0x8a8a8a;

const up = (down: number) => 21.8 - down;

/** A flat rectangle on a wall, measured down as its picture is. */
function patch(side: Elevation, [l, r]: Span, [top, foot]: Span, v = 0.04) {
  side.face(
    [
      [l, up(foot), v],
      [r, up(foot), v],
      [r, up(top), v],
      [l, up(top), v],
    ],
    [0, 0, 1]
  );
}

/** The stone round a window, toothed into the brick, and its label over it. */
function dress(side: Elevation, [l, r]: Span, [top, foot]: Span) {
  const { b } = side;
  b.use(STONE);
  patch(side, [l - 0.16, l], [top - 0.2, foot + 0.18]);
  patch(side, [r, r + 0.16], [top - 0.2, foot + 0.18]);
  patch(side, [l, r], [top - 0.2, top]);
  patch(side, [l, r], [foot, foot + 0.18]);
  const lights = Math.round((r - l) / 0.86);

  for (let i = 1; i < lights; i++) {
    const u = l + ((r - l) * i) / lights;
    patch(side, [u - 0.06, u + 0.06], [top, foot], 0.05);
  }

  for (const share of [0.12, 0.6]) {
    const from = top + (foot - top) * share;
    patch(side, [l - 0.32, l - 0.16], [from, from + 0.5]);
    patch(side, [r + 0.16, r + 0.32], [from, from + 0.5]);
  }

  side.moulding(
    [l - 0.36, r + 0.36],
    [
      [0.14, up(top - 0.2)],
      [0.14, up(top - 0.32)],
      [0, up(top - 0.42)],
    ],
    false
  );
}

/** What's left of a wall between the things that stand in the way. */
function between([l, r]: Span, blocks: readonly Span[]): Span[] {
  const left: Span[] = [];
  let from = l;

  for (const [a, c] of [...blocks, [r, r] as const].toSorted(
    (p, q) => p[0] - q[0]
  )) {
    if (a > from + 0.05) left.push([from, a]);
    from = Math.max(from, c);
  }

  return left;
}

/** A buttress in stages, each shallower than the last, with stone slopes. */
function buttress(side: Elevation, u: number, foot: number) {
  const { b } = side;
  const span: Span = [u - 0.3, u + 0.3];

  for (const [low, high, slope, out, next] of [
    [foot, 18.5, 17.6, 0.62, 0.42],
    [17.6, 13.9, 13.1, 0.42, 0.24],
    [13.1, 9.9, 9.3, 0.24, 0],
  ]) {
    b.use(BRICK);
    side.block(span, [up(low), up(high)], out, 0, "upright");
    b.use(STONE);

    side.moulding(
      [span[0] - 0.03, span[1] + 0.03],
      [
        [out + 0.03, up(high + 0.12)],
        [out + 0.03, up(high)],
        [next, up(slope)],
      ],
      false
    );

    for (const [k, facing] of [
      [span[0] - 0.03, -1],
      [span[1] + 0.03, 1],
    ])
      side.face(
        [
          [k, up(high + 0.12), 0],
          [k, up(high + 0.12), out + 0.03],
          [k, up(high), out + 0.03],
          [k, up(slope), next],
          [k, up(slope), 0],
        ],
        [facing, 0, 0]
      );
  }
}

/** The top of something, from `back` to `out`. */
function lid(side: Elevation, [l, r]: Span, top: number, [back, out]: Span) {
  side.face(
    [
      [l, up(top), out],
      [r, up(top), out],
      [r, up(top), back],
      [l, up(top), back],
    ],
    [0, 1, 0]
  );
}

/** A battlemented parapet over a stone course, `out` m out from its wall. */
function parapet(
  side: Elevation,
  [l, r]: Span,
  [course, top]: Span,
  out: number
) {
  const { b } = side;
  b.use(STONE);

  side.moulding(
    [l, r],
    [
      [0, up(course + 0.25)],
      [out + 0.07, up(course)],
      [out + 0.07, up(course - 0.2)],
      [out, up(course - 0.26)],
    ]
  );

  b.use(BRICK);
  side.block([l, r], [up(course - 0.26), up(top)], out, 0, "upright");
  lid(side, [l, r], top, [-0.1, out]);
  const count = Math.max(2, Math.round((r - l - 0.7) / 1.36) + 1);

  for (let i = 0; i < count; i++) {
    const from = l + ((r - l - 0.72) * i) / (count - 1);
    b.use(BRICK);

    side.block(
      [from, from + 0.72],
      [up(top), up(top - 0.4)],
      out,
      out - 0.3,
      "upright"
    );

    b.use(STONE);
    lid(side, [from - 0.03, from + 0.75], top - 0.4, [out - 0.33, out + 0.03]);
  }
}

interface Bay {
  start: Place;
  end: Place;
  /** Where the wall is on its side's picture, along. */
  span: Span;
  /** The windows across, and each floor's from its top to its foot. */
  windows?: readonly Span[];
  floors?: readonly Span[];
  buttresses?: readonly number[];
  /** Stone bands, each at so far down, and how tall they are. */
  bands?: readonly number[];
  tall?: number;
  /** The course under the parapet and the parapet's top, and how far out. */
  course?: Span;
  out?: number;
  foot?: number;
}

function bay(
  b: ModelBuilder,
  {
    start,
    end,
    span,
    windows = [],
    floors = [],
    buttresses = [],
    bands = [],
    tall = 0.13,
    course,
    out = 0.1,
    foot = 25.5,
  }: Bay
) {
  const side = wallAt(b, start, end, span[0]);

  for (const window of windows)
    for (const floor of floors) dress(side, window, floor);

  const piers = buttresses.map((u): Span => [u - 0.3, u + 0.3]);
  b.use(STONE);

  for (const down of bands) {
    const beside = floors.some(
      ([top, low]) => down > top - 0.3 && down < low + 0.18
    )
      ? windows.map(([l, r]): Span => [l - 0.16, r + 0.16])
      : [];

    for (const piece of between(span, [...piers, ...beside]))
      patch(side, piece, [down - tall / 2, down + tall / 2], 0.03);
  }

  for (const u of buttresses) buttress(side, u, foot);

  if (course) parapet(side, span, course, out);

  return side;
}

/** A pointed arch of flat stone over a light, from its springing. */
function arch(
  side: Elevation,
  [l, r]: Span,
  spring: number,
  rise: number,
  wide: number,
  v: number
) {
  const middle = (l + r) / 2;

  // Those too small to show a curve are straight.
  const line: Span[] =
    r - l < 0.6
      ? [
          [l, spring],
          [middle, spring + rise],
          [r, spring],
        ]
      : [
          [l, spring],
          [l + (middle - l) * 0.36, spring + rise * 0.66],
          [middle, spring + rise],
          [r - (r - middle) * 0.36, spring + rise * 0.66],
          [r, spring],
        ];

  for (let i = 1; i < line.length; i++) {
    const [[u0, y0], [u1, y1]] = [line[i - 1], line[i]];

    side.face(
      [
        [u0, y0, v],
        [u1, y1, v],
        [u1, y1 + wide, v],
        [u0, y0 + wide, v],
      ],
      [0, 0, 1]
    );
  }
}

interface Great {
  /** The glass, along and down, and how far its arch rises. */
  glass: Span;
  down: Span;
  rise: number;
  lights: number;
  /** Where the lights' heads spring from, and bars across them, down. */
  spring: number;
  bars: readonly number[];
  /** The stone's outer edge, and the foot of the slope under the window. */
  outer: Span;
  slope: number;
  /** A chequered panel under it. */
  chequer?: Span;
}

/** A great window: tall lights with tracery over them, in a stone arch. */
function great(
  side: Elevation,
  { glass, down, rise, lights, spring, bars, outer, slope, chequer }: Great
) {
  const { b } = side;
  const [l, r] = glass;
  const hole: Opening = { u: glass, y: [up(down[1]), up(down[0])], rise };
  const wide = l - outer[0];

  leaded(side, hole, {
    day: 0x3e3e3e,
    night: 0x8c8c8c,
    across: 1,
    rise: 99,
    wide: 0,
    v: 0.03,
  });

  b.use(STONE);
  side.surround(hole, wide * 0.7, 0.16, 0);

  for (let i = 0; i < 6; i++) {
    const from = up(down[1]) + ((up(spring) - up(down[1])) * i) / 6;

    if (i % 2)
      for (const span of [
        [outer[0], l - wide * 0.7],
        [r + wide * 0.7, outer[1]],
      ] satisfies Span[])
        side.face(
          [
            [span[0], from, 0.05],
            [span[1], from, 0.05],
            [span[1], from + 0.55, 0.05],
            [span[0], from + 0.55, 0.05],
          ],
          [0, 0, 1]
        );
  }

  // The sill slopes out to the band under it.
  side.moulding(outer, [
    [0.05, up(slope + 0.2)],
    [0.26, up(slope + 0.12)],
    [0.26, up(slope)],
    [0.05, up(down[1])],
  ]);

  const pitch = (r - l) / lights;

  for (let i = 1; i < lights; i++) {
    const u = l + pitch * i;

    side.block(
      [u - 0.07, u + 0.07],
      [up(down[1]), headAt(hole, u) - 0.02],
      0.13,
      0.03,
      "upright"
    );
  }

  for (const bar of bars) patch(side, glass, [bar - 0.04, bar + 0.04], 0.06);

  // Each light has a pointed head, and two smaller ones over it.
  for (let i = 0; i < lights; i++) {
    const from = l + pitch * i;
    const middle = from + pitch / 2;
    arch(side, [from + 0.05, from + pitch - 0.05], up(spring), 0.42, 0.1, 0.1);
    const foot = up(spring) + 0.45;
    const reach = headAt(hole, middle) - 0.02;

    if (reach < foot + 0.2) continue;

    side.face(
      [
        [middle - 0.045, foot, 0.1],
        [middle + 0.045, foot, 0.1],
        [middle + 0.045, reach, 0.1],
        [middle - 0.045, reach, 0.1],
      ],
      [0, 0, 1]
    );

    for (const half of [
      [from + 0.05, middle],
      [middle, from + pitch - 0.05],
    ] satisfies Span[]) {
      const top = Math.min(headAt(hole, half[0]), headAt(hole, half[1])) - 0.42;

      if (top > foot) arch(side, half, top, 0.24, 0.08, 0.1);
    }
  }

  if (!chequer) return;
  const [top, foot] = chequer;
  const rows = 4;
  const tall = (foot - top) / rows;
  const count = Math.round((outer[1] - outer[0]) / tall);
  const each = (outer[1] - outer[0]) / count;
  b.use(STONE);
  patch(side, outer, chequer, 0.03);
  b.use(BRICK);

  for (let row = 0; row < rows; row++)
    for (let i = row % 2; i < count; i += 2)
      patch(
        side,
        [outer[0] + each * i, outer[0] + each * (i + 1)],
        [top + tall * row, top + tall * (row + 1)],
        0.045
      );
}

/** A gable's point: three small lights over a band, and stones up its slopes. */
function point(side: Elevation, u: number, top: number, slope: number) {
  const { b } = side;
  b.use(0x3e3e3e);
  patch(side, [u - 0.52, u + 0.52], [top + 1.05, top + 1.9], 0.03);
  b.use(STONE);

  for (const d of [-0.6, -0.21, 0.21, 0.6])
    patch(side, [u + d - 0.09, u + d + 0.09], [top + 0.95, top + 1.95], 0.05);

  patch(side, [u - 0.69, u + 0.69], [top + 1.9, top + 2.05], 0.05);
  arch(side, [u - 0.69, u + 0.69], up(top + 1.05), 0.4, 0.14, 0.05);
  const half = 2.35 / slope;
  patch(side, [u - half + 0.1, u + half - 0.1], [top + 2.28, top + 2.52], 0.05);

  for (const down of [3.75, 5.1]) {
    const reach = down / slope;

    for (const way of [-1, 1]) {
      const ends = [reach - 0.75, reach - 0.12].map((d) => u + d * way);

      patch(
        side,
        [Math.min(...ends), Math.max(...ends)],
        [top + down - 0.18, top + down + 0.18],
        0.05
      );
    }
  }
}

/** Stone on the piers at the gables' feet, where they step back. */
const PIERS: readonly [start: Place, end: Place][] = [
  [
    [12.73, 36.89],
    [12.8, 35.88],
  ],
  [
    [13.49, 29.52],
    [13.56, 28.52],
  ],
  [
    [-13.25, -40.19],
    [-13.34, -39.26],
  ],
  [
    [-14.47, -29.19],
    [-14.57, -28.27],
  ],
  [
    [-5.23, -43.21],
    [-6.08, -43.27],
  ],
  [
    [-12.36, -40.11],
    [-13.25, -40.19],
  ],
];

function east(b: ModelBuilder) {
  const wing: Span[] = [
    [8.9, 11.6],
    [13.1, 15.8],
    [17.1, 19.7],
  ];

  const range: Span[] = [
    [9.35, 11.75],
    [13.6, 16.1],
    [17.7, 20.1],
  ];

  const bands = [10.2, 12, 14.25, 16.1, 18.5, 20.25];
  const lines = [9.2, 11.75, 14.6, 15.95, 18.8, 20.1];

  // The south wing, and the walls that step back from it.
  bay(b, {
    start: [11.78, 40.55],
    end: [12.16, 36.83],
    span: [0.02, 3.76],
    windows: [[1.1, 2.75]],
    floors: wing,
    bands: lines,
    course: [8.4, 7.77],
  });

  const gable = bay(b, {
    start: [12.26, 35.84],
    end: [12.92, 29.48],
    span: [4.76, 11.15],
    windows: [[5.8, 10.2]],
    floors: [
      [13.6, 16.2],
      [17.7, 20.2],
    ],
    bands: [14.6, 16.35, 18.8, 20.55],
  });

  // Its ground floor's window is hidden in the council's photos.
  b.use(0x3e3e3e, 0x4a4a4a);
  patch(gable, [5.8, 10.2], [21.95, 24.1], 0.03);
  dress(gable, [5.8, 10.2], [21.95, 24.1]);

  // The gable is flush with the wall in life: here it's brought forward.
  b.use(BRICK);

  gable.shape(
    [
      [4.95, up(7.78)],
      [11, up(7.78)],
      [7.97, up(4)],
    ],
    0.01,
    -0.6
  );

  great(gable, {
    glass: [5.9, 9.98],
    down: [7.55, 11.95],
    rise: 1.5,
    lights: 5,
    spring: 9.1,
    bars: [9.7, 10.8],
    outer: [5.42, 10.46],
    slope: 12.15,
  });

  b.use(WORN);
  patch(gable, [5.7, 10.2], [12.4, 12.95], 0.05);
  b.use(BRICK);
  gable.row([5.8, 10.1], [up(12.88), up(12.47)], 0.07, 0.36, 0.26);

  bay(b, {
    start: [13.02, 28.48],
    end: [13.39, 24.92],
    span: [12.16, 15.73],
    windows: [[13.05, 14.85]],
    floors: wing,
    bands: lines,
    course: [8.4, 7.77],
  });

  bay(b, {
    start: [8.8, 24.44],
    end: [9.33, 19.29],
    span: [15.68, 20.86],
    windows: [[16.7, 19.25]],
    floors: wing,
    bands: lines,
    course: [8.4, 7.77],
    buttresses: [20.52],
  });

  bay(b, {
    start: [5.88, 18.93],
    end: [6.22, 15.6],
    span: [20.81, 24.16],
    windows: [[22.25, 22.85]],
    floors: [
      [8.9, 10.2],
      [13, 14.6],
      [17.3, 18.6],
    ],
    bands: [11.7, 15.9],
    course: [8.4, 7.78],
  });

  // The range either side of the entrance.
  bay(b, {
    start: [3.62, 15.34],
    end: [5.25, 1.78],
    span: [24.13, 37.78],
    windows: [
      [24.7, 27.25],
      [29.95, 31.85],
      [34.7, 36.55],
    ],
    floors: range,
    bands,
    buttresses: [28.4, 33.05],
    course: [8.95, 8.2],
    out: 0.47,
    foot: 22.5,
  });

  bay(b, {
    start: [5.87, -7.2],
    end: [8.19, -26.47],
    span: [46.78, 66.19],
    windows: [
      [48.1, 50.4],
      [53.15, 55.1],
      [58, 60.4],
      [62.7, 64.2],
    ],
    floors: range,
    bands,
    buttresses: [51.65, 56.35, 61.3],
    course: [8.6, 7.9],
    out: 0.47,
    foot: 22.5,
  });

  // The old library's gable, and the low tower beside it.
  const library = bay(b, {
    start: [10.48, -26.27],
    end: [11.79, -37.2],
    span: [66.25, 77.26],
    windows: [
      [67.35, 68.15],
      [70.2, 72.75],
      [74.8, 75.75],
    ],
    floors: [
      [17.6, 20],
      [22, 23.9],
    ],
    bands: [18.4, 20.25, 24.1],
  });

  great(library, {
    glass: [69.55, 73.7],
    down: [7.1, 13.95],
    rise: 1.6,
    lights: 4,
    spring: 8.75,
    bars: [9.7, 12.7],
    outer: [68.95, 74.3],
    slope: 14.95,
    chequer: [15.2, 16.9],
  });

  b.use(STONE);
  patch(library, [66.6, 69.1], [8.4, 8.55], 0.03);
  patch(library, [74.1, 77], [8.4, 8.55], 0.03);
  patch(library, [66.6, 68.95], [14.95, 15.3], 0.05);
  patch(library, [74.3, 77], [14.95, 15.3], 0.05);
  point(library, 71.8, 0.95, 1.17);

  const tower = bay(b, {
    start: [9.33, -37.42],
    end: [9.78, -41.56],
    span: [77.19, 81.36],
    windows: [[78.8, 79.65]],
    floors: [[17.6, 18.9]],
    bands: [13, 17, 21.2, 24.1],
    course: [12.6, 12.02],
  });

  lancet(tower, 79.22, [14.35, 16.1]);
}

/** A small pointed light in a stone surround. */
function lancet(side: Elevation, u: number, [top, foot]: Span) {
  leaded(
    side,
    {
      u: [u - 0.27, u + 0.27],
      y: [up(foot), up(top)],
      rise: 0.42,
      pointed: true,
    },
    { across: 1, frame: STONE, wide: 0.24, rise: 0.55 }
  );
}

function north(b: ModelBuilder) {
  const gable = bay(b, {
    start: [5.89, -42.22],
    end: [-6.08, -43.28],
    span: [18.84, 30.86],
    windows: [
      [21.1, 21.8],
      [24.25, 25.75],
      [28.6, 29.3],
    ],
    floors: [
      [17.6, 19.7],
      [22, 23.9],
    ],
    bands: [16.85, 18.25, 20.1, 21.1],
  });

  great(gable, {
    glass: [23.12, 27.2],
    down: [6.95, 13.75],
    rise: 1.55,
    lights: 4,
    spring: 8.65,
    bars: [9.75, 10.7, 12.1],
    outer: [22.35, 27.95],
    slope: 14.85,
    chequer: [15.2, 16.75],
  });

  b.use(STONE);

  for (const span of [
    [19.9, 22.35],
    [27.95, 29.9],
  ] satisfies Span[]) {
    patch(gable, span, [8.15, 8.5]);
    patch(gable, span, [14.85, 15.15], 0.05);
  }

  point(gable, 24.92, 1.2, 1.15);

  // Beside it to the east, over the low tower, and to the west.
  bay(b, {
    start: [11.79, -37.2],
    end: [5.36, -37.77],
    span: [12.44, 18.89],
    windows: [
      [13.9, 15.25],
      [17.1, 18.5],
    ],
    floors: [[8.95, 9.6]],
    bands: [12.35],
    course: [8.4, 7.8],
    out: 0.47,
  });

  const tower = bay(b, {
    start: [9.78, -41.56],
    end: [5.87, -41.99],
    span: [14.91, 18.84],
    windows: [[16.5, 17.1]],
    floors: [[18.05, 18.75]],
    bands: [13, 17, 21.2],
    course: [12.6, 12.02],
  });

  lancet(tower, 16.85, [14.15, 15.6]);

  bay(b, {
    start: [-6.77, -38.84],
    end: [-12.42, -39.34],
    span: [31.07, 36.74],
    windows: [
      [31.6, 32.9],
      [35.05, 36.35],
    ],
    floors: [
      [18.1, 20],
      [22.4, 24],
    ],
    bands: [12.95, 17.15, 21.2],
    tall: 0.22,
    buttresses: [33.72],
    course: [8.7, 7.9],
    out: 0.47,
  });

  // The south wing's plain north side, all bands.
  const bands = [10, 12, 12.75, 14.1, 16, 16.95, 18.4, 20.3];

  bay(b, {
    start: [13.39, 24.92],
    end: [8.8, 24.44],
    span: [4.27, 8.89],
    bands,
    course: [8.4, 7.77],
  });

  bay(b, {
    start: [9.33, 19.29],
    end: [5.88, 18.93],
    span: [8.9, 12.37],
    bands,
    course: [8.4, 7.78],
  });
}

function west(b: ModelBuilder) {
  bay(b, {
    start: [-6.18, -43.73],
    end: [-6.77, -38.84],
    span: [-0.46, 4.47],
    windows: [[1.9, 2.65]],
    floors: [[17.5, 19.7]],
    bands: [8.4, 16.7, 20],
  });

  const gable = bay(b, {
    start: [-12.71, -39.21],
    end: [-13.92, -29.13],
    span: [4.76, 14.92],
    windows: [
      [5.75, 6.7],
      [9.1, 10.85],
      [13.15, 14.1],
    ],
    floors: [
      [17.55, 20.1],
      [22, 24],
    ],
    bands: [16.95, 18.4, 20.4, 21.1],
  });

  great(gable, {
    glass: [7.86, 12.02],
    down: [6.95, 13.8],
    rise: 1.6,
    lights: 4,
    spring: 8.6,
    bars: [9.7, 11, 12.4],
    outer: [7.2, 12.68],
    slope: 14.85,
    chequer: [15.3, 16.8],
  });

  b.use(STONE);

  for (const span of [
    [4.9, 7.2],
    [12.68, 14.8],
  ] satisfies Span[]) {
    patch(gable, span, [8.35, 8.65]);
    patch(gable, span, [14.9, 15.25], 0.05);
  }

  point(gable, 9.95, 0.95, 1.15);

  // The range behind has broad lintels, and sills that stop short of them.
  const back = wallAt(b, [-12.47, 1.38], [-14.35, 17.04], 45.07);

  for (const l of [49, 51.5, 54.1, 56.5, 58.95])
    for (const [top, foot] of [
      [8.9, 11.5],
      [13, 15.7],
      [17.2, 20],
    ]) {
      patch(back, [l - 0.18, l + 1.42], [top - 0.27, top], 0.05);

      back.moulding(
        [l - 0.14, l + 1.38],
        [
          [0.09, up(foot + 0.18)],
          [0.09, up(foot + 0.02)],
          [0, up(foot)],
        ],
        false
      );
    }

  // The south wing's back, with the pale panels over its top windows.
  const wing = wallAt(b, [-9.38, 22.14], [-11.37, 38.31], 65.35);

  for (const [l, r, top] of [
    [66.9, 69.8, 9.3],
    [72, 74.98, 9],
    [77.35, 80.3, 9.2],
  ]) {
    wing.block([l, r], [up(10.02), up(top)], 0.12, 0, "hung");
    wing.block([l, r], [up(11.95), up(11.72)], 0.16);
    patch(wing, [l, l + 0.12], [10.02, 11.72], 0.12);
    patch(wing, [r - 0.12, r], [10.02, 11.72], 0.12);
  }

  for (const [l, r] of [
    [67.1, 69.5],
    [72.2, 74.6],
    [77.7, 80],
  ])
    for (const foot of [15.4, 19.9])
      patch(wing, [l, r], [foot, foot + 0.2], 0.05);
}

function south(b: ModelBuilder) {
  bay(b, {
    start: [5.68, 39.93],
    end: [11.78, 40.55],
    span: [30.14, 36.26],
    windows: [[31.2, 34]],
    floors: [
      [9.2, 11.5],
      [13.5, 15.7],
      [17.3, 19.6],
    ],
    bands: [10, 11.85, 14.2, 15.95, 18.4, 20],
    course: [8.4, 7.77],
  });
}

/** The oriel over the door on plan, from left to right. */
const ORIEL: readonly Place[] = [
  [8.92, -0.01],
  [9.8, -0.82],
  [10.13, -3.8],
  [9.52, -4.99],
];

function oriel(b: ModelBuilder) {
  for (const [i, lights] of [2, 6, 2].entries()) {
    const side = new Elevation(b, ORIEL[i], ORIEL[i + 1]);
    const { length } = side;
    const pitch = (length - 0.24) / lights;

    for (const [top, foot] of [
      [7.95, 10.65],
      [12.75, 15.2],
    ]) {
      // Leaded glass, with a head to each light and a transom.
      b.use(0x424242, 0x8c8c8c);
      patch(side, [0.1, length - 0.1], [top, foot], 0.03);
      b.use(0x606060);
      patch(side, [0.1, length - 0.1], [foot - 0.95, foot - 0.92], 0.035);
      b.use(STONE);

      side.block(
        [0.04, length - 0.04],
        [up(top + 0.72), up(top + 0.62)],
        0.12,
        0.03
      );

      for (let k = 0; k <= lights; k++) {
        const u = 0.12 + pitch * k;
        const half = k % lights ? 0.05 : 0.09;

        side.block(
          [u - half, u + half],
          [up(foot), up(top)],
          0.14,
          0.02,
          "upright"
        );

        if (k === lights) continue;
        const [l, r] = [u + half, u + pitch - 0.05];

        for (const [corner, way] of [
          [l, 1],
          [r, -1],
        ])
          side.face(
            [
              [corner, up(top + 0.26), 0.09],
              [corner + way * pitch * 0.12, up(top + 0.08), 0.09],
              [corner + way * pitch * 0.42, up(top), 0.09],
              [corner, up(top), 0.09],
            ],
            [0, 0, 1]
          );
      }
    }

    // Carved panels under each row, and a cornice at the top.
    b.use(STONE);
    side.block([-0.03, length + 0.03], [up(12.75), up(11.1)], 0.13);
    side.block([-0.03, length + 0.03], [up(16.8), up(15.65)], 0.13);
    side.block([-0.03, length + 0.03], [up(7.95), up(7.55)], 0.13);
    b.use(0x868686);

    for (let k = 0; k < lights; k++) {
      const u = 0.12 + pitch * (k + 0.5);

      for (const down of [11.6, 12.12])
        side.disc(u, up(down), 0.19, 0.14, { sides: 6 });

      patch(side, [u - pitch * 0.32, u + pitch * 0.32], [15.95, 16.4], 0.14);
    }

    b.use(WORN);

    for (const [low, high, out] of [
      [11.12, 10.65, 0.24],
      [12.75, 12.55, 0.2],
      [15.67, 15.2, 0.24],
      [7.58, 7.3, 0.3],
    ])
      side.moulding(
        [-0.06, length + 0.06],
        [
          [0.13, up(low)],
          [out, up(low - 0.08)],
          [out, up(low - 0.16)],
          [0.05, up(high)],
        ],
        false
      );
  }

  // The corbel tapers back to the wall under it.
  const middle: Place = [9.2, -2.45];

  const ring = (share: number, y: number) =>
    ORIEL.map(([x, z], i): Vec =>
      i % 3
        ? [
            middle[0] + (x - middle[0]) * share,
            y,
            middle[1] + (z - middle[1]) * share,
          ]
        : [x, y, middle[1] + (z - middle[1]) * (0.6 + share * 0.4)]
    );

  b.use(WORN).loft([ring(0.2, 4.35), ring(0.72, 4.62), ring(1.06, 5.02)]);
}

/** The turrets' middles on plan, and their half width. */
const TURRETS: readonly Place[] = [
  [8.62, 2.2],
  [9.58, -7.07],
];

function turret(b: ModelBuilder, [x, z]: Place) {
  const ring = (radius: number, y: number) =>
    Array.from({ length: 8 }, (_, i): Vec => {
      const turn = ((i + 0.5) / 4) * Math.PI - 0.12;

      return [x + Math.cos(turn) * radius, y, z + Math.sin(turn) * radius];
    });

  const stack = (rings: readonly Span[]) =>
    b.loft(
      rings.map(([radius, y]) => ring(radius, y)),
      { caps: false }
    );

  // Stone from the third floor up, in two stages, over brick with bands.
  b.use(STONE);

  stack([
    [0.82, 8.9],
    [0.94, 9],
    [0.94, 10.75],
    [0.84, 11.15],
    [0.84, 15.35],
    [1.02, 15.6],
    [1.02, 15.85],
    [0.86, 15.95],
  ]);

  stack([
    [0.82, 6.05],
    [0.98, 6.22],
    [0.82, 6.5],
  ]);

  b.use(WORN);

  stack([
    [0.9, 15.9],
    [0.6, 16.55],
    [0.08, 17.45],
  ]);

  stack([
    [0.05, 17.4],
    [0.17, 17.62],
    [0.03, 17.95],
  ]);
}

function entrance(b: ModelBuilder) {
  const side = wallAt(b, [8.75, 1.45], [9.69, -6.33], 38.51);
  b.use(STONE);

  for (const down of [7.65, 8.95, 10.8, 13.6, 15.5, 16.3])
    for (const span of [
      [38.95, 40],
      [45.1, 46.1],
    ] satisfies Span[])
      patch(side, span, [down - 0.09, down + 0.09], 0.03);

  // Stone steps up beside the oriel, toothed into the brick.
  for (const [l, r, way] of [
    [39.98, 40.2, -1],
    [44.92, 45.14, 1],
  ]) {
    patch(side, [l, r], [6.7, 16.7]);

    for (let down = 7; down < 16.5; down += 1.05)
      patch(
        side,
        way < 0 ? [l - 0.2, l] : [r, r + 0.2],
        [down, down + 0.5],
        0.04
      );
  }

  patch(side, [40.35, 44.65], [4.98, 5.18]);

  // The block has a pale square here, that a diamond stands in for.
  b.use(BRICK);
  patch(side, [41.88, 43.2], [3.64, 4.92], 0.02);
  b.use(STONE);

  side.face(
    [
      [42.52, up(4.45), 0.05],
      [42.94, up(3.8), 0.05],
      [42.52, up(3.15), 0.05],
      [42.1, up(3.8), 0.05],
    ],
    [0, 0, 1]
  );

  // The door is deep in a dark stone arch with a hood over it.
  const door: Opening = {
    u: [41.45, 43.6],
    y: [0.35, 3.7],
    rise: 0.95,
    pointed: true,
  };

  leaded(side, door, {
    day: 0x3a3a3a,
    night: 0x707070,
    across: 1,
    rise: 99,
    wide: 0,
    v: 0.03,
  });

  b.use(0x5c5c5c);
  side.surround(door, 0.3, 0.1, 0);

  side.surround(
    { u: [41.15, 43.9], y: [0.35, 4], rise: 1.15, pointed: true },
    0.22,
    0.24,
    0
  );

  lancet(side, 39.62, [18.9, 20.25]);
  lancet(side, 45.45, [18.9, 20.25]);

  b.use(0x808080, 0xffffff);
  side.block([42.4, 42.62], [4.22, 4.55], 0.6, 0.38);
}

/** The gables' copings, from the left as seen from outside. */
const COPINGS: Vec[][] = [
  [
    [9.18, 14.48, 1.65],
    [9.67, 20.32, -2.49],
    [10.16, 14.24, -6.53],
  ],
  [
    [12.1, 14.79, 35.82],
    [12.44, 18.16, 32.69],
    [12.8, 14.69, 29.46],
  ],
  [
    [10.88, 13.8, -25.78],
    [11.61, 20.71, -31.8],
    [12.3, 13.79, -37.61],
  ],
  [
    [5.94, 13.79, -42.66],
    [-0.06, 20.48, -43.21],
    [-5.19, 14.88, -43.66],
  ],
  [
    [-13.16, 14.52, -39.24],
    [-13.78, 20.71, -34.04],
    [-14.37, 15.13, -29.17],
  ],
];

function hunter(b: ModelBuilder) {
  east(b);
  north(b);
  west(b);
  south(b);
  entrance(b);
  oriel(b);

  for (const place of TURRETS) turret(b, place);
  b.use(STONE);

  for (const [start, end] of PIERS) {
    const pier = new Elevation(b, start, end);

    for (const [top, foot] of [
      [8.5, 9.35],
      [12.9, 14],
      [17.4, 18.7],
    ])
      pier.block(
        [-0.04, pier.length + 0.04],
        [up(foot), up(top)],
        0.05,
        -0.6,
        "upright"
      );
  }

  b.use(0x9c9c9c);

  for (const [p, q, r] of COPINGS) {
    edging(b, p, q, 0.3, 0.08);
    edging(b, q, r, 0.3, 0.08);
    b.box(
      [q[0] - 0.16, q[1] - 0.1, q[2] - 0.16],
      [q[0] + 0.16, q[1] + 0.55, q[2] + 0.16]
    );
  }
}

export const hunterBuilding: Civic = {
  id: "hunterBuilding",
  name: "Hunter Building",
  osm: 179080383,
  site: [1748126.7, 5427756.2, 90.3],
  create: () => {
    const b = new ModelBuilder();
    hunter(b);

    return { solid: b.build() };
  },
};
