import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { along, flat, type Place, sub, unit, wall } from "./plan";
import { board, curve, type Look, PaneBuilder, straight } from "./shapes";
import { sign, widthOf } from "./letters";
import type { Civic } from "./types";

// Freyberg Pool, Oriental Bay (Jason Smith of King and Dawson, 1963): one
// long hall under a butterfly roof, all glass down both sides between leaning
// white piers, and closed at its ends by white walls with fins.
//
// The outline and the roof's planes are the council's 2022 model's. The car
// park's side is off ClubActive's photo square on to it, the sea's off Heritage
// New Zealand's (list no. 9440), the north end's off the NZIA's from the water
// (2011) and the street's off Heritage New Zealand's looking up at the name
// and one on Wikimedia Commons (2017). The hall inside is a likeness from the
// NZIA's and Duncan Winder's (1963). The end walls lean back as they rise in
// life. There's a block in the way here, so they lean out at the foot instead,
// and the roof runs on half a metre further than it does to cover them. The
// north end's scattered holes are where they roughly are, no more. That the
// street's portholes glow at night is a guess.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

const FREYBERG = [1749847.7, 5427412.5, 0.2] as const;

/** Below the ground anywhere round it. */
const DOWN = -2;

/** The white beam under the glass, and the glass's rails over it. */
const BEAM = [3.35, 4.7] as const;
const RAIL = 2.1;

/** How deep the roof's edge is, m. */
const FASCIA = 1.15;

/** How far the end walls lean out at their foot, and their fins with them. */
const LEAN = 0.55;
const FIN = 0.66;

const WHITE = 0xe2e2e2;
const FASCIA_WHITE = 0xeaeaea;
const SOFFIT = 0xc4c4c4;
const ROOFING = 0xa6a6a6;
const BASE = 0x3a3a3a;
const DARK = 0x2e2e2e;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const TINTED: Look = { tone: 0.06, day: 0.6, night: 0.16, mesh: 0 };
const FILMED: Look = { tone: 0.13, day: 0.76, night: 0.32, mesh: 0 };

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

const between = (p: Place, q: Place, k: number): Place => [
  mix(p[0], q[0], k),
  mix(p[1], q[1], k),
];

// The block's corners: the north end, the roof's valley and the street's end,
// on the sea's side and on the car park's.
const SEA: [Place, Place, Place] = [
  [-26.05, -15.62],
  [-6.77, 20.78],
  [-1.16, 30.88],
];

const LAND: [Place, Place, Place] = [
  [-0.72, -29.11],
  [18.6, 7.26],
  [24.2, 17.39],
];

/** The roof's top at each of those. */
const TOPS = [14.42, 10.22, 12.56] as const;

/** From the north end to the valley, and from there to the street. */
const LONG = 41.19;
const SHORT = 11.56;
const ALL = LONG + SHORT;

const topAt = (d: number) =>
  d < LONG
    ? mix(TOPS[0], TOPS[1], d / LONG)
    : mix(TOPS[1], TOPS[2], (d - LONG) / SHORT);

/** Where the film on the glass stops, by how far from the north end: a wave. */
const WAVE = curve([
  [3, 10.9],
  [4, 10.8],
  [6.1, 10.5],
  [9.2, 9.4],
  [11.4, 8.3],
  [14.4, 7.6],
  [17.3, 7.2],
  [24, 7],
  [32, 7.1],
  [40, 7.7],
  [52, 9.4],
]);

/** One long side: places on it by how far from the north end, and out. */
function side(corners: [Place, Place, Place], sea: boolean) {
  const ways = [
    unit(sub(corners[1], corners[0])),
    unit(sub(corners[2], corners[1])),
  ];

  return {
    sea,
    at(d: number, off = 0): Place {
      const [way, start, u] =
        d < LONG ? [ways[0], corners[0], d] : [ways[1], corners[1], d - LONG];

      const out: Place = sea ? [-way[1], way[0]] : [way[1], -way[0]];

      return along(along(start, way, u), out, off);
    },
  };
}

