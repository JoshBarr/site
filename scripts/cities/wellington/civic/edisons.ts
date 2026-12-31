import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { allGlass, pierced, steel } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { Panes } from "./quayParts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Edisons, 40 to 44 Cuba Street: flats since 2022, and Electricity House from
// 1935, when the city's own power department had it. Four storeys of white
// plaster over a shop: two wide steel windows a floor with a pier between
// them, and a column of small new windows on either side.
//
// The council's block is behind it, with its roof. The front is off a letting
// agent's photo of about 2023, squared up to the block's own width and height,
// with the verandah and the way in off a reader's photos of 2024.
//
// Guessed: the shop's windows, which a container stood in front of, and how
// far things stand out. The music shop's name is left off, as it's a chain's,
// and the container too, which has gone from place to place on the street.

const WHITE = 0xbcbcbc;
const SHADED = 0xa6a6a6;
const JOINT = 0x9a9a9a;
const STEEL = 0x3e3e3e;
const BAND = 0x5a5a5a;
const LETTER = 0xc8c8c8;
const STRIPE = 0x8c8c8c;
const BOARD = 0x464646;
const OCHRE = 0x7c7c7c;

const FACE = 0.38;
const INNER = 0.18;
const GLASS = 0.11;
const LENGTH = 19.57;
const TOP = 20.6;

const foot = (u: number) => -1.1 - 0.031 * u;

const FLOORS: Span[] = [
  [6.15, 8.2],
  [9.7, 11.8],
  [13.25, 15.1],
  [16.6, 18.35],
];

const WIDE: Span[] = [
  [5.45, 9],
  [10.2, 13.75],
];

/** What the wide windows are sunk in, either side of the pier. */
const RECESSES = WIDE.map(([l, r]): Opening => ({
  u: [l - 0.02, r + 0.02],
  y: [FLOORS[0][0] - 0.12, 18.72],
}));

const SMALL_ROWS: Span[] = [
  [6.2, 7.3],
  [9.85, 10.95],
  [13.5, 14.62],
  [16.8, 17.95],
];

const SMALL = SMALL_ROWS.flatMap((y) =>
  [
    [2, 3.05],
    [16.02, 17.15],
  ].map(([l, r]): Opening => ({ u: [l, r], y }))
);

function wide(front: Elevation, glass: Panes) {
  const { b } = front;

  for (const recess of RECESSES) {
    const { u } = recess;
    const holes = FLOORS.map((y): Opening => ({ u, y }));
    b.use(WHITE);
    pierced(front, u, recess.y, INNER, holes, GLASS - 0.05);

    for (const [i, hole] of holes.entries()) {
      const [low, high] = hole.y;
      steel(front, glass, hole, {
        v: GLASS,
        grid: [6, 1],
        behind: 0x2e,
        lit: 0.7,
        glow: 0x90,
      });
      b.use(STEEL);

      for (let k = 1; k < 6; k++)
        patch(
          front,
          around(u[0] + ((u[1] - u[0]) * k) / 6, 0.028),
          hole.y,
          GLASS + 0.02
        );

      const line = high - (high - low) * 0.26;
      patch(front, u, [line - 0.035, line + 0.035], GLASS + 0.02);
      patch(front, u, [low, low + 0.07], GLASS + 0.02);
      patch(front, u, [high - 0.06, high], GLASS + 0.02);
      b.use(WHITE);
      bar(front, u, [low - 0.14, low], FACE - 0.02, INNER);

      if (i === FLOORS.length - 1) continue;

      // Two more ledges between one window's head and the next one's sill.
      const next = FLOORS[i + 1][0];
      b.use(SHADED);
      patch(front, u, [high + 0.32, next - 0.5], INNER + 0.012);
      b.use(WHITE);
      bar(front, u, [high + 0.1, high + 0.3], FACE - 0.08, INNER);
      bar(front, u, [next - 0.52, next - 0.42], INNER + 0.07, INNER);
    }
  }

  // The pier's cap, just under the top of the recess.
  b.use(WHITE);
  front.block([8.98, 10.22], [18.02, 18.72], FACE + 0.1, FACE - 0.2);
  front.block([8.94, 10.26], [18.64, 18.76], FACE + 0.16, FACE - 0.2);
}

function sides(front: Elevation, glass: Panes) {
  const { b } = front;

  for (const hole of SMALL) {
    const { u, y } = hole;
    steel(front, glass, hole, { v: FACE - 0.1, grid: [2, 1], lit: 0.4 });
    b.use(STEEL);

    for (const at of [u[0] + 0.035, (u[0] + u[1]) / 2, u[1] - 0.035])
      patch(front, around(at, 0.035), y, FACE - 0.08);

    for (const at of [y[0] + 0.035, y[1] - 0.035])
      patch(front, u, around(at, 0.035), FACE - 0.08);
  }

  // Raised edges beside the small windows, and the joints between panels.
  b.use(WHITE);

  for (const u of [1.84, 3.16, 15.88, 17.28])
    front.block(around(u, 0.05), [5.95, 20.2], FACE + 0.05, FACE, "upright");

  b.use(JOINT);

  for (const y of [9.45, 13.05, 16.45])
    for (const u of [
      [0, 1.79],
      [3.21, 5.35],
      [13.85, 15.83],
      [17.33, LENGTH],
    ] satisfies Span[])
      patch(front, u, around(y, 0.02), FACE + 0.006);

  // Downpipes, with their boxes.
  b.use(SHADED);

  for (const [u, top] of [
    [1.12, 18.6],
    [17.92, 18.7],
  ]) {
    front.block(around(u, 0.05), [5.7, top], FACE + 0.11, FACE, "upright");
    front.block(around(u, 0.13), [top - 0.05, top + 0.25], FACE + 0.2, FACE);
  }
}

