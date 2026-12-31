import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, sashes, shops, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Jaycee Building at 99 Willis Street, of 1920: a tall white front with two
// bay windows in the middle under laurel wreaths, gables broken by windows at
// each end of its cornice, and small-paned black steel windows. It's a front on
// the council's block.
//
// The front is off two agents' photos of the street side (about 2023 and 2025),
// set out with the council's photos from the air of 2022, which also show the
// dormers and the south-west wall. The hoarding on that wall is left plain, and
// so are the shops' signs. Guessed: how far things stand out, and the shops
// under the verandah, which trees hide.

const WALL = 0x9a9a9a;
const TRIM = 0xa8a8a8;
const GROOVE = 0x7a7a7a;
const STEEL = 0x3c3c3c;
const IRON = 0x3c3c3c;
const LETTER = 0x565656;

const [LONG, TOP] = [14.24, 21.1];

const [FACE, GLASS] = [0.3, 0.1];

const sides = [-1, 1];
const ENDS = [1.72, 12.12];
const BAYS = [5.15, 8.62];

/** Half as wide as a window of a pair, and how far each is from their middle. */
const [NARROW, APART] = [0.49, 0.74];

const STREET = 0.45;

const steel = { v: GLASS, paint: STEEL, meet: 0, lit: 0.45, frame: 0.045 };

/** The wall with its flat windows cut, and the glass in them. */
function wall(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const wide = ENDS.flatMap((u) =>
    [
      [5.75, 8.05],
      [9.62, 11.8],
      [13.35, 15.35],
      [17.1, 19.15],
    ].map(([low, high]): Opening => ({ u: around(u, 0.64), y: [low, high] }))
  );

  const pairs = BAYS.flatMap((u) =>
    sides.flatMap((side) =>
      [
        [13.05, 15.1],
        [17.15, 19.15],
      ].map(([low, high]): Opening => ({
        u: around(u + side * APART, NARROW),
        y: [low, high],
      }))
    )
  );

  b.use(WALL);
  e.skin([0, LONG], [3.6, TOP], FACE, [...wide, ...pairs], GLASS);

  for (const hole of wide)
    sashes(e, glass, hole, { ...steel, grid: [4, 5], glow: 0x84 });

  for (const hole of pairs)
    sashes(e, glass, hole, { ...steel, grid: [3, 5], glow: 0x84 });

  // The grooves across the ends of the wall, past the windows.
  b.use(GROOVE);

  for (const [i, u] of ENDS.entries())
    for (let y = 4.55; y < 20.9; y += 0.79) {
      if (y > 15.5 && y < 17.2) continue;

      const window = wide.some((hole) => hole.y[0] < y && hole.y[1] > y);
      const edge = i ? [10.55, LONG] : [0, 3.4];

      for (const span of window
        ? [
            [edge[0], u - 0.86],
            [u + 0.86, edge[1]],
          ]
        : [edge])
        patch(e, [span[0], span[1]], around(y, 0.03), FACE + 0.012);
    }

  b.use(TRIM);

  for (const { u, y } of [...wide, ...pairs]) {
    const reach = u[1] - u[0] > 1.1 ? 0.2 : 0.04;
    e.block(
      [u[0] - reach, u[1] + reach],
      [y[0] - 0.16, y[0]],
      FACE + 0.13,
      FACE
    );
  }

  // Hoods like labels over the top floor, and one at the wall's own coping.
  for (const [u, half] of [
    [ENDS[0], 0.62],
    [ENDS[1], 0.62],
    [BAYS[0], 0.95],
    [BAYS[1], 0.95],
  ])
    e.moulding(around(u, half), [
      [FACE, 19.62],
      [FACE + 0.1, 19.66],
      [FACE + 0.2, 19.95],
      [FACE, 20.02],
    ]);

  e.moulding(
    [-0.04, LONG + 0.04],
    [
      [FACE, 20.86],
      [FACE + 0.1, 20.9],
      [FACE + 0.1, TOP + 0.03],
      [-0.42, TOP + 0.03],
    ]
  );

  // Flat hoods on the third floor's end windows, and gables on the second's.
  for (const u of ENDS) {
    b.use(TRIM);
    e.moulding(around(u, 0.98), [
      [FACE, 12.0],
      [FACE + 0.14, 12.04],
      [FACE + 0.3, 12.22],
      [FACE + 0.3, 12.34],
      [FACE, 12.4],
    ]);
    gable(e, u);

    for (const side of sides) {
      e.block(
        around(u + side * 0.76, 0.1),
        [9.5, 12],
        FACE + 0.07,
        FACE,
        "upright"
      );
      e.block(
        around(u + side * 0.76, 0.1),
        [5.6, 8.3],
        FACE + 0.07,
        FACE,
        "upright"
      );
    }

    railing(e, [
      [u - 0.82, FACE],
      [u - 0.82, FACE + 0.3],
      [u + 0.82, FACE + 0.3],
      [u + 0.82, FACE],
    ]);
  }

  b.use(TRIM);

  // Fans of long stones over the fourth floor's end windows.
  for (const u of ENDS)
    for (const [k, high] of [
      [-0.5, 15.52],
      [0, 15.62],
      [0.5, 15.52],
    ])
      e.shape(
        [
          [u + k - 0.12, 15.36],
          [u + k + 0.12, 15.36],
          [u + k * 1.16 + 0.15, high],
          [u + k * 1.16 - 0.15, high],
        ],
        FACE + 0.06,
        FACE
      );

  b.use(LETTER);
  e.letters("JAYCEE", [BAYS[0], 15.28, FACE + 0.01], 0.32, { depth: 0.05 });
  e.letters("BUILDING", [BAYS[1], 15.28, FACE + 0.01], 0.32, { depth: 0.05 });
}