type Side = ReturnType<typeof side>;

const SIDES = [side(SEA, true), side(LAND, false)];

/** A flat shape standing on a side, `thick` m through from `off` out inward. */
function plate(
  b: ModelBuilder,
  s: Side,
  outline: [number, number][],
  off: number,
  thick: number
) {
  const face = (o: number) =>
    outline.map(([d, y]): Vec => {
      const [x, z] = s.at(d, o);

      return [x, y, z];
    });

  b.loft([face(off), face(off - thick)]);
}

/** The glass, on what stands behind it where the block has no hole. */
function glazed(b: ModelBuilder, glass: PaneBuilder, s: Side) {
  const inside = between(s.at(20), SIDES[s.sea ? 1 : 0].at(20), 0.5);
  const head = (d: number) => topAt(d) - FASCIA - 0.02;

  for (const [from, to, panes, first] of [
    [1, LONG, 39, 0],
    [LONG, ALL - 1, 10, 50],
  ]) {
    const ends = [s.at(from + 0.001), s.at(to - 0.001)];

    const run = s.sea
      ? straight(ends[0], ends[1], panes)
      : straight(ends[1], ends[0], panes);

    const far = (i: number) => mix(from, to, (s.sea ? i : panes - i) / panes);

    for (let i = 0; i < panes; i++) {
      const [l, r] = [far(i), far(i + 1)];
      const cut: [number, number] = [WAVE(l), WAVE(r)];

      glass.bay(run[i], run[i + 1], {
        bay: first + i,
        off: 0.07,
        foot: [BEAM[1], BEAM[1]],
        head: [head(l), head(r)],
        sill: BEAM[1],
        rise: RAIL,
        cuts: [cut],
        lookAt: (k, up) => (up < mix(cut[0], cut[1], k) ? FILMED : TINTED),
      });
      // Pale from outside, unlike the glass's own frames.
      const [c, e] = [s.at(l - 0.04, 0.09), s.at(l + 0.04, 0.09)];
      b.use(FASCIA_WHITE);
      wall(b, c, e, BEAM[1], head(l), inside);
    }
  }

  // The block's holes stop short of the roof, and of the valley.
  b.use(DARK, 0x565656);

  const behind = (
    from: number,
    to: number,
    low: (d: number) => number,
    high: (d: number) => number
  ) => {
    const [p, q] = [s.at(from, 0.03), s.at(to, 0.03)];
    b.quad(
      [inside[0], 7, inside[1]],
      [p[0], low(from), p[1]],
      [q[0], low(to), q[1]],
      [q[0], high(to), q[1]],
      [p[0], high(from), p[1]]
    );
  };

  const sill = () => BEAM[1] - 0.1;
  const roof = (d: number) => topAt(d) - 0.9;

  const holes: [number, number, number, number][] = s.sea
    ? [
        [2.94, 38.35, 12.26, 9.02],
        [LONG + 2.92, LONG + 9.9, 9.18, 10.4],
      ]
    : [
        [2.5, 35.7, 11.8, 9.2],
        [LONG + 2.31, LONG + 9.73, 8.8, 10.18],
      ];

  let done = 1;

  for (const [from, to, high, last] of holes) {
    behind(done, from, sill, roof);
    behind(from, to, (d) => mix(high, last, (d - from) / (to - from)), roof);
    done = to;
  }

  behind(done, ALL - 1, sill, roof);
}

