import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sign, widthOf } from "./letters";
import { fill } from "./glass";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Zealandia's visitor centre, by Jasmax: a long front to the west that leans
// back as it rises under a deep white roof, larch boards at its north end and
// glass down the rest, stepping up with the ground, with the café's open
// terrace at the south.
//
// The front's off Jasmax's photo of it at dusk from the car park and the
// photos and section with its 2010 Wellington Architecture Award (NZIA), one
// of them of the whole front from over the lake. The council's 2022 block has
// the outline and the roofs, but its front is upright and stands about where
// the glass does at the top. So the lean goes outwards from there, and the
// roof's edge is brought out over it by as much: that's a metre or so further
// than in life. How much it leans is measured by eye.
//
// The sign's as in those photos, less the line about the Karori Sanctuary
// Experience and the kiwi. The boards' tones and all that's inside are made
// up.
//
// `t` runs south down the front from its north corner, and `off` west, out
// from the block's wall.

const CORNER: Place = [-13.15, -19.38];
const SOUTH: Place = [0.2168, 0.9762];
const WEST: Place = [-0.9762, 0.2168];

const on = (t: number, off: number): Place => [
  CORNER[0] + SOUTH[0] * t + WEST[0] * off,
  CORNER[1] + SOUTH[1] * t + WEST[1] * off,
];

const put = (t: number, off: number, y: number): Vec => {
  const [x, z] = on(t, off);

  return [x, y, z];
};

/** Well inside, for faces to look away from. */
const inside = (t: number, y: number) => put(t, -30, y);

/** The front's plane: how far out it is at a height. */
const TOP = 6.06;
const LEAN = 0.15;
const leaning = (y: number) => 0.1 + (TOP - y) * LEAN;

/** Bays along the front, where its columns are, and where the café starts. */
const BAY = 4.6;
const GLAZED = 8.8;
const CAFE = 27.2;
const END = 40.2;

/** Under the boards, over the porch. */
const SOFFIT = -2;

/** Lines across the glass, from the top: three tall panes, then a short row. */
const LINES = [
  TOP,
  5.55,
  4.58,
  3.61,
  2.64,
  1.94,
  0.97,
  0,
  -0.97,
  -1.67,
  -2.64,
  -3.61,
  -4.58,
];

/** The short rows are frosted, and open. */
const isShort = (row: number) => row === 4 || row === 8;

/** The line each bay's glass stops at, as the ground comes up. */
const BOTTOMS = [12, 11, 10, 9];

const DOWN = -6.4;

// Greys.
const BOARDS = [0x9a9a9a, 0xa4a4a4, 0x929292, 0x9e9e9e];
const JOINT = 0x5e5e5e;
const CHARCOAL = [0x454545, 0x4a4a4a, 0x424242];
const CONCRETE = 0x868686;
const WHITE = 0xe2e2e2;
const ALUMINIUM = 0xb6b6b6;
const LINING = 0xb0b0b0;
const DARK = 0x3a3a3a;

const CLEAR: Look = { tone: 0.06, day: 0.5, night: 0.1, mesh: 0 };
const FROSTED: Look = { tone: 0.42, day: 0.72, night: 0.35, mesh: 0 };

/** The same each time, 0 to 1. */
const roll = (n: number) => {
  let k = Math.imul(Math.round(n) ^ 0x2f35, 0x2c1b3c6d) >>> 0;
  k = Math.imul(k ^ (k >>> 12), 0x297a2d39) >>> 0;

  return ((k ^ (k >>> 15)) >>> 0) / 4294967296;
};

/** A piece of the leaning front, `proud` of it. */
function leaningFace(
  b: ModelBuilder,
  [l, r]: [number, number],
  [low, high]: [number, number],
  proud = 0
) {
  b.quad(
    inside((l + r) / 2, (low + high) / 2 - 8),
    put(l, leaning(low) + proud, low),
    put(r, leaning(low) + proud, low),
    put(r, leaning(high) + proud, high),
    put(l, leaning(high) + proud, high)
  );
}

