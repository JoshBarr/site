import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { along, bar, flat, type Place, sub, unit } from "./plan";
import {
  between,
  board,
  from,
  type Look,
  PaneBuilder,
  type Station,
} from "./shapes";
import { sign, widthOf } from "./letters";
import type { Civic } from "./types";

// Te Matapihi, the Central Library (Athfield Architects, 1991), as it reopened
// in 2026: Ian Athfield's metal nīkau along Harris Street and at the door on
// Victoria Street, the leaning struts over the new glass behind them, the
// roof's edge round the curve to the square, and the rust-coloured box over
// the way through from Victoria Street.
//
// Off four photos on Heritage New Zealand's list (number 9761, 2026), the
// council's of Harris Street and the front door (2026), Panamitsu's under the
// box and two of the corners on Wikimedia Commons (2015 and 2026). Where the
// nīkau, the box and what's on the roof stand is off the 2025 aerial photo.
//
// The council's block fills in the footpath under Harris Street's top floor,
// so the nīkau, the band over them and the roof's edge all stand 1.5 m or so
// further out here than they do. Guessed: how many struts, how far along the
// new glass goes, and how high the glass on the roof is.

const SITE = [1748787.3, 5427726.4, 0] as const;

/**
 * The top of the block's wall, left to right as it's seen from outside: round
 * the curve to the square, along Harris Street, and in at Victoria Street.
 */
const CURVE: Place[] = [
  [-22.3, 46.3],
  [-20.8, 43],
  [-18.9, 39.8],
  [-16, 36.4],
  [-13.4, 33.9],
  [-10.9, 32.1],
  [-7, 29.3],
  [-3.4, 25.9],
  [-1.4, 23.5],
  [1.7, 18.7],
  [4.6, 12.6],
  [6.6, 9.8],
  [8.4, 7.7],
  [10.4, 5.7],
  [13.1, 3.6],
  [17.8, 0.2],
  [19.9, -1.9],
  [21.3, -3.8],
  [23.9, -7.8],
  [25.3, -11.2],
  [27.7, -14.9],
  [29.5, -16.9],
  [32.9, -19.7],
];

const EAST: Place = [35.2, -21.1];

const HARRIS: Place[] = [
  EAST,
  [29.6, -25.4],
  [23.1, -29.7],
  [16.6, -33.5],
  [10.3, -36.7],
  [-19.1, -49.8],
];

const END: Place = [-22.3, -42.6];

/** The ground, near enough all round, and below it anywhere. */
const GROUND = 1.6;
const DOWN = 0.6;

/** The band over the nīkau, and the glass over that, to the roof's edge. */
const BAND = [12.2, 14.3] as const;
const EAVE = [17.3, 17.65] as const;
const BAND_OUT = 1.3;
const EAVE_OUT = 2.3;

/** The rust-coloured box, from Victoria Street's side round. */
const BOX: Place[] = [
  [-37.6, 35.2],
  [-36.2, 47.6],
  [-18.7, 46.2],
  [-17.6, 38.4],
  [-33.4, 30.9],
];

const BOX_LOW = 12.8;
const BOX_HIGH = 21.2;

// Greys.
const NIKAU = 0x8e8e8e;
const TRUNK = 0x6c6c6c;
const COPPER = 0x969696;
const ZINC = 0x787878;
const SOFFIT = 0x424242;
const EAVES = 0x8c8c8c;
const ROOFING = 0x747474;
const STEEL = 0x3e3e3e;
const STRUT = 0x4c4c4c;
const RUST = 0x646464;
const RUST_SEAM = 0x424242;
const CLADDING = 0x3e3e3e;
const CONCRETE = 0x9c9c9c;
const STONE = 0x8c8c8c;
const PLINTH = 0xb0b0b0;
const PALE = 0xd2d2d2;
const SPANDREL = 0x565656;
const PLATE = 0x8a8a8a;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const CLEAR: Look = { tone: 0.04, day: 0.55, night: 0.12, mesh: 0 };

/** Lamps and letters are only seen from in front: one face each will do. */
class Builder extends ModelBuilder {
  facesOnly = false;

  slab(outline: Vec[], thickness: Vec) {
    if (!this.facesOnly) return super.slab(outline, thickness);

    const front = outline.map((p): Vec => [
      p[0] + thickness[0],
      p[1] + thickness[1],
      p[2] + thickness[2],
    ]);

    this.polygon(outline[0], front);
  }
}

const place = (s: Station, off: number): Place => [
  s.at[0] + s.out[0] * off,
  s.at[1] + s.out[1] * off,
];

/** A line's corners as stations, whose ways out stay square to both sides. */
function corners(line: Place[]): Station[] {
  const outs = line.slice(1).map((q, i): Place => {
    const [x, z] = unit(sub(q, line[i]));

    return [-z, x];
  });

  return line.map((at, i) => {
    const a = outs[Math.max(i - 1, 0)];
    const b = outs[Math.min(i, outs.length - 1)];
    const k = 1 + a[0] * b[0] + a[1] * b[1];

    return { at, out: [(a[0] + b[0]) / k, (a[1] + b[1]) / k] };
  });
}

const lengths = (stations: Station[]) =>
  stations.slice(1).map((q, i) => Math.hypot(...sub(q.at, stations[i].at)));

/** The station `d` m along some. */
function stationAt(stations: Station[], d: number): Station {
  const long = lengths(stations);
  let i = 0;

  while (i < long.length - 1 && d > long[i]) d -= long[i++];

  return between(stations[i], stations[i + 1], d / long[i]);
}

