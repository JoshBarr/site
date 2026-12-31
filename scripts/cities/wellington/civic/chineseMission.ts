import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { framed, lancet, light, rim, slopeAt } from "./chapelParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { hipped } from "./shopParts";
import type { Civic } from "./types";

// The Chinese Mission Hall at 46 Frederick Street (Frederick de Jersey Clere,
// 1905): a small brick church for Wellington's Chinese Anglicans, with a
// gabled porch, lancet windows, a star near the top of its gable, and a row of
// small lancets along the roof. All of it's modelled.
//
// From Heritage New Zealand's description and photos (2021), Charles
// Fearnley's photo of 1979 and the Wellington Heritage Festival's of 2026.
// Sizes are the council's of 2022. Only some of its raised letters are left:
// they're the ones here. The props and straps that held it up in 2021 aren't.
//
// Guessed: the back, and the doors down its west side.

const CREAM = 0x7e7e7e;
const PALE = 0x8c8c8c;
const SLATE = 0x4c4c4c;
const SIDE = 0x505050;
const IRON = 0x6a6a6a;
const RIB = 0x5c5c5c;
const FRAME = 0x747474;
const DARK = 0x3e3e3e;

const WIDE = 7.65;
const MIDDLE = WIDE / 2;
const NAVE = 12.1;
const CHANCEL = 14.3;
const EAVES = 5.3;
const RIDGE = 8.36;
const PITCH = (RIDGE - EAVES) / MIDDLE;
const FOOT = -0.8;

/** Along the front from its left end, and back from the street. */
const place = (u: number, back: number): Place => [
  -8.4 + u * 0.9144 + back * 0.4049,
  6.8 + u * 0.4049 - back * 0.9144,
];

const GABLE = {
  middle: MIDDLE,
  top: RIDGE,
  pitch: PITCH,
  reach: MIDDLE,
  out: 0,
};

/** How far from the middle the gable's edge is, at a height. */
const half = (y: number) => (RIDGE - y) / PITCH;

/** The porch, which stands out from the front. */
const PORCH = { out: 0.38, half: 1.62, top: 4.86, foot: 3.02 };
const DOORWAY = lancet(MIDDLE, 1.46, [0.2, 3.9], 1.2);

const porchHalf = (y: number) =>
  y < PORCH.foot
    ? PORCH.half
    : (PORCH.half * (PORCH.top - y)) / (PORCH.top - PORCH.foot);

/** A wall with one arched way through it, whose edges lean in as it goes up. */
function pierced(
  wall: Elevation,
  hole: Opening,
  edge: (y: number) => number,
  [low, high]: Span,
  levels: readonly number[],
  v: number,
  back: number
) {
  const line = head(hole);
  const peak = line[Math.floor(line.length / 2)];

  const left = [
    [hole.u[0], hole.y[0]] as const,
    ...line.slice(0, Math.floor(line.length / 2) + 1),
  ];

  for (const side of [-1, 1]) {
    const turn = ([u, y]: Span): Span => [side < 0 ? u : 2 * MIDDLE - u, y];

    // A step of its own wherever the edge bends.
    const points: Span[] = [...left];

    for (const y of levels) {
      const i = points.findIndex((p) => p[1] > y);

      if (i < 1) continue;
      const [p, q] = [points[i - 1], points[i]];
      const t = (y - p[1]) / (q[1] - p[1]);
      points.splice(i, 0, [p[0] + (q[0] - p[0]) * t, y]);
    }

    for (let i = 1; i < points.length; i++) {
      const [p, q] = [points[i - 1], points[i]];
      sheet(
        wall,
        (
          [
            [MIDDLE - edge(p[1]), p[1]],
            p,
            q,
            [MIDDLE - edge(q[1]), q[1]],
          ] satisfies Span[]
        ).map(turn),
        v
      );

      const [a, c] = [turn(p), turn(q)];
      wall.face(
        [
          [a[0], a[1], back],
          [c[0], c[1], back],
          [c[0], c[1], v],
          [a[0], a[1], v],
        ],
        [-side * 1, -0.3, 0]
      );
    }
  }

  sheet(
    wall,
    [
      [MIDDLE - edge(peak[1]), peak[1]],
      [MIDDLE + edge(peak[1]), peak[1]],
      [MIDDLE, high],
    ],
    v
  );

  if (low < hole.y[0])
    patch(wall, [MIDDLE - edge(low), MIDDLE + edge(low)], [low, hole.y[0]], v);
}

