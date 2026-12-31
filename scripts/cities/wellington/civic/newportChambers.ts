import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  applied,
  awning,
  clearOf,
  flank,
  girdled,
  grouped,
  splayed,
  SUNK,
} from "./courtenayParts";
import { course, sashes, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { bayed, coursed, wire } from "./teAroParts";
import type { Civic } from "./types";

// Newport Chambers on Courtenay Place by Allen Street (1930): three floors of
// offices in dark brick, with a splayed bay up the middle, fluted panels
// under its windows, and a dark top.
//
// It's off Alixun's street photos (Panoramax, 2025), with its heights and its
// back's windows off the council's textured survey of 2022. The council's
// block and its verandah's slab are behind it.
//
// Guessed: the shops, which are in the shade, and the fire escape, which is
// only roughly the one there.

const BRICK = 0x545454;
const COURSE = 0x4a4a4a;
const PALE = 0x929292;
const PANEL = 0x7e7e7e;
const FRAME = 0x464646;
const TOP = 0x505050;
const IRON = 0x444444;
const WHITE = 0xa0a0a0;

const WIDE = 13.75;

const FLOORS: readonly Span[] = [
  [5.92, 7.72],
  [9.22, 11],
  [12.6, 14.38],
];

/** Three lights each side of the bay, and a narrow one at the left. */
const TRIPLES: readonly Span[] = [
  [2.28, 4.95],
  [10.08, 12.75],
];

const NARROW: Span = [0.5, 1.18];
const BAY = { root: [5.33, 9.57], face: [5.95, 8.95], out: 0.92 } as const;

function walls(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const holes = [NARROW, ...TRIPLES].flatMap((u) =>
    FLOORS.map((y): Opening => ({ u, y }))
  );

  for (const span of [
    [0, BAY.root[0]],
    [BAY.root[1], WIDE],
  ] satisfies Span[]) {
    const own = holes.filter(({ u }) => u[0] > span[0] && u[1] < span[1]);
    b.use(BRICK);
    front.skin(span, [5.42, 15], 0, own, -0.24);
    b.use(PALE);
    front.skin(span, [3.6, 5.42], 0.02, []);
    front.block(span, [5.36, 5.46], 0.05);
    front.block(span, [14.62, 15], 0.06);
  }

  // Courses in the brick, between the windows.
  for (const span of [
    [1.5, 5.3],
    [9.62, WIDE],
  ] satisfies Span[])
    for (const [low, high] of [
      [8, 8.95],
      [11.28, 12.3],
    ] satisfies Span[])
      coursed(front, span, [low, high], 0, {
        paint: COURSE,
        every: 0.17,
        half: 0.022,
      });

  // The narrow windows are in a pale strip that runs right up.
  b.use(PALE);
  front.skin(
    [0.26, 1.44],
    [5.42, 15],
    0.05,
    FLOORS.map((y): Opening => ({ u: NARROW, y })),
    0
  );

  for (const [i, hole] of holes.entries()) {
    const triple = hole.u !== NARROW;

    if (triple)
      grouped(front, glass, hole, {
        parts: [1, 1, 1],
        paint: FRAME,
        meet: 0.7,
        post: 0.13,
        lit: 0.4,
        seed: i + 3,
      });
    else
      sashes(front, glass, hole, {
        v: SUNK,
        paint: FRAME,
        meet: 0.7,
        lit: 0.4,
        seed: i + 3,
      });

    if (!triple) continue;

    b.use(PALE);
    front.surround(hole, 0.13, 0.05);
    front.block(
      [hole.u[0] - 0.16, hole.u[1] + 0.16],
      [hole.y[0] - 0.16, hole.y[0]],
      0.09
    );

    for (const share of [1, 2])
      front.block(
        around(hole.u[0] + ((hole.u[1] - hole.u[0]) * share) / 3, 0.065),
        hole.y,
        0.03,
        SUNK,
        "upright"
      );
  }
}

function bay(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const line = splayed(front, BAY);
  const edges = [4.2, ...FLOORS.flat(), 15];

  for (let i = 0; i < edges.length; i += 2)
    girdled(b, line, [edges[i], edges[i + 1]], PALE);

  for (const [i, y] of FLOORS.entries())
    bayed(b, glass, line, y, {
      paint: PALE,
      across: [1, 3, 1],
      half: 0.09,
      rails: [],
      lit: 0.4,
      seed: 51 + i * 6,
    });

  for (let i = 1; i < line.length; i++) {
    const side = new Elevation(b, line[i - 1], line[i]);
    const n = i === 2 ? 3 : 1;

    for (let k = 0; k < n; k++) {
      const u: Span = [
        (side.length * k) / n + 0.12,
        (side.length * (k + 1)) / n - 0.12,
      ];

      b.use(FRAME);

      for (const [low, high] of FLOORS) {
        patch(side, u, around(low + (high - low) * 0.7, 0.045), 0.022);
        patch(side, u, around(low + 0.11, 0.03), 0.022);
      }

      // Panels under the front's windows, flutes under the sides'.
      b.use(PANEL);

      for (const y of [
        [7.95, 8.98],
        [11.24, 12.36],
      ] satisfies Span[])
        if (i === 2) {
          patch(side, u, y, 0.008);
          b.use(PALE);
          patch(
            side,
            [u[0] + 0.07, u[1] - 0.07],
            [y[0] + 0.07, y[1] - 0.07],
            0.014
          );
          b.use(PANEL);
        } else side.row(u, y, 0.01, 0.17, 0.085);
    }
  }

  b.use(PALE);

  for (const [low] of FLOORS)
    course(b, line, [
      [0, low - 0.14],
      [0.07, low - 0.11],
      [0.07, low],
      [0, low + 0.01],
    ]);

  // Its foot, in shadow behind the verandah's edge.
  girdled(b, splayed(front, BAY, 0.012), [4.25, 5.15], 0x5c5c5c);

  const contour = [front.place(0, 0), ...line, front.place(WIDE, 0)];
  b.use(TOP);
  course(b, contour, [
    [0, 14.96],
    [0.1, 15],
    [0.1, 15.92],
    [0.14, 15.96],
    [0.14, 16.06],
    [-0.3, 16.06],
    [-0.3, 15.2],
  ]);
  b.use(0x5e5e5e);
  course(b, contour, [
    [0.108, 15.42],
    [0.108, 15.47],
  ]);
}

/** An iron stair down from the first floor to the verandah. */
function escape(front: Elevation) {
  const { b } = front;
  const [l, r, foot] = [9.75, 11.2, 5.55];
  b.use(IRON);
  front.block([l, r], [foot, foot + 0.05], 0.85, 0.05);

  for (const v of [0.12, 0.82]) {
    bar(front, [l, r], [foot + 0.95, foot + 1], v + 0.02, v - 0.02);
    front.row([l, r], [foot, foot + 0.95], v, 0.24, 0.025);
    wire(b, front.at([r, foot + 1, v]), front.at([13, 5.32, v]), 0.025);
    wire(b, front.at([r, foot, v]), front.at([13, 4.32, v]), 0.035);

    for (let i = 1; i < 6; i++) {
      const u = r + (1.8 * i) / 6;
      const y = foot - (1.23 * i) / 6;
      wire(b, front.at([u, y, v]), front.at([u, y + 1, v]), 0.012);
    }
  }

  for (let i = 1; i < 7; i++) {
    const u = r + (1.8 * i) / 7;
    const y = foot - (1.23 * i) / 7;
    front.block([u - 0.12, u + 0.12], [y - 0.03, y], 0.8, 0.14);
  }

  for (const u of [l + 0.05, r - 0.05])
    wire(b, front.at([u, foot, 0.8]), front.at([u, 4.35, 0.05]), 0.03);
}

export const newportChambers: Civic = {
  id: "newport-chambers",
  name: "Newport Chambers",
  osm: 649008481,
  site: [1749181.4, 5427146.3, 2.6],
  // The council's bay goes down through the shops to the ground.
  gone: [
    {
      outline: [
        [-10, 11.03],
        [-6.81, 12.46],
        [-7.3, 13.56],
        [-10.49, 12.12],
      ],
      high: 3.98,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [-15.23, 8.76], [-2.69, 14.4]);
    walls(front, glass);
    bay(front, glass);
    escape(front);

    shops(
      front,
      glass,
      [
        { span: [0.5, 3.2], door: [2.1, 3.1], over: 3, seed: 4 },
        { span: [3.7, 6.6], door: [3.8, 4.9], over: 3, seed: 7 },
        { span: [7.1, 8.4], door: [7.2, 8.3], seed: 9 },
        { span: [8.9, 13.3], door: [10.4, 11.7], over: 5, seed: 12 },
      ],
      {
        foot: () => -0.05,
        top: 3.2,
        tone: 0x545454,
        frame: IRON,
        riser: 0.5,
        transom: 0.6,
        back: SUNK - 0.05,
      }
    );
    b.use(BRICK);
    flank(front, 0, -1, [-0.6, 16]);
    flank(front, front.length, 1, [-0.6, 16]);
    awning(front, [0.02, 13.86], {
      slab: [3.92, 4.28],
      board: [3.8, 4.3],
      out: 3.65,
      tone: 0x505050,
      lamps: [2, 5.2, 8.6, 11.8],
      stays: [
        [0.2, 6.6],
        [1.7, 6.6],
        [5.2, 6.6],
        [9.7, 7.8],
        [13.3, 6.6],
      ],
      stay: 0x4c4c4c,
    });

    // The back: white, with seven windows to a floor.
    const back = clearOf(b, [8.61, -9.89], [-4.16, -15.89], 0.02);

    for (const [k, y] of (
      [
        [6.1, 7.75],
        [9.4, 11.1],
        [12.7, 14.35],
      ] satisfies Span[]
    ).entries())
      for (let i = 0; i < 7; i++) {
        const u = 1.35 + i * 1.92;
        applied(
          back,
          glass,
          { u: around(u, 0.52), y },
          { paint: FRAME, sill: WHITE, rails: [0.5], seed: k * 9 + i }
        );
      }

    return { solid: b.build(), glass: glass.build() };
  },
};
