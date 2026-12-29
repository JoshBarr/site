import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation } from "./elevation";
import { Front, type Spot } from "./joinery";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Cable Car Museum, the old winding house at the top of the line: cream
// weatherboards, a big pair of barn doors folded back off a wall of glass with
// its name on, and a way in from the yard cut back into the roof, with a steel
// frame and a sheet of glass over it.
//
// The south-west end's off two photos with Heritage New Zealand's listing and
// one on Wikimedia Commons, "Cable Car Winding House" (June 2023). The yard
// side and the far end are off street photos on Panoramax by Alixun (February
// and April 2025), and how high the far end's windows are is off the council's
// own photo of it (2022). The council's 2022 block has the outline and the
// roofs, but its walls came out black, so the old part's are boarded over here.
// The newer half behind it is left as it was, as trees hide it.
//
// The block has the porch as a solid box as wide as its glass, and that's left
// out for the frame and the way in. How deep that goes is the block's. What's
// seen through the glass is made up, and so are the bollards' places.
//
// Set out on each wall by metres along it, up and out: see joinery.ts.

// Greys.
const CREAM = 0xcecece;
const BEHIND = 0x8a8a8a;
const GREEN = 0x3e3e3e;
const RED = 0x5a5a5a;
const DARK_RED = 0x4e4e4e;
const STEEL = 0x4a4a4a;
const IRON = 0x3a3a3a;

const CLEAR: Look = { tone: 0.05, day: 0.6, night: 0.14, mesh: 0 };

/** A weatherboard's height. */
const BOARD = 0.31;

/** The ground at the big doors. */
const FLOOR = 3.82;

/** How far along a wall its boards start and stop at a height. */
type Edges = (up: number) => readonly [left: number, right: number];

/** Weatherboards, each leaning out a little to its foot. */
function boards(
  b: ModelBuilder,
  front: Front,
  edges: Edges,
  [low, high]: Spot,
  hole?: { across: Spot; top: number }
) {
  const rows = Math.round((high - low) / BOARD);

  const strip = (l: Spot, r: Spot, [foot, head]: Spot) => {
    if (r[0] - l[0] < 0.02) return;
    const [u, y] = [(l[0] + r[0]) / 2, (foot + head) / 2];
    b.use(CREAM);
    b.quad(
      front.at(u, y, -4),
      front.at(l[0], foot, 0.075),
      front.at(r[0], foot, 0.075),
      front.at(r[1], head, 0.045),
      front.at(l[1], head, 0.045)
    );
    // The shadow under it, on the board below.
    b.use(BEHIND);
    b.quad(
      front.at(u, y, -4),
      front.at(l[0], foot - 0.035, 0.062),
      front.at(r[0], foot - 0.035, 0.062),
      front.at(r[0], foot, 0.077),
      front.at(l[0], foot, 0.077)
    );
  };

  for (let i = 0; i < rows; i++) {
    const [foot, head] = [i, i + 1].map((k) => low + ((high - low) * k) / rows);
    const [a, c] = [edges(foot), edges(head - 0.01)];
    const y: Spot = [foot, head];

    if (hole && foot < hole.top - 0.05) {
      strip([a[0], c[0]], [hole.across[0], hole.across[0]], y);
      strip([hole.across[1], hole.across[1]], [a[1], c[1]], y);
    } else strip([a[0], c[0]], [a[1], c[1]], y);
  }
}

/** The roof over the end walls, up from the left and down to the right. */
const RIDGE = { at: 3.55, up: 9.03 } as const;
const LEFT_SLOPE = 0.6;
const RIGHT_SLOPE = 0.62;

const roofAt = (u: number) =>
  u < RIDGE.at
    ? RIDGE.up - (RIDGE.at - u) * LEFT_SLOPE
    : RIDGE.up - (u - RIDGE.at) * RIGHT_SLOPE;