/** Piers, the beam between them, and the dark base set back under it. */
function sides(b: ModelBuilder) {
  for (const s of SIDES) {
    const ground = s.sea ? 1.2 : 1.6;
    const street = s.sea ? 1.6 : 3.3;

    b.use(WHITE);
    plate(
      b,
      s,
      [
        [2.6, BEAM[0]],
        [LONG, BEAM[0]],
        [LONG, BEAM[1]],
        [2.6, BEAM[1]],
      ],
      0.16,
      0.15
    );
    plate(
      b,
      s,
      [
        [LONG + 0.001, BEAM[0]],
        [ALL - 2.4, BEAM[0]],
        [ALL - 2.4, BEAM[1]],
        [LONG + 0.001, BEAM[1]],
      ],
      0.16,
      0.15
    );

    // Each leans in from the end, and cuts back again under the beam.
    const north = topAt(0) - FASCIA - 0.65;
    plate(
      b,
      s,
      [
        [-FIN, DOWN],
        [0.95, DOWN],
        [0.95, ground],
        [2.95, BEAM[0]],
        [2.95, BEAM[1]],
        [1, north],
        [-FIN, north],
      ],
      0.2,
      0.32
    );
    const south = topAt(ALL) - FASCIA - 0.65;
    plate(
      b,
      s,
      [
        [ALL + FIN, DOWN],
        [ALL - 1.2, DOWN],
        [ALL - 1.2, street],
        [ALL - 2.6, BEAM[0]],
        [ALL - 2.6, BEAM[1]],
        [ALL - 1, south],
        [ALL + FIN, south],
      ],
      0.2,
      0.32
    );

    // The tapered panel at the valley.
    const middle = LONG - 1;
    const foot = s.sea ? 1.1 : BEAM[1] - 0.5;
    const high = TOPS[1] - FASCIA - 0.7;
    const half = (y: number) => 2.7 - (high - y) * 0.19;
    b.use(FASCIA_WHITE);

    const corner = (sign0: number, y: number): [number, number] => [
      middle + sign0 * half(y),
      y,
    ];

    plate(
      b,
      s,
      [corner(-1, foot), corner(1, foot), corner(1, high), corner(-1, high)],
      0.42,
      0.38
    );

    // The base: black, and boards across it on the car park's side.
    b.use(BASE);
    const inner = between(s.at(20), SIDES[s.sea ? 1 : 0].at(20), 0.5);

    for (const [from, to] of [
      [0.5, LONG - 0.01],
      [LONG, ALL - 0.5],
    ])
      wall(b, s.at(from, 0.03), s.at(to, 0.03), DOWN, BEAM[0] + 0.1, inner);

    if (s.sea) continue;
    b.use(0x2c2c2c);

    for (let y = 1.5; y < BEAM[0] - 0.2; y += 0.42)
      plate(
        b,
        s,
        [
          [1.2, y],
          [30, y],
          [30, y + 0.07],
          [1.2, y + 0.07],
        ],
        0.07,
        0.05
      );
  }
}

