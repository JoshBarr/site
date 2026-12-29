import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import {
  arc,
  boarded,
  box,
  casement,
  darker,
  type Frame,
  frame,
  level,
  patch,
  post,
  railing,
  ribbon,
  type Window,
} from "./orientalParts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { run } from "./southParts";
import type { Civic } from "./types";

// The Seven Houses, or Painted Ladies, at 188 to 200 Oriental Parade: Joshua
// Charlesworth's two-storey timber houses of 1906, each with a bay and a gable
// or a balcony of its own, over garages dug in at the footpath since.
//
// Six of the fronts are off Tom Ackroyd's photo from the street on Wikimedia
// Commons, measured against the council's blocks; no. 200's is off a street
// photo of 2025 on Panoramax and the residents' association's of 2020, and
// no. 198's off an agent's photo from the air. Their roofs, sides and backs
// are the council's blocks. It's numbered here from no. 200, on the left, to
// no. 188.
//
// Guessed: how deep the porches of nos. 194 and 200 go, and the greys of
// no. 200, whose photos are all in shade or full sun.

interface Kit {
  b: ModelBuilder;
  f: Frame;
  glass: PaneBuilder;
}

const WHITE = 0xc0c0c0;
const IRON = 0x464646;

/** The drawn footpath along the garages, a little into the ground. */
const PATH: readonly Span[] = [
  [-6, -3.5],
  [6, -4.1],
  [18, -4.6],
  [30, -4.95],
  [58, -5.05],
];

const path = (u: number) => {
  const i = Math.max(
    1,
    PATH.findIndex(([at]) => at >= u)
  );

  const [[p, y], [q, z]] = [PATH[i - 1], PATH[i]];

  return y + ((z - y) * (u - p)) / (q - p);
};

/** What's sunk in a front along the footpath: a garage's door, or a gate. */
interface Way {
  u: Span;
  tone: number;
  /** A gate of iron bars, not a door of slats. */
  gate?: boolean;
}

interface Terrace {
  u: Span;
  /** How far out it is, and what it goes back to. */
  v: Span;
  /** Its wall's top, and the ground behind that. */
  top: number;
  floor: number;
  tone: number;
  head?: number;
  ways?: readonly Way[];
  /** Iron along its top, this high. */
  fence?: { high: number; tone: number; u?: Span };
}

/** A walled garden over a garage. Returns its front, to put more on. */
function terrace(
  { b, f }: Kit,
  { u: [l, r], v: [back, v], top, floor, tone, head, ways = [], fence }: Terrace
) {
  const e = f.front(v);
  const foot = Math.min(path(l), path(r));
  const high = head ?? top - 1;

  const holes = ways.map((way) => ({
    u: way.u,
    y: [foot, high] satisfies Span,
  }));

  b.use(tone);
  e.skin([l, r], [foot, top], 0, holes, -0.3);

  for (const side of [
    f.wall([l, back], [l, v]),
    f.wall([r, v], [r, back]),
    f.wall([r, v - 0.2], [l, v - 0.2]),
  ])
    patch(side, [0, side.length], [foot, top], 0);

  level(
    b,
    f,
    [
      [l, v - 0.2],
      [r, v - 0.2],
      [r, v],
      [l, v],
    ],
    top
  );
  b.use(0x6a6a6a);
  level(
    b,
    f,
    [
      [l, back],
      [r, back],
      [r, v],
      [l, v],
    ],
    floor
  );

  for (const { u, tone: paint, gate } of ways) {
    b.use(gate ? 0x3a3a3a : paint);
    patch(e, u, [foot, high], -0.28);
    b.use(gate ? paint : darker(paint, 0.8));

    if (gate) {
      const n = Math.round((u[1] - u[0]) / 0.16);

      for (let i = 0; i <= n; i++) {
        const at = u[0] + ((u[1] - u[0]) * i) / n;
        patch(e, [at - 0.018, at + 0.018], [foot, high - 0.35], -0.06);
      }

      patch(e, u, [high - 0.42, high - 0.36], -0.05);
    } else
      for (let y = high - 0.42; y > foot + 0.3; y -= 0.42)
        patch(e, u, [y - 0.02, y + 0.02], -0.27);
  }

  if (fence) {
    b.use(fence.tone);
    railing(e, fence.u ?? [l + 0.05, r - 0.05], [top, top + fence.high], -0.1, {
      every: 0.24,
      thin: 0.03,
    });
  }

  return e;
}

/** Small brackets under an eave: how many, along a wall. */
function brackets(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  out: number,
  count: number
) {
  for (let i = 0; i < count; i++) {
    const u = l + ((r - l) * (i + 0.5)) / count;

    e.moulding(
      [u - 0.07, u + 0.07],
      [
        [0, low],
        [out * 0.6, low + (high - low) * 0.45],
        [out, high],
      ]
    );
  }
}

/** The walls of a bay from the left to the right, and its corners in place. */
const bay = (f: Frame, corners: readonly Span[]) => ({
  path: corners.map(([u, v]): Place => f.place(u, v)),
  walls: corners.slice(1).map((q, i) => f.wall(corners[i], q)),
});

/** The same windows on each floor, by where their feet and heads are. */
function windows(
  { glass }: Kit,
  e: Elevation,
  across: readonly Span[],
  floors: readonly Span[],
  look: Window
) {
  for (const y of floors)
    for (const u of across) casement(e, glass, { u, y }, look);
}

const SASH: Window = {
  paint: 0x9a9a9a,
  trim: WHITE,
  rails: [0.5],
  wide: 0.13,
};

/** Three small lights over one big pane. */
const FANLIGHT: Window = { ...SASH, rails: [0.76], top: [0.333, 0.667] };