/** A square post up the front, a face out and two sides. */
function mullion(
  b: ModelBuilder,
  t: number,
  [low, high]: [number, number],
  half: number,
  deep: number
) {
  leaningFace(b, [t - half, t + half], [low, high], deep);

  for (const side of [-half, half])
    b.quad(
      put(t, leaning(low), low),
      put(t + side, leaning(low) - 0.02, low),
      put(t + side, leaning(low) + deep, low),
      put(t + side, leaning(high) + deep, high),
      put(t + side, leaning(high) - 0.02, high)
    );
}

/** The larch box over the porch, round its corner to the north. */
function boards(b: ModelBuilder) {
  const joints = [SOFFIT, 0.68, 3.37, TOP];
  const wide = GLAZED / 16;
  const north = 0.3;
  const across = 8.35;
  /** On the north face, `e` east of the corner. */
  const face = (e: number, y: number) => put(-north, -e, y);
  const behind: Vec = put(20, -4, 0);

  for (let k = 1; k < joints.length; k++) {
    const [low, high] = [joints[k - 1] + 0.03, joints[k] - 0.03];

    for (let i = 0; i < 16; i++) {
      b.use(BOARDS[Math.floor(roll(i * 7 + k * 131) * 4)], 0x0a0a0a);
      leaningFace(
        b,
        [i ? i * wide : -north, (i + 1) * wide - 0.03],
        [low, high]
      );
    }

    for (let i = 0; i < 16; i++) {
      const [l, r] = [i, i + 1].map((n) => (n * across) / 16);
      b.use(BOARDS[Math.floor(roll(i * 11 + k * 517) * 4)], 0x0a0a0a);
      b.quad(
        behind,
        face(i ? l : -leaning(low), low),
        face(r - 0.03, low),
        face(r - 0.03, high),
        face(i ? l : -leaning(high), high)
      );
    }
  }

  // What shows between the boards and at the joints.
  b.use(JOINT);
  leaningFace(b, [-north + 0.03, GLAZED], [SOFFIT, TOP], -0.04);
  b.quad(
    behind,
    put(-north + 0.04, leaning(SOFFIT) - 0.03, SOFFIT),
    put(-north + 0.04, -across, SOFFIT),
    put(-north + 0.04, -across, TOP),
    put(-north + 0.04, leaning(TOP) - 0.03, TOP)
  );

  b.use(LINING, 0x8c8c8c);
  b.quad(
    put(4, 0, 20),
    put(-north, leaning(SOFFIT), SOFFIT),
    put(GLAZED, leaning(SOFFIT), SOFFIT),
    put(GLAZED, -0.1, SOFFIT),
    put(-north, -0.1, SOFFIT)
  );
  b.use(0x808080, 0xffffff);

  for (const t of [1.4, 3.2, 5.8, 7.6])
    b.quad(
      put(t, 0.6, 20),
      put(t - 0.12, 0.55, SOFFIT - 0.02),
      put(t + 0.12, 0.55, SOFFIT - 0.02),
      put(t + 0.12, 0.79, SOFFIT - 0.02),
      put(t - 0.12, 0.79, SOFFIT - 0.02)
    );

  // Its name, taller than it's wide.
  b.use(0x6c6c6c, 0x242424);
  const [start, end, size] = [5.3, 1.35, 1.25];
  const squeeze = (start - end) / (widthOf("ZEALANDIA") * size);
  sign(
    b,
    "ZEALANDIA",
    put(-north - 0.02, -start, -0.85),
    [WEST[0] * squeeze, WEST[1] * squeeze],
    { size, weight: 0.17, depth: 0.09 / squeeze }
  );
  sign(b, "TE MĀRA A TĀNE", put(-north - 0.02, -4.55, -1.4), WEST, {
    size: 0.24,
    weight: 0.2,
    depth: 0.05,
  });
}