/** From `start` to `end` m along, in `n` lengths. */
const walk = (stations: Station[], start: number, end: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) =>
    stationAt(stations, start + ((end - start) * i) / n)
  );

/** A strip that follows a wall: `profile` is its edges, m out and up. */
function strip(
  b: Builder,
  stations: Station[],
  profile: [out: number, up: number][]
) {
  const middle = [0, 1].map(
    (k) => profile.reduce((sum, p) => sum + p[k], 0) / profile.length
  );

  for (const [i, q] of stations.slice(1).entries()) {
    const p = stations[i];

    for (const [j, [off, y]] of profile.slice(1).entries()) {
      const [near, low] = profile[j];
      b.quad(
        profile.length > 2
          ? from(between(p, q, 0.5), middle[0], middle[1])
          : from(between(p, q, 0.5), near - 9, low),
        from(p, near, low),
        from(q, near, low),
        from(q, off, y),
        from(p, off, y)
      );
    }
  }
}

/** Panes a storey or more high, over what's seen of the rooms behind them. */
function panes(
  glass: PaneBuilder,
  stations: Station[],
  off: number,
  foot: number,
  head: number,
  { rise = 0, sill = foot, look = CLEAR, bay = 0 } = {}
) {
  for (let i = 1; i < stations.length; i++)
    glass.bay(stations[i - 1], stations[i], {
      bay: bay + i,
      off,
      foot: [foot, foot],
      head: [head, head],
      sill,
      rise,
      lookAt: look,
    });
}

/** One of Athfield's nīkau: a ringed trunk and a crown of cut metal fronds. */
function nikau(
  b: Builder,
  [x, z]: Place,
  foot: number,
  neck: number,
  { turn = 0, wrapped = 0 } = {}
) {
  const SIDES = 6;

  const ring = (y: number, r: number) =>
    Array.from({ length: SIDES }, (_, i): Vec => {
      const a = (i / SIDES) * 2 * Math.PI;

      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    });

  if (wrapped) {
    b.use(COPPER);
    b.loft([ring(foot, 0.36), ring(foot + wrapped, 0.35)], { caps: false });
  }

  b.use(TRUNK);
  b.loft(
    [
      ring(foot + wrapped, wrapped ? 0.34 : 0.42),
      ring(neck - 0.75, 0.27),
      ring(neck - 0.35, 0.42),
      ring(neck + 0.25, 0.3),
    ],
    { caps: false }
  );
  b.use(NIKAU);

  // Out from the neck and up, bending over a little by the tip.
  const FRONDS = 8;
  const LEAVES = 7;

  for (let i = 0; i < FRONDS; i++) {
    const a = turn + (i / FRONDS) * 2 * Math.PI;
    const tall = i % 2 ? 2.8 : 3.05;
    const [ox, oz] = [Math.cos(a), Math.sin(a)];

    // A place on the frond: `t` along its rib, `side` m off it.
    const at = (t: number, side: number): Vec => {
      const r = 0.24 + 1.05 * t + 0.7 * t ** 2.5 - Math.abs(side) * 0.12;

      return [
        x + ox * r - oz * side,
        neck - 0.1 + tall * t ** 0.9,
        z + oz * r + ox * side,
      ];
    };

    const inside: Vec = [x, neck + 4, z];
    b.triangle(inside, at(0, -0.12), at(0, 0.12), at(1.04, 0));

    for (let k = 0; k < LEAVES; k++) {
      const t = 0.1 + (0.82 * k) / LEAVES;
      const reach = 0.26 + 0.4 * Math.sin(Math.min(t * 2.6, 2.4));

      for (const way of [-1, 1])
        b.triangle(
          inside,
          at(t - 0.02, 0),
          at(t + 0.1, 0),
          at(Math.min(t + 0.17, 1.03), way * reach)
        );
    }
  }
}