/** No. 200: a sunroom over an arched porch, and a bay over a wide window. */
function house200(kit: Kit) {
  const { b, f, glass } = kit;
  const boards = 0xa0;
  const tone = boards * 0x010101;
  const floor = 0.76;

  const wall = f.front(4.37);
  boarded(wall, [floor, 6.84], [-2.5, 1.7], tone);
  boarded(f.left(-2.52), [floor, 6.84], [-0.5, 4.37], tone);

  // The council has this house in one with the flats behind, so the rest of
  // its walls need boards of their own.
  boarded(f.right(1.72), [floor, 6.84], [-4.33, 0.48], tone);
  boarded(f.front(-0.45), [floor, 7.18], [1.7, 3.47], tone);
  boarded(f.right(3.47), [floor, 7.18], [0.45, 9.3], tone);
  boarded(f.left(-4.9), [floor, 7.18], [-9.3, -0.5], tone);

  // The sunroom, on two posts.
  const [l, r, back, out] = [-4.62, -2.52, -0.5, 3.05];
  const under = 3.25;
  const top = 5.72;
  const front = f.front(out);
  const left = f.left(l);
  boarded(front, [under, 4.05], [l, r], tone);
  boarded(left, [under, 4.05], [back, out], tone);
  b.use(WHITE);
  patch(front, [l, r], [4.05, top], 0);
  patch(left, [back, out], [4.05, top], 0);

  const pairs: Window = {
    paint: 0xa8a8a8,
    trim: WHITE,
    bars: [0.5],
    rails: [0.7],
    wide: 0.05,
    out: 0.05,
    sill: 0.06,
  };

  casement(front, glass, { u: [l + 0.2, r - 0.12], y: [4.2, 5.45] }, pairs);

  for (const u of [
    [-0.3, 1.2],
    [1.42, 2.9],
  ] satisfies Span[])
    casement(left, glass, { u, y: [4.2, 5.45] }, pairs);

  b.use(WHITE);
  box(b, f, [l - 0.22, r], [top, top + 0.16], [back, out + 0.22]);
  box(b, f, [l - 0.05, r], [under - 0.16, under], [back, out + 0.05]);

  // The porch under it.
  boarded(f.front(1.2), [floor, under - 0.1], [l + 0.04, r], tone);
  boarded(left, [floor, under - 0.1], [back, 1.24], tone, { v: -0.02 });
  casement(
    f.front(1.2),
    glass,
    { u: [-4, -3.1], y: [floor, 2.9] },
    { ...SASH, paint: 0x5c5c5c, rails: [0.74, 0.35], sill: 0 }
  );
  b.use(WHITE);

  for (const [e, u] of [
    [front, [l + 0.1, r - 0.1]],
    [left, [1.35, out - 0.1]],
  ] as const) {
    const y: Span = [2.05, under - 0.1];
    const [p, q] = [u[0] + 0.12, u[1] - 0.12];

    e.skin([u[0], u[1]], y, -0.06, [
      { u: [p, q], y: [y[0], y[1] - 0.14], rise: y[1] - y[0] - 0.2 },
    ]);
  }

  for (const place of [
    [l + 0.12, out - 0.1],
    [r - 0.1, out - 0.1],
    [l + 0.12, 1.36],
  ] satisfies Span[])
    post(b, f, place, [floor, 2.1], 0.08);

  // The bay upstairs, over a skirt of iron and the wide window.
  const upper = bay(f, [
    [-1.42, 4.38],
    [-0.86, 4.98],
    [0.36, 4.98],
    [0.92, 4.38],
  ]);

  b.use(WHITE);
  run(b, upper.path, [
    [-0.1, 3.9],
    [0, 4.15],
    [0, 6.7],
    [0.12, 6.7],
    [0.12, 6.84],
  ]);

  for (const e of upper.walls) {
    const inset = e.length > 1 ? 0.14 : 0.12;
    const u: Span = [inset, e.length - inset];
    casement(e, glass, { u, y: [5.02, 6.52] }, { ...SASH, wide: 0, sill: 0 });
    b.use(tone);
    patch(e, u, [4.28, 4.78], 0.012);
  }

  b.use(0x747474);
  canopy(wall, [-1.95, 1.5], [4.3, 3.72], [0.1, 0.62], 0.12);
  b.use(WHITE);
  box(b, f, [-1.62, 1.2], [floor, 3.72], [4.3, 4.78]);
  casement(
    f.front(4.78),
    glass,
    { u: [-1.36, 0.94], y: [1.35, 3.5] },
    { ...FANLIGHT, paint: 0xa8a8a8, wide: 0 }
  );

  // Its gable, with a panel in the middle and carving on each side.
  const gable = f.front(4.99);
  b.use(tone);
  gable.shape(
    [
      [-2.75, 6.98],
      [1.95, 6.98],
      [-0.4, 8.2],
    ],
    0
  );
  b.use(WHITE);
  ribbon(
    gable,
    [
      [-3.08, 6.92],
      [-0.4, 8.32],
      [2.28, 6.92],
    ],
    0.2,
    0.03
  );
  patch(gable, [-3.05, 2.25], [6.86, 7], 0.03);
  patch(gable, [-1.02, 0.22], [7, 7.72], 0.025);
  b.use(tone);
  patch(gable, [-0.88, 0.08], [7.1, 7.58], 0.03);
  b.use(0xb0b0b0);

  for (const side of [-1, 1])
    for (const [far, size] of [
      [0.95, 0.2],
      [1.4, 0.12],
    ])
      ribbon(
        gable,
        arc(
          [-0.4 + side * far, 7.05 + size],
          [size, size],
          side > 0 ? [-60, 210] : [240, -30],
          6
        ),
        0.05,
        0.02
      );

  // The garage's wall, whose door has round shoulders.
  const wide = f.wall([-4.62, 7.4], [3.34, 7.53]);
  const foot = path(2);
  b.use(0x9c9c9c);
  patch(wide, [0, wide.length], [foot, 0.6], 0.02);

  for (const u of [
    [0, 0.8],
    [6.9, 7.96],
  ] satisfies Span[])
    patch(wide, u, [0.6, 0.95], 0.02);

  const door = (grow: number): Span[] => [
    [0.8 - grow, foot],
    [5.8 + grow, foot],
    [5.8 + grow, -0.75],
    [5.68 + grow, -0.48 + grow],
    [5.4, -0.35 + grow],
    [1.2, -0.35 + grow],
    [0.92 - grow, -0.48 + grow],
    [0.8 - grow, -0.75],
  ];

  for (const [grow, paint, v] of [
    [0.07, 0x505050, 0.026],
    [0, 0xb4b4b4, 0.032],
  ]) {
    b.use(paint);
    wide.face(
      door(grow).map(([u, y]): Vec => [u, y, v]),
      [0, 0, 1]
    );
  }

  b.use(0x8c8c8c);

  for (let y = -0.75; y > foot + 0.2; y -= 0.4)
    patch(wide, [0.8, 5.8], [y - 0.015, y + 0.015], 0.036);
  patch(wide, [3.28, 3.32], [foot, -0.35], 0.04);
  b.use(0x808080);
  railing(wide, [0.8, 6.9], [0.6, 1.5], -0.1, { every: 0.22, thin: 0.035 });
}