/** North of the porch: the doors in, and the painted wall beside them. */
function northDoors(b: ModelBuilder) {
  const behind: Vec = put(20, -4, 0);

  const face = (
    [l, r]: [number, number],
    [low, high]: [number, number],
    out: number
  ) =>
    b.quad(
      behind,
      put(-out, -l, low),
      put(-out, -r, low),
      put(-out, -r, high),
      put(-out, -l, high)
    );

  b.use(CHARCOAL[0]);
  face([5.7, 8.4], [DOWN, SOFFIT], 0.05);
  b.use(BOARDS[1], 0x303030);
  face([0.02, 3.1], [DOWN, SOFFIT], 0.05);
  b.use(0x5a5a5a, 0x8c8c8c);
  face([3.1, 5.7], [DOWN, SOFFIT], 0.05);
  b.use(DARK);
  face([3.1, 5.7], [-3.25, -3.13], 0.09);

  for (const e of [3.13, 3.75, 4.4, 5.05, 5.67])
    face([e - 0.04, e + 0.04], [DOWN, SOFFIT], 0.09);

  b.use(LINING, 0x8c8c8c);
  b.quad(
    put(0, -4, 20),
    put(-0.3, 0.2, SOFFIT),
    put(-0.3, -8.35, SOFFIT),
    put(0, -8.35, SOFFIT),
    put(0, 0.2, SOFFIT)
  );
}

/** White columns under the boards, leaning with the front. */
function columns(b: ModelBuilder) {
  b.use(WHITE, 0x202020);

  for (const t of [0.05, 4.4, GLAZED - 0.12]) {
    const section = (y: number, half: number): Vec[] => {
      const off = leaning(y) - 0.22;

      return [
        put(t - half, off + 0.2, y),
        put(t + half, off + 0.2, y),
        put(t + half, off - 0.22, y),
        put(t - half, off - 0.22, y),
      ];
    };

    b.loft([section(DOWN + 0.4, 0.13), section(SOFFIT + 0.02, 0.17)]);
  }
}

/** The leaning glass, its rows and bays, and the concrete it steps up. */
function mainGlass(b: ModelBuilder, glass: PaneBuilder) {
  for (let bay = 0; bay < 4; bay++) {
    const [l, r] = [GLAZED + bay * BAY, GLAZED + (bay + 1) * BAY];
    const last = BOTTOMS[bay];
    const bottom = LINES[last];

    for (let row = 0; row < last; row++) {
      const panes = isShort(row) ? 4 : 2;
      const stations = straight(on(l, 0), on(r, 0), panes);

      for (let i = 0; i < panes; i++)
        glass.bay(stations[i], stations[i + 1], {
          bay: bay * 8 + i,
          off: 0,
          foot: [LINES[row + 1], LINES[row + 1]],
          head: [LINES[row], LINES[row]],
          lookAt: isShort(row) ? FROSTED : CLEAR,
        });

      b.use(ALUMINIUM);

      for (let i = 1; i < panes; i++)
        mullion(
          b,
          l + (i * BAY) / panes,
          [LINES[row + 1], LINES[row]],
          0.035,
          0.05
        );

      leaningFace(b, [l, r], [LINES[row] - 0.05, LINES[row] + 0.05], 0.06);
    }

    leaningFace(b, [l, r], [bottom - 0.12, bottom + 0.04], 0.07);
    mullion(b, l, [bottom - 0.12, TOP], 0.05, 0.07);
    mullion(b, r, [bottom - 0.12, TOP], 0.05, 0.07);
    b.use(CONCRETE);
    leaningFace(b, [l, r], [DOWN, bottom - 0.1], 0.02);

    // Below the hole in the block, somewhere lit to look at.
    b.use(0x767676, 0x9a9a9a);
    b.quad(
      inside(l, -3),
      put(l, 0.05, bottom - 0.2),
      put(r, 0.05, bottom - 0.2),
      put(r, 0.05, -1.35),
      put(l, 0.05, -1.35)
    );
    b.use(0x5a5a5a, 0x404040);
    b.quad(
      put(l, 0, -20),
      put(l, 0, bottom + 0.03),
      put(r, 0, bottom + 0.03),
      put(r, leaning(bottom), bottom + 0.03),
      put(l, leaning(bottom), bottom + 0.03)
    );
  }
}