/** The roof's edge brought out past the wall, and the boards along it. */
function verge(
  b: ModelBuilder,
  front: Front,
  ends: Spot,
  reach: number,
  ridge: number = RIDGE.at,
  up = roofAt
) {
  for (const [l, r] of [
    [ends[0], ridge],
    [ridge, ends[1]],
  ]) {
    b.use(0x767676);
    b.slab(
      [
        front.at(l, up(l) + 0.05, -0.05),
        front.at(r, up(r) + 0.05, -0.05),
        front.at(r, up(r) + 0.05, reach),
        front.at(l, up(l) + 0.05, reach),
      ],
      [0, -0.07, 0]
    );
    front.stick(DARK_RED, [l, up(l) - 0.14], [r, up(r) - 0.14], 0.28, {
      off: reach - 0.05,
      deep: 0.06,
    });
    front.stick(IRON, [l, up(l) + 0.05], [r, up(r) + 0.05], 0.09, {
      off: reach - 0.08,
      deep: 0.12,
    });
  }
}

/** One of the barn doors, open: rails, and a brace across each half. */
function leaf(
  b: ModelBuilder,
  glass: PaneBuilder,
  left: Place,
  right: Place,
  hingedLeft: boolean
) {
  const face = new Front(b, glass, left, right);
  const long = face.length;
  const [low, middle, high] = [FLOOR + 0.12, FLOOR + 1.7, FLOOR + 3.3];
  face.box(RED, [0, long], [low, high], [-0.07, 0]);

  for (let i = 1; i < 6; i++)
    face.stick(IRON, [(long * i) / 6, low], [(long * i) / 6, high], 0.015, {
      off: 0,
      deep: 0.005,
    });

  const [hinge, free] = hingedLeft ? [0.05, long - 0.05] : [long - 0.05, 0.05];

  for (const y of [low + 0.14, middle, high - 0.5, high - 0.12])
    face.stick(0x6a6a6a, [0, y], [long, y], 0.2, { off: 0, deep: 0.05 });

  for (const [foot, head] of [
    [low + 0.24, middle - 0.1],
    [middle + 0.1, high - 0.6],
  ])
    face.stick(0x6a6a6a, [hinge, foot], [free, head], 0.13, {
      off: 0,
      deep: 0.045,
    });

  for (const y of [low + 0.14, high - 0.5])
    face.stick(IRON, [hinge, y], [hinge + (free - hinge) * 0.6, y], 0.06, {
      off: 0.05,
      deep: 0.02,
    });
}