/** The nīkau's own street: glass behind struts, the band, and the roof's edge. */
function harrisStreet(b: Builder, glass: PaneBuilder) {
  const wall = corners([...CURVE.slice(-3), EAST, ...HARRIS.slice(1), END]);
  // From the corner, along Harris Street, the wall by itself.
  const street = corners(HARRIS);
  const PIER = 2.4;
  const GLASS_END = 41;
  const LONG = lengths(street).reduce((sum, l) => sum + l, 0);
  const SILL = GROUND + 0.7;
  const OUT = 0.42;

  // What's seen of the library through the glass: shelves, a gallery, and
  // the ceiling of the floor over it.
  const inner = walk(street, PIER, GLASS_END, 10);

  for (const [low, high, tone, glow] of [
    [DOWN, 4.3, 0x3a3a3a, 0x5c5c5c],
    [4.3, 7.3, 0x5c5c5c, 0x9a9a9a],
    [7.3, 7.9, 0x2e2e2e, 0x202020],
    [7.9, 9.2, 0x3e3e3e, 0x666666],
    [9.2, BAND[0], 0x666666, 0xb0b0b0],
  ]) {
    b.use(tone, glow);
    strip(b, inner, [
      [0.05, low],
      [0.05, high],
    ]);
  }

  b.use(LAMP_OFF, LAMP);
  b.facesOnly = true;

  for (const s of walk(street, PIER + 1.5, GLASS_END - 2, 9)) {
    const e = place(s, 0.12);
    const way: Place = [-s.out[1], s.out[0]];

    for (const y of [11.4, 6.7])
      board(b, e, along(e, way, -1.9), [y, y + 0.09], 0.1);
  }

  b.facesOnly = false;
  const bays = walk(street, PIER, GLASS_END, 26);
  panes(glass, bays, OUT, SILL, BAND[0], { rise: 3.3, sill: 0.9 });
  b.use(STEEL);
  strip(b, walk(street, PIER, GLASS_END, 8), [
    [0, SILL],
    [OUT + 0.16, SILL],
    [OUT + 0.16, DOWN],
  ]);

  // A dark pier at the corner, and the old concrete past the glass, over
  // where the bake thought it saw windows.
  b.use(CLADDING);
  strip(
    b,
    [wall[1], wall[2], wall[3], stationAt(street, PIER)],
    [
      [0.5, DOWN],
      [0.5, BAND[0]],
    ]
  );
  strip(b, walk(street, GLASS_END, GLASS_END + 1, 1), [
    [0.5, DOWN],
    [0.5, BAND[0]],
  ]);
  b.use(CONCRETE);
  strip(b, walk(street, GLASS_END + 1, LONG, 4), [
    [0.05, DOWN],
    [0.05, BAND[0]],
  ]);

  // Struts over the glass: long pairs leaning one way, short ones the other.
  const lean = (d: number, low: number, over: number, high: number, w = 0.3) =>
    b.loft(
      [
        [d, low],
        [d + over, high],
      ].map(([u, y]): Vec[] => {
        const [p, q] = [u - w / 2, u + w / 2].map((v) => stationAt(street, v));

        return [
          from(p, OUT + 0.06, y),
          from(q, OUT + 0.06, y),
          from(q, OUT + 0.32, y),
          from(p, OUT + 0.32, y),
        ];
      }),
      { caps: false }
    );

  b.use(STRUT);

  for (let i = 0; i < 6; i++) {
    const d = PIER + 3.2 + i * 6.3;
    lean(d + 2, SILL, -4.6, BAND[0]);
    lean(d + 2.8, SILL, -4.6, BAND[0]);
    lean(d + 3, SILL + 2.8, -3.2, BAND[0], 0.2);
    lean(d + 3.8, SILL + 4.6, -2.4, BAND[0], 0.2);
    lean(d - 1.6, SILL, 1.7, SILL + 4.6, 0.24);
    lean(d + 3.1, SILL, 1.3, SILL + 3.6, 0.24);
  }

  // The band, wrapped round both corners, and the ceiling under it.
  const wrapped = [
    stationAt(corners([CURVE[21], EAST]), 2.6),
    ...wall.slice(3, -1),
  ];

  const top = wrapped;
  b.use(ZINC);
  strip(b, top, [
    [BAND_OUT - 0.02, BAND[0]],
    [BAND_OUT, BAND[1]],
    [0, BAND[1]],
  ]);
  b.use(SOFFIT, 0x161616);
  strip(b, wrapped, [
    [BAND_OUT - 0.02, BAND[0]],
    [0, BAND[0]],
  ]);
  b.use(ZINC);
  strip(b, wall.slice(-2), [
    [0.08, BAND[0]],
    [0.08, BAND[1]],
  ]);
  b.use(LAMP_OFF, LAMP);

  for (let d = 4; d < GLASS_END; d += 4.4) {
    const p = place(stationAt(street, d), BAND_OUT - 0.15);
    const q = place(stationAt(street, d + 1.2), 0.6);
    bar(b, p, q, BAND[0] - 0.02, 0.05);
  }

  // The glass over it, all the way round.
  const upper = [
    ...walk(street, 0.4, LONG - 0.2, 40),
    ...walk(corners([HARRIS[5], END]), 0.2, 7.4, 5),
  ];

  for (const run of [upper.slice(0, 41), upper.slice(41)]) {
    const back = run.filter((_, i) => i % 5 === 0);
    b.use(0x4c4c4c, 0x8c8c8c);
    strip(b, back, [
      [0.04, BAND[1]],
      [0.04, EAVE[0]],
    ]);
    b.use(LAMP_OFF, LAMP);
    b.facesOnly = true;

    for (const s of run.filter((_, i) => i % 4 === 2)) {
      const p = place(s, 0.07);
      const way: Place = [-s.out[1], s.out[0]];
      board(b, p, along(p, way, -1.4), [16.6, 16.68], 0.04);
    }

    b.facesOnly = false;
    panes(glass, run, 0.12, BAND[1], EAVE[0], { rise: 1, bay: 200 });
  }

  // Up on the old plinths where the footpath's low, wrapped in copper since.
  for (let i = 0; i < 8; i++) {
    const s = stationAt(street, 3.6 + i * 8.05);
    const at = place(s, BAND_OUT + 0.1);
    nikau(b, at, DOWN, 9.75, { turn: i * 0.4, wrapped: i < 6 ? 3.6 : 0 });

    if (i > 5) {
      b.use(PLINTH);
      board(b, place(s, 0.6), place(s, 2), [DOWN, GROUND + 1.7], 1.4);
    }
  }
}