/** The end of the leaning front, seen from the side. */
function cheek(b: ModelBuilder, t: number, away: number, back: number) {
  b.polygon(put(t - away, 0, 0), [
    put(t, back, DOWN),
    put(t, leaning(DOWN), DOWN),
    put(t, leaning(TOP), TOP),
    put(t, back, TOP),
  ]);
}

/** The roof's edge brought out over the lean, at the west and the north. */
function eaves(b: ModelBuilder) {
  // The block's roof there, carried on down: from its edge to a new one.
  const [north, west] = [-1.35, 1.85];
  const roofAt = (off: number) => 6.32 - (off - 0.4) * 0.173;
  const thick = 0.24;

  const slab = (corners: [number, number][]) => {
    const middle = put(corners[0][0] + 2, -1, 0);
    b.use(0xd6d6d6);
    b.polygon(
      [middle[0], -20, middle[2]],
      corners.map(([t, off]) => put(t, off, roofAt(off) + 0.02))
    );
    b.use(LINING, 0x5c5c5c);
    b.polygon(
      [middle[0], 30, middle[2]],
      corners.map(([t, off]) => put(t, off, roofAt(off) - thick))
    );
  };

  slab([
    [north, west],
    [27.75, west],
    [27.75, 0.3],
    [north, 0.3],
  ]);
  slab([
    [north, 0.3],
    [-0.38, 0.3],
    [-0.38, -8.4],
    [north, -8.4],
  ]);

  // The white edge all the way round.
  b.use(WHITE);

  for (const [p, q, from] of [
    [[north, west], [27.75, west], put(10, -5, 6)],
    [[north, west], [north, -8.4], put(10, -3, 6)],
    [[27.75, west], [27.75, 0.3], put(10, 1, 6)],
  ] as const)
    b.quad(
      from,
      put(p[0], p[1], roofAt(p[1]) - thick),
      put(q[0], q[1], roofAt(q[1]) - thick),
      put(q[0], q[1], roofAt(q[1]) + 0.02),
      put(p[0], p[1], roofAt(p[1]) + 0.02)
    );

  // Rainwater pipes from its edge, down the front to the ground.
  b.use(WHITE);
  b.sides = 6;

  for (const [t, foot] of [
    [4.4, -5.6],
    [GLAZED + BAY, -4.7],
    [GLAZED + 3 * BAY, -2.9],
  ]) {
    const [head, base] = [5.75, foot];
    b.cylinder(
      put(t + 0.2, leaning(base) + 0.3, base),
      put(t + 0.2, leaning(head) + 0.3, head),
      0.06
    );
    b.cylinder(
      put(t + 0.2, leaning(head) + 0.3, head),
      put(t + 0.2, west - 0.1, head + 0.05),
      0.05
    );
  }
}

