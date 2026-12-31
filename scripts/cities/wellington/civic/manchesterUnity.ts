import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { windows } from "./terraceParts";
import type { Civic } from "./types";

// The Manchester Unity Building, of about 1967, eight floors over Lambton Quay
// and five over The Terrace behind it. Both fronts are pale tiles cut into tall
// lozenges, with a window shaped like a coffin lid between each four and a
// small boss in the middle of each. A verandah folded like paper runs over the
// shops on the quay. They're fronts on the council's block, which has the
// folded roof and the white lift tower already.
//
// Off a view from the quay by Panamitsu on Wikimedia Commons (2026) and street
// photos by Alixun on Panoramax (2025). The windows' shapes and both fronts'
// heights are off the council's photos of 2022.
//
// Guessed: the shops on both streets behind their signs, and the floor set back
// at the top. The society's sign on the tower is left off.

const TILE = 0x929292;
const FRAME = 0xa8a8a8;
const PANEL = 0x505050;
const BAR = 0xa0a0a0;
const EDGE = 0xb4b4b4;
const SOFFIT = 0x929292;
const MOSS = 0x5c5c5c;
const DARK = 0x444444;

/** From the plate behind the windows to the face of the tiles, m out. */
const [BACK, FACE] = [0.05, 0.24];

/** From one floor to the next, and from one window to the next. */
const [STOREY, PITCH] = [3.13, 1.585];

/** A window's half width at heights over its widest part's middle. */
const SHAPE: Span[] = [
  [-1.64, 0.2],
  [-0.3, 0.49],
  [0.3, 0.49],
  [1.4, 0.23],
];

/**
 * A front of lozenges: tiles in front, cut to the windows' outline, and plain
 * strips of glass and panel behind them that only show through the cuts.
 */
function lozenges(
  e: Elevation,
  glass: PaneBuilder,
  first: number,
  middles: number[],
  [low, high]: Span
) {
  const { b } = e;
  const columns = Array.from({ length: 9 }, (_, i) => first + i * PITCH);
  const [l, r] = [first - 0.6, first + 8 * PITCH + 0.6];
  b.use(PANEL);
  patch(e, [l, r], [low + 0.3, high], BACK);
  windows(
    e,
    glass,
    columns.flatMap((u) =>
      middles.map((y): Opening => ({
        u: around(u, 0.49),
        y: [y - 0.75, y + 1.05],
      }))
    ),
    { v: BACK + 0.07, across: 1, lit: 0.4 }
  );

  for (const y of middles) {
    // The rails of the small lights that open, low in each window.
    b.use(BAR);

    for (const at of [y - 0.46, y - 0.75])
      patch(e, [l, r], around(at, 0.045), BACK + 0.09);

    // The tiles, floor by floor, from one column's outline to the next's.
    b.use(TILE);

    for (let k = 1; k < SHAPE.length; k++) {
      const [[under, narrow], [over, wide]] = [SHAPE[k - 1], SHAPE[k]];

      for (let i = 0; i <= columns.length; i++) {
        const start = i > 0;
        const end = i < columns.length;
        const from = start ? columns[i - 1] : 0;
        const to = end ? columns[i] : e.length;

        e.face(
          [
            [from + (start ? narrow : 0), y + under, FACE],
            [to - (end ? narrow : 0), y + under, FACE],
            [to - (end ? wide : 0), y + over, FACE],
            [from + (start ? wide : 0), y + over, FACE],
          ],
          [0, 0, 1]
        );
      }
    }

    patch(e, [0, e.length], [y + 1.4, y + STOREY - 1.64], FACE);

    // Each window's deep edges.
    b.use(FRAME);

    for (const u of columns)
      for (const side of [-1, 1])
        for (let k = 1; k < SHAPE.length; k++) {
          const [p, q] = [SHAPE[k - 1], SHAPE[k]];
          e.face(
            [
              [u + side * p[1], y + p[0], BACK],
              [u + side * p[1], y + p[0], FACE],
              [u + side * q[1], y + q[0], FACE],
              [u + side * q[1], y + q[0], BACK],
            ],
            [-side, 0, 0]
          );
        }

    b.use(EDGE);

    for (const u of columns.slice(0, -1))
      e.disc(u + PITCH / 2, y - STOREY / 2 + 0.02, 0.1, FACE + 0.03, {
        sides: 6,
      });
  }

  const [top, bottom] = [
    Math.max(...middles) + 1.4,
    Math.min(...middles) - 1.64,
  ];

  b.use(TILE);
  patch(e, [0, e.length], [low, bottom], FACE);

  if (high > top) patch(e, [0, e.length], [top, high], FACE);

  // Its ends, and its coping.
  for (const u of [0, e.length])
    e.face(
      [
        [u, low, 0],
        [u, low, FACE],
        [u, high, FACE],
        [u, high, 0],
      ],
      [u ? 1 : -1, 0, 0]
    );

  b.use(EDGE);
  e.block([-0.05, e.length + 0.05], [high, high + 0.18], FACE + 0.08, -0.3);
}