/** The roof's edge, out over all of it, on brackets. */
function eaves(b: Builder) {
  const edge = corners([...CURVE, EAST, ...HARRIS.slice(1), END]);
  // No further out than it is on the square's side, where there's no path.

  const out = (i: number) =>
    i < CURVE.length - 3 ? 1.1 : i === edge.length - 1 ? 0.9 : EAVE_OUT;

  for (let i = 1; i < edge.length; i++) {
    const [p, q] = [edge[i - 1], edge[i]];
    const [o, u] = [out(i - 1), out(i)];
    // The top.
    b.use(ROOFING);
    b.quad(
      [0, -40, 0],
      from(p, 0, EAVE[1] + 0.05),
      from(q, 0, EAVE[1] + 0.05),
      from(q, u, EAVE[1]),
      from(p, o, EAVE[1])
    );
    b.use(ZINC);
    b.quad(
      from(p, -5, EAVE[0]),
      from(p, o, EAVE[0] + 0.05),
      from(q, u, EAVE[0] + 0.05),
      from(q, u, EAVE[1]),
      from(p, o, EAVE[1])
    );
    b.use(EAVES, 0x141414);
    b.quad(
      [0, 40, 0],
      from(p, 0, EAVE[0] - 0.12),
      from(q, 0, EAVE[0] - 0.12),
      from(q, u, EAVE[0] + 0.05),
      from(p, o, EAVE[0] + 0.05)
    );
  }

  b.use(STEEL);
  const street = corners(HARRIS);

  for (let d = 3; d < 62; d += 4) {
    const s = stationAt(street, d);
    board(b, place(s, 0.1), place(s, EAVE_OUT - 0.2), [16.98, 17.25], 0.16);
  }

  // The post that holds its point up.
  b.use(PALE);
  const tip = place(edge[CURVE.length], 0.75);
  b.sides = 6;
  b.cylinder([tip[0], BAND[1], tip[1]], [tip[0], EAVE[0], tip[1]], 0.13);
}

/** The curve to the square: its bands, white lines, balcony and posts. */
function square(b: Builder) {
  const curve = corners(CURVE);

  // Bands across the glass, the upper one a balcony's edge.
  const past = curve.slice(5);
  b.use(SPANDREL, 0x141414);
  strip(b, past, [
    [0.1, 8.1],
    [0.1, 9.1],
  ]);
  strip(b, curve.slice(3), [
    [0, 13.2],
    [0.5, 13.2],
    [0.5, 14.2],
    [0, 14.2],
  ]);
  b.use(PALE);

  for (const [line, off, y] of [
    [past, 0.12, 4.75],
    [past, 0.13, 8.03],
    [past, 0.13, 9.07],
    [curve.slice(3), 0.53, 13.13],
    [curve.slice(3), 0.53, 14.17],
  ] as const)
    strip(
      b,
      [...line],
      [
        [off, y],
        [off, y + 0.09],
      ]
    );

  // Dark frames over the strips of wall between the bake's rows of panes.
  b.use(STEEL);

  for (const [low, high] of [
    [9.66, 10.14],
    [14.56, 14.94],
  ])
    strip(b, past, [
      [0.04, low],
      [0.04, high],
    ]);

  strip(b, curve.slice(3), [
    [0.45, 15.2],
    [0.45, 15.26],
  ]);
  b.use(PALE);
  b.sides = 5;

  for (let d = 12; d < 82; d += 6.4) {
    const p = place(stationAt(curve, d), 0.4);
    b.cylinder([p[0], 14.2, p[1]], [p[0], 17.2, p[1]], 0.09);
  }

  // The porch: a canopy on struts, between two leaning concrete posts.
  const PORCH: [Place, Place] = [
    [-13.1, 41.2],
    [-9.3, 32.8],
  ];

  const porch = corners(PORCH);
  const wide = lengths(porch)[0];

  const spread = [-1.4, wide + 1.4].map((d) => ({
    ...between(porch[0], porch[1], d / wide),
  }));

  b.use(STEEL);
  b.loft(
    spread.map((s): Vec[] => [
      from(s, -4, 9.12),
      from(s, 1.7, 9.12),
      from(s, 1.7, 9.62),
      from(s, -4, 9.72),
    ])
  );
  board(b, place(spread[0], 1.3), place(spread[1], 1.3), [8.2, 8.28], 0.08);

  for (let i = 0; i < 10; i++) {
    const [p, q] = [i, i + 1].map((k) =>
      from(between(spread[0], spread[1], k / 10), 1.3, k % 2 ? 9.12 : 8.24)
    );

    b.quad(
      from(porch[0], -9, 8),
      p,
      q,
      [q[0], q[1] - 0.09, q[2]],
      [p[0], p[1] - 0.09, p[2]]
    );
  }

  b.use(STONE);

  for (const [end, way] of [
    [0.4, -1],
    [wide - 0.4, 1],
  ]) {
    const s = stationAt(porch, end);
    const on: Place = [-s.out[1] * way, s.out[0] * way];
    b.loft(
      [
        [DOWN, 1.55, 1.5],
        [7.4, 0.75, 0.8],
        [9.1, 0.22, 0.22],
      ].map(([y, w, deep]): Vec[] =>
        [
          [0, 0.15],
          [w, 0.15],
          [w, 0.15 + deep],
          [0, 0.15 + deep],
        ].map(([u, o]) => {
          const [x, z] = place(s, o);

          return [x - on[0] * u, y, z - on[1] * u];
        })
      )
    );
  }

  // Nīkau by the corner, on plinths where the terrace wall runs.
  for (const [at, foot, neck, wrapped] of [
    [[36.4, -18.7], 5, 10.4, 0],
    [[42, -12.7], 5.6, 12.3, 0],
    [[47.7, -6.6], 6, 12.8, 0],
  ] as const) {
    nikau(b, [...at], foot, neck, { turn: at[0], wrapped });
    b.use(PLINTH);
    b.box(
      [at[0] - 0.8, 1, at[1] - 0.8],
      [at[0] + 0.8, foot - 0.3, at[1] + 0.8]
    );
    b.use(SPANDREL);
    b.box(
      [at[0] - 0.92, foot - 0.3, at[1] - 0.92],
      [at[0] + 0.92, foot, at[1] + 0.92]
    );
  }

  b.use(STEEL);
  b.sides = 8;
  b.cylinder([33.9, DOWN, -17.6], [33.9, 13.4, -17.6], 0.42);
}