/** The café: glass below, a terrace open over boards, and a louvred roof. */
function cafe(b: ModelBuilder, glass: PaneBuilder, inner: PaneBuilder) {
  // The block's wall there, set back, as the city's bake has the hole in it.
  const right: [number, number] = [0.21888, 0.97575];
  const at: [number, number] = [-5.37, 6.78];
  const back = -1.92;
  const [rail, floor] = [3.92, 2.98];

  for (const [low, high, foot] of [
    [-0.73, 2.8, -1.08],
    [3.12, 4.99, 3.04],
  ])
    fill(
      b,
      inner,
      {
        at,
        right,
        width: 13.06,
        foot,
        roof: [high + 0.35, high + 0.35],
        deep: 2.5,
        panes: [[1.59, 13.04, low, high]],
        doors: [],
      },
      { seed: 77 }
    );

  // Three bays, their lines carried on from the main front.
  const wide = (END - CAFE) / 3;

  for (let bay = 0; bay < 3; bay++) {
    const [l, r] = [CAFE + bay * wide, CAFE + (bay + 1) * wide];

    for (const [row, panes] of [
      [4, 4],
      [5, 2],
      [6, 2],
      [7, 2],
    ]) {
      const stations = straight(on(l, 0), on(r, 0), panes);

      for (let i = 0; i < panes; i++)
        glass.bay(stations[i], stations[i + 1], {
          bay: 40 + bay * 8 + i,
          off: 0,
          foot: [LINES[row + 1], LINES[row + 1]],
          head: [LINES[row], LINES[row]],
          lookAt: row === 4 ? FROSTED : CLEAR,
        });

      b.use(ALUMINIUM);

      for (let i = 1; i < panes; i++)
        mullion(
          b,
          l + (i * wide) / panes,
          [LINES[row + 1], LINES[row]],
          0.035,
          0.05
        );

      leaningFace(b, [l, r], [LINES[row] - 0.05, LINES[row] + 0.05], 0.06);
    }

    for (let i = 0; i < 8; i++) {
      b.use(BOARDS[Math.floor(roll(i * 13 + bay * 97) * 4)], 0x0a0a0a);
      leaningFace(
        b,
        [l + (i * wide) / 8, l + ((i + 1) * wide) / 8 - 0.03],
        [LINES[4] + 0.05, rail]
      );
    }

    b.use(CONCRETE);
    leaningFace(b, [l, r], [DOWN, -0.92], 0.02);
  }

  // The rail, and the terrace's floor with what's behind the boards.
  b.use(WHITE);
  leaningFace(b, [CAFE, END], [rail, rail + 0.1], 0.05);
  b.use(0x7c7c7c, 0x202020);
  b.quad(
    put(34, 0, -20),
    put(CAFE, back, floor + 0.12),
    put(END, back, floor + 0.12),
    put(END, leaning(floor), floor + 0.12),
    put(CAFE, leaning(floor), floor + 0.12)
  );
  b.use(LINING, 0x7a7a7a);
  b.quad(
    put(34, 0, 20),
    put(CAFE, back, floor - 0.1),
    put(END, back, floor - 0.1),
    put(END, leaning(floor), floor - 0.1),
    put(CAFE, leaning(floor), floor - 0.1)
  );
  b.quad(
    put(34, 10, 3.4),
    put(CAFE, leaning(rail) - 0.06, rail),
    put(END, leaning(rail) - 0.06, rail),
    put(END, leaning(floor) - 0.06, floor),
    put(CAFE, leaning(floor) - 0.06, floor)
  );
  b.use(0x5a5a5a, 0x383838);
  b.quad(
    put(34, 0, -20),
    put(CAFE, back, -0.9),
    put(END, back, -0.9),
    put(END, leaning(-0.9), -0.9),
    put(CAFE, leaning(-0.9), -0.9)
  );

  // White posts, and the pipes that run down two of them.
  for (let i = 0; i <= 3; i++) {
    const t = Math.min(CAFE + i * wide + (i ? 0 : 0.12), END - 0.12);
    b.use(WHITE, 0x202020);
    mullion(b, t, [LINES[4], 5.3], 0.12, 0.1);
    b.use(ALUMINIUM);
    mullion(b, t, [-1, LINES[4]], 0.05, 0.07);

    if (i % 3 === 0) continue;
    b.use(WHITE);
    b.cylinder(
      put(t + 0.25, leaning(-1.4) + 0.3, -1.4),
      put(t + 0.25, leaning(5) + 0.3, 5),
      0.06
    );
  }

  // The south end, boarded over the ground and open over the terrace.
  b.use(BOARDS[2]);
  b.polygon(put(30, 0, 0), [
    put(END, back, DOWN),
    put(END, leaning(DOWN), DOWN),
    put(END, leaning(rail), rail),
    put(END, back, rail),
  ]);

  // Louvres on rafters, out past the front.
  const louvreAt = (off: number) => 5.5 - (off + 1.6) * 0.296;
  b.use(0xcacaca, 0x303030);

  for (let i = 0; i < 9; i++) {
    const [near, far] = [-1.7 + i * 0.36, -1.7 + i * 0.36 + 0.32];
    b.quad(
      put(34, 0, -20),
      put(CAFE + 0.62, near, louvreAt(near) + 0.12),
      put(END + 0.5, near, louvreAt(near) + 0.12),
      put(END + 0.5, far, louvreAt(far) + 0.05),
      put(CAFE + 0.62, far, louvreAt(far) + 0.05)
    );
    b.quad(
      put(34, 0, 20),
      put(CAFE + 0.62, near, louvreAt(near) + 0.08),
      put(END + 0.5, near, louvreAt(near) + 0.08),
      put(END + 0.5, far, louvreAt(far) + 0.01),
      put(CAFE + 0.62, far, louvreAt(far) + 0.01)
    );
  }

  b.use(BOARDS[1], 0x303030);

  for (let i = 0; i <= 12; i++) {
    const t = CAFE + 0.7 + (i * (END - CAFE - 0.4)) / 12;

    for (const side of [-0.04, 0.04])
      b.quad(
        put(t, -1, 5),
        put(t + side, -1.8, louvreAt(-1.8)),
        put(t + side, 1.45, louvreAt(1.45)),
        put(t + side, 1.45, louvreAt(1.45) - 0.2),
        put(t + side, -1.8, louvreAt(-1.8) - 0.2)
      );
  }
}