/** No. 198: a square bay with arched windows, and a balcony beside it. */
function house198(kit: Kit) {
  const { b, f, glass } = kit;
  const tone = 0xa6a6a6;
  const floor = -0.2;
  const [left, entry, front] = [f.front(3.28), f.front(4.25), f.front(5.1)];
  const side = f.right(10.9);

  boarded(left, [floor, 5.5], [4.8, 6.1], tone);
  boarded(entry, [floor, 6.3], [6.1, 7.02], tone);
  boarded(f.left(6.08), [floor, 6.3], [3.28, 4.25], tone);
  boarded(f.left(7), [floor, 6.35], [4.25, 5.1], tone);
  boarded(side, [floor, 6.35], [-5.08, 0.9], tone);

  // Its bay is hung with small shingles, not boards.
  b.use(tone);
  patch(front, [7.02, 10.86], [floor, 6.35], 0);

  const look: Window = { paint: 0x5a5a5a, trim: WHITE, wide: 0.17, out: 0.12 };

  for (const y of [
    [0.45, 2.45],
    [3.98, 6],
  ] satisfies Span[])
    casement(front, glass, { u: [7.72, 10.16], y, rise: 0.36 }, look);

  windows(
    kit,
    side,
    [[-4.7, -4]],
    [
      [0.45, 2.45],
      [3.98, 5.9],
    ],
    look
  );
  casement(
    entry,
    glass,
    { u: [6.3, 6.82], y: [floor, 2.4] },
    { ...SASH, rails: [0.35, 0.82], sill: 0 }
  );
  casement(entry, glass, { u: [6.36, 6.76], y: [3.5, 5.7] }, SASH);
  casement(left, glass, { u: [5, 5.9], y: [0.5, 2.3], rise: 0.2 }, look);

  // Crossed boards between the floors, all round the bay.
  b.use(WHITE);

  for (const [e, [l, r], count] of [
    [front, [7.02, 10.86], 4],
    [side, [-5.1, -3.7], 1],
  ] as const) {
    const step = (r - l) / count;

    for (const y of [2.72, 3.6]) patch(e, [l, r], [y, y + 0.13], 0.03);

    for (let i = 0; i < count; i++)
      for (const [p, q] of [
        [2.85, 3.6],
        [3.6, 2.85],
      ])
        ribbon(
          e,
          [
            [l + step * i, p],
            [l + step * (i + 1), q],
          ],
          0.1,
          0.026
        );

    for (const u of [l, r - 0.14]) patch(e, [u, u + 0.14], [floor, 6.35], 0.03);
    patch(e, [l, r], [6.02 + 0.17, 6.35], 0.02);
    brackets(e, [l, r], [5.98, 6.32], 0.26, count + 2);
  }

  patch(entry, [6.1, 6.2], [floor, 6.3], 0.03);
  patch(left, [4.8, 4.92], [floor, 5.5], 0.03);

  // The glazed corner room, and the balcony that runs past it.
  const pair: Window = {
    paint: WHITE,
    bars: [0.5],
    rails: [0.72],
    wide: 0.07,
    out: 0.05,
  };

  casement(left, glass, { u: [4.98, 5.98], y: [3.95, 5.2] }, pair);
  const end = f.left(4.79);
  casement(
    end,
    glass,
    { u: [0.7, 3.1], y: [3.95, 5.2] },
    { ...pair, bars: [0.333, 0.667] }
  );
  b.use(WHITE);
  box(b, f, [4.62, 6.1], [2.92, 3.08], [2.2, 4.3]);
  railing(f.front(4.25), [4.66, 6.1], [3.08, 3.95], 0, {
    every: 0.15,
    thin: 0.06,
    rail: 0.08,
  });
  railing(f.left(4.66), [3.2, 4.25], [3.08, 3.95], 0, {
    every: 0.15,
    thin: 0.06,
    rail: 0.08,
  });
  post(b, f, [4.7, 4.2], [floor, 4.05], 0.06);
  brackets(entry, [6.12, 7], [5.96, 6.28], 0.24, 1);

  terrace(kit, {
    u: [4.75, 12.6],
    v: [3, 7.25],
    top: 0.15,
    floor: -0.15,
    tone: 0x949494,
    head: -1.1,
    ways: [
      { u: [5.5, 9.9], tone: 0xb0b0b0 },
      { u: [11.3, 12.25], tone: IRON, gate: true },
    ],
    fence: { high: 0.85, tone: IRON },
  });
}

/** No. 196: dark boards, a balcony each side, and an oval window. */
function house196(kit: Kit) {
  const { b, f, glass } = kit;
  const tone = 0x626262;
  const trim = 0x404040;
  const floor = -0.75;
  const wall = f.front(4.8);

  boarded(wall, [floor, 6.28], [13.7, 20.4], tone);
  b.use(tone);
  wall.shape(
    [
      [15.8, 6.4],
      [20.8, 6.4],
      [18.27, 7.55],
    ],
    0.02
  );

  const look: Window = {
    paint: 0xb0b0b0,
    trim,
    rails: [0.74],
    wide: 0.12,
    lit: 0.6,
  };

  const [low, high]: Span[] = [
    [0.85, 2.6],
    [4.62, 6.02],
  ];

  windows(kit, wall, [[16.5, 18.95]], [low, high], {
    ...look,
    top: [0.333, 0.667],
  });
  windows(kit, wall, [[19.45, 20.08]], [low, high], look);
  casement(
    wall,
    glass,
    { u: [14.95, 15.7], y: [4.6, 6], rise: 0.36 },
    { ...look, rails: [0.7] }
  );

  // The oval beside the door, and its own ring.
  const middle: Span = [15.2, 1.62];
  b.use(0xa4a4a4);
  wall.face(
    arc(middle, [0.8, 1.1], [0, 340], 17).map(([u, y]): Vec => [u, y, 0.03]),
    [0, 0, 1]
  );
  b.use(0x363636, 0x5a5a5a);
  wall.face(
    arc(middle, [0.7, 1], [0, 340], 17).map(([u, y]): Vec => [u, y, 0.036]),
    [0, 0, 1]
  );
  b.use(0xa4a4a4);

  for (const u of [-0.26, 0.26])
    patch(wall, [15.2 + u - 0.02, 15.2 + u + 0.02], [0.7, 2.54], 0.04);

  // Dark timbers: between the floors, up the corners and in the gable.
  b.use(trim);

  for (const y of [floor, 0.62, 3.12, 3.42, 4.3])
    patch(wall, [16.1, 20.4], [y, y + 0.12], 0.03);

  for (const u of [13.7, 16.1, 19.12, 20.26])
    patch(wall, [u, u + 0.14], [floor, 6.28], 0.032);

  for (const u of [16.9, 17.65, 18.4])
    for (const y of [
      [3.42, 4.3],
      [floor, 0.62],
    ] satisfies Span[])
      patch(wall, [u, u + 0.1], y, 0.028);

  patch(wall, [15.8, 20.8], [6.3, 6.5], 0.04);

  for (const u of [16.7, 17.45, 18.27, 19.09, 19.84])
    patch(
      wall,
      [u - 0.05, u + 0.05],
      [6.5, 7.5 - Math.abs(u - 18.27) * 0.455],
      0.03
    );

  for (const side of [-1, 1])
    ribbon(
      wall,
      arc(
        [18.27 + side * 0.86, 7.28],
        [0.86, 0.78],
        side > 0 ? [180, 270] : [0, -90],
        4
      ),
      0.08,
      0.034
    );

  b.use(0xb0b0b0);
  ribbon(
    f.front(5.2),
    [
      [15.72, 6.32],
      [18.27, 7.58],
      [20.86, 6.32],
    ],
    0.16,
    0.01
  );

  // The balconies: the council has both as solid trays.
  for (const [e, [l, r]] of [
    [f.front(5.95), [14.24, 17.11]],
    [f.left(14.22), [4.8, 5.93]],
    [f.right(17.11), [-5.93, -4.8]],
    [f.front(4.74), [20.41, 21.92]],
  ] as const) {
    b.use(0x3a3a3a);
    patch(e, [l, r], [3.36, 4.62], 0);
    b.use(0x8c8c8c);
    const n = Math.round((r - l) / 0.19);

    for (let i = 0; i < n; i++) {
      const u = l + ((r - l) * (i + 0.5)) / n;
      patch(e, [u - 0.055, u + 0.055], [3.72, 4.46], 0.012);
    }

    b.use(trim);
    e.block([l, r], [4.48, 4.62], 0.06, 0);
    e.block([l, r], [3.36, 3.7], 0.03, 0, "upright");
  }

  for (const place of [
    [14.34, 5.84],
    [17, 5.84],
    [20.5, 4.66],
    [21.8, 4.66],
  ] satisfies Span[])
    post(b, f, place, [floor, 4.85], 0.08);

  const e = terrace(kit, {
    u: [13.1, 22.6],
    v: [-0.8, 7.35],
    top: -0.62,
    floor: -0.8,
    tone: 0x747474,
    head: -1.45,
    ways: [
      { u: [13.6, 14.6], tone: IRON, gate: true },
      { u: [16.6, 19.1], tone: 0x4c4c4c },
      { u: [19.8, 22.3], tone: 0x4c4c4c },
    ],
    fence: { high: 0.85, tone: IRON },
  });

  b.use(0xa0a0a0);
  e.block([15.9, 22.6], [-0.8, -0.62], 0.08);
}

