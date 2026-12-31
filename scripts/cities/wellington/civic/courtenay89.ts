import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  awning,
  clearOf,
  edged,
  returned,
  skyline,
  SUNK,
} from "./courtenayParts";
import { course, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { barred } from "./taranakiParts";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// The shops at 89 Courtenay Place, in front of the Ford Building's tower: a
// glass vault down the middle, two white roofs that slope to it, a board that
// bows out over the first floor, and granite piers.
//
// It's off Wei-Hang Chua's panorama of 2012 (Wikimedia Commons), which has the
// whole front, and Crown Commercial's photos of what's there now (2024). The
// heights are off the council's survey of 2022, and its block, roofs and
// verandah are behind it.
//
// Guessed: the east half's shopfronts, and what's on the boards that aren't
// the teahouse's. The hotel's and the shops' chains are left off, so those
// boards are plain.

const WHITE = 0xacacac;
const PALE = 0xb4b4b4;
const GRANITE = 0x505050;
const CAP = 0xa0a0a0;
const DARK = 0x444444;
const FRAME = 0x8c8c8c;
const BAND = 0x4a4a4a;
const HOOP = 0x989898;
const GLAZED = 0x383838;

const WIDE = 34.16;
const MIDDLE = WIDE / 2;
const DECK = 4.34;

/** The bowed board on plan, along and out, from its outer end to the vault. */
const BOW: readonly Span[] = [
  [5.4, 0.02],
  [6.5, 0.6],
  [9.2, 1.5],
  [11.7, 2.2],
  [14.1, 2.55],
  [15.5, 2.72],
];

/** The windows under it, a step back. */
const LINE: readonly Span[] = [
  [5.4, 0.1],
  [8.9, 0.95],
  [12.65, 1.95],
  [15.55, 2.2],
];

/** The vault's outline, along and up. */
const VAULT: readonly Span[] = [
  [-2.08, 7.6],
  [-2.08, 9.12],
  [-1.6, 10.02],
  [-0.84, 10.56],
  [0, 10.76],
  [0.84, 10.56],
  [1.6, 10.02],
  [2.08, 9.12],
  [2.08, 7.6],
].map(([off, y]): Span => [MIDDLE + 0.15 + off, y]);

const mirrored = (line: readonly Span[]) =>
  line.map(([u, v]): Span => [WIDE - u, v]).toReversed();

const placed = (front: Elevation, line: readonly Span[]): Place[] =>
  line.map(([u, v]) => front.place(u, v));

/** How high the roofs are, along the front. */
const roof = (u: number) =>
  u < MIDDLE ? 9 - 0.0893 * u : 9.31 - 0.0985 * (WIDE - u);

/** The vault: dark glass, with hoops over it from front to back. */
function vault(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const [near, far] = [2.42, -16.1];

  const strip = ([from, to]: Span, lift: number, line = VAULT) => {
    for (let i = 1; i < line.length; i++) {
      const [[u, y], [w, z]] = [line[i - 1], line[i]];
      const long = Math.hypot(w - u, z - y);
      const [du, dy] = [((y - z) / long) * lift, ((w - u) / long) * lift];
      front.face(
        [
          [u + du, y + dy, from],
          [w + du, z + dy, from],
          [w + du, z + dy, to],
          [u + du, y + dy, to],
        ],
        [y - z, w - u, 0]
      );
    }
  };

  b.use(GLAZED, 0x1c1c1c);
  strip([near, far], 0.05);
  b.use(HOOP);

  for (let i = 0; i <= 20; i++) {
    const v = near - 0.05 + ((far - near) * i) / 20;
    strip([v + 0.04, v - 0.04], 0.12);
  }

  for (const [u, y] of VAULT.slice(1, -1))
    front.face(
      [
        [u - 0.035, y + 0.13, near],
        [u + 0.035, y + 0.13, near],
        [u + 0.035, y + 0.13, far],
        [u - 0.035, y + 0.13, far],
      ],
      [(u - MIDDLE) * 0.3, 1, 0]
    );

  // Its end: a pale arch round one tall window, braced in diamonds.
  const out = 2.95;

  const inner = VAULT.map(([u, y]): Span => [
    MIDDLE + 0.15 + (u - MIDDLE - 0.15) * 0.78,
    y < 8 ? DECK : y - 0.36,
  ]);

  const [l, r] = [inner[0][0], inner[inner.length - 1][0]];

  front.glaze(
    glass,
    { u: [l, r], y: [DECK, inner[1][1]] },
    { v: out - 0.12, across: 4, rise: 1.6, lit: 1, glow: 0x58, seed: 3 }
  );
  b.use(GLAZED, 0x303030);
  front.face(
    inner.slice(1, -1).map(([u, y]) => [u, y, out - 0.12] as const),
    [0, 0, 1]
  );
  b.use(WHITE);

  for (let i = 2; i < VAULT.length - 1; i++) {
    const [p, q] = [VAULT[i - 1], VAULT[i]];
    const [s, t] = [inner[i], inner[i - 1]];
    front.face(
      [p, q, s, t].map(([u, y]) => [u, y, out] as const),
      [0, 0, 1]
    );
    front.face(
      [
        [p[0], p[1], 2.3],
        [q[0], q[1], 2.3],
        [q[0], q[1], out],
        [p[0], p[1], out],
      ],
      [p[1] - q[1], q[0] - p[0], 0]
    );
    front.face(
      [
        [t[0], t[1], out - 0.12],
        [s[0], s[1], out - 0.12],
        [s[0], s[1], out],
        [t[0], t[1], out],
      ],
      [q[1] - p[1], p[0] - q[0], 0]
    );
  }

  for (const [from, to] of [
    [VAULT[0][0], l],
    [r, VAULT[VAULT.length - 1][0]],
  ] satisfies Span[]) {
    front.block([from, to], [7.2, VAULT[1][1]], out, 2.3, "upright");
    b.use(FRAME);
    front.block([from + 0.2, to - 0.12], [DECK, 7.2], out - 0.05, 0, "upright");
    b.use(WHITE);
  }

  b.use(HOOP);

  const brace = (p: Span, q: Span) =>
    front.band([p, q], 0.06, out - 0.05, out - 0.11);

  const third = (r - l) / 3;

  for (const [y, z] of [
    [5.2, 6.7],
    [6.7, 8.2],
    [8.2, 9.7],
  ])
    for (let i = 0; i < 3; i++) {
      const [p, q] = [l + third * i, l + third * (i + 1)];
      const middle = (p + q) / 2;

      if (z > 9 && i !== 1) continue;

      brace([p, (y + z) / 2], [middle, z]);
      brace([middle, z], [q, (y + z) / 2]);
      brace([p, (y + z) / 2], [middle, y]);
      brace([middle, y], [q, (y + z) / 2]);
    }
}

/** The board that bows out over the first floor, in a pale frame. */
function bow(front: Elevation, line: readonly Span[]) {
  const { b } = front;
  const plan = placed(front, line);
  b.use(BAND);
  course(
    b,
    plan,
    [
      [0.04, 6.82],
      [0.04, 8.02],
    ],
    { caps: false }
  );
  b.use(PALE);

  for (const [low, high] of [
    [6.74, 6.88],
    [7.96, 8.08],
  ])
    course(b, plan, [
      [0, low],
      [0.1, low],
      [0.1, high],
      [0, high],
    ]);

  for (let i = 0; i < line.length; i++) {
    const [p, q] = i ? [plan[i - 1], plan[i]] : [plan[1], plan[0]].toReversed();
    const run = new Elevation(b, p, q);
    patch(run, around(i ? run.length - 0.05 : 0.06, 0.05), [6.82, 8.02], 0.09);
  }
}

/** The first floor's windows, on a line that bows as the board does. */
function windows(
  front: Elevation,
  glass: PaneBuilder,
  line: readonly Span[],
  seed: number
) {
  const { b } = front;
  const plan = placed(front, line);

  for (let i = 1; i < plan.length; i++) {
    const wall = new Elevation(b, plan[i - 1], plan[i]);
    const hole: Opening = { u: [0.3, wall.length - 0.3], y: [4.98, 6.5] };
    b.use(WHITE);
    wall.skin([0, wall.length], [DECK - 0.05, 6.8], 0, [hole], -0.2);
    barred(wall, glass, hole, {
      v: SUNK,
      paint: FRAME,
      posts: hole.u[1] - hole.u[0] > 2.7 ? [0.2, 0.5, 0.8] : [0.35],
      rails: [],
      half: 0.04,
      frame: 0.07,
      lit: 0.45,
      seed: seed + i,
    });
    b.use(WHITE);
    wall.block([0.2, wall.length - 0.2], [4.9, 4.98], 0.08);
  }
}

/** A granite pier with a pale cap, on the verandah. */
function pier(front: Elevation, [u, v]: Span, high: number) {
  const { b } = front;
  b.use(GRANITE);
  front.block(around(u, 0.3), [DECK - 0.05, high - 0.5], v + 0.34, v - 0.3);
  b.use(CAP);
  front.block(around(u, 0.33), [high - 0.5, high], v + 0.37, v - 0.3);
}

/** An end of the first floor: French windows on a curved balcony. */
function end(front: Elevation, glass: PaneBuilder, middle: number) {
  const { b } = front;
  const door: Opening = { u: around(middle, 0.72), y: [DECK, 7.3] };
  const span: Span = middle < MIDDLE ? [0, 5.45] : [WIDE - 5.45, WIDE];
  b.use(WHITE);
  front.skin(span, [DECK - 0.05, 7.6], 0, [door], -0.24);
  barred(front, glass, door, {
    v: SUNK,
    paint: PALE,
    posts: [0.5],
    rails: [0.68],
    half: 0.05,
    frame: 0.09,
    lit: 0.5,
    seed: middle,
  });
  b.use(DARK);
  patch(front, door.u, [6.4, 7.3], SUNK + 0.05);

  // Posts beside the doors, and four curved rails between them.
  b.use(PALE);

  for (const side of [-1, 1])
    front.block(
      around(middle + side * 0.98, 0.09),
      [DECK, 6.3],
      0.24,
      0,
      "upright"
    );

  const curve = Array.from({ length: 7 }, (_, i): Span => {
    const t = (i / 6) * 2 - 1;

    return [middle + t * 1.15, 0.12 + 0.62 * Math.sqrt(1 - t * t * 0.98)];
  });

  b.use(FRAME);

  for (const y of [4.66, 4.92, 5.18, 5.44])
    course(
      b,
      placed(front, curve),
      [
        [0, y],
        [0.03, y + 0.03],
        [0, y + 0.06],
      ],
      { caps: false }
    );

  for (const [u, v] of [curve[1], curve[3], curve[5]])
    front.block(around(u, 0.02), [DECK, 5.5], v + 0.01, v - 0.02, "upright");
}

/** The white edge of a roof, and the strip of glass down its far side. */
function edge(front: Elevation, side: -1 | 1) {
  const { b } = front;
  const at = (u: number) => (side < 0 ? u : WIDE - u);

  const line = [0, 5.4, 10.9, 14.95]
    .map((u): Span => [at(u), roof(at(u)) + (u > 6 ? 0.26 : 0.14)])
    .toSorted((p, q) => p[0] - q[0]);

  const wall = line.filter(([u]) => (side < 0 ? u < 6 : u > WIDE - 6));
  const rest = line.filter(([u]) => (side < 0 ? u > 5 : u < WIDE - 5));
  b.use(WHITE);
  skyline(front, wall, 7.6, 0, -0.5);
  skyline(front, rest, 8.03, 0.12, -0.5);

  const [near, far] = [-0.75, -18.4];
  const u: Span = side < 0 ? [0.75, 2.6] : [WIDE - 2.6, WIDE - 0.75];

  const lay = ([l, r]: Span, [from, to]: Span, lift: number) =>
    front.face(
      [
        [l, roof(l) + lift, from],
        [r, roof(r) + lift, from],
        [r, roof(r) + lift, to],
        [l, roof(l) + lift, to],
      ],
      [0, 1, 0]
    );

  b.use(GLAZED);
  lay(u, [near, far], 0.06);
  b.use(HOOP);

  for (let i = 0; i <= 26; i++) {
    const v = near + ((far - near) * i) / 26;
    lay(u, [v + 0.035, v - 0.035], 0.11);
  }

  for (const w of u) lay(around(w, 0.06), [near, far], 0.13);
}

/** The screen over the west end's doors: nobody's advertisement. */
function screen(front: Elevation) {
  const { b } = front;

  const [u, y]: [Span, Span] = [
    [29.7, 33.3],
    [6.75, 10.2],
  ];

  b.use(DARK);
  front.block(u, y, 0.5, 0.05);
  front.block([30.3, 30.5], [7, 9.8], 0.05, -0.6);
  front.block([32.5, 32.7], [7, 9.8], 0.05, -0.6);
  b.use(0x787878, 0x6c6c6c);
  patch(front, [u[0] + 0.12, u[1] - 0.12], [y[0] + 0.12, y[1] - 0.12], 0.51);
  b.use(0x5c5c5c, 0x484848);
  patch(front, [u[0] + 0.12, u[1] - 0.12], [y[0] + 0.12, y[0] + 1.3], 0.515);
}

/** The verandah's boards. */
function boards(b: ModelBuilder, front: Elevation) {
  const line: Place[] = [
    [19.1, -4.2],
    [-8.7, -16.7],
  ];

  edged(b, [[17.9, -1.3], ...line, [-10.6, -12.6]], [3.3, 4.42], DARK);

  const run = new Elevation(b, line[0], line[1]);

  for (const [l, r, tone] of [
    [0.1, 7.3, 0x565656],
    [7.4, 12.9, 0x4a4a4a],
    [13, 16.8, 0x5c5c5c],
    [16.9, 20.6, 0x4e4e4e],
    [20.7, 24.4, 0x8c8c8c],
    [24.5, 30.4, 0xb4b4b4],
  ]) {
    b.use(tone, tone > 0x80 ? 0x303030 : 0);
    patch(run, [l, r], [3.4, 4.32], 0.078);
  }

  b.use(CAP);

  for (const y of [3.34, 4.4]) bar(run, [0, run.length], around(y, 0.03), 0.1);

  awning(front, [2, 32.4], {
    slab: [3.34, DECK],
    out: 3.6,
    lamps: [3.5, 7, 10.5, 14, 17.1, 20.2, 23.7, 27.2, 30.7],
  });
  b.use(FRAME);

  for (const [u, y] of [
    [0.25, 6.7],
    [33.9, 6.7],
  ])
    wire(
      b,
      front.at([u, y, 0]),
      front.at([u < MIDDLE ? 2.2 : 32, DECK, 3.4]),
      0.025
    );
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const piers = [0.35, 3.9, 7.7, 11.5, 14.7, 19.5, 22.7, 26.5, 30.3, 33.8];
  shops(
    front,
    glass,
    piers.slice(1).map((r, i) => {
      const span: Span = [piers[i] + 0.36, r - 0.36];
      const wide = span[1] - span[0];

      return {
        span,
        door:
          i % 2 || i === 4
            ? undefined
            : ([span[0] + wide * 0.3, span[0] + wide * 0.75] as const),
        seed: 11 + i * 8,
      };
    }),
    {
      foot: () => -0.55,
      top: 2.65,
      tone: 0x5a5a5a,
      frame: FRAME,
      riser: 0.45,
      back: SUNK,
    }
  );

  b.use(GRANITE);

  for (const u of piers)
    front.block(around(u, 0.34), [-1.1, 3.35], 0.3, 0, "upright");

  // Boards over the shops, and the way in to the lifts between them.
  for (const [i, u] of piers.slice(1).entries()) {
    b.use(i === 4 ? DARK : 0x6c6c6c, i === 4 ? 0 : 0x2c2c2c);
    patch(front, [piers[i] + 0.4, u - 0.4], [2.72, 3.22], 0.03);
  }
}

export const courtenay89: Civic = {
  id: "courtenay-89",
  name: "Shops, 89 Courtenay Place",
  osm: 916181710,
  site: [1748984, 5427183.6, 4.1],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [19.3, 0.1], [-11.9, -13.8]);
    vault(front, glass);

    for (const [i, line] of [LINE, mirrored(LINE)].entries())
      windows(front, glass, line, 31 + i * 7);

    for (const line of [BOW, mirrored(BOW)]) bow(front, line);

    for (const u of [2.55, WIDE - 2.55]) end(front, glass, u);

    for (const side of [-1, 1] as const) {
      edge(front, side);
      const at = (u: number) => (side < 0 ? u : WIDE - u);
      pier(front, [at(0.65), 0], 6.35);
      pier(front, [at(4.6), 0], 6.35);
      pier(front, [at(8.9), 0.95], 6.7);
      pier(front, [at(12.65), 1.95], 6.7);
    }

    screen(front);
    boards(b, front);
    street(front, glass);
    b.use(WHITE);
    returned(front, [-1.1, 9.2]);

    return { solid: b.build(), glass: glass.build() };
  },
};