/** A small gable on a window's head. */
function gable(e: Elevation, u: number) {
  const { b } = e;
  b.use(TRIM);
  e.moulding(around(u, 1.02), [
    [FACE, 8.3],
    [FACE + 0.2, 8.36],
    [FACE + 0.24, 8.5],
    [FACE, 8.52],
  ]);
  e.band(
    [
      [u - 1.04, 8.5],
      [u, 9],
      [u + 1.04, 8.5],
    ],
    0.14,
    FACE + 0.26,
    FACE
  );
  b.use(WALL);
  sheet(
    e,
    [
      [u - 0.98, 8.5],
      [u + 0.98, 8.5],
      [u, 9.02],
    ],
    FACE + 0.06
  );
}

/** The great cornice, and what's left of a gable at each side of an end window. */
function cornice(e: Elevation) {
  const { b } = e;
  b.use(TRIM);
  e.moulding(
    [-0.12, LONG + 0.12],
    [
      [FACE, 15.66],
      [FACE + 0.14, 15.72],
      [FACE + 0.18, 15.94],
      [FACE + 0.78, 16.02],
      [FACE + 0.88, 16.34],
      [FACE, 16.74],
    ]
  );
  b.use(WALL);
  e.row([0.05, LONG - 0.05], [15.8, 16.01], FACE + 0.62, 0.48, 0.2, FACE + 0.1);
  b.use(TRIM);

  for (const u of ENDS)
    for (const side of sides) {
      const foot = u + side * 1.9;
      const peak = u + side * 0.82;

      const line: Span[] = [
        [foot, 16.34],
        [peak, 17.36],
      ];

      e.band(side < 0 ? line : line.toReversed(), 0.24, FACE + 0.8, FACE);
      b.use(WALL);
      sheet(
        e,
        [
          [foot, 16.36],
          [peak, 16.36],
          [peak, 17.36],
        ],
        FACE + 0.5
      );
      e.face(
        [
          [peak, 16.36, FACE],
          [peak, 16.36, FACE + 0.5],
          [peak, 17.36, FACE + 0.5],
          [peak, 17.36, FACE],
        ],
        [-side, 0, 0]
      );
      b.use(TRIM);
    }
}