/** The end to the road: its doors, glass and name under the gable. */
function gable(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [-9, 3.3], [-4.1, 10.8]);
  const [l, r] = [2.2, 4.92];
  const top = FLOOR + 3.24;

  boards(
    b,
    front,
    (y) => [
      Math.max(0, RIDGE.at - (RIDGE.up - y) / LEFT_SLOPE),
      Math.min(front.length, RIDGE.at + (RIDGE.up - y) / RIGHT_SLOPE),
    ],
    [0.4, 8.95],
    { across: [l - 0.1, r + 0.1], top }
  );
  verge(b, front, [-0.42, 9.36], 0.54);

  // The glass, over somewhere lit: a hall with its lamps on.
  front.panel(0x333333, [l, r], [FLOOR, FLOOR + 0.9], 0.05, 0x4c4c4c);
  front.panel(0x404040, [l, r], [FLOOR + 0.9, top], 0.05, 0x9a9a9a);

  for (let i = 0; i < 3; i++) {
    const [p, q] = [i, i + 1].map((k) => l + ((r - l) * k) / 3);
    front.panel(
      0x808080,
      [p + 0.2, q - 0.2],
      [top - 0.42, top - 0.34],
      0.06,
      0xffffff
    );
    glass.bay(front.station(p), front.station(q), {
      bay: i,
      off: 0.1,
      foot: [FLOOR, FLOOR],
      head: [top, top],
      lookAt: CLEAR,
    });
  }

  const name = new Elevation(b, front.start, [-4.1, 10.8]);
  b.use(0xb8b8b8, 0x3c3c3c);

  for (const [text, y, size] of [
    ["Cable Car", 6.24, 0.32],
    ["Museum", 5.84, 0.32],
    ["Nau mai", 5.5, 0.13],
    ["Haere mai", 5.32, 0.13],
  ] as const)
    name.letters(text, [2.5 + (widthOf(text) * size) / 2, y, 0.09], size, {
      flat: true,
      depth: 0.03,
    });

  for (const u of [l - 0.08, r + 0.08])
    front.stick(GREEN, [u, FLOOR - 0.6], [u, top + 0.1], 0.17, { deep: 0.12 });

  front.stick(GREEN, [l - 0.2, top + 0.07], [r + 0.2, top + 0.07], 0.16, {
    deep: 0.2,
  });
  front.box(
    0x7a7a7a,
    [l - 0.1, r + 0.1],
    [FLOOR - 0.4, FLOOR + 0.02],
    [0, 0.5]
  );
  leaf(b, glass, front.place(0.5, 0.62), front.place(l - 0.08, 0.2), false);
  leaf(b, glass, front.place(r + 0.08, 0.2), front.place(5.86, 0.36), true);

  // The vent, its lamps, and the corners.
  front.shape(
    GREEN,
    [
      [2.6, 7.72],
      [4.42, 7.72],
      [3.5, 8.42],
    ],
    0.1
  );

  for (let i = 0; i < 4; i++) {
    const y = 7.83 + i * 0.11;
    const half = 0.58 - i * 0.145;
    front.stick(0x5c5c5c, [3.5 - half, y], [3.5 + half, y], 0.07, {
      off: 0.1,
      deep: 0.03,
    });
  }

  front.box(0xc4c4c4, [4.72, 4.92], [7.62, 7.86], [0.07, 0.2]);
  front.box(0x8c8c8c, [3.34, 3.46], [8.5, 8.6], [0.07, 0.28], 0x404040);
  front.box(0x8c8c8c, [3.6, 3.72], [8.5, 8.6], [0.07, 0.28], 0x404040);
  front.stick(GREEN, [0.1, 0.4], [0.1, 6.75], 0.2, { deep: 0.06 });
  front.bar(CREAM, [8.8, FLOOR, 0.14], [8.8, 5.5, 0.14], 0.04);

  // The mast, and the vane at its top.
  front.bar(STEEL, [RIDGE.at, 8.8, 0.4], [RIDGE.at, 10.9, 0.4], 0.028);
  front.bar(STEEL, [3.42, 10.6, 0.4], [3.78, 10.86, 0.4], 0.018);
  front.bar(STEEL, [3.72, 10.76, 0.4], [3.72, 11.0, 0.4], 0.03);

  // Its notices.
  for (const [u, v, low, high, tone] of [
    [6.98, 7.5, 5.2, 5.68, 0x9e9e9e],
    [7.56, 8.12, 5.32, 5.6, 0xb4b4b4],
    [7.04, 7.44, 4.8, 5.12, 0x5e5e5e],
    [7.52, 8.12, 4.55, 5.26, 0x707070],
  ]) {
    front.box(IRON, [u, v], [low, high], [0.06, 0.12]);
    front.panel(tone, [u + 0.06, v - 0.06], [low + 0.06, high - 0.06], 0.13);
  }
}

/** Where the block's porch was along the yard's wall, and the way in there. */
const HOLE: Spot = [4.86, 9.17];
const WAY_IN: Spot = [5.85, 8.55];

const YARD: readonly [Place, Place] = [
  [-4.1, 10.8],
  [11.92, 0.45],
];