/** Victoria Street's door: its sign, on trusses, over two more nīkau. */
function frontDoor(b: Builder, glass: PaneBuilder) {
  const [left, right]: Place[] = [
    [-31.8, -19.4],
    [-40.6, 0.3],
  ];

  const front = corners([left, right]);
  const LONG = lengths(front)[0];
  const middle = LONG / 2;
  const HEAD = 12.7;

  // The hall behind the glass.
  for (const [low, high, tone, glow] of [
    [DOWN, 4.6, 0x3a3a3a, 0x606060],
    [4.6, 5.1, 0x343434, 0x181818],
    [5.1, 8.6, 0x5a5a5a, 0xa0a0a0],
    [8.6, 9, 0x4a4a4a, 0x2a2a2a],
    [9, HEAD, 0x646464, 0xb4b4b4],
  ]) {
    b.use(tone, glow);
    strip(b, walk(front, 1.6, LONG - 1.6, 1), [
      [0.05, low],
      [0.05, high],
    ]);
  }

  b.use(LAMP_OFF, LAMP);
  b.facesOnly = true;

  for (let d = 3; d < LONG - 3; d += 2.6)
    for (const y of [12, 8.2]) {
      const p = place(stationAt(front, d), 0.1);
      board(b, p, place(stationAt(front, d + 1.3), 0.1), [y, y + 0.08], 0.06);
    }

  b.facesOnly = false;
  panes(glass, walk(front, 1.6, LONG - 1.6, 12), 0.3, DOWN, HEAD, {
    rise: 2.75,
    sill: 1.75,
    bay: 400,
  });

  // The porch round the doors, and round posts at the ends in steel jackets.
  b.use(STEEL);
  strip(b, walk(front, middle - 3.4, middle + 3.4, 1), [
    [0.3, 4.5],
    [1.5, 4.5],
    [1.5, 5.1],
    [0.3, 5.6],
  ]);

  for (const d of [middle - 3.4, middle + 3.4]) {
    const s = stationAt(front, d);
    board(b, place(s, 0.3), place(s, 0.6), [DOWN, HEAD], 0.35);
  }

  b.sides = 8;

  for (const d of [1.1, LONG - 1.1]) {
    const [x, z] = place(stationAt(front, d), 0.45);
    b.cylinder([x, DOWN, z], [x, HEAD + 0.6, z], 0.5);
  }

  // An arch in the wall over it, glazed.
  const arch = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;

    return {
      d: 0.8 + t * (LONG - 1.6),
      y: 14.3 + 1.5 * (1 - (2 * t - 1) ** 2),
    };
  });

  for (const [i, q] of arch.slice(1).entries()) {
    const p = arch[i];
    const [s, e] = [stationAt(front, p.d), stationAt(front, q.d)];
    const deep = from(s, -5, 14);
    b.use(0x747474, 0x929292);
    b.quad(
      deep,
      from(s, 0.05, 14.1),
      from(e, 0.05, 14.1),
      from(e, 0.05, q.y),
      from(s, 0.05, p.y)
    );
    b.use(PALE);
    b.quad(
      deep,
      from(s, 0.22, p.y),
      from(e, 0.22, q.y),
      from(e, 0.22, q.y + 0.32),
      from(s, 0.22, p.y + 0.32)
    );
    b.quad(
      from(s, 0.1, 20),
      from(s, 0, p.y),
      from(e, 0, q.y),
      from(e, 0.22, q.y),
      from(s, 0.22, p.y)
    );
  }

  // Trusses from the ends to the sign's box, over the block's own canopy.
  const HALF = 4.6;
  const [low, high] = [12.72, 14.05];

  const reach = (d: number) => {
    const t = Math.min(d, LONG - d) / (middle - HALF);

    return from(stationAt(front, d), 0.7 + 2.1 * Math.min(t, 1), 0);
  };

  b.use(STEEL);

  for (const end of [0, 1]) {
    const at = (t: number) =>
      reach(end ? LONG - t * (middle - HALF) : t * (middle - HALF));

    const N = 5;

    const beam = (t: number, y: number, u: number, v: number) => {
      const [p, q] = [at(t), at(u)];
      b.quad(
        from(stationAt(front, middle), -20, 13),
        [p[0], y - 0.07, p[2]],
        [q[0], v - 0.07, q[2]],
        [q[0], v + 0.07, q[2]],
        [p[0], y + 0.07, p[2]]
      );
    };

    const over = (t: number) => high - 0.95 * (1 - t);

    for (let i = 0; i < N; i++) {
      const [t, u] = [i / N, (i + 1) / N];
      beam(t, low + 0.05, u, low + 0.05);
      beam(t, over(t), u, over(u));
      beam(t, i % 2 ? low : over(t), u, i % 2 ? over(u) : low);
    }

    b.use(COPPER);
    const [x, , z] = at(0);
    b.box([x - 0.4, low - 0.1, z - 0.4], [x + 0.4, low + 0.75, z + 0.4]);
    b.use(STEEL);
  }

  // The box, its ends cut back, with the zinc plate the name's cut out of.
  const box = [
    [-HALF, 2.4],
    [-HALF + 0.9, 3.3],
    [HALF - 0.9, 3.3],
    [HALF, 2.4],
  ].map(([d, off]) => place(stationAt(front, middle + d), off));

  const back = [HALF, -HALF].map((d) =>
    place(stationAt(front, middle + d), 0.2)
  );

  b.use(COPPER);
  b.loft(
    [12.45, 14.4].map((y) => [...box, ...back].map(([x, z]): Vec => [x, y, z]))
  );
  const way = unit(sub(right, left));
  const PLATE_HALF = 3.05;

  const face = (d: number, off: number) =>
    place(stationAt(front, middle + d), 3.3 + off);

  b.use(PLATE);
  board(
    b,
    face(-PLATE_HALF, 0.03),
    face(PLATE_HALF, 0.03),
    [12.62, 14.3],
    0.06
  );
  b.use(0x2c2c2c);
  b.facesOnly = true;
  const size = 0.82;
  const name = widthOf("LIBRARY", "slab") * size;
  const [x, z] = face(-name / 2, 0.07);
  sign(b, "LIBRARY", [x, 13.3, z], way, {
    size,
    weight: 0.17,
    depth: 0.05,
    font: "slab",
  });
  b.use(0xf2f2f2, 0x707070);
  const LINE = "TE MATAPIHI KI TE AO NUI";
  const small = 5.1 / widthOf(LINE);
  const [u, v] = face(-2.55, 0.07);
  sign(b, LINE, [u, 12.82, v], way, { size: small, weight: 0.15, depth: 0.04 });

  b.facesOnly = false;

  // The nīkau under it, on tapered stone.
  for (const d of [-3.3, 3.3]) {
    const s = stationAt(front, middle + d);
    const [px, pz] = place(s, 2);
    nikau(b, [px, pz], 4.3, 9.4, { turn: d });
    b.use(STONE);
    b.loft(
      [
        [DOWN, 1.15],
        [4.4, 0.72],
      ].map(([y, r]): Vec[] =>
        [
          [-r, -r],
          [r, -r],
          [r, r],
          [-r, r],
        ].map(([on, off]) => [
          px + way[0] * on + s.out[0] * off,
          y,
          pz + way[1] * on + s.out[1] * off,
        ])
      )
    );
  }
}