/** An iron rail along a line on plan, [along, out]s, on a small ledge. */
function railing(e: Elevation, line: Span[]) {
  const { b } = e;
  const [low, high] = [5.42, 6.36];

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const run = new Elevation(b, e.place(...p), e.place(...q));

    b.use(IRON);

    for (const y of [low + 0.08, high])
      run.block([0, run.length], around(y, 0.025), 0.02, -0.02);

    run.row([0.02, run.length - 0.02], [low, high], 0, 0.15, 0.03);
  }
}

/** One of the bay windows, two floors tall, on its bracket and ledge. */
function bay(e: Elevation, glass: PaneBuilder, u: number) {
  const { b } = e;

  /** Round it on plan, `more` m out from its own walls. */
  const round = (more: number): Place[] => [
    e.place(u - 1.5 - more, FACE),
    e.place(u - 0.68 - more * 0.45, FACE + 0.82 + more),
    e.place(u + 0.68 + more * 0.45, FACE + 0.82 + more),
    e.place(u + 1.5 + more, FACE),
  ];

  const line = round(0);

  for (let i = 1; i < line.length; i++) {
    const side = new Elevation(b, line[i - 1], line[i]);
    const middle = side.length / 2;

    const windows: Opening[] =
      i === 2
        ? [around(middle, 0.5)].flatMap((span): Opening[] => [
            { u: span, y: [5.62, 7.9], rise: 0.2 },
            { u: span, y: [9.12, 11.3] },
          ])
        : [
            { u: around(middle, 0.4), y: [5.62, 7.9], rise: 0.2 },
            { u: around(middle, 0.4), y: [9.12, 11.3] },
          ];

    b.use(WALL);
    side.skin([0, side.length], [4.75, 12.3], 0, windows, -0.14);

    for (const hole of windows) {
      sashes(side, glass, hole, {
        ...steel,
        v: -0.12,
        grid: [i === 2 ? 3 : 2, 5],
        glow: 0x90,
      });
      b.use(TRIM);
      side.block(
        around(middle, (hole.u[1] - hole.u[0]) / 2 + 0.06),
        [hole.y[0] - 0.12, hole.y[0]],
        0.08
      );

      if (hole.rise)
        side.shape(
          [
            [middle - 0.1, 7.86],
            [middle + 0.1, 7.86],
            [middle + 0.17, 8.4],
            [middle - 0.17, 8.4],
          ],
          0.1
        );
    }
  }

  b.use(TRIM);
  course(b, line, [
    [0, 11.62],
    [0.1, 11.68],
    [0.2, 11.9],
    [0, 11.98],
  ]);

  // Its curved parapet, and the wreath on that.
  course(b, line, [
    [0, 12.3],
    [0.04, 12.32],
    [0.18, 12.72],
    [0.18, 12.86],
    [-0.06, 12.9],
  ]);
  b.polygon(
    e.at([u, 5, FACE + 0.3]),
    round(0).map(([x, z]) => [x, 12.8, z])
  );

  const front = FACE + 0.84;
  b.use(LETTER);

  for (let i = 0; i < 9; i++) {
    const [from, to] = [i, i + 0.8].map(
      (n) => ((n / 9) * 1.7 - 0.85) * Math.PI
    );

    const [near, far] = [0.25, 0.38];

    sheet(
      e,
      [
        [u + Math.sin(from) * near, 12.32 - Math.cos(from) * near],
        [u + Math.sin(from) * far, 12.32 - Math.cos(from) * far],
        [u + Math.sin(to) * far, 12.32 - Math.cos(to) * far],
        [u + Math.sin(to) * near, 12.32 - Math.cos(to) * near],
      ],
      front + 0.09
    );
  }

  // The balcony's ledge round its foot, and the bracket under that.
  b.use(TRIM);
  course(b, line, [
    [-0.1, 4.78],
    [0.12, 4.86],
    [0.34, 5.1],
    [0.38, 5.36],
    [0, 5.42],
  ]);
  b.loft(
    [
      { y: 4.8, half: 1.3, v: FACE + 0.75 },
      { y: 4.4, half: 0.95, v: FACE + 0.4 },
      { y: 4.05, half: 0.4, v: FACE + 0.08 },
    ].map(({ y, half, v }) => [
      e.at([u - half, y, FACE - 0.05]),
      e.at([u - half * 0.6, y, v]),
      e.at([u + half * 0.6, y, v]),
      e.at([u + half, y, FACE - 0.05]),
    ])
  );
  railing(e, [
    [u - 1.72, FACE],
    [u - 0.8, FACE + 1.08],
    [u + 0.8, FACE + 1.08],
    [u + 1.72, FACE],
  ]);
}