/** The long wall to the yard, under its low eaves. */
function yard(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Front(b, glass, ...YARD);
  const end = wall.length;
  boards(b, wall, () => [0, WAY_IN[0]], [3.1, 5.58]);
  boards(b, wall, () => [WAY_IN[1], end], [2.48, 5.58]);

  // The gutter, with the board behind it.
  for (const [l, r] of [
    [-0.42, WAY_IN[0]],
    [WAY_IN[1], end + 0.3],
  ]) {
    wall.box(DARK_RED, [l, r], [5.22, 5.44], [0.34, 0.4]);
    wall.box(IRON, [l, r], [5.36, 5.48], [0.4, 0.5]);
  }

  wall.stick(GREEN, [0.16, 3.2], [0.16, 5.4], 0.3, { deep: 0.06 });
  wall.stick(GREEN, [2.7, 3.6], [2.7, 5.4], 0.18, { deep: 0.07 });
  wall.stick(GREEN, [end - 0.12, 2.5], [end - 0.12, 5.4], 0.24, {
    deep: 0.06,
  });
  wall.bar(CREAM, [0.62, 3.7, 0.14], [0.62, 5.3, 0.14], 0.045);
  wall.bar(CREAM, [2.9, 3.7, 0.14], [2.9, 5.3, 0.14], 0.045);
  wall.bar(RED, [2.85, 5.5, -0.1], [2.85, 6.55, -0.1], 0.07);
  wall.box(IRON, [2.73, 2.97], [6.52, 6.62], [-0.22, 0.02]);

  // Windows in deep green frames: the first's of coloured glass.
  const style = { trim: GREEN, wide: 0.18, across: 3, up: 4, off: 0.06 };

  for (const [l, r, low, lit] of [
    [4.42, 5.42, 3.86, 0x484848],
    [9.55, 10.45, 3.62, 0x6c6c6c],
    [13.25, 14.15, 3.35, 0x6c6c6c],
    [16.85, 17.75, 3.35, 0x6c6c6c],
  ])
    wall.window([l, r], [low, 5.12], { ...style, lit });

  // The poster between the last two: a red strip, and a photo of the cars.
  wall.box(DARK_RED, [14.4, 15], [3.5, 5.15], [0.06, 0.12]);
  wall.box(0x5c5c5c, [15, 16.58], [3.5, 5.15], [0.06, 0.12]);
  wall.panel(0xd0d0d0, [15.75, 16.35], [4.65, 4.95], 0.125);

  for (const y of [4.5, 4.05])
    wall.panel(0xb0b0b0, [14.6, 14.92], [y, y + 0.14], 0.125);

  // Low windows in the base, where the ground's furthest down.
  wall.box(CREAM, [WAY_IN[1], end], [2, 2.5], [0, 0.05]);
  wall.window([17, 18.7], [2.2, 2.6], {
    trim: GREEN,
    wide: 0.08,
    across: 4,
    up: 1,
    lit: 0x505050,
    off: 0.05,
    sill: false,
  });

  // A brick kerb round the bed along it.
  const kerb: [number, number, number][] = [
    [9, 0.1, 3.75],
    [9.3, 1.15, 3.7],
    [11, 1.75, 3.6],
    [14, 2, 3.3],
    [17, 2.7, 3.1],
    [19.4, 3.6, 3],
  ];

  b.use(RED);
  b.loft(
    kerb.map(([u, off, y]): Vec[] => [
      wall.at(u, y - 0.3, off),
      wall.at(u + 0.05, y - 0.3, off + 0.22),
      wall.at(u + 0.05, y + 0.17, off + 0.22),
      wall.at(u, y + 0.17, off),
    ])
  );
}

/** How high the roof over the yard's wall is, by how far out from it. */
const eaveAt = (off: number) => 5.67 - off * RIGHT_SLOPE;