/** The roof's white edge, and what's under it. */
function roof(b: ModelBuilder) {
  const [north, street] = [
    unit([-0.468, -0.884] as const),
    unit([0.469, 0.883] as const),
  ];

  const [sea, land] = SIDES;
  const OUT = 1;

  // Its corners, sunwise from the north-west, over the walls' own.
  const edge: [Place, number][] = [
    [along(sea.at(0, OUT), north, 1.12), TOPS[0] + 0.12],
    [along(land.at(0, OUT), north, 1.12), TOPS[0] + 0.12],
    [land.at(LONG, OUT), TOPS[1] + 0.02],
    [along(land.at(ALL, OUT), street, 1.3), TOPS[2] + 0.18],
    [along(sea.at(ALL, OUT), street, 1.3), TOPS[2] + 0.18],
    [sea.at(LONG, OUT), TOPS[1] + 0.02],
  ];

  const walls: [Place, number][] = [
    [sea.at(0), TOPS[0]],
    [land.at(0), TOPS[0]],
    [land.at(LONG), TOPS[1]],
    [land.at(ALL), TOPS[2]],
    [sea.at(ALL), TOPS[2]],
    [sea.at(LONG), TOPS[1]],
  ];

  const middle: Place = [0, 0];
  const set = ([x, z]: Place, y: number): Vec => [x, y, z];

  edge.forEach(([p, py], i) => {
    const j = (i + 1) % edge.length;
    const [q, qy] = edge[j];
    b.use(FASCIA_WHITE);
    b.quad(
      [middle[0], (py + qy) / 2, middle[1]],
      set(p, py - FASCIA),
      set(q, qy - FASCIA),
      set(q, qy),
      set(p, py)
    );
    // Its top, in over the block's own roof.
    b.use(ROOFING);

    const over = (at: [Place, number], from: [Place, number]) =>
      set(between(at[0], from[0], 0.96), mix(at[1], from[1] + 0.05, 0.96));

    b.quad(
      [middle[0], 0, middle[1]],
      set(p, py),
      set(q, qy),
      over(edge[j], walls[j]),
      over(edge[i], walls[i])
    );
    b.use(SOFFIT, 0x202020);
    b.quad(
      [middle[0], 40, middle[1]],
      set(p, py - FASCIA),
      set(q, qy - FASCIA),
      set(walls[j][0], walls[j][1] - FASCIA),
      set(walls[i][0], walls[i][1] - FASCIA)
    );
  });
}