/** The low arches along Victoria Street, with bikes parked behind them. */
function arches(b: Builder) {
  const rows: [Place[], number][] = [
    [
      [
        [-22, -41.2],
        [-31.5, -20.1],
      ],
      4,
    ],
    [
      [
        [-41, 1.2],
        [-45.7, 12.1],
        [-47.4, 16.5],
        [-49.6, 24.8],
      ],
      4,
    ],
  ];

  for (const [line, count] of rows) {
    const wall = corners(line);
    const long = lengths(wall).reduce((sum, l) => sum + l, 0);
    const each = long / count;

    for (let i = 0; i < count; i++) {
      const N = 6;

      const points = Array.from({ length: N + 1 }, (_, k) => ({
        s: stationAt(wall, i * each + 0.35 + ((each - 0.7) * k) / N),
        y: 3.7 + 0.95 * (1 - ((2 * k) / N - 1) ** 2),
      }));

      for (let k = 1; k <= N; k++) {
        const [p, q] = [points[k - 1], points[k]];
        b.use(0x3a3a3a, 0x1c1c1c);
        b.quad(
          from(p.s, -5, 2),
          from(p.s, 0.05, DOWN),
          from(q.s, 0.05, DOWN),
          from(q.s, 0.05, q.y),
          from(p.s, 0.05, p.y)
        );
      }
    }
  }
}