/** The way in: cut back into the roof, with its doors at the back. */
function wayIn(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Front(b, glass, ...YARD);
  const [l, r] = WAY_IN;
  const [back, eave] = [-1.92, 0.46];

  // The roof and its underside, either side of it.
  for (const [from, to] of [
    [HOLE[0], l],
    [r, HOLE[1]],
  ]) {
    b.use(0x5e5e5e);
    b.slab(
      [
        [from, eave],
        [to, eave],
        [to, -2.02],
        [from, -2.02],
      ].map(([u, off]) => wall.at(u, eaveAt(off) + 0.02, off)),
      [0, -0.14, 0]
    );
  }

  // Its two sides, boarded up to the roof, with a board down its edge.
  const deep = -back;

  for (const left of [true, false]) {
    const u = left ? l : r;

    const [near, far] = [wall.place(u, 0), wall.place(u, back)];

    const side = left
      ? new Front(b, glass, near, far)
      : new Front(b, glass, far, near);

    /** How far along this side a place `off` m out from the wall is. */
    const along = (off: number) => (left ? -off : deep + off);
    const reach = (y: number) => Math.max(0, (y - 5.5) / RIGHT_SLOPE);

    boards(
      b,
      side,
      (y) =>
        left
          ? [Math.min(reach(y), deep), deep]
          : [0, Math.max(deep - reach(y), 0)],
      [3.6, 6.7]
    );

    side.stick(
      DARK_RED,
      [along(eave), eaveAt(eave) - 0.12],
      [along(back), eaveAt(back) - 0.12],
      0.3,
      { off: 0.03, deep: 0.1 }
    );

    // The post at its corner.
    wall.stick(
      GREEN,
      [left ? u - 0.15 : u + 0.15, 3.4],
      [left ? u - 0.15 : u + 0.15, 5.45],
      0.3,
      { deep: 0.07 }
    );

    if (left) continue;
    // A round lamp, and two notices.
    side.panel(0xb8b8b8, [0.95, 1.2], [5.2, 5.45], 0.12, 0x606060);
    side.panel(DARK_RED, [1, 1.35], [4.55, 4.95], 0.1);
    side.panel(DARK_RED, [1.02, 1.36], [4.05, 4.45], 0.1);
  }

  // The doors, with a room behind that's lit.
  const [x0, z0] = wall.place(l, back);
  const [x1, z1] = wall.place(r, back);
  const inside = new Front(b, glass, [x0, z0], [x1, z1]);
  const wide = inside.length;
  inside.panel(0x5a5a5a, [0, wide], [5.9, 7], 0);
  inside.panel(0x3c3c3c, [0, wide], [3.7, 5.9], 0, 0x8c8c8c);

  for (let i = 0; i < 4; i++) {
    const [p, q] = [i, i + 1].map((k) => (wide * k) / 4);
    glass.bay(inside.station(p), inside.station(q), {
      bay: i,
      off: 0.06,
      foot: [3.8, 3.8],
      head: [5.9, 5.9],
      sill: 3.8,
      rise: 2.2,
      lookAt: CLEAR,
    });
  }

  for (let i = 0; i <= 4; i++) {
    const u = Math.min(Math.max((wide * i) / 4, 0.05), wide - 0.05);
    inside.box(STEEL, [u - 0.05, u + 0.05], [3.7, 5.95], [0, 0.12]);
  }

  inside.box(STEEL, [0, wide], [5.88, 6.02], [0, 0.14]);
  wall.box(0x606060, [l, r], [3.5, 3.86], [back, 0.02]);
}

