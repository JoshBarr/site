import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Hotel St George on Willis and Boulcott Streets, of 1930, where the Beatles
// waved from a balcony in 1964: flats and shops now. Two wings that match,
// either side of a rounded corner, each with an Art Deco relief from top to
// bottom. The relief is from Paora's photo of December 2025, after the hotel was
// repainted white and grey, set out with the council's aerial photos of 2022.
// The scaffolding in the court between the wings that month is left out, and so
// is the red sign there, which can't be read. Depths are guessed.

const WHITE = 0x9e9e9e;
const LINE = 0x7c7c7c;
const GREY = 0x626262;

/** The wings' faces stand out from the council's walls by this much. */
const FACE = 0.26;

const TOP = 24.28;

const pair = (from: number, to: number): Span[] => [
  [from, to],
  [-to, -from],
];

/** Half a relief's outline from its peak, out from the wing's middle. */
const OUTLINE: Span[] = [
  [0, 23.42],
  [1.68, 22.92],
  [2.02, 22.5],
  [2.02, 14.05],
  [2.26, 13.72],
  [3.35, 13.52],
  [3.6, 13.15],
  [3.6, 7.95],
  [3.9, 7.58],
  [4.85, 7.42],
  [5.08, 7.05],
  [5.08, 4.4],
];

/** Every window of a wing, from its middle. */
function windows(middle: number): Opening[] {
  const at = (spans: Span[], levels: Span[]) =>
    levels.flatMap((y) =>
      spans.map(([l, r]): Opening => ({ u: [middle + l, middle + r], y }))
    );

  return [
    ...at(
      [2.35, 2.9, 3.75, 4.3].flatMap((l) => pair(l, l + 0.34)),
      [
        [21.15, 22.1],
        [22.33, 22.72],
      ]
    ),
    ...at(
      [...pair(2.35, 3.2), ...pair(3.75, 4.57)],
      [
        [18.0, 19.55],
        [14.75, 16.3],
      ]
    ),
    ...at(
      [...pair(2.8, 3.17), ...pair(4.2, 4.57)],
      [
        [11.55, 13.1],
        [8.28, 9.83],
      ]
    ),
    ...at(
      [[-0.5, 0.5], ...pair(0.76, 1.14)],
      [
        [18.0, 19.55],
        [14.75, 16.3],
        [11.55, 13.1],
        [8.28, 9.83],
      ]
    ),
    ...at([[-0.5, 0.5]], [[21.15, 22.45]]),
    ...at(pair(0.76, 1.14), [[21.15, 21.95]]),
    ...at(
      [
        [-0.55, 0.55],
        ...pair(0.78, 1.35),
        ...[2.72, 3.42, 4.12].flatMap((l) => pair(l, l + 0.45)),
      ],
      [
        [4.62, 5.98],
        [6.25, 6.66],
      ]
    ),
  ];
}

/** The fans along the foot of a relief, as rings that lean to its middle. */
function fans(e: Elevation, middle: number) {
  const [low, high] = [3.42, 4.36];
  const tall = high - low - 0.12;

  e.b.use(GREY);
  e.block([middle - 4.6, middle + 4.6], [low - 0.06, high], FACE + 0.1);
  e.b.use(0xb4b4b4);

  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++)
      for (const radius of [0.34, 0.62, 0.9]) {
        const foot = middle + side * (0.14 + i * 1.1);

        const ring = Array.from({ length: 5 }, (_, k): Span[] => {
          const angle = (k / 4) * (Math.PI / 2);

          return [radius - 0.13, radius].map((r): Span => [
            foot + side * Math.sin(angle) * r * 1.12,
            low + Math.cos(angle) * r * (tall / 0.9),
          ]);
        });

        for (let k = 1; k < ring.length; k++)
          e.face(
            [ring[k - 1][0], ring[k - 1][1], ring[k][1], ring[k][0]].map(
              ([u, y]) => [u, y, FACE + 0.115] as const
            ),
            [0, 0, 1]
          );
      }
}

/** A wing's street face: its wall with the windows cut, and the relief on it. */
function wing(
  e: Elevation,
  glass: PaneBuilder,
  middle: number,
  [l, r]: Span,
  back: number
) {
  const holes = windows(middle);

  e.b.use(WHITE);
  e.skin([l, r], [4.3, TOP], FACE, holes);

  // Its top and sides, back to the council's wall.
  e.moulding(
    [l, r],
    [
      [FACE, TOP],
      [back - 0.3, TOP + 0.01],
    ],
    false
  );

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    e.face(
      [
        [u, 4.3, back],
        [u, 4.3, FACE],
        [u, TOP, FACE],
        [u, TOP, back],
      ],
      [side, 0, 0]
    );

  for (const hole of holes) {
    const wide = hole.u[1] - hole.u[0];

    e.glaze(glass, hole, {
      v: 0.1,
      across: wide > 0.95 ? 3 : wide > 0.7 ? 2 : 1,
      rise: hole.y[1] - hole.y[0] > 1.2 ? 1.05 : 0,
      lit: 0.4,
    });
  }

  relief(e, middle);
  fans(e, middle);
}

