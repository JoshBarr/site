import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import {
  arc,
  casement,
  curved,
  type Frame,
  frame,
  patch,
  seamless,
  type Window,
} from "./orientalParts";
import { PaneBuilder } from "./shapes";
import { run } from "./southParts";
import type { Civic } from "./types";

// Olympus Apartments, 280 Oriental Parade, at the corner of Grass Street:
// four floors of white plaster wrapped round a curved corner, a ledge over
// each row of windows, raised bands under the corner's, and a pointed stair
// tower with a stepped crown on the Grass Street side.
//
// Both fronts and the corner are off Tom Ackroyd's photo of 2020 on Wikimedia
// Commons, measured against the council's side photos of 2022, which the two
// plain sides at the back are off too. The walls behind and the rooms on the
// roof are the council's block.
//
// Guessed: the door at the foot of the stairs, behind a tree in every photo.

const WHITE = 0xb2b2b2;
const BLUE = 0x8e8e8e;
const DEEP = 0x707070;
const BASE = 0x5e5e5e;
const PAINT = 0xc0c0c0;

/** The heads of each floor's windows, right under its ledge. */
const HEADS = [3, 5.97, 8.94, 11.91] as const;
const TALL = 1.38;
const TOP = 13.8;

interface Kit {
  b: ModelBuilder;
  f: Frame;
  glass: PaneBuilder;
  /** Panes that bend round a corner. */
  bent: PaneBuilder;
}

/** The corner's curve: its middle, how far out it is, and where it runs. */
const MIDDLE: Span = [2.72, 5.36];
const ROUND = 1.97;
const CURVE = arc(MIDDLE, [ROUND, ROUND], [84, -12], 12);

/** The parade's front, the corner, and Grass Street's as far as the tower. */
const PARADE: Span = [-9.83, 7.25];
const TURN: Span = [4.39, 4.35];
const END: Span = [-0.49, -11.15];

const SASH: Window = { paint: PAINT, wide: 0.05, out: 0.03, sill: 0.09 };
const BARRED: Window = { ...SASH, rails: [0.25, 0.5, 0.75] };

function fronts(kit: Kit) {
  const { b, f, glass } = kit;
  const parade = f.wall(PARADE, [2.3, PARADE[1]]);
  const grass = f.wall(TURN, END);

  /** A point some way along Grass Street's front. */
  const along = (t: number): Span => [
    TURN[0] + ((END[0] - TURN[0]) * t) / grass.length,
    TURN[1] + ((END[1] - TURN[1]) * t) / grass.length,
  ];

  const places = (line: readonly Span[]) => line.map(([u, v]) => f.place(u, v));
  const whole = places([PARADE, [2.3, 7.25], ...CURVE, TURN, END]);
  const first = places([PARADE, [2.3, 7.25], ...CURVE, TURN, along(6.1)]);
  const second = places([along(8.5), END]);

  for (const [tone, low, high] of [
    [BASE, -1.7, 0.95],
    [WHITE, 0.95, 12.3],
    [BLUE, 12.3, TOP],
  ]) {
    b.use(tone);
    run(b, whole, [
      [0, low],
      [0, high],
    ]);
  }

  b.use(PAINT);
  run(b, whole, [
    [0, TOP - 0.08],
    [0.05, TOP - 0.06],
    [0.05, TOP + 0.02],
    [-0.3, TOP + 0.03],
  ]);

  for (const head of HEADS)
    for (const path of [first, second])
      for (const [tone, profile] of [
        [
          0x868686,
          [
            [0, head + 0.03],
            [0.32, head + 0.09],
          ],
        ],
        [
          0x949494,
          [
            [0.32, head + 0.09],
            [0.34, head + 0.2],
            [0.12, head + 0.36],
            [0, head + 0.42],
          ],
        ],
      ] satisfies [number, Span[]][]) {
        b.use(tone);
        run(b, path, profile);
      }

  // Each window is a big pane between two narrow barred ones.
  const triple = (
    e: Elevation,
    y: Span,
    [l, r]: Span,
    side: number,
    gap = 0.04
  ) => {
    for (const u of [
      [l, l + side],
      [r - side, r],
    ] satisfies Span[])
      casement(e, glass, { u, y }, BARRED);

    casement(e, glass, { u: [l + side + gap, r - side - gap], y }, SASH);
  };

  for (const head of HEADS) {
    const y: Span = [head - TALL, head];
    triple(parade, y, [0.75, 3.05], 0.46);
    triple(parade, y, [4.6, 8.05], 0.5, 0.42);
    triple(parade, y, [9.6, 12.02], 0.5);
    casement(grass, glass, { u: [0.08, 1.28], y }, { ...BARRED, bars: [0.5] });
    triple(grass, y, [2.85, 5.28], 0.44);
    triple(grass, y, [9.3, 11.7], 0.44);
    casement(grass, glass, { u: [13.2, 14.42], y }, { ...BARRED, bars: [0.5] });

    corner(kit, head);
  }

  // Downpipes, from the ledge under the parapet.
  b.use(BLUE);

  for (const u of [1.82, 5.95, 12.45])
    grass.block([u - 0.05, u + 0.05], [0.4, 12], 0.09, 0, "upright");

  tower(kit, grass);
}