/** No. 194: a wide gable over a bay, and an arched balcony over the porch. */
function house194(kit: Kit) {
  const { b, f, glass } = kit;
  const tone = 0x9c9c9c;
  const floor = -0.85;
  const [l, r, back, out] = [22.62, 29.54, 4.34, 4.98];
  const porch = 2.9;
  const inner = 24.5;
  const wall = f.front(back);
  const front = f.front(4.72);

  boarded(wall, [floor - 0.4, 5.75], [inner, r], tone);
  boarded(f.front(porch), [floor - 0.4, 5.75], [l, inner], tone);
  boarded(f.left(inner), [floor - 0.4, 5.75], [porch, back], tone);
  b.use(tone);
  patch(f.right(l + 0.04), [-back, -porch], [floor, 5.75], 0);

  // Its gable stands out over the bay.
  level(
    b,
    f,
    [
      [l, porch],
      [r, porch],
      [r, 4.72],
      [l, 4.72],
    ],
    5.72,
    false
  );

  const [peak, slope] = [8, 0.61];
  const roofAt = (u: number) => peak - Math.abs(u - 26.1) * slope;
  front.shape(
    [
      [l, 5.7],
      [r, 5.7],
      [26.1, 7.85],
    ],
    0
  );
  b.use(WHITE);
  front.block([l, r], [5.62, 5.86], 0.1);

  // Its last corner, and the bracket that holds the gable out over that.
  wall.block([r - 0.14, r + 0.02], [floor, 5.7], 0.03, 0, "upright");
  f.right(r - 0.04).face(
    [
      [-back, 4.75, 0],
      [-4.5, 5.2, 0],
      [-4.8, 5.62, 0],
      [-back, 5.62, 0],
    ],
    [0, 0, 1]
  );
  patch(front, [24.7, 27.5], [7, 7.12], 0.05);

  for (let i = 0; i < 9; i++) {
    const u = 23.3 + i * 0.7;
    patch(
      front,
      [u - 0.04, u + 0.04],
      [5.86, Math.min(7, roofAt(u) - 0.2)],
      0.03
    );
  }

  // The carved top of it.
  for (const side of [-1, 1]) {
    ribbon(
      front,
      arc(
        [26.1 + side * 0.36, 7.34],
        [0.25, 0.17],
        side > 0 ? [-120, 180] : [300, 0],
        7
      ),
      0.06,
      0.04
    );
    ribbon(
      front,
      arc(
        [26.1 + side * 0.86, 7.24],
        [0.16, 0.09],
        side > 0 ? [-90, 180] : [270, 0],
        5
      ),
      0.05,
      0.04
    );
  }

  ribbon(
    f.front(4.86),
    [
      [22.15, 5.5],
      [26.1, 7.93],
      [29.99, 5.5],
    ],
    0.24,
    0
  );

  // The bay, two floors of sashes with panels between.
  const { path: corners, walls } = bay(f, [
    [inner, back],
    [25.1, out],
    [26.6, out],
    [27.45, back],
  ]);

  b.use(WHITE);
  run(b, corners, [
    [0, floor - 0.2],
    [0, 5.7],
  ]);

  for (const e of walls) {
    const u: Span = [0.2, e.length - 0.18];
    windows(
      kit,
      e,
      [u],
      [
        [-0.05, 2.1],
        [3.85, 5.42],
      ],
      { ...SASH, wide: 0.1, out: 0.05 }
    );
    b.use(tone);
    patch(e, [0.16, e.length - 0.16], [2.95, 3.6], 0.012);
    patch(e, [0.16, e.length - 0.16], [-0.75, -0.25], 0.012);
  }

  // The balcony's floor goes on as a string course, all across.
  b.use(WHITE);
  box(b, f, [l - 0.25, inner + 0.1], [2.5, 2.74], [porch, out + 0.1]);
  run(b, corners, [
    [0, 2.46],
    [0.12, 2.56],
    [0.12, 2.74],
    [0, 2.78],
  ]);
  wall.block([27.4, r], [2.52, 2.74], 0.1);
  railing(f.front(out + 0.02), [l - 0.1, 24.9], [2.74, 3.7], 0, {
    every: 0.17,
    thin: 0.11,
    rail: 0.09,
  });
  railing(f.left(l - 0.1), [porch, out], [2.74, 3.7], 0, {
    every: 0.17,
    thin: 0.11,
    rail: 0.09,
  });

  for (const [low, high, rise] of [
    [2.74, 5.7, 0.75],
    [floor, 2.5, 0.4],
  ]) {
    post(b, f, [l + 0.02, out - 0.06], [low, high], 0.08);
    post(b, f, [24.72, out - 0.1], [low, high], 0.08);
    f.front(out - 0.06).skin([l + 0.08, 24.66], [high - rise - 0.14, high], 0, [
      { u: [l + 0.12, 24.62], y: [high - rise - 0.14, high - 0.14], rise },
    ]);
  }

  // Its door, in the porch, and a window over that.
  const dark: Window = { ...SASH, paint: 0x565656, sill: 0 };
  casement(
    f.front(porch),
    glass,
    { u: [22.95, 23.85], y: [floor, 2] },
    { ...dark, rails: [0.8, 0.35] }
  );
  casement(f.front(porch), glass, { u: [22.95, 23.8], y: [2.8, 5.1] }, dark);

  const e = terrace(kit, {
    u: [22.6, 29.7],
    v: [0, 7.3],
    top: -0.75,
    floor: -0.95,
    tone: 0x9a9a9a,
    head: -1.6,
    ways: [{ u: [23.6, 26.2], tone: 0x909090 }],
    fence: { high: 0.85, tone: IRON },
  });

  b.use(0xb0b0b0);
  e.block([22.6, 29.7], [-0.9, -0.75], 0.06);
}