/** The folded verandah: three gables over the pavement, and a flat end. */
function folds(e: Elevation) {
  const { b } = e;
  const out = 2.85;
  const [valley, peak, thick] = [-2.3, -1.3, 0.2];
  const wide = (e.length - 1.5) / 3;

  const line: Span[] = [
    [0, valley + 0.25],
    [1.15, valley + 0.25],
    [1.5, valley],
    ...[0, 1, 2].flatMap((i): Span[] => [
      [1.5 + (i + 0.5) * wide, peak],
      [1.5 + (i + 1) * wide, valley],
    ]),
  ];

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const way: Vec = [p[1] - q[1], q[0] - p[0], 0];
    b.use(MOSS);
    e.face(
      [
        [p[0], p[1], 0],
        [q[0], q[1], 0],
        [q[0], q[1], out],
        [p[0], p[1], out],
      ],
      way
    );
    b.use(SOFFIT);
    e.face(
      [
        [p[0], p[1] - thick, 0],
        [q[0], q[1] - thick, 0],
        [q[0], q[1] - thick, out],
        [p[0], p[1] - thick, out],
      ],
      [-way[0], -way[1], 0]
    );
    b.use(EDGE);
    e.face(
      [
        [p[0], p[1] - thick, out],
        [q[0], q[1] - thick, out],
        [q[0], q[1] + 0.03, out],
        [p[0], p[1] + 0.03, out],
      ],
      [0, 0, 1]
    );
  }

  // The dark ends of each gable, back over the shops.
  b.use(TILE);

  for (let i = 0; i < 3; i++) {
    const l = 1.5 + i * wide;
    e.face(
      [
        [l, valley - thick, 0.3],
        [l + wide, valley - thick, 0.3],
        [l + wide / 2, peak - thick, 0.3],
      ],
      [0, 0, 1]
    );
  }

  b.use(0x808080, 0xffffff);

  for (let i = 0; i < 3; i++) {
    const u = 1.5 + (i + 0.5) * wide;
    e.face(
      [
        [u - 0.6, peak - thick - 0.3, 1.3],
        [u + 0.6, peak - thick - 0.3, 1.3],
        [u + 0.6, peak - thick - 0.3, 1.42],
        [u - 0.6, peak - thick - 0.3, 1.42],
      ],
      [0, -1, 0]
    );
  }
}