/** An end's wall: leaning, with fins, and a strip of windows over it. */
function end(b: ModelBuilder, glass: PaneBuilder, street: boolean) {
  const [sea, land] = SIDES;
  const d = street ? ALL : 0;

  // Left to right as it's seen from outside.
  const [p, q] = street
    ? [sea.at(d - 0.001), land.at(d - 0.001)]
    : [land.at(d), sea.at(d)];

  const way = unit(sub(q, p));
  const out: Place = [-way[1], way[0]];
  const width = Math.hypot(...sub(q, p));

  const at = (u: number, off: number): Place =>
    along(along(p, way, u), out, off);

  const under = topAt(d) - FASCIA;
  const ground = street ? 3.2 : 1.3;
  const top = under - 1.12;

  const lean = (y: number) =>
    mix(LEAN, 0.05, Math.min(Math.max((y - ground) / (top - ground), 0), 1));

  const inside = (y: number): Vec => {
    const [x, z] = at(width / 2, -20);

    return [x, y, z];
  };

  const set = (u: number, y: number, off = lean(y)): Vec => {
    const [x, z] = at(u, off);

    return [x, y, z];
  };

  const bay = width / 6;
  // On the street the third to the fifth are open at the foot.
  const doors = [2, 5];
  const lintel = 5.65;
  b.use(WHITE);

  for (let i = 0; i < 6; i++) {
    const [l, r] = [i * bay, (i + 1) * bay];
    const low = street && i >= doors[0] && i < doors[1] ? lintel : ground;
    b.quad(inside(8), set(l, low), set(r, low), set(r, top), set(l, top));

    if (low === ground)
      b.quad(
        inside(0),
        set(l, DOWN),
        set(r, DOWN),
        set(r, ground),
        set(l, ground)
      );
  }

  // Its top's a ledge under the windows, with a beam over them.
  b.quad(
    inside(0),
    set(0, top),
    set(width, top),
    set(width, top, 0),
    set(0, top, 0)
  );

  const beam: [Vec[], Vec[]] = [
    [set(0, under - 0.36, 0.02), set(width, under - 0.36, 0.02)],
    [set(width, under + 0.2, 0.02), set(0, under + 0.2, 0.02)],
  ];

  b.quad(inside(under), beam[0][0], beam[0][1], beam[1][0], beam[1][1]);
  b.use(DARK, 0x7a7a7a);
  b.quad(
    inside(under),
    set(0, top, 0.02),
    set(width, top, 0.02),
    set(width, under - 0.36, 0.02),
    set(0, under - 0.36, 0.02)
  );
  const strip = straight(at(0, 0), at(width, 0), 36);

  for (let i = 0; i < 36; i++)
    glass.bay(strip[i], strip[i + 1], {
      bay: 100 + i,
      off: 0.06,
      foot: [top, top],
      head: [under - 0.36, under - 0.36],
      lookAt: TINTED,
    });

  // Fins, wide at the top and nothing at the foot.
  const high = under - 0.65;
  b.use(WHITE);

  for (let i = 1; i < 6; i++) {
    const face = (u: number): Vec[] => [
      set(u, DOWN, LEAN - 0.05),
      set(u, DOWN, FIN),
      set(u, high, FIN),
      set(u, high, 0.02),
      set(u, ground, LEAN - 0.05),
    ];

    b.loft([face(i * bay - 0.14), face(i * bay + 0.14)]);
  }

  // Portholes: three and two to a bay, turn about, on the street.
  const rows = street ? 9 : 14;

  for (let i = 0; i < 6; i++)
    for (let row = 0; row < rows; row++) {
      const y = top - 0.75 - row * 0.705;

      if (y < ground + 0.6) continue;

      if (street && i >= doors[0] && i < doors[1] && row > 4) continue;
      const count = row % 2 ? 2 : 3;

      for (let k = 0; k < count; k++) {
        const roll = (n: number) =>
          Math.abs(Math.sin((i * 31 + row * 7 + k + 1) * n) * 43758.5453) % 1;

        // The north end's are every which way, and fewer.
        if (!street && roll(12.99) > 0.45) continue;
        const stray = street ? 0 : 1;

        const u =
          (i + 0.5) * bay +
          (k - (count - 1) / 2) * 1.52 +
          stray * (roll(78.23) - 0.5) * 1.2;

        const up = y + stray * (roll(37.7) - 0.5) * 0.6;
        b.use(DARK, street ? 0xb0b0b0 : 0x303030);
        b.polygon(
          inside(up),
          Array.from({ length: 6 }, (_, n): Vec => {
            const angle = ((n + 0.5) / 6) * Math.PI * 2;
            const v = up + 0.115 * Math.sin(angle);

            return set(u + 0.115 * Math.cos(angle), v, lean(v) + 0.015);
          })
        );
      }
    }

  if (!street) return;

  // The way in: a lintel with the name standing on it, and glass doors back
  // under it with the foyer's light behind.
  const [l, r] = [doors[0] * bay, doors[1] * bay];
  b.use(WHITE);
  board(b, at(l, 0.52), at(r, 0.52), [lintel - 0.18, lintel + 0.04], 0.24);
  b.use(SOFFIT, 0x6a6a6a);
  flat(
    b,
    [at(l, 0.05), at(r, 0.05), at(r, 0.5), at(l, 0.5)],
    () => lintel,
    false
  );

  for (let i = 0; i < 9; i++) {
    const [s, e] = [i, i + 1].map((k) => mix(l, r, k / 9));
    const roll = Math.abs(Math.sin((i + 3) * 12.9898) * 43758.5453) % 1;
    b.use(0x707070, roll > 0.5 ? 0xb0b0b0 : 0x8a8a8a);
    wall(b, at(s, 0.05), at(e, 0.05), 4.6, lintel, at(width / 2, -20));
    b.use(0x4a4a4a, roll > 0.5 ? 0x707070 : 0x4a4a4a);
    wall(b, at(s, 0.05), at(e, 0.05), DOWN, 4.6, at(width / 2, -20));
  }

  const doorway = straight(at(l, 0), at(r, 0), 15);

  for (let i = 0; i < 15; i++)
    glass.bay(doorway[i], doorway[i + 1], {
      bay: 150 + i,
      off: 0.34,
      foot: [2.6, 2.6],
      head: [lintel, lintel],
      sill: 5.25,
      rise: 9,
      lookAt: TINTED,
    });

  b.use(0x747474, 0x303030);
  const words = ["FREYBERG", "POOL", "&", "FITNESS", "CENTRE"];
  // Small capitals, the first of each word's taller.
  const TALL = 1.3;
  const gap = 0.3;

  const wide = (word: string) =>
    widthOf(word[0]) * TALL + (word[1] ? widthOf(word.slice(1)) : 0) + gap;

  const size = 6.7 / words.reduce((sum, word) => sum + wide(word), 0);
  let u = 3.5 * bay - 3.35;

  for (const word of words) {
    const place = (from: number): Vec => {
      const [x, z] = at(from, FIN + 0.02);

      return [x, lintel + 0.08, z];
    };

    const how = { weight: 0.2, depth: 0.05 };
    sign(b, word[0], place(u), way, { ...how, size: size * TALL });
    sign(b, word.slice(1), place(u + widthOf(word[0]) * TALL * size), way, {
      ...how,
      size,
    });
    u += wide(word) * size;
  }

  // Lamps in the roof's overhang.
  b.use(LAMP_OFF, LAMP);

  for (let i = 1; i < 6; i++) {
    const [c, e] = [
      at(i * bay - bay / 2 - 0.15, 0.8),
      at(i * bay - bay / 2 + 0.15, 0.8),
    ];

    board(b, c, e, [under + 0.12, under + 0.17], 0.3);
  }
}