/** No. 192: plain, with a window set across its corner under its own gable. */
function house192(kit: Kit) {
  const { b, f, glass } = kit;
  const tone = 0x969696;
  const floor = -1.1;
  const wall = f.front(4.17);
  const porch = f.front(1.98);

  boarded(wall, [floor, 5.9], [32.55, 35.68], tone);
  boarded(porch, [floor, 5.9], [30.66, 32.57], tone);
  boarded(f.left(32.54), [floor, 5.9], [1.98, 4.17], tone);

  casement(
    wall,
    glass,
    { u: [32.8, 35.36], y: [3.62, 4.82] },
    { ...SASH, rails: [], bars: [0.24, 0.76], wide: 0.09 }
  );
  casement(wall, glass, { u: [32.86, 35.4], y: [-0.2, 1.85] }, FANLIGHT);
  casement(
    porch,
    glass,
    { u: [31.2, 32.1], y: [floor, 1.6] },
    { ...SASH, paint: 0x5a5a5a, rails: [0.8, 0.35], sill: 0 }
  );
  casement(porch, glass, { u: [31.15, 32.05], y: [3.5, 5.1] }, SASH);

  b.use(WHITE);
  patch(wall, [32.55, 35.68], [5.2, 5.32], 0.03);
  patch(wall, [32.55, 32.69], [floor, 5.9], 0.03);
  patch(wall, [32.55, 35.68], [floor, -0.98], 0.03);

  for (const u of [32.8, 33.6, 34.45, 35.3])
    patch(wall, [u, u + 0.09], [-0.98, -0.3], 0.03);

  brackets(wall, [32.6, 35.5], [5.52, 5.8], 0.24, 6);
  brackets(porch, [30.7, 32.5], [5.52, 5.8], 0.24, 3);
  b.use(0x5c5c5c);
  canopy(wall, [32.1, 35.75], [2.62, 2.2], [0.02, 0.62], 0.13);

  // Below, the corner's cut off, and the window hangs over it.
  const cut = f.wall([35.68, 4.17], [37.44, 2.41]);
  boarded(cut, [floor - 0.4, 3.1], [0, cut.length], tone);

  const box3 = bay(f, [
    [35.66, 4.15],
    [36.47, 5],
    [37.75, 3.76],
    [37.44, 3.45],
  ]);

  b.use(tone);
  run(b, box3.path, [
    [0, 3.02],
    [0, 5.98],
  ]);
  level(
    b,
    f,
    [
      [35.66, 4.15],
      [36.47, 5],
      [37.75, 3.76],
      [37.44, 2.41],
    ],
    3.02,
    false
  );
  const oriel = box3.walls[1];
  casement(
    oriel,
    glass,
    { u: [0.32, 1.46], y: [3.5, 5.12] },
    { ...SASH, rails: [0.74], top: [0.5], wide: 0.2, out: 0.06 }
  );
  b.use(WHITE);
  run(b, box3.path, [
    [0, 3],
    [0.08, 3.06],
    [0.08, 3.18],
    [0, 3.22],
  ]);
  brackets(cut, [0.3, 2.2], [2.45, 3.02], 0.72, 2);
  brackets(oriel, [0.02, 1.76], [5.5, 5.92], 0.42, 4);

  // An open frame of beams over the steps from the garden.
  b.use(WHITE);
  post(b, f, [30.95, 4.7], [floor, 2.1], 0.09);

  for (const v of [4.62, 4.78])
    box(b, f, [30.5, 32.5], [2.1, 2.24], [v - 0.03, v + 0.03]);

  for (const u of [30.7, 31.1, 31.5, 31.9])
    box(b, f, [u, u + 0.05], [2.24, 2.34], [4.1, 5.3]);

  terrace(kit, {
    u: [29.7, 37.45],
    v: [1.9, 7.35],
    top: -1.35,
    floor: -1.45,
    tone: 0x8e8e8e,
    fence: { high: 0.9, tone: IRON },
  });
  steps(kit, [37.45, 38.85], [7.3, 3.9], [path(38), -1.4], 9);
}

/** Steps up from the footpath between two walls. */
function steps(
  { b, f }: Kit,
  [l, r]: Span,
  [front, back]: Span,
  [foot, top]: Span,
  count: number
) {
  const e = f.front(0);
  b.use(0x808080);

  for (let i = 0; i < count; i++) {
    const [y, z] = [i, i + 1].map((k) => foot + ((top - foot) * k) / count);
    const [v, w] = [i, i + 1].map((k) => front + ((back - front) * k) / count);
    patch(e, [l, r], [y, z], v);
    level(
      b,
      f,
      [
        [l, v],
        [r, v],
        [r, w],
        [l, w],
      ],
      z
    );
  }
}