/** Charcoal panels over the plain box by the entrance, which has no windows. */
function darkBox(b: ModelBuilder) {
  const middle: Vec = [-1, 0, -24.5];

  const sides: [Place, Place, number][] = [
    [[2.96, -27.15], [-5.94, -25.24], 7],
    [[-5.94, -25.24], [-5.02, -21.1], 3],
  ];

  for (const [p, q, count] of sides) {
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const out: Place = [(p[1] - q[1]) / length, (q[0] - p[0]) / length];

    const spot = (k: number, y: number, off: number): Vec => [
      p[0] + (q[0] - p[0]) * k + out[0] * off,
      y,
      p[1] + (q[1] - p[1]) * k + out[1] * off,
    ];

    b.use(0x343434);
    b.polygon(middle, [
      spot(0, DOWN, 0.03),
      spot(1, DOWN, 0.03),
      spot(1, 7.34, 0.03),
      spot(0, 7.34, 0.03),
    ]);

    for (let i = 0; i < count; i++)
      for (const [k, low, high] of [
        [0, DOWN, -2.24],
        [1, -2.2, 0.98],
        [2, 1.02, 4.18],
        [3, 4.22, 7.34],
      ]) {
        const [l, r] = [i / count + 0.004, (i + 1) / count - 0.004];
        b.use(CHARCOAL[Math.floor(roll(i * 5 + k * 37 + count) * 3)]);
        b.polygon(middle, [
          spot(l, low, 0.055),
          spot(r, low, 0.055),
          spot(r, high, 0.055),
          spot(l, high, 0.055),
        ]);
      }
  }
}

/** Panes built upright, leant over with the front. */
function lean(geometry: ReturnType<PaneBuilder["build"]>) {
  const position = geometry.getAttribute("position");

  for (let i = 0; i < position.count; i++) {
    const out = leaning(position.getY(i));
    position.setX(i, position.getX(i) + WEST[0] * out);
    position.setZ(i, position.getZ(i) + WEST[1] * out);
  }

  return geometry;
}

export const zealandia: Civic = {
  id: "zealandia",
  name: "Zealandia Visitor Centre",
  osm: 38095013,
  site: [1746817.7, 5427470.8, 143.3],
  instead: "glass",
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();
    // For panes that would stand in the block's own holes, behind the front.
    const unused = new PaneBuilder();

    boards(solid);
    northDoors(solid);
    columns(solid);
    mainGlass(solid, glass);
    fill(
      solid,
      unused,
      {
        at: [CORNER[0], CORNER[1]],
        right: [SOUTH[0], SOUTH[1]],
        width: 27.25,
        foot: -1.6,
        roof: [6.28, 6.28],
        deep: 7.5,
        panes: [[8.79, 27.23, -1.34, 6.09]],
        doors: [],
      },
      { seed: 194 }
    );
    solid.use(LINING, 0x6a6a6a);
    cheek(solid, GLAZED, -3, 0.02);
    solid.use(ALUMINIUM);
    cheek(solid, CAFE + 0.02, 3, -1.9);
    eaves(solid);
    cafe(solid, glass, unused);
    darkBox(solid);

    return { solid: solid.build(), glass: lean(glass.build()) };
  },
};