/** The steel frame over it, with the sign on, and its sheet of glass. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Front(b, glass, ...YARD);
  const [l, r] = [6.02, 8.28];
  const front = 1.24;
  const beam = 5.98;

  for (const u of [l, r])
    for (const off of [front, -0.3]) {
      // Each is a pair of angles, back to back.
      wall.box(
        STEEL,
        [u - 0.07, u + 0.07],
        [3.5, beam],
        [off - 0.02, off + 0.02]
      );
      wall.box(
        STEEL,
        [u - 0.02, u + 0.02],
        [3.5, beam],
        [off - 0.07, off + 0.07]
      );
    }

  for (const off of [front, -0.3])
    wall.box(
      STEEL,
      [l - 0.1, r + 0.1],
      [beam, beam + 0.13],
      [off - 0.06, off + 0.06]
    );

  for (const u of [l, r])
    wall.box(STEEL, [u - 0.06, u + 0.06], [beam, beam + 0.13], [-1.9, front]);

  // The glass, on the block's own sheet: it falls to the front.
  const [left, right] = [4.56, 9.63];
  const [low, high] = [1.72, -2.42];

  const over = (u: number, off: number, up: number): Vec =>
    wall.at(u, 6.86 + (low - off) * 0.2177 + up, off);

  const sheet = (tone: number, ends: Spot, [a, c]: Spot, up: number) => {
    b.use(tone);
    b.slab(
      [
        over(ends[0], a, up),
        over(ends[1], a, up),
        over(ends[1], c, up),
        over(ends[0], c, up),
      ],
      [0, -0.03, 0]
    );
  };

  sheet(0x8e8e8e, [left, right], [low, high], 0.05);
  sheet(0x787878, [left, right], [low, high], -0.2);

  // Bars between its panes, and its edges.
  for (let i = 1; i < 6; i++) {
    const u = left + ((right - left) * i) / 6;
    sheet(0xaaaaaa, [u - 0.02, u + 0.02], [low, high], 0.08);
    sheet(STEEL, [u - 0.04, u + 0.04], [low, high], -0.24);
  }

  for (const off of [low, 0.4, -1, high])
    sheet(STEEL, [left, right], [off + 0.03, off - 0.05], 0.09);
  wall.box(STEEL, [left, right], [6.62, 6.9], [low, low + 0.07]);

  for (const u of [left, right - 0.06])
    sheet(0xb0b0b0, [u, u + 0.06], [low, high], 0.1);

  // Struts up to it off the frame, and the two rods at its corner.
  for (const [u, off, by] of [
    [l, 0.5, -0.9],
    [l, 0.5, 0.7],
    [r, 0.5, -0.7],
    [r, 0.5, 0.7],
  ])
    wall.bar(
      STEEL,
      [u, beam + 0.1, off],
      [u + (u === l ? -0.5 : 0.5), 6.63 + (low - off - by) * 0.2177, off + by],
      0.035
    );

  for (const u of [9.46, 9.54])
    wall.bar(RED, [u, 3.5, 1.6], [u, 6.7, 1.68], 0.016);

  // Its sign, on the beam.
  wall.box(DARK_RED, [l - 0.02, r + 0.02], [6.09, 6.64], [1.2, 1.28], 0x202020);
  const text = "Cable Car Museum";
  const size = 1.75 / widthOf(text);
  b.use(0xb4b4b4, 0x303030);
  new Elevation(b, ...YARD).letters(
    text,
    [(l + r) / 2, 6.36 - size * 0.35, 1.29],
    size,
    { flat: true, depth: 0.015 }
  );
}

/** The side down the alley, and the end over the terrace. */
function far(b: ModelBuilder, glass: PaneBuilder) {
  const alley = new Front(b, glass, [6.8, -7], [-9.4, 3.5]);
  const last = alley.length;
  boards(b, alley, () => [12.4, last], [-0.6, 6.84]);
  alley.stick(GREEN, [last - 0.12, 0], [last - 0.12, 6.7], 0.22, {
    deep: 0.06,
  });

  for (const back of [0.95, 3.4, 5.7])
    alley.window([last - back - 0.8, last - back], [4.5, 6.1], {
      trim: GREEN,
      across: 2,
      up: 2,
      lit: back > 3 ? 0x6c6c6c : 0,
      off: 0.06,
    });

  const end = new Front(b, glass, [11.92, 0.9], [6.8, -7]);
  const ridge = end.length - 3.75;

  boards(
    b,
    end,
    (y) => [
      Math.max(0, ridge - (RIDGE.up - y) / RIGHT_SLOPE),
      Math.min(end.length, ridge + (RIDGE.up - y) / LEFT_SLOPE),
    ],
    [3.6, 8.95]
  );
  verge(
    b,
    end,
    [-0.42, end.length + 0.3],
    0.54,
    ridge,
    (u) =>
      RIDGE.up - Math.abs(ridge - u) * (u < ridge ? RIGHT_SLOPE : LEFT_SLOPE)
  );
  end.stick(GREEN, [0.12, 3.2], [0.12, 5.7], 0.24, { deep: 0.06 });

  for (const [l, r] of [
    [3.5, 4.5],
    [5.9, 6.9],
  ])
    end.window([l, r], [4.95, 6.5], {
      trim: GREEN,
      wide: 0.16,
      across: 3,
      up: 4,
      lit: 0x6c6c6c,
      off: 0.06,
    });
}