/** The pool hall, from the north end to the wall before the foyer. */
function hall(b: ModelBuilder) {
  const [sea, land] = SIDES;
  const WALL = 34;

  const at = (d: number, k: number): Place =>
    between(sea.at(d, -0.05), land.at(d, -0.05), k);

  const ceiling = (d: number) => topAt(d) - FASCIA - 0.22;
  const deck = 3;
  const under: Vec = [0, 40, 0];

  const set = (d: number, k: number, y: number): Vec => {
    const [x, z] = at(d, k);

    return [x, y, z];
  };

  // Ceilings over both halves, and their lamps.
  for (const [from, to] of [
    [0.05, LONG - 0.01],
    [LONG, ALL - 0.05],
  ]) {
    b.use(0xc8c8c8, 0x787878);
    b.quad(
      under,
      set(from, 0, ceiling(from)),
      set(to, 0, ceiling(to)),
      set(to, 1, ceiling(to)),
      set(from, 1, ceiling(from))
    );
  }

  b.use(LAMP_OFF, LAMP);

  for (let d = 2.4; d < ALL - 1; d += 4.1)
    for (const k of [0.08, 0.29, 0.5, 0.71, 0.92]) {
      const y = ceiling(d) - 0.06;
      const wide = 0.007;

      b.quad(
        under,
        set(d, k - wide, y),
        set(d + 0.42, k - wide, y - 0.02),
        set(d + 0.42, k + wide, y - 0.02),
        set(d, k + wide, y)
      );
    }

  // The deck, the water and its lanes.
  b.use(0x8c8c8c, 0x4c4c4c);

  const floor = (from: number, to: number, k0: number, k1: number, y: number) =>
    b.quad(
      [0, -20, 0],
      set(from, k0, y),
      set(to, k0, y),
      set(to, k1, y),
      set(from, k1, y)
    );

  floor(0.05, WALL, 0, 1, deck);
  b.use(0xa0a0a0, 0x9a9a9a);
  floor(1.6, WALL - 3, 0.24, 0.76, deck + 0.04);
  b.use(0x4c4c4c, 0x3a3a3a);

  for (let lane = 0; lane < 8; lane++) {
    const k = 0.24 + ((lane + 0.5) / 8) * 0.52;
    floor(2.6, WALL - 4, k - 0.005, k + 0.005, deck + 0.06);
  }

  // Seats in steps down from the glass on both sides, and a rail.
  for (const mirror of [0, 1]) {
    const across = (k: number) => (mirror ? 1 - k : k);

    for (let step = 0; step < 4; step++) {
      const [near, far] = [step * 0.034, (step + 1) * 0.034].map(across);
      const y = BEAM[1] - 0.12 - step * 0.42;
      b.use(step % 2 ? 0x5a5a5a : 0x6a6a6a, 0x303030);
      floor(0.05, WALL, near, far, y);
      const [p, q] = [at(0.05, far), at(WALL, far)];
      wall(b, p, q, y - 0.42, y, at(17, across(0)));
    }

    b.use(0xb0b0b0, 0x404040);
    const [p, q] = [at(0.3, across(0.03)), at(WALL, across(0.03))];

    for (const y of [0.55, 1])
      board(b, p, q, [BEAM[1] + y, BEAM[1] + y + 0.05], 0.05);

    // Columns just in from the glass.
    b.use(0x565656, 0x2a2a2a);

    for (let d = 4.2; d < ALL - 2; d += 5.21) {
      if (Math.abs(d - WALL) < 1) continue;
      const [x, z] = at(d, across(0.055));
      b.box([x - 0.18, deck, z - 0.18], [x + 0.18, ceiling(d), z + 0.18]);
    }
  }

  // The north end's wall inside.
  b.use(0xb4b4b4, 0x8a8a8a);
  wall(b, at(0.06, 0), at(0.06, 1), DOWN, ceiling(0), at(-9, 0.5));

  // The far one: the foyer below, and the gym's windows over it.
  const high = ceiling(WALL);

  for (const [from, to, tone, glow] of [
    [deck, 4.4, 0x8c8c8c, 0x6a6a6a],
    [4.4, 5.3, 0xb8b8b8, 0x8a8a8a],
    [7.6, high, 0xb8b8b8, 0x7c7c7c],
  ]) {
    b.use(tone, glow);
    wall(b, at(WALL, 0), at(WALL, 1), from, to, at(ALL, 0.5));
  }

  for (let i = 0; i < 12; i++) {
    b.use(i % 4 === 3 ? 0x8a8a8a : 0x5a5a5a, i % 3 ? 0x6e6e6e : 0xa4a4a4);
    wall(b, at(WALL, i / 12), at(WALL, (i + 1) / 12), 5.3, 7.6, at(ALL, 0.5));
  }

  // The gym by the street: a floor, its end wall and some machines.
  b.use(0x5a5a5a, 0x363636);
  floor(WALL, LONG, 0, 1, BEAM[1] - 0.1);
  floor(LONG, ALL - 0.05, 0, 1, BEAM[1] - 0.1);
  b.use(0xa8a8a8, 0x7a7a7a);
  wall(
    b,
    at(ALL - 0.06, 0),
    at(ALL - 0.06, 1),
    DOWN,
    ceiling(ALL),
    at(ALL + 9, 0.5)
  );

  for (let i = 0; i < 16; i++) {
    const roll = (n: number) =>
      Math.abs(Math.sin((i + 1) * n) * 43758.5453) % 1;

    const k = i % 2 ? 0.05 + roll(12.99) * 0.13 : 0.95 - roll(12.99) * 0.13;
    const [x, z] = at(WALL + 1 + roll(78.23) * (ALL - WALL - 3), k);
    b.use(0x3a3a3a, 0x1c1c1c);
    b.box(
      [x - 0.35, BEAM[1] - 0.1, z - 0.35],
      [x + 0.35, BEAM[1] + 0.5 + 0.8 * roll(37.7), z + 0.35]
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  roof(b);

  for (const s of SIDES) glazed(b, glass, s);
  sides(b);
  end(b, glass, false);
  end(b, glass, true);
  hall(b);

  return { solid: b.build(), glass: glass.build() };
}

export const freyberg: Civic = {
  id: "freyberg",
  name: "Freyberg Pool & Fitness Centre",
  osm: 24634645,
  site: FREYBERG,
  instead: "glass",
  create,
};