/** No. 190: white and near black, a round bay by a deep verandah. */
function house190(kit: Kit) {
  const { b, f } = kit;
  const boards = 0x444444;
  const floor = -1;
  const wall = f.front(2.52);

  boarded(wall, [floor, 5.86], [38.44, 43.3], boards);
  boarded(f.left(43.24), [floor, 5.86], [2.5, 4.14], boards);

  const look: Window = { ...SASH, paint: 0xa8a8a8, wide: 0.15 };

  windows(
    kit,
    wall,
    [
      [39.75, 40.68],
      [40.95, 41.88],
    ],
    [[3.75, 5.4]],
    look
  );
  windows(
    kit,
    wall,
    [
      [39.95, 40.75],
      [40.9, 41.7],
    ],
    [[floor, 1.75]],
    { ...look, rails: [0.25], sill: 0 }
  );

  // The verandah: a deck on posts, with a fretted rail and frieze.
  const edge = 4;
  const front = f.front(edge);
  const end = f.left(38.5);
  b.use(WHITE);
  box(b, f, [38.35, 43.5], [2.26, 2.5], [2.5, edge + 0.1]);
  patch(wall, [38.44, 38.6], [floor, 5.86], 0.03);

  for (const u of [38.55, 40.75, 43.1])
    post(b, f, [u, edge - 0.08], [floor, u > 43 ? 2.3 : 3.7], 0.075);

  for (const [e, [l, r]] of [
    [front, [38.55, 43.25]],
    [end, [2.55, edge - 0.05]],
  ] as const) {
    b.use(WHITE);
    e.block([l, r], [3.5, 3.6], 0.04, -0.06);
    patch(e, [l, r], [1.86, 1.95], 0);
    b.use(0x4c4c4c);
    railing(e, [l, r], [2.5, 3.5], -0.03, { every: 0.3, thin: 0.05 });
    patch(e, [l, r], [2.95, 3.02], -0.02);
    railing(e, [l, r], [1.9, 2.26], -0.02, { every: 0.24, thin: 0.05 });
  }

  // Painted roses in the rail, one to each length of it.
  b.use(0x808080);

  for (const u of [39.6, 41.9]) {
    front.disc(u, 3, 0.27, 0, { sides: 8 });
    b.use(0x4c4c4c);
    front.disc(u, 3, 0.1, 0.01, { sides: 6 });
    b.use(0x808080);
  }

  // Brackets where the posts meet the frieze.
  b.use(0x6c6c6c);

  for (const [u, side] of [
    [38.63, 1],
    [40.67, -1],
    [40.83, 1],
    [43, -1],
  ])
    front.face(
      [
        [u, 1.35, -0.06],
        [u + side * 0.18, 1.72, -0.06],
        [u + side * 0.42, 1.88, -0.06],
        [u, 1.88, -0.06],
      ],
      [0, 0, 1]
    );

  // The bay, all windows, with a skirt between the floors.
  const { path: corners, walls } = bay(f, [
    [43.25, 4.14],
    [44.1, 5.02],
    [46.6, 5.03],
    [47.6, 4.13],
  ]);

  b.use(WHITE);
  run(b, corners, [
    [0, floor],
    [0, 5.3],
  ]);
  b.use(boards);
  run(b, corners, [
    [0.01, 5.3],
    [0.01, 5.86],
  ]);

  for (const e of walls) {
    const wide = e.length > 2;

    const across: Span[] = wide
      ? [
          [0.22, 1.16],
          [1.34, 2.28],
        ]
      : [[0.24, e.length - 0.26]];

    windows(
      kit,
      e,
      across,
      [
        [-0.2, 1.85],
        [3.45, 5.12],
      ],
      { ...look, wide: 0.08, out: 0.05 }
    );
    b.use(boards);

    for (const u of across)
      for (const y of [
        [-0.85, -0.42],
        [2.72, 3.2],
      ] satisfies Span[])
        patch(e, u, y, 0.015);

    // Dark lines between the windows' white frames.
    for (const u of wide ? [0.04, 1.25, 2.46] : [0.06, e.length - 0.08])
      for (const y of [
        [-0.3, 2],
        [3.35, 5.25],
      ] satisfies Span[])
        patch(e, [u - 0.03, u + 0.03], y, 0.02);

    b.use(WHITE);
    brackets(e, [0.02, e.length - 0.02], [5.48, 5.82], 0.28, wide ? 5 : 3);
  }

  b.use(WHITE);
  run(b, corners, [
    [0, 2.08],
    [0.06, 2.16],
    [0.2, 2.36],
    [0.2, 2.46],
    [0, 2.56],
  ]);
  run(b, corners, [
    [0, 5.26],
    [0.07, 5.3],
    [0, 5.36],
  ]);
  brackets(wall, [38.6, 42.8], [5.48, 5.82], 0.28, 7);
  patch(wall, [38.44, 42.9], [5.26, 5.36], 0.03);

  statue(kit, [41.6, 6.3], -0.95);

  const e = terrace(kit, {
    u: [38.85, 49.55],
    v: [2.5, 7.7],
    top: -0.62,
    floor: -0.98,
    tone: 0x4a4a4a,
    head: -1.72,
    ways: [
      { u: [39.65, 44.85], tone: 0x3c3c3c },
      { u: [48.4, 49.25], tone: 0x565656, gate: true },
    ],
    fence: { high: 0.75, tone: 0x3e3e3e },
  });

  const foot = path(44);
  b.use(WHITE);
  e.block([38.85, 49.55], [-0.95, -0.62], 0.07);
  e.block([38.85, 49.55], [-1.62, -1.52], 0.05);

  for (const [u, y] of [
    [
      [38.85, 39],
      [foot, -1.62],
    ],
    [
      [48.1, 48.36],
      [foot, -1.62],
    ],
    [
      [49.3, 49.55],
      [foot, -1.62],
    ],
    [
      [44.9, 48.1],
      [foot, foot + 0.62],
    ],
  ] satisfies [Span, Span][])
    patch(e, u, y, 0.03);

  mosaic(e, [45.66, 47.3], [foot + 0.75, -1.85]);
  b.use(0x3a3a3a);
  e.block([47.52, 47.92], [-2.9, -2.4], 0.14);
}

/** The scrolls round no. 190's owl: a line across its panel and up, 0 to 1. */
const SCROLLS: readonly { wide: number; line: readonly Span[] }[] = [
  // Its left stem, and the two hooks and the leaf that grow off that.
  {
    wide: 0.05,
    line: [
      [0.1, 0.87],
      [0.06, 0.65],
      [0.08, 0.52],
      [0.13, 0.38],
      [0.2, 0.29],
      [0.28, 0.2],
      [0.37, 0.11],
      [0.44, 0.07],
    ],
  },
  {
    wide: 0.065,
    line: [
      [0.11, 0.8],
      [0.19, 0.87],
      [0.3, 0.9],
      [0.4, 0.89],
      [0.43, 0.84],
    ],
  },
  {
    wide: 0.06,
    line: [
      [0.17, 0.77],
      [0.25, 0.79],
      [0.32, 0.73],
      [0.3, 0.66],
      [0.22, 0.62],
      [0.16, 0.57],
    ],
  },
  {
    wide: 0.05,
    line: [
      [0.24, 0.33],
      [0.33, 0.39],
      [0.35, 0.45],
      [0.28, 0.5],
      [0.28, 0.58],
    ],
  },
  {
    wide: 0.05,
    line: [
      [0.12, 0.22],
      [0.2, 0.28],
      [0.28, 0.29],
      [0.33, 0.22],
      [0.37, 0.16],
    ],
  },
  // Its right stem, that ends in a loop.
  {
    wide: 0.06,
    line: [
      [0.66, 0.72],
      [0.61, 0.8],
      [0.64, 0.88],
      [0.72, 0.9],
      [0.81, 0.84],
      [0.84, 0.74],
      [0.77, 0.65],
      [0.68, 0.59],
    ],
  },
  {
    wide: 0.055,
    line: [
      [0.54, 0.73],
      [0.62, 0.66],
      [0.67, 0.57],
      [0.75, 0.47],
      [0.82, 0.36],
      [0.82, 0.25],
      [0.75, 0.15],
      [0.64, 0.07],
    ],
  },
  {
    wide: 0.055,
    line: [
      [0.62, 0.31],
      [0.7, 0.35],
      [0.77, 0.3],
      [0.76, 0.2],
    ],
  },
  {
    wide: 0.045,
    line: [
      [0.8, 0.45],
      [0.77, 0.54],
      [0.84, 0.52],
    ],
  },
  {
    wide: 0.045,
    line: [
      [0.61, 0.47],
      [0.72, 0.44],
      [0.81, 0.36],
    ],
  },
  {
    wide: 0.05,
    line: [
      [0.57, 0.14],
      [0.65, 0.19],
      [0.69, 0.12],
    ],
  },
  // The one the owl stands on.
  {
    wide: 0.05,
    line: [
      [0.39, 0.25],
      [0.44, 0.29],
      [0.5, 0.25],
      [0.56, 0.29],
      [0.61, 0.25],
    ],
  },
];