/** Three tall windows round the corner, and the bands under them. */
function corner({ b, f, bent }: Kit, head: number) {
  const sill = head - TALL;

  const bow = (from: number, to: number, off: number, steps: number) =>
    arc(MIDDLE, [ROUND + off, ROUND + off], [from, to], steps);

  const part = (from: number, to: number, off: number, steps: number) =>
    bow(from, to, off, steps).map(([u, v]) => f.place(u, v));

  [66, 36, 6].forEach((angle) => {
    curved(b, f, bent, bow(angle + 9.5, angle - 9.5, 0.01, 2), [sill, head], {
      paint: PAINT,
      rails: [0.25, 0.5, 0.75],
      seed: head + 5,
    });
    b.use(PAINT);

    for (const side of [-1, 1])
      run(b, part(angle + side * 9.5 + 1, angle + side * 9.5 - 1, 0, 1), [
        [0, sill],
        [0.05, sill],
        [0.05, head],
      ]);
  });

  // Square piers between them.
  b.use(WHITE);

  for (const angle of [51, 21])
    run(b, part(angle + 3.2, angle - 3.2, 0, 1), [
      [0, sill],
      [0.14, sill],
      [0.14, head + 0.05],
    ]);

  b.use(0xb4b4b4);
  run(b, part(80, -8, 0, 10), [
    [0, sill - 0.12],
    [0.17, sill - 0.1],
    [0.18, sill],
    [0, sill + 0.01],
  ]);

  if (head === HEADS[0]) return;

  for (const [i, drop] of [0.18, 0.42, 0.66].entries()) {
    b.use(i % 2 ? BLUE : DEEP);
    run(b, part(88, -14, 0, 10), [
      [0, sill - drop - 0.14],
      [0.1, sill - drop - 0.13],
      [0.1, sill - drop],
      [0, sill - drop + 0.02],
    ]);
  }

  if (head !== HEADS[1]) return;

  // The name, a letter at a time round the curve.
  b.use(0x3c3c3c);

  [..."OLYMPUS"].forEach((letter, i) => {
    const angle = ((36 - (i - 3) * 6.4) * Math.PI) / 180;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const [u, v] = [MIDDLE[0] + c * ROUND, MIDDLE[1] + s * ROUND];
    const e = f.wall([u - s / 2, v + c / 2], [u + s / 2, v - c / 2]);
    e.letters(letter, [0.5, HEADS[0] + 0.47, 0.03], 0.26, {
      depth: 0.01,
      flat: true,
      weight: 0.22,
    });
  });
}