function porch(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const { out } = PORCH;
  b.use(CREAM);
  pierced(
    front,
    DOORWAY,
    porchHalf,
    [FOOT, PORCH.top],
    [PORCH.foot],
    out,
    -0.04
  );
  ends(front, around(MIDDLE, PORCH.half), [FOOT, PORCH.foot], out);

  // The arch steps in once, round the door.
  b.use(PALE);
  rim(front, DOORWAY, 0.13, out + 0.04, out);

  // Its two slopes, and the coping down them.
  const line: Span[] = [
    [MIDDLE - PORCH.half - 0.16, PORCH.foot - 0.18],
    [MIDDLE, PORCH.top],
    [MIDDLE + PORCH.half + 0.16, PORCH.foot - 0.18],
  ];

  b.use(SLATE);
  front.band(line, 0.15, out + 0.08);

  // Two boarded doors under a dark light.
  light(
    front,
    glass,
    { ...DOORWAY, y: [2.74, DOORWAY.y[1]] },
    { v: 0.03, glow: 0x50 }
  );
  b.use(PALE);
  front.block(DOORWAY.u, [2.62, 2.76], 0.08);
  b.use(0x888888);
  patch(front, DOORWAY.u, [0.2, 2.62], 0.03);
  b.use(DARK);

  for (let i = 1; i < 8; i++)
    patch(
      front,
      around(DOORWAY.u[0] + (1.46 * i) / 8, i === 4 ? 0.016 : 0.006),
      [0.2, 2.62],
      0.036
    );

  for (const y of [0.75, 2.05])
    for (const side of [-1, 1])
      patch(front, around(MIDDLE + side * 0.5, 0.2), around(y, 0.02), 0.038);
  b.use(0x747474);

  for (const [i, v] of [out + 0.3, out + 0.02].entries())
    front.block(around(MIDDLE, 0.86), [FOOT, 0.02 + 0.16 * i], v);
}