/** The rust-coloured box, on its forked post, and what's under it. */
function box(b: Builder, glass: PaneBuilder) {
  const [a, c, d, e, f] = BOX;
  b.use(ROOFING);
  flat(b, BOX, BOX_HIGH - 0.35);
  b.use(RUST);
  flat(b, BOX, BOX_LOW, false);

  // An edge that stands up round the roof.
  for (const [p, q] of [
    [a, c],
    [c, d],
    [d, e],
    [e, f],
    [f, a],
  ])
    board(b, p, q, [BOX_HIGH - 0.75, BOX_HIGH], 0.3);

  // Toward Wakefield Street it's all plates, with seams that lean.
  const south = corners([c, d]);
  const long = lengths(south)[0];
  strip(b, south, [
    [0.1, BOX_LOW],
    [0.1, BOX_HIGH - 0.7],
  ]);
  strip(b, corners([e, f, a]), [
    [0.1, BOX_LOW],
    [0.1, BOX_HIGH - 0.7],
  ]);
  b.use(RUST_SEAM);

  const seam = (
    wall: Station[],
    u: number,
    low: number,
    v: number,
    high: number,
    deep: number,
    thick: number,
    off = 0.1
  ) =>
    b.loft(
      [
        [u, low],
        [v, high],
      ].map(([t, y]): Vec[] => {
        const [p, q] = [stationAt(wall, t), stationAt(wall, t + thick)];

        return [
          from(p, off, y),
          from(q, off, y),
          from(q, off + deep, y),
          from(p, off + deep, y),
        ];
      }),
      { caps: false }
    );

  const [floor, roof] = [BOX_LOW + 0.05, BOX_HIGH - 0.75];
  const SLOPE = 0.62;

  for (let u = -4; u < long; u += 1.55) {
    // Cut off where they'd run past the ends.
    const over = (roof - floor) * SLOPE;
    const [t0, t1] = [Math.max(u, 0.1), Math.min(u + over, long - 0.3)];

    if (t1 - t0 < 0.4) continue;
    const y = (t: number) => roof - ((t - u) / over) * (roof - floor);
    seam(south, t0, y(t0), t1, y(t1), u < 3 ? 0.3 : 0.12, 0.1);
  }

  // Toward Victoria Street it's glass, behind blades.
  const west = corners([a, c]);
  const wide = lengths(west)[0];
  const [l, r] = [2.4, wide - 0.9];
  const [sill, head] = [BOX_LOW + 1, BOX_HIGH - 1.1];
  b.use(RUST);

  for (const [s, t, low, high] of [
    [0, l, BOX_LOW, BOX_HIGH - 0.7],
    [r, wide, BOX_LOW, BOX_HIGH - 0.7],
    [l, r, BOX_LOW, sill],
    [l, r, head, BOX_HIGH - 0.7],
  ])
    strip(b, walk(west, s, t, 1), [
      [0.1, low],
      [0.1, high],
    ]);

  panes(glass, walk(west, l, r, 5), 0, sill, head, {
    rise: 3.1,
    sill: sill + 1.2,
    bay: 500,
  });
  b.use(STEEL);
  const TURN = 1.15;

  for (let i = 0; i < 6; i++) {
    // From the bottom left up to the top right.
    const u = 0.4 + i * 1.75;
    const t0 = Math.max(u - 2.6, 0.5);
    const low = BOX_LOW + 0.7 + Math.max(0.5 - (u - 2.6), 0) / TURN;
    const t1 = Math.min(u + 5, wide - 0.7);
    const high = low + (t1 - t0) / TURN;
    const top = Math.min(high, BOX_HIGH - 0.8);
    seam(west, t0, low, t0 + (top - low) * TURN, top, 0.62, 0.07);
  }

  for (let i = 0; i < 3; i++)
    seam(
      west,
      7.2 + i * 1.5,
      BOX_LOW + 4.2 - i * 0.9,
      9.6 + i * 0.9,
      BOX_LOW + 0.8,
      0.5,
      0.07
    );

  // Toward the square, glass set back in a deep frame.
  const east = corners([d, e]);
  const across = lengths(east)[0];
  b.use(RUST);

  for (const [s, t, low, high] of [
    [0, 0.9, BOX_LOW, BOX_HIGH - 0.7],
    [across - 0.8, across, BOX_LOW, BOX_HIGH - 0.7],
    [0.9, across - 0.8, BOX_LOW, 14.2],
  ])
    strip(b, walk(east, s, t, 1), [
      [0.06, low],
      [0.06, high],
    ]);

  panes(glass, walk(east, 0.9, across - 0.8, 5), -0.35, 14.2, BOX_HIGH - 0.7, {
    bay: 520,
  });

  // The room in it: a ceiling, a floor over the block, and lamps.
  const inner = BOX.map((p): Place => [p[0] * 0.985 - 0.4, p[1] * 0.985 + 0.6]);
  b.use(0xa0a0a0, 0x9a9a9a);
  flat(b, inner, BOX_HIGH - 0.9, false);
  b.use(0x5a5a5a, 0x4a4a4a);
  flat(b, inner, BOX_LOW + 0.5);

  const podium = corners([
    [-37.2, 35.2],
    [-24.7, 45.3],
  ]);

  const under = lengths(podium)[0];
  b.use(0x8a8a8a, 0x8e8e8e);
  strip(b, walk(podium, 0.4, under, 1), [
    [0.06, BOX_LOW + 0.5],
    [0.06, 18.9],
  ]);

  // Below: ribbed cladding by the old wall, and glass on from there.
  const CLAD = 6.4;
  const CLAD_TOP = 8.3;
  b.use(0x3e3e3e, 0x6e6e6e);
  strip(b, walk(podium, CLAD, under, 1), [
    [0.05, DOWN],
    [0.05, 4.6],
  ]);
  b.use(0x606060, 0xa4a4a4);
  strip(b, walk(podium, 0.3, under, 1), [
    [0.05, 4.6],
    [0.05, BOX_LOW],
  ]);
  b.use(LAMP_OFF, LAMP);
  b.facesOnly = true;

  for (let u = 1.5; u < under - 1.5; u += 2.4)
    board(
      b,
      place(stationAt(podium, u), 0.1),
      place(stationAt(podium, u + 1.4), 0.1),
      [11.9, 11.98],
      0.06
    );

  b.facesOnly = false;
  panes(glass, walk(podium, 0.3, under, 13), 0.24, DOWN, BOX_LOW, {
    rise: 4.2,
    sill: 0.2,
    bay: 540,
  });
  b.use(CLADDING);
  strip(b, walk(podium, 0.1, CLAD, 1), [
    [0.34, DOWN],
    [0.34, CLAD_TOP],
    [0.05, CLAD_TOP],
  ]);
  b.use(RUST_SEAM);

  for (let u = 0.3; u < CLAD; u += 0.6)
    board(
      b,
      place(stationAt(podium, u), 0.36),
      place(stationAt(podium, u + 0.07), 0.36),
      [DOWN, CLAD_TOP],
      0.08
    );

  // The forked post, and a plain one left from the old building.
  b.use(0x464646);
  b.sides = 8;
  const foot: Place = [-33.4, 44.2];
  b.cylinder([foot[0], DOWN, foot[1]], [foot[0] + 0.1, 8.2, foot[1]], 0.42);

  for (const [x, z] of [
    [-35, 46.2],
    [-30.6, 45.9],
    [-33.6, 41],
  ])
    b.cylinder([foot[0] + 0.1, 7.4, foot[1]], [x, BOX_LOW, z], 0.22);

  b.use(0x585858);
  b.cylinder([-19.6, -0.4, 47.4], [-19.6, 14, 47.4], 0.42);
}