/** The panel by the gate: an owl among scrolls, pale on blue tiles. */
function mosaic(e: Elevation, [l, r]: Span, [low, high]: Span) {
  const { b } = e;

  const at = ([u, y]: Span): Span => [l + u * (r - l), low + y * (high - low)];

  b.use(0x646464);
  patch(e, [l, r], [low, high], 0.034);
  b.use(0xb8b8b8);

  for (const { wide, line } of SCROLLS)
    ribbon(e, line.map(at), wide * (r - l), 0.042);

  const owl = (points: readonly Span[], v: number) =>
    e.face(
      points.map(at).map(([u, y]) => [u, y, v]),
      [0, 0, 1]
    );

  owl(
    [
      [0.46, 0.33],
      [0.52, 0.33],
      [0.58, 0.45],
      [0.57, 0.52],
      [0.41, 0.52],
      [0.4, 0.45],
    ],
    0.042
  );
  owl(
    [
      [0.42, 0.53],
      [0.56, 0.53],
      [0.57, 0.6],
      [0.52, 0.585],
      [0.46, 0.585],
      [0.41, 0.6],
    ],
    0.042
  );
  b.use(0x505050);

  for (const u of [0.455, 0.525])
    e.disc(...at([u, 0.56]), 0.03, 0.046, { sides: 6 });
}

/** The bronze figure on no. 190's terrace, in its long gown. */
function statue({ b, f }: Kit, [u, v]: Span, foot: number) {
  b.use(0x4c4c4c);

  const ring = (y: number, wide: number, deep: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const angle = (i * Math.PI) / 3;

      return f.at(
        u + Math.cos(angle) * wide,
        foot + y,
        v + Math.sin(angle) * deep
      );
    });

  b.loft([
    ring(0, 0.34, 0.34),
    ring(0.35, 0.34, 0.34),
    ring(0.4, 0.3, 0.26),
    ring(1.05, 0.19, 0.16),
    ring(1.5, 0.27, 0.15),
    ring(1.66, 0.08, 0.08),
    ring(1.74, 0.12, 0.12),
    ring(1.94, 0.09, 0.1),
  ]);

  for (const side of [-1, 1])
    b.cylinder(
      f.at(u + side * 0.24, foot + 1.5, v),
      f.at(u + side * 0.44, foot + 1.14, v + 0.12),
      0.06
    );
}