/** The star in its sunk circle. */
function star(front: Elevation) {
  const { b } = front;
  const y = 7.62;
  b.use(SLATE);
  front.disc(MIDDLE, y, 0.25, 0.04, { sides: 14 });
  b.use(0x5e5e5e);
  front.disc(MIDDLE, y, 0.21, 0.045, { sides: 14 });
  b.use(PALE);

  const point = (i: number, radius: number): Span => {
    const angle = Math.PI / 2 + (i * Math.PI) / 5;

    return [MIDDLE + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  };

  for (let i = 0; i < 10; i += 2)
    sheet(
      front,
      [[MIDDLE, y], point(i - 1, 0.08), point(i, 0.2), point(i + 1, 0.08)],
      0.06
    );
}

function gableFront(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const sides = [-1, 1].map((side) =>
    lancet(MIDDLE + side * 2.5, 0.7, [2, 4.5], 0.66)
  );

  const three = [-1, 0, 1].map((k) =>
    lancet(MIDDLE + k * 0.645, 0.4, [6.03, 6.92], 0.36)
  );

  const [low, high] = [5.98, 7];
  const middle = around(MIDDLE, 1.02);

  b.use(CREAM);
  front.skin([0, WIDE], [FOOT, EAVES], 0, sides, -0.16);
  sheet(
    front,
    [
      [0, EAVES],
      [WIDE, EAVES],
      [MIDDLE + half(low), low],
      [MIDDLE - half(low), low],
    ],
    0
  );
  front.skin(middle, [low, high], 0, three, -0.16);

  for (const side of [-1, 1])
    sheet(
      front,
      [
        [MIDDLE + side * half(low), low],
        [MIDDLE + side * 1.02, low],
        [MIDDLE + side * 1.02, high],
        [MIDDLE + side * half(high), high],
      ],
      0
    );
  sheet(
    front,
    [
      [MIDDLE - half(high), high],
      [MIDDLE + half(high), high],
      [MIDDLE, RIDGE],
    ],
    0
  );

  for (const hole of sides) {
    light(front, glass, hole, { v: -0.09, glow: 0x60 });
    b.use(DARK);
    patch(front, around((hole.u[0] + hole.u[1]) / 2, 0.02), [2, 4.3], -0.07);

    for (const y of [2.62, 3.24, 3.86])
      patch(front, hole.u, around(y, 0.015), -0.07);
    b.use(PALE);
    front.block([hole.u[0] - 0.08, hole.u[1] + 0.08], [1.88, 2], 0.09);
  }

  for (const hole of three) {
    light(front, glass, hole, { v: -0.09, glow: 0x60 });
    b.use(PALE);
    front.block([hole.u[0] - 0.05, hole.u[1] + 0.05], [5.95, 6.03], 0.05);
  }

  // The band its name was on, and what's left of that.
  b.use(PALE);

  for (const y of [5.42, 5.88])
    bar(front, around(MIDDLE, half(y) - 0.12), [y - 0.03, y + 0.03], 0.035);
  bar(front, around(MIDDLE, half(7.3) - 0.1), [7.28, 7.32], 0.03);

  for (const [text, u] of [
    ["NES", MIDDLE - 1.24],
    ["M", MIDDLE - 0.22],
    ["SION", MIDDLE + 0.46],
  ] as const)
    front.letters(text, [u, 5.55, 0], 0.2, {
      weight: 0.18,
      depth: 0.05,
      flat: true,
    });

  // Coping down the gable, onto a stone at each side.
  b.use(SLATE);
  front.band(
    [
      [0.1, slopeAt(GABLE, 0.1) - 0.06],
      [MIDDLE, RIDGE - 0.06],
      [WIDE - 0.1, slopeAt(GABLE, 0.1) - 0.06],
    ],
    0.2,
    0.13,
    -0.3
  );

  for (const side of [-1, 1]) {
    const at = (from: number, to: number): Span =>
      side < 0 ? [from, to] : [WIDE - to, WIDE - from];

    b.use(SLATE);
    front.block(at(-0.16, 0.66), [5.14, 5.3], 0.2, -0.3);
    front.block(at(-0.08, 0.5), [5.3, 5.42], 0.14, -0.3);

    // A pier at the corner, its head in steps.
    for (const [i, from] of [0.14, 0.04, -0.06].entries())
      front.block(
        at(from, 0.52),
        [4.72 - 0.17 * i, 4.9 - 0.17 * i],
        0.1 + 0.04 * i,
        -0.5
      );
    b.use(SIDE);
    front.block(at(-0.14, 0.5), [FOOT, 4.38], 0.13, -0.5);
  }

  // The cross at the top.
  b.use(DARK);
  front.block(around(MIDDLE, 0.13), [RIDGE + 0.04, RIDGE + 0.26], 0.08, -0.18);
  front.block(around(MIDDLE, 0.035), [RIDGE + 0.2, RIDGE + 0.9], -0.02, -0.09);
  front.block(around(MIDDLE, 0.22), [RIDGE + 0.58, RIDGE + 0.65], -0.02, -0.09);

  for (const [u, y] of [
    [0, 0.9],
    [-0.22, 0.615],
    [0.22, 0.615],
  ])
    front.disc(MIDDLE + u, RIDGE + y, 0.07, 0, { sides: 6, back: -0.11 });
}

/** The small lancets along the roof on one side, under a roof of their own. */
function clerestory(
  b: ModelBuilder,
  glass: PaneBuilder,
  front: Elevation,
  side: -1 | 1,
  [near, far]: Span,
  count: number
) {
  const off = 2.98;
  const top = 6.86;
  const u = MIDDLE + side * off;
  const foot = slopeAt(GABLE, u) - 0.05;

  const wall =
    side < 0
      ? new Elevation(b, place(u, far), place(u, near))
      : new Elevation(b, place(u, near), place(u, far));

  b.use(FRAME);
  patch(wall, [0, wall.length], [foot, top], 0);

  for (let i = 0; i < count; i++) {
    const middle = ((i + 0.5) * wall.length) / count;
    framed(wall, glass, lancet(middle, 0.42, [6, 6.7], 0.36), {
      paint: PALE,
      wide: 0.05,
      out: 0.05,
      v: 0.045,
      glow: 0x70,
    });
  }

  // Its two ends in boards, and its roof up to near the ridge.
  for (const [back, way] of [
    [near, 1],
    [far, -1],
  ] as const) {
    b.use(0x7a7a7a);
    front.face(
      [
        [u, foot, -back],
        [u, top, -back],
        [MIDDLE + side * 0.3, RIDGE + 0.02, -back],
        [MIDDLE + side * 0.3, slopeAt(GABLE, MIDDLE + 0.3) - 0.1, -back],
      ],
      [0, 0, way]
    );
  }

  const [eave, ridge] = [u + side * 0.24, MIDDLE];
  const fall = (RIDGE + 0.06 - top) / off;

  const roof = ([from, to]: Span, lift: number, up: 1 | -1) =>
    front.face(
      [
        [ridge, RIDGE + 0.06 + lift, -from],
        [ridge, RIDGE + 0.06 + lift, -to],
        [eave, top - fall * 0.24 + lift, -to],
        [eave, top - fall * 0.24 + lift, -from],
      ],
      [side * up * 0.4, up, 0]
    );

  b.use(IRON);
  roof([near - 0.16, far + 0.1], 0.03, 1);
  b.use(0x5a5a5a);
  roof([near - 0.16, far + 0.1], -0.05, -1);
  b.use(RIB);

  for (let back = near + 0.3; back < far; back += 0.6)
    roof([back, back + 0.05], 0.042, 1);
  b.use(SLATE);

  for (const back of [near - 0.16, far + 0.1])
    front.face(
      [
        [ridge, RIDGE + 0.1, -back],
        [ridge, RIDGE - 0.08, -back],
        [eave, top - fall * 0.24 - 0.12, -back],
        [eave, top - fall * 0.24 + 0.05, -back],
      ],
      [0, 0, back < NAVE / 2 ? 1 : -1]
    );
}

/** The side walls, the main roof, and the chancel and its room behind. */
function behind(b: ModelBuilder, glass: PaneBuilder, front: Elevation) {
  const west = new Elevation(b, place(0, NAVE), place(0, 0));
  const east = new Elevation(b, place(WIDE, 0), place(WIDE, NAVE));
  const back = new Elevation(b, place(WIDE, NAVE), place(0, NAVE));

  for (const wall of [west, east]) {
    b.use(SIDE);
    patch(wall, [0, wall.length], [FOOT, EAVES], 0);
    b.use(SLATE);
    bar(wall, [0.4, wall.length], [EAVES - 0.22, EAVES - 0.06], 0.14);
  }

  b.use(0x585858);

  for (const u of [1.1, NAVE - 1.6]) {
    west.block(around(u, 0.5), [FOOT, 2.25], 0.05);
    b.use(DARK);
    patch(west, around(u, 0.42), [0, 2.15], 0.056);
    b.use(0x585858);
  }

  b.use(SIDE);
  patch(back, [0, WIDE], [FOOT, EAVES], 0);
  sheet(
    back,
    [
      [0, EAVES],
      [WIDE, EAVES],
      [MIDDLE, RIDGE],
    ],
    0
  );
  hipped(
    front,
    { middle: MIDDLE, top: RIDGE - 0.05, pitch: PITCH, reach: MIDDLE + 0.12 },
    [-NAVE - 0.12, -0.28],
    [-NAVE - 0.12, -0.28],
    { paint: IRON, line: RIB, edge: SLATE, ribs: 0.6 }
  );

  // The chancel.
  const [l, r] = [1.92, 5.76];
  const [eaves, ridge] = [4.1, 6.5];
  const pitch = (ridge - eaves) / ((r - l) / 2);

  for (const [p, q] of [
    [place(l, CHANCEL), place(l, NAVE)],
    [place(r, NAVE), place(r, CHANCEL)],
  ] satisfies [Place, Place][]) {
    const wall = new Elevation(b, p, q);
    b.use(SIDE);
    patch(wall, [0, wall.length], [FOOT, eaves], 0);
  }

  const end = new Elevation(b, place(r, CHANCEL), place(l, CHANCEL));
  b.use(SIDE);
  patch(end, [0, r - l], [FOOT, eaves], 0);
  sheet(
    end,
    [
      [0, eaves],
      [r - l, eaves],
      [(r - l) / 2, ridge],
    ],
    0
  );
  framed(end, glass, lancet((r - l) / 2, 0.8, [2.6, 4.6], 0.7), {
    paint: FRAME,
    out: 0.05,
    v: 0.045,
    glow: 0x40,
  });
  hipped(
    front,
    { middle: (l + r) / 2, top: ridge, pitch, reach: (r - l) / 2 + 0.14 },
    [-CHANCEL - 0.1, -NAVE],
    [-CHANCEL - 0.1, -NAVE],
    { paint: IRON, line: RIB, edge: SLATE, ribs: 0.6 }
  );

  // The small room beside it.
  const room = new Elevation(
    b,
    place(WIDE - 0.1, NAVE),
    place(WIDE - 0.1, CHANCEL - 0.1)
  );

  const rear = new Elevation(
    b,
    place(WIDE - 0.1, CHANCEL - 0.1),
    place(r, CHANCEL - 0.1)
  );

  b.use(SIDE);
  patch(room, [0, room.length], [FOOT, 3.3], 0);
  patch(rear, [0, rear.length], [FOOT, 3.3], 0);
  sheet(
    rear,
    [
      [0, 3.3],
      [rear.length, 3.3],
      [rear.length, 3.9],
    ],
    0
  );
  b.use(IRON);
  front.face(
    [
      [r, 3.9, -NAVE],
      [WIDE, 3.28, -NAVE],
      [WIDE, 3.28, -CHANCEL],
      [r, 3.9, -CHANCEL],
    ],
    [0, 1, 0]
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, place(0, 0), place(WIDE, 0));
  gableFront(front, glass);
  star(front);
  porch(front, glass);
  behind(b, glass, front);
  clerestory(b, glass, front, -1, [2.8, 9.3], 7);
  clerestory(b, glass, front, 1, [2.8, 11.2], 9);

  return { solid: b.build(), glass: glass.build() };
}

export const chineseMission: Civic = {
  id: "chinese-mission",
  name: "Chinese Mission Hall",
  osm: 644785075,
  site: [1748810.2, 5426851, 10.1],
  instead: "building",
  create,
};