/** Shops between pale piers, each under a board left plain. */
function shops(
  e: Elevation,
  glass: PaneBuilder,
  piers: number[],
  [low, sill, head, top]: [number, number, number, number]
) {
  const { b } = e;
  b.use(DARK);
  patch(e, [0, e.length], [low, top], 0.03);

  for (let i = 1; i < piers.length; i++) {
    const [l, r] = [piers[i - 1] + 0.28, piers[i] - 0.28];
    windows(e, glass, [{ u: [l, r], y: [sill, head] }], {
      v: 0.12,
      across: Math.max(2, Math.round((r - l) / 1.1)),
      lit: 1,
      glow: 0x98,
      behind: 0x4a,
    });
    b.use(i % 2 ? DARK : 0x7c7c7c);
    e.block([l, r], [head + 0.05, top - 0.1], 0.3, 0);
  }

  b.use(EDGE);

  for (const u of piers) {
    const middle = Math.min(Math.max(u, 0.25), e.length - 0.25);
    e.block(around(middle, 0.25), [low, top], 0.28, 0, "upright");
  }
}

export const manchesterUnity: Civic = {
  id: "manchester-unity",
  name: "Manchester Unity Building",
  osm: 596352974,
  site: [1748693.7, 5428591.6, 7.4],
  gone: [
    // The verandah on the quay, which the council has as scraps of a slab.
    {
      outline: [
        [15.3, -8.1],
        [18.7, -7.5],
        [16.1, 8.8],
        [12.3, 8.4],
      ],
      high: 2,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const quay = new Elevation(b, [12.82, 8.1], [15.42, -7.9]);
    const terrace = new Elevation(b, [-10.92, -11.9], [-13.35, 3.2]);

    lozenges(
      quay,
      glass,
      1.42,
      Array.from({ length: 8 }, (_, i) => 24.5 - i * STOREY),
      [-2.5, 25.9]
    );
    lozenges(
      terrace,
      glass,
      1.02,
      Array.from({ length: 5 }, (_, i) => 27.35 - i * STOREY),
      [12.75, 28.95]
    );

    folds(quay);

    // The end of the verandah next door, a little higher than this one.
    const next = new Elevation(b, [15.5, -8], [18.55, -7.38]);
    b.use(SOFFIT);
    patch(next, [0, next.length], [-1.8, -0.9], 0.02);
    shops(
      quay,
      glass,
      [0, 4.1, 8.2, 12.2, quay.length],
      [-8, -5.3, -3.2, -2.4]
    );

    // The Terrace: a strip of windows over the verandah, and doors under it.
    b.use(TILE);
    patch(terrace, [0, terrace.length], [10.7, 12.75], 0.12);
    windows(
      terrace,
      glass,
      Array.from({ length: 8 }, (_, i): Opening => ({
        u: [0.5 + i * 1.82, 2.1 + i * 1.82],
        y: [11.15, 12.35],
      })),
      { v: 0.18, across: 2, lit: 0.6, sill: EDGE, face: 0.12 }
    );
    shops(
      terrace,
      glass,
      [0, 3.8, 7.6, 11.4, terrace.length],
      [4, 8, 9.75, 10.2]
    );

    // The floor set back at the top, all windows.
    const top = new Elevation(b, [11.62, 5.1], [13.42, -6.4]);
    b.use(EDGE);
    patch(top, [0, top.length], [25.9, 28.9], 0.05);

    for (const [l, r] of [
      [0.3, 3.8],
      [4, 7.6],
      [7.8, top.length - 0.3],
    ])
      windows(top, glass, [{ u: [l, r], y: [26.8, 28.5] }], {
        v: 0.1,
        across: 4,
        rows: 2,
        lit: 0.6,
      });

    b.use(BAR);
    bar(top, [-0.2, top.length + 0.2], [28.75, 28.98], 0.35, 0);

    for (const [p, q] of [
      [
        [10.05, 2.2],
        [11.15, -4.7],
      ],
      [
        [-10.55, -8.1],
        [-11.95, 1],
      ],
    ] satisfies [Span, Span][]) {
      const e = new Elevation(b, p, q);
      windows(e, glass, [{ u: [0.1, e.length - 0.1], y: [29, 30.9] }], {
        v: 0.09,
        across: 6,
        lit: 0.7,
      });
    }

    return { solid: b.build(), glass: glass.build() };
  },
};