/** The painted band over the verandah, in a raised frame. */
function band(front: Elevation) {
  const { b } = front;
  const span: Span = [0.4, LENGTH - 0.75];
  const heights: Span = [2.6, 5.45];
  b.use(BAND);
  patch(front, span, heights, FACE + 0.012);
  b.use(WHITE);
  front.block([span[0] - 0.3, span[1] + 0.3], [5.45, 5.72], FACE + 0.18, FACE);

  for (const u of [span[0] - 0.15, span[1] + 0.15])
    front.block(around(u, 0.15), [2.6, 5.45], FACE + 0.14, FACE, "upright");

  for (const [tone, off] of [
    [LETTER, 0],
    [STRIPE, 0.14],
    [0x6c6c6c, 0.28],
  ]) {
    b.use(tone);
    front.band(
      [
        [span[0], 3.42 + off],
        [10.55, 3.42 + off],
        [12, 4.4 + off],
        [span[1], 4.4 + off],
      ],
      0.1,
      FACE + 0.02,
      FACE + 0.013,
      false
    );
  }

  b.use(LETTER);
  patch(front, [3.5, 8.2], [4.86, 4.9], FACE + 0.022);
  patch(front, [3.5, 8.2], [3.98, 4.02], FACE + 0.022);
  patch(front, [5.8, 5.84], [4.9, 5.4], FACE + 0.022);
  patch(front, [5.8, 5.84], [3.12, 3.98], FACE + 0.022);
  [..."EDISONS"].forEach((letter, i) =>
    front.letters(letter, [3.95 + i * 0.64, 4.2, FACE + 0.02], 0.46, {
      weight: 0.12,
      depth: 0.012,
      flat: true,
    })
  );

  // The flats' heat pumps, on the verandah's roof.
  for (const u of [11.9, 13.2, 14.6, 16, 17.7]) {
    b.use(u > 17 ? 0xb0b0b0 : 0x686868);
    front.block(around(u, 0.4), [3.34, 4.02], FACE + 0.55, FACE + 0.2);
    b.use(0x4a4a4a);
    front.disc(u - 0.1, 3.68, 0.24, FACE + 0.556, { sides: 8 });
  }
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  shops(
    front,
    glass,
    [
      { span: [5.55, 7.15], door: [5.65, 6.9], seed: 9 },
      { span: [7.7, 13], seed: 14 },
      { span: [13.5, 18.8], door: [13.6, 14.7], seed: 23 },
    ],
    {
      foot,
      top: 1.75,
      v: FACE,
      tone: BOARD,
      frame: STEEL,
      riser: 0.5,
      back: -0.28,
    }
  );

  // The white wall at the flats' own end, with their door and a poster case.
  b.use(WHITE);
  patch(front, [0, 5.2], [-1.6, 2.6], FACE + 0.015);
  front.block([1.72, 1.86], [foot(1.8), 1.6], FACE + 0.05, FACE);
  b.use(0x424242, 0x1c1c1c);
  patch(front, [0.6, 1.7], [foot(1.7), 1.45], FACE + 0.02);
  b.use(0x5c5c5c);
  front.block([2.1, 4.05], [0.2, 1.5], FACE + 0.08, FACE);
  b.use(0x8a8a8a, 0x2a2a2a);
  patch(front, [2.2, 3.95], [0.3, 1.4], FACE + 0.086);

  verandah(front, [-0.02, LENGTH], {
    out: 2.55,
    edge: [2.42, 2.98],
    soffit: 2.5,
    from: FACE,
    board: BOARD,
    under: 0xa0a0a0,
    lamps: [3.4, 7, 10.6, 14.2, 17.6],
  });
  b.use(OCHRE);
  front.block([-0.03, 2.75], [2.41, 2.99], 2.61, 2.48);
}

function create() {
  const b = new ModelBuilder();
  const shown = new PaneBuilder();
  const glass = new Panes();
  const front = new Elevation(b, [3.8, 17], [11.7, -0.9]);

  b.use(WHITE);
  pierced(front, [0, LENGTH], [2.1, TOP], FACE, [...RECESSES, ...SMALL], INNER);
  ends(front, [0, LENGTH], [-2, TOP], FACE);
  front.block([-0.02, LENGTH + 0.02], [20.22, TOP + 0.04], FACE + 0.08, -0.3);
  wide(front, glass);
  sides(front, glass);
  band(front);
  street(front, shown);

  return { solid: b.build(), glass: allGlass(shown, glass) };
}

export const edisons: Civic = {
  id: "edisons",
  name: "Edisons, 40 Cuba Street",
  osm: 268547083,
  site: [1748797.6, 5427476.8, 4.2],
  // The council's verandah, a slab.
  gone: [
    {
      outline: [
        [2.9, 16.6],
        [10.7, -1.3],
        [14.6, 0.2],
        [6.6, 18.6],
      ],
      high: 3.6,
    },
  ],
  create,
};