/** No. 188: green, with dark timbers that branch across its boards. */
function house188(kit: Kit) {
  const { b, f, glass } = kit;
  const tone = 0x888888;
  const trim = 0x545454;
  const floor = -1.1;
  const wall = f.front(5.25);
  const tower = f.front(4.67);

  boarded(wall, [floor, 5.5], [51.02, 56.2], tone);
  boarded(tower, [floor, 5.05], [49.68, 51.04], tone);
  b.use(tone);
  wall.shape(
    [
      [51.02, 5.5],
      [56.2, 5.5],
      [56.2, 5.72],
      [53.92, 6.92],
      [51.02, 5.46],
    ],
    0
  );
  b.use(darker(tone, 0.72));

  for (const y of [5.74, 5.98, 6.22, 6.46])
    patch(
      wall,
      [53.92 - (6.92 - y) * 1.98, 53.92 + (6.92 - y) * 1.9],
      [y - 0.015, y + 0.015],
      0.008
    );

  const green: Window = { paint: 0x8e8e8e, trim, rails: [0.72], wide: 0.1 };

  // The tower's windows, two lights each.
  windows(
    kit,
    tower,
    [[49.86, 50.9]],
    [
      [-0.5, 1.6],
      [3.5, 4.95],
    ],
    { ...green, bars: [0.5] }
  );

  b.use(trim);
  const v = 0.03;

  for (const [e, u, y] of [
    [tower, [49.68, 49.8], [floor, 5.05]],
    [tower, [49.8, 51.04], [3.28, 3.42]],
    [tower, [49.8, 51.04], [1.68, 1.8]],
    [tower, [50.32, 50.44], [1.8, 3.28]],
    [wall, [51.02, 51.2], [floor, 5.5]],
    [wall, [56.02, 56.2], [floor, 5.7]],
    [wall, [51.2, 56.02], [3.06, 3.2]],
    [wall, [51.2, 56.02], [5.36, 5.5]],
    [wall, [51.66, 51.78], [floor, 5.36]],
    [wall, [55.5, 55.62], [floor, 5.36]],
  ] as const)
    patch(e, [u[0], u[1]], [y[0], y[1]], v);

  // Timbers that branch from a trunk like a tree's.
  const branches = (
    e: Elevation,
    [u, low]: Span,
    [wide, tall]: Span,
    thick: number
  ) => {
    for (const side of [-1, 1])
      ribbon(
        e,
        arc(
          [u + side * wide, low],
          [wide, tall],
          side > 0 ? [180, 95] : [0, 85],
          5
        ),
        thick,
        v + 0.004
      );
  };

  branches(tower, [50.38, 2], [0.5, 1.24], 0.12);
  patch(wall, [53.84, 54], [5.5, 6.86], v);
  branches(wall, [53.92, 5.5], [0.62, 0.95], 0.11);
  branches(wall, [53.92, 5.5], [1.5, 0.72], 0.11);

  for (const u of [52.5, 55.3]) patch(wall, [u, u + 0.1], [5.5, 6.1], v);

  for (const [from, to, bend] of [
    [52.5, 51.72, 0.12],
    [55.36, 55.98, -0.12],
  ])
    ribbon(
      wall,
      [
        [from, 5.36],
        [(from + to) / 2 + bend, 4.5],
        [to, 3.2],
      ],
      0.13,
      v + 0.004
    );

  // The window upstairs, in its own deep box on brackets.
  const upper = f.front(5.55);
  b.use(trim);
  wall.block([52.72, 55.22], [3.2, 5.28], 0.3);
  wall.moulding(
    [52.6, 55.34],
    [
      [0.3, 5.2],
      [0.46, 5.4],
      [0.46, 5.5],
      [0, 5.56],
    ]
  );
  wall.block([52.68, 55.26], [2.98, 3.12], 0.4);
  brackets(wall, [52.8, 55.14], [2.6, 2.98], 0.34, 4);
  casement(
    upper,
    glass,
    { u: [52.92, 55.02], y: [3.4, 5.08] },
    { ...green, top: [0.5], wide: 0, sill: 0 }
  );

  // The wide window below, under a hipped roof of lead.
  const lower = f.front(6.12);
  const eaves: Span = [51.8, 55.98];
  b.use(trim);
  patch(lower, [52.02, 55.76], [floor, 1.66], 0);
  casement(
    lower,
    glass,
    { u: [52.46, 55.34], y: [-0.4, 1.36] },
    { ...FANLIGHT, paint: 0x8e8e8e, wide: 0, sill: 0 }
  );
  b.use(trim);
  box(b, f, eaves, [1.6, 1.74], [5.2, 6.42]);
  brackets(lower, [52.1, 55.7], [1.38, 1.6], 0.24, 7);
  b.use(0x949494);
  const over = f.front(5.25);

  const lead: Vec[] = [
    [eaves[0], 1.74, 1.17],
    [eaves[1], 1.74, 1.17],
    [54.9, 2.6, 0.03],
    [52.9, 2.6, 0.03],
  ];

  over.face(lead, [0, 1, 1]);

  for (const [low, high, side] of [
    [eaves[0], 52.9, -1],
    [eaves[1], 54.9, 1],
  ])
    over.face(
      [
        [low, 1.74, 0],
        [low, 1.74, 1.17],
        [high, 2.6, 0.03],
      ],
      [side, 1, 0]
    );

  b.use(0x747474);

  for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    const at = (k: number, w: number): Vec => {
      const foot = eaves[0] + (eaves[1] - eaves[0]) * t;
      const head = 52.9 + 2 * t;

      return [foot + (head - foot) * k + w, 1.755 + 0.86 * k, 1.18 - 1.14 * k];
    };

    over.face(
      [at(0, -0.025), at(0, 0.025), at(1, 0.025), at(1, -0.025)],
      [0, 1, 1]
    );
  }

  // Two garages under a balustrade of pale iron, with three diamonds.
  const e = terrace(kit, {
    u: [49.55, 57.25],
    v: [2.4, 7.78],
    top: -0.9,
    floor: -1.1,
    tone: 0x808080,
    head: -1.8,
    ways: [
      { u: [50.3, 52.7], tone: 0xb8b8b8 },
      { u: [53.25, 55.68], tone: 0xb8b8b8 },
      { u: [56.4, 57.1], tone: 0x8c8c8c, gate: true },
    ],
    fence: { high: 1, tone: 0xa0a0a0, u: [49.6, 57.2] },
  });

  b.use(trim);
  e.block([49.55, 57.25], [-1.02, -0.9], 0.08);

  for (const u of [
    [50.15, 52.85],
    [53.1, 55.83],
  ] satisfies Span[])
    e.block(u, [-1.8, -1.68], 0.1);

  for (const u of [50.75, 52.95, 55.05]) {
    const point = (k: number): Span[] => [
      [u - 0.42 * k, -1.36],
      [u, -1.36 + 0.19 * k],
      [u + 0.42 * k, -1.36],
      [u, -1.36 - 0.19 * k],
    ];

    b.use(WHITE);
    e.shape(point(1), 0.03);
    b.use(0x808080);
    e.face(
      point(0.68).map(([p, y]): Vec => [p, y, 0.036]),
      [0, 0, 1]
    );
  }

  // Lozenges woven through the balustrade.
  b.use(0xa0a0a0);

  for (let u = 49.9; u < 57; u += 0.72)
    ribbon(
      e,
      [
        [u, -0.75],
        [u + 0.18, -0.35],
        [u, 0],
        [u - 0.18, -0.35],
        [u, -0.75],
      ],
      0.03,
      -0.09
    );
}

/** A lean-to roof over a window: [at the wall, at its edge], up and across. */
function canopy(
  e: Elevation,
  [l, r]: Span,
  [high, low]: Span,
  [inset, out]: Span,
  edge: number
) {
  const line: readonly [Vec, Vec, Vec, Vec] = [
    [l, low, out],
    [r, low, out],
    [r - inset * 6, high, 0.02],
    [l + inset * 6, high, 0.02],
  ];

  e.face([...line], [0, 1, 1]);
  e.face(
    [
      [l, low, 0],
      [l, low, out],
      [l + inset * 6, high, 0.02],
    ],
    [-1, 0.5, 0]
  );
  e.face(
    [
      [r, low, 0],
      [r, low, out],
      [r - inset * 6, high, 0.02],
    ],
    [1, 0.5, 0]
  );
  e.b.use(WHITE);
  e.block([l, r], [low - edge, low], out, 0, "hung");
}

const OUT = frame(new ModelBuilder(), -51).outline;

export const orientalRow: Civic = {
  id: "oriental-row",
  name: "Seven Houses, Oriental Parade",
  osm: 625560422,
  site: [1750071.4, 5427334.2, 6.5],
  // Solid blocks where the porches of nos. 200 and 190 are, the front of
  // no. 194, and what goes down to the ground under no. 192's corner window.
  gone: [
    {
      outline: OUT([
        [-5.2, -0.4],
        [-2.55, -0.4],
        [-2.55, 3.7],
        [-5.2, 3.7],
      ]),
      high: 6.3,
    },
    {
      outline: OUT([
        [22.3, 4.1],
        [29.8, 4.1],
        [29.8, 4.4],
        [22.3, 4.4],
      ]),
      high: 8.1,
    },
    {
      outline: OUT([
        [35.7, 4],
        [37.6, 3.4],
        [37.8, 3.8],
        [36.4, 5.1],
        [35.6, 4.3],
      ]),
      high: 6.1,
    },
    {
      outline: OUT([
        [38.5, 2.6],
        [43.4, 2.6],
        [43.4, 4.1],
        [38.5, 4.1],
      ]),
      high: 3.1,
    },
  ],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const kit = { b, f: frame(b, -51), glass };

    for (const house of [
      house200,
      house198,
      house196,
      house194,
      house192,
      house190,
      house188,
    ])
      house(kit);

    return { solid: b.build(), glass: glass.build() };
  },
};