/** The stairs: a point of glass on a pier, under a crown of stepped fins. */
function tower({ b, glass }: Kit, wall: Elevation) {
  const middle = 7.3;
  b.use(WHITE);
  wall.block([middle - 1.12, middle + 1.12], [-0.6, 14.05], 0.14);

  for (const [half, out, top] of [
    [0.84, 0.26, 14.2],
    [0.56, 0.38, 14.35],
    [0.28, 0.5, 14.5],
  ])
    wall.block([middle - half, middle + half], [12.1, top], out);

  const points: readonly [number, number][] = [
    [middle - 0.84, 0.13],
    [middle, 0.72],
    [middle + 0.84, 0.13],
  ];

  const path = points.map(([u, v]) => wall.place(u, v));
  b.use(WHITE);
  run(b, path, [
    [-0.2, 3.35],
    [0, 3.4],
    [0, 12],
  ]);
  b.use(0xb4b4b4);

  for (const y of [3.3, 11.92])
    run(b, path, [
      [0, y],
      [0.12, y + 0.05],
      [0.12, y + 0.2],
      [-0.4, y + 0.24],
    ]);

  for (const [from, to] of [
    [path[0], path[1]],
    [path[1], path[2]],
  ]) {
    const e = new Elevation(b, from, to);

    [4.5, 7.42, 10.38].forEach((y, i) => {
      casement(
        e,
        glass,
        { u: [0.12, e.length - 0.1], y: [y, y + 1.36] },
        { ...SASH, wide: 0, bars: [0.5], rails: [0.25, 0.5, 0.75], seed: i + 9 }
      );
      b.use(BLUE);
      patch(e, [0.1, e.length - 0.1], [i ? y - 1.42 : 3.6, y - 0.14], 0.012);
    });
  }

  // The way in, under the point.
  casement(
    wall,
    glass,
    { u: [middle - 0.62, middle + 0.62], y: [-0.2, 2.6] },
    {
      ...SASH,
      paint: 0x5c5c5c,
      trim: 0xb4b4b4,
      bars: [0.5],
      rails: [0.78],
      wide: 0.1,
      sill: 0,
      frame: 0.1,
      v: 0.14,
      lit: 1,
      glow: 0xa0,
    }
  );
}

/** The two sides at the back, plain walls with small barred windows. */
function backs({ f, glass }: Kit) {
  const lane = f.wall([-10.9, -11.24], [-10.95, -3.91]);
  const inner = f.wall([-9.78, -3.89], [-9.85, 7.12]);
  const rear = f.wall([-0.5, -11.18], [-10.87, -11.26]);

  for (const head of HEADS) {
    const row = (e: Elevation, spans: readonly Span[], drop = 0, tall = 1) => {
      for (const u of spans)
        casement(
          e,
          glass,
          { u, y: [head - drop - tall, head - drop] },
          { ...SASH, bars: u[1] - u[0] > 0.7 ? [0.5] : [], rails: [0.5] }
        );
    };

    row(lane, [
      [1.55, 2.85],
      [4.8, 5.6],
    ]);
    row(inner, [
      [0.25, 0.9],
      [3.95, 4.6],
      [5.1, 6],
      [6.6, 7.1],
    ]);
    row(inner, [[1.65, 2.65]], 0.95);
    row(inner, [[8.6, 9.4]], 0, 1.25);
    row(rear, [[4.2, 4.85]], 0.1, 1.05);
    row(rear, [[7.1, 9.5]], 0.1, 1.25);

    if (head === HEADS[3])
      row(
        rear,
        [
          [1.55, 2.1],
          [2.4, 2.9],
        ],
        0.1,
        1.2
      );
  }
}

export const olympusApartments: Civic = {
  id: "olympus-apartments",
  name: "Olympus Apartments",
  osm: 1137778979,
  site: [1750444.8, 5427400.6, 2.7],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const bent = new PaneBuilder();
    const kit = { b, f: frame(b, -150), glass, bent };

    fronts(kit);
    backs(kit);

    return { solid: b.build(), glass: seamless(glass, bent) };
  },
};