/** What went up on the roof: rooms that look out over the square, and lights. */
function rooftop(b: Builder, glass: PaneBuilder) {
  const [LOW, HIGH] = [18.8, 26.4];

  // Each a row of bays along the tall wing, their windows turned south.
  const sawteeth: [Place[], number, number][] = [
    [
      [
        [-25.7, 26.6],
        [-16.1, 4.4],
      ],
      7.6,
      3,
    ],
    [
      [
        [-12.6, -4.1],
        [0.2, -32.6],
      ],
      6.2,
      4,
    ],
  ];

  for (const [line, deep, bays] of sawteeth) {
    const wall = corners(line);
    const long = lengths(wall)[0];
    b.use(ROOFING);
    b.quad(
      [0, -40, 0],
      from(wall[0], 0, HIGH),
      from(wall[1], 0, HIGH),
      from(wall[1], -deep, HIGH),
      from(wall[0], -deep, HIGH)
    );
    b.use(ZINC);

    for (const s of wall)
      b.quad(
        from(between(wall[0], wall[1], 0.5), -3, 20),
        from(s, 0, LOW),
        from(s, -deep, LOW),
        from(s, -deep, HIGH),
        from(s, 0, HIGH)
      );

    for (let i = 0; i < bays; i++) {
      const [s, t] = [i, i + 1].map((k) => stationAt(wall, (k / bays) * long));
      const [near, far] = [1.1, 0.1];

      const at = (k: number, off: number): Station => ({
        at: place(between(s, t, k), near + (far - near) * k + off),
        out: s.out,
      });

      const mid = from(between(s, t, 0.5), -2, 21);
      // Its hood: sides, top and sill.
      b.use(ZINC);

      for (const [p, q, low, high] of [
        [at(0, 0), at(0.17, 0), LOW, HIGH],
        [at(0.95, 0), at(1, 0), LOW, HIGH],
        [at(0.17, 0), at(0.95, 0), LOW, LOW + 0.7],
        [at(0.17, 0), at(0.95, 0), HIGH - 0.55, HIGH],
      ] as const)
        b.quad(
          mid,
          from(p, 0, low),
          from(q, 0, low),
          from(q, 0, high),
          from(p, 0, high)
        );

      b.quad(
        mid,
        from(s, 0, LOW),
        from(s, near, LOW),
        from(s, near, HIGH),
        from(s, 0, HIGH)
      );
      b.quad(
        [0, -40, 0],
        from(s, 0, HIGH),
        from(s, near, HIGH),
        from(t, far, HIGH),
        from(t, 0, HIGH)
      );
      b.use(0x8a8a8a, 0x6c6c6c);
      b.quad(
        mid,
        from(at(0.17, -0.3), 0, LOW + 0.7),
        from(at(0.95, -0.1), 0, LOW + 0.7),
        from(at(0.95, -0.1), 0, HIGH - 0.55),
        from(at(0.17, -0.3), 0, HIGH - 0.55)
      );
      panes(
        glass,
        [0, 1, 2, 3, 4].map((k) => at(0.17 + 0.195 * k, -0.04)),
        0,
        LOW + 0.7,
        HIGH - 0.55,
        { bay: 600 + i * 10 }
      );
    }
  }

  // Two sheets of glass over the stairs, falling toward the square.
  const sheets: [Place[], number, number][] = [
    [
      [
        [-20.2, 2.2],
        [-16.7, -5.4],
        [-5, -0.4],
        [-8.1, 8.2],
      ],
      24.5,
      20.5,
    ],
    [
      [
        [3.2, -13.7],
        [6.5, -22.3],
        [13.2, -19.4],
        [9.6, -10.8],
      ],
      21.4,
      19.9,
    ],
  ];

  for (const [outline, high, low] of sheets) {
    const tops = [high, high, low, low];
    const under: Vec = [outline[0][0] + 6, 10, outline[0][1] - 2];
    b.use(ZINC);

    outline.forEach((p, i) => {
      const q = outline[(i + 1) % 4];
      b.quad(
        under,
        [p[0], LOW - 0.05, p[1]],
        [q[0], LOW - 0.05, q[1]],
        [q[0], tops[(i + 1) % 4], q[1]],
        [p[0], tops[i], p[1]]
      );
    });
    b.use(0x4e4e4e, 0x7c7c7c);
    b.polygon(
      under,
      outline.map(([x, z], i): Vec => [x, tops[i], z])
    );
    // Its bars.
    b.use(PALE);

    for (const t of [0, 0.24, 0.48, 0.72, 0.96]) {
      const on = (i: number, j: number, k: number): Vec => [
        outline[i][0] + (outline[j][0] - outline[i][0]) * k,
        tops[i] + 0.05,
        outline[i][1] + (outline[j][1] - outline[i][1]) * k,
      ];

      b.quad(
        under,
        on(0, 1, t),
        on(0, 1, t + 0.03),
        on(3, 2, t + 0.03),
        on(3, 2, t)
      );
    }
  }
}

function create() {
  const b = new Builder();
  const glass = new PaneBuilder();
  harrisStreet(b, glass);
  eaves(b);
  square(b);
  frontDoor(b, glass);
  arches(b);
  box(b, glass);
  rooftop(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const centralLibrary: Civic = {
  id: "central-library",
  name: "Te Matapihi ki te Ao Nui",
  osm: 48029222,
  site: SITE,
  create,
};