/** The verandah on its rods, and plain shops behind. */
function street(e: Elevation, glass: PaneBuilder) {
  shops(
    e,
    glass,
    [
      { span: [0.5, 4.3], door: [3.2, 4.2], seed: 51 },
      { span: [4.75, 6.2], door: [5, 5.95], over: 2, seed: 53 },
      { span: [6.65, 10.1], door: [6.75, 7.75], seed: 57 },
      { span: [10.5, 13.75], door: [12.6, 13.6], seed: 59 },
    ],
    {
      foot: () => STREET,
      top: 3.05,
      v: FACE,
      tone: 0x6a6a6a,
      frame: 0x484848,
      riser: 0.4,
    }
  );
  verandah(e, [0.05, LONG - 0.05], {
    out: 3,
    edge: [3.2, 3.85],
    soffit: 3.24,
    from: FACE,
    board: 0x5a5a5a,
    top: 0x787878,
    rods: [0.6, 3.4, 6.9, 10.35, 13.6].map((u) => [u, 5.1] as const),
    lamps: [2, 5.4, 8.6, 12],
  });
}

/** The south-west wall: two rows of windows, and the back of a hoarding. */
function flank(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-9.85, 2.9], [0.8, 7.55]);

  // The second of each pair is at the back of a slot in the wall.
  for (const y of [18.6, 14.85])
    for (const [u, half, v] of [
      [4.94, 0.6, 0.08],
      [8.2, 0.92, -1.72],
    ]) {
      const hole: Opening = { u: around(u, half), y: [y - 1, y + 1] };
      sashes(e, glass, hole, { ...steel, v, grid: [3, 4] });
      b.use(TRIM);
      e.block(
        [u - half - 0.08, u + half + 0.08],
        [y - 1.14, y - 1],
        v + 0.08,
        v
      );
    }

  b.use(STEEL);
  e.block([0.35, 3.6], [13.65, 19.95], 0.45, 0.22);
  b.use(0x5a5a5a);
  patch(e, [0.47, 3.48], [13.77, 19.83], 0.462);
  b.use(STEEL);

  for (const y of [14.2, 16.8, 19.4])
    bar(e, [0.5, 3.4], around(y, 0.06), 0.24, 0);
}

/** The two dormers in the slate over the parapet. */
function dormers(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  for (const u of [5.3, 9]) {
    const hole: Opening = { u: around(u, 0.78), y: [21.55, 22.55] };
    sashes(e, glass, hole, { ...steel, v: -0.4, grid: [4, 2] });
    b.use(TRIM);
    e.block(around(u, 0.96), [22.55, 22.75], -0.2, -1.2);

    for (const side of sides)
      e.block(around(u + side * 0.86, 0.09), [21.1, 22.55], -0.3, -1.2);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [-4, -10.1], [-9.8, 2.9]);

  wall(front, glass);
  cornice(front);

  for (const u of BAYS) bay(front, glass, u);

  street(front, glass);
  flank(b, glass);
  dormers(front, glass);

  // The ends of the front, back to the council's walls.
  b.use(WALL);

  for (const [u, side] of [
    [0, -1],
    [LONG, 1],
  ])
    front.face(
      [
        [u, 0, -0.3],
        [u, 0, FACE],
        [u, TOP, FACE],
        [u, TOP, -0.3],
      ],
      [side, 0, 0]
    );

  return { solid: b.build(), glass: glass.build() };
}

export const willisCorner: Civic = {
  id: "willis-corner",
  name: "Jaycee Building",
  osm: 625588556,
  site: [1748634.4, 5427646.9, 3.4],
  create,
};