function relief(e: Elevation, middle: number) {
  const at = (u: number) => middle + u;

  // The stepped outline, one band from foot to foot.
  e.b.use(LINE);
  e.band(
    [
      ...OUTLINE.toReversed().map(([u, y]): Span => [at(-u), y]),
      ...OUTLINE.slice(1).map(([u, y]): Span => [at(u), y]),
    ],
    0.15,
    FACE + 0.14,
    FACE
  );

  // The tall arch inside it, with two uprights and a sill.
  const arch: Opening = {
    u: [at(-1.24), at(1.24)],
    y: [7.95, 22.6],
    rise: 1.24,
  };

  e.b.use(GREY);
  e.band(
    [[at(-1.24), 7.95], ...head(arch), [at(1.24), 7.95]],
    0.19,
    FACE + 0.16,
    FACE
  );
  e.block([at(-1.43), at(1.43)], [7.78, 7.98], FACE + 0.18, FACE);

  for (const u of [-0.63, 0.63])
    e.block([at(u - 0.11), at(u + 0.11)], [7.95, 22.4], FACE + 0.12, FACE);

  for (const [u, half] of [
    [-1.08, 0.13],
    [0, 0.25],
    [1.08, 0.13],
  ])
    e.block([at(u - half), at(u + half)], [7.25, 7.5], FACE + 0.1, FACE);

  // A pencil stands at each side, its point up.
  for (const u of [-2.05, 2.05])
    e.shape(
      [
        [at(u - 0.2), 4.5],
        [at(u + 0.2), 4.5],
        [at(u + 0.2), 12.95],
        [at(u), 13.4],
        [at(u - 0.2), 12.95],
      ],
      FACE + 0.3,
      FACE
    );

  // Tabs hang from the parapet, and longer ones make a crest at its middle.
  for (const u of [-4.2, -2.78, 2.78, 4.2])
    e.block([at(u - 0.13), at(u + 0.13)], [23.4, 24.2], FACE + 0.12, FACE);

  for (const u of [-1.35, -0.68, 0.68, 1.35])
    e.block([at(u - 0.09), at(u + 0.09)], [23.68, 24.2], FACE + 0.12, FACE);

  e.b.use(WHITE);
  e.block([at(-0.55), at(0.55)], [TOP, TOP + 0.38], FACE, FACE - 0.3);
  e.b.use(GREY);

  for (const [u, high] of [
    [-0.32, 24.72],
    [0, 24.98],
    [0.32, 24.72],
  ])
    e.block([at(u - 0.1), at(u + 0.1)], [23.75, high], FACE + 0.14, FACE - 0.1);
}

/** The lower walls: a string course, and small blocks over the windows. */
function podium(e: Elevation, [l, r]: Span, blocks: number[]) {
  e.b.use(GREY);
  e.moulding(
    [l, r],
    [
      [0, 3.4],
      [0.14, 3.42],
      [0.14, 3.86],
      [0, 3.9],
    ]
  );
  e.b.use(LINE);
  e.block([l, r], [4.3, 4.42], 0.1);
  e.b.use(GREY);

  for (const u of blocks) e.block([u - 0.2, u + 0.2], [7.85, 8.22], 0.1);
}

/** Willis Street's lower wall, whose line the wing over it keeps to as well. */
const SOUTH: Place = [8.894, 23.949];

/** The rounded corner, by its facets. */
const ROUND: Place[] = [
  [18.41, 2.36],
  [19.04, -0.22],
  [19.06, -2.5],
  [18.54, -4.33],
  [17.08, -7.16],
];

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const willis = new Elevation(b, SOUTH, ROUND[0]);
  const boulcott = new Elevation(b, [18.52, -4.32], [11.61, -15.75]);

  wing(willis, glass, 17.85, [12.3, 23.3], -0.36);
  wing(boulcott, glass, 7.65, [2.2, 13.1], 0);

  podium(
    willis,
    [0, 13.2],
    [1.5, 2.15, 2.8, 4.45, 5.1, 6.2, 6.85, 7.5, 8.75, 10.6, 11.25, 11.9]
  );
  podium(willis, [22.5, willis.length], []);

  for (let i = 1; i < ROUND.length; i++) {
    const facet = new Elevation(b, ROUND[i - 1], ROUND[i]);
    const middle = facet.length / 2;

    podium(
      facet,
      [0, facet.length],
      i === 4 ? [0.5, 1.15, 1.8] : [middle - 0.66, middle, middle + 0.66]
    );
  }

  // The flagpole on the corner, on its block.
  b.use(WHITE);
  b.box([17.75, 9, -1.75], [18.65, 9.75, -0.95]);
  b.use(GREY);
  b.box([17.7, 9.75, -1.8], [18.7, 9.87, -0.9]);
  b.use(0xc0c0c0);
  b.cylinder([18.2, 9.8, -1.35], [18.2, 16.4, -1.35], 0.06);

  // The sign over the way in, on the canopy's edge in Boulcott Street.
  b.use(0xc0c0c0);
  boulcott.block([8.3, 11.4], [-0.15, 1.3], 3.06, 2.85);
  b.use(0x4c4c4c);
  boulcott.block([6.2, 8.25], [-0.15, 1.3], 3.06, 2.85);
  boulcott.block([11.45, 13.2], [-0.15, 1.3], 3.06, 2.85);
  boulcott.letters("ST GEORGE", [9.85, 0.74, 3.06], 0.38, { depth: 0.03 });
  boulcott.letters("WELLINGTON", [9.85, 0.08, 3.06], 0.31, {
    weight: 0.11,
    depth: 0.03,
  });

  return { solid: b.build(), glass: glass.build() };
}

export const hotelStGeorge: Civic = {
  id: "hotelStGeorge",
  name: "Hotel St George",
  osm: 261153436,
  site: [1748575.1, 5427621, 10.7],
  create,
};