/** Where the bollards stand inside the kerb, and the ground there. */
const BOLLARDS: Vec[] = [
  [-10.31, 3.74, 7.17],
  [-9.21, 3.84, 8.19],
  [-8.11, 3.84, 9.22],
  [-7.08, 3.83, 10.3],
  [-6.09, 3.81, 11.43],
  [-5.27, 3.77, 12.66],
  [-4.68, 3.76, 14.04],
  [-4.16, 3.75, 15.44],
];

/** Old iron ones, with a ring and a knob on top. */
function bollards(b: ModelBuilder) {
  b.use(IRON);

  const ring = ([x, y, z]: Vec, up: number, half: number) =>
    Array.from({ length: 6 }, (_, i): Vec => {
      const [cos, sin] = [
        [1, 0],
        [0.5, 0.866],
        [-0.5, 0.866],
        [-1, 0],
        [-0.5, -0.866],
        [0.5, -0.866],
      ][i];

      return [x + cos * half, y + up, z + sin * half];
    });

  for (const at of BOLLARDS)
    b.loft(
      [
        ring(at, -0.1, 0.15),
        ring(at, 0.2, 0.14),
        ring(at, 0.82, 0.09),
        ring(at, 0.86, 0.13),
        ring(at, 0.93, 0.08),
        ring(at, 1.04, 0.06),
      ],
      { caps: true }
    );
}

/** The railing round the drop beside the doors. */
function railing(b: ModelBuilder, glass: PaneBuilder) {
  const corners: [Place, number][] = [
    [[-8.55, 5.05], 3.45],
    [[-9.75, 5.6], 3.4],
    [[-11.4, 4.6], 3],
    [[-13.4, 3.3], 2.4],
  ];

  for (let i = 1; i < corners.length; i++) {
    const [p, low] = corners[i - 1];
    const [q, high] = corners[i];
    const run = new Front(b, glass, p, q);
    const long = run.length;
    const foot = (u: number) => low + ((high - low) * u) / long;
    const posts = Math.max(1, Math.round(long / 1.6));

    for (let k = i > 1 ? 1 : 0; k <= posts; k++) {
      const u = (long * k) / posts;
      run.bar(0x8a8a8a, [u, foot(u) - 1.6, 0], [u, foot(u) + 1.12, 0], 0.045);
    }

    for (const [up, half] of [
      [1.08, 0.03],
      [0.14, 0.02],
    ])
      run.bar(0x8a8a8a, [0, foot(0) + up, 0], [long, foot(long) + up, 0], half);

    for (let u = 0.12; u < long; u += 0.13)
      b.quad(
        run.at(u, 0, -3),
        run.at(u - 0.01, foot(u) + 0.14, 0),
        run.at(u + 0.01, foot(u) + 0.14, 0),
        run.at(u + 0.01, foot(u) + 1.08, 0),
        run.at(u - 0.01, foot(u) + 1.08, 0)
      );
  }
}

export const cableCarMuseum: Civic = {
  id: "cable-car-museum",
  name: "Cable Car Museum",
  osm: 252061659,
  site: [1748005.2, 5428068.6, 118.6],
  // The porch's walls, but not the sheet over it.
  gone: [
    {
      outline: [
        [0.01, 8.13],
        [-1.13, 6.52],
        [2.44, 4.26],
        [3.56, 5.83],
        [4.34, 6.92],
        [0.77, 9.19],
      ],
      high: 8,
    },
  ],
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();

    gable(solid, glass);
    yard(solid, glass);
    wayIn(solid, glass);
    porch(solid, glass);
    far(solid, glass);
    bollards(solid);
    railing(solid, glass);

    return { solid: solid.build(), glass: glass.build() };
  },
};
