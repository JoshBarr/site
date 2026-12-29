import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { along, bar, flat, type Place, sub, unit, wall } from "./plan";
import {
  between,
  board,
  from,
  type Look,
  PaneBuilder,
  type Station,
  straight,
} from "./shapes";
import { sign, widthOf } from "./letters";
import type { Civic } from "./types";

// Waitohi, Johnsonville's library: one wide leaning roof over a glass front on
// Moorefield Road, that comes to a point above a porch, with Matthew
// McIntyre-Wilson's tall fins down the porch's far side; and the café and
// kindergarten behind, over a courtyard.
//
// The roofs' outline and heights, the blades on the courtyard and the bus
// canopy are the council's 2022 model's. The rest is off photos: the street
// front's from Jason Mann's at dusk and one on Wikimedia Commons (2026), the
// courtyard's from Jason Mann's square on to it. The south end is from the
// council's own photos, too blurred for more than its bands. The inside is a
// likeness.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

/** Where that is, NZTM and above the sea. */
const WAITOHI = [1751263.674, 5434937.474, 142.2] as const;

/** The leaning roof's corners: the point over the porch, then sunwise. */
const POINT: Place = [46, -13.3];
const SOUTH: Place = [-3.2, 28.5];
const WEST: Place = [-10.7, 27.3];
const NORTH: Place = [9.6, -21.5];

/** The roof's a plane through the council's model's corners. */
const roofAt = (x: number, z: number) => 9.06 - 0.0394 * x - 0.038 * z;

/** How deep its edge is, m. */
const FASCIA = 1;

/** Below the ground anywhere round it. */
const DOWN = -3.4;

/** The library's floor, the line across its glass, and the café's floor. */
const FLOOR = -1.55;
const BAND = [1.75, 2.25] as const;
const COURT = 1.9;

/** The porch, along the roof's north edge from the point. */
const PORCH = 12.4;

/** From the roof's edge in to the street's glass. */
const EAVES = 2.5;

// Greys.
const METAL = 0x686868;
const FRAME = 0x2e2e2e;
const PANEL = 0x545454;
const BATTEN = 0x363636;
const TIMBER = 0x696969;
const TIMBER_BACK = 0x3a3a3a;
const SOFFIT = 0xb8b8b8;
const PALE = 0xc4c4c4;
const CONCRETE = 0xa2a2a2;
const ROOFING = 0x585858;
const LIGHT_ROOF = 0xc8c8c8;
const WOOD = 0xa2a2a2;
const BLADE = 0xb4b4b4;
const WHITE = 0xf2f2f2;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const CLEAR: Look = { tone: 0.04, day: 0.55, night: 0.12, mesh: 0 };

/** Upstairs over the courtyard, coated to throw back the sky. */
const COATED: Look = { tone: 0.12, day: 0.86, night: 0.4, mesh: 0.6 };
const DIM: Look = { tone: 0.05, day: 0.75, night: 0.35, mesh: 0 };

/** Down the street from the point, and in from the street. */
const STREET = unit(sub(SOUTH, POINT));
const IN: Place = [-STREET[1], STREET[0]];

/** Along the north side from the point, and in from there. */
const SIDE = unit(sub(NORTH, POINT));
const SIDE_IN: Place = [SIDE[1], -SIDE[0]];

/** On the street front: `t` m from the point and `off` in from the roof's edge. */
const street = (t: number, off: number) =>
  along(along(POINT, STREET, t), IN, off);

/** The same on the north side. */
const side = (t: number, off: number) =>
  along(along(POINT, SIDE, t), SIDE_IN, off);

const soffitAt = (x: number, z: number) => roofAt(x, z) - FASCIA + 0.05;

/** The corner where the street's glass turns in across the porch. */
function corner(): Place {
  // The porch's glass runs square to the north side.
  const from0 = side(PORCH, 0);
  const across = SIDE_IN;
  const [px, pz] = sub(street(0, EAVES), from0);
  // from0 + across * a = street(0, EAVES) + STREET * t
  const det = across[0] * -STREET[1] + STREET[0] * across[1];
  const a = (px * -STREET[1] + STREET[0] * pz) / det;

  return along(from0, across, a);
}

const BEND = corner();
const DOOR = side(PORCH, 0);

/** Where the street's glass gives way to panels, from the point, m. */
const GLASS_END = 49.5;
const FRONT_END = 63.2;

function leaningRoof(b: ModelBuilder) {
  // Up against the blocks behind, which stand above it.
  const outline: Place[] = [
    POINT,
    SOUTH,
    WEST,
    [-7.8, 13.1],
    [-5.5, 5.1],
    [-2.2, -10.4],
    [7.3, -8.3],
    NORTH,
  ];

  b.use(ROOFING);
  flat(b, outline, roofAt);
  b.use(SOFFIT, 0x404040);
  flat(b, [POINT, SOUTH, along(SOUTH, IN, 6), BEND, DOOR], soffitAt, false);

  // Its edge, panel by panel on the street.
  const middle: Place = [8, 2];
  const low = (x: number, z: number) => roofAt(x, z) - FASCIA;

  for (let i = 0; i < 21; i++) {
    const length = Math.hypot(...sub(SOUTH, POINT));
    const [t, e] = [i, i + 1].map((k) => (k / 21) * length);
    b.use(METAL);
    wall(b, street(t, 0), street(e - 0.05, 0), low, roofAt, middle);
    b.use(FRAME);
    wall(b, street(e - 0.05, 0), street(e, 0), low, roofAt, middle);
  }

  b.use(METAL);
  wall(b, SOUTH, WEST, low, roofAt, middle);
  // A thin cap that stands up along the street and round the point.
  b.use(FRAME);

  for (const [p, q] of [
    [street(0, 0.1), street(64.4, 0.1)],
    [side(0, 0.1), side(37, 0.1)],
  ])
    b.quad(
      [middle[0], 0, middle[1]],
      [p[0], roofAt(...p), p[1]],
      [q[0], roofAt(...q), q[1]],
      [q[0], roofAt(...q) + 0.12, q[1]],
      [p[0], roofAt(...p) + 0.12, p[1]]
    );

  // The porch's far side hangs lower, white within, over the fins.
  const hung = (x: number, z: number) => roofAt(x, z) - 2.9;
  b.use(METAL);
  wall(b, POINT, DOOR, hung, roofAt, middle);
  b.use(PALE, 0x7c7c7c);
  wall(b, side(1.1, 0.35), side(PORCH, 0.35), hung, soffitAt, [30, -40]);
  b.use(METAL);
  flat(b, [POINT, side(1.1, 0.35), side(PORCH, 0.35), DOOR], hung, false);
  wall(b, POINT, side(1.1, 0.35), hung, soffitAt, [30, -40]);

  // The lamp let into the ceiling, from the doors out toward the point.
  b.use(LAMP_OFF, LAMP);
  const lit: Place[] = [side(PORCH - 0.6, 2.2), side(4.4, 1.7)];
  bar(b, lit[0], lit[1], (x, z) => soffitAt(x, z) - 0.04, 0.09);

  // Four north lights, each a fold in the roof with a glazed end.
  const lights: [Place, Place, Place][] = [
    [
      [18, -10.4],
      [25.3, -8.8],
      [21.8, -5.9],
    ],
    [
      [10.2, -4.1],
      [18, -2.3],
      [14.7, 0.7],
    ],
    [
      [2.6, 2.3],
      [11.2, 4],
      [7.5, 7.1],
    ],
    [
      [-5, 8.5],
      [4.2, 10.3],
      [0.3, 14.1],
    ],
  ];

  for (const [p, q, tip] of lights) {
    const back: Place = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const high = roofAt(...tip) + 2.4;
    const set = ([x, z]: Place, y = roofAt(x, z)): Vec => [x, y, z];
    const under: Vec = [tip[0], -20, tip[1]];
    b.use(ROOFING);
    b.triangle(under, set(p), set(tip, high), set(back));
    b.triangle(under, set(q), set(tip, high), set(back));
    b.use(0x707070, 0x1a1a1a);
    b.triangle(set(back), set(p), set(tip), set(tip, high));
    b.triangle(set(back), set(q), set(tip), set(tip, high));
  }
}

/** The street's front from the south end to the bend, then in to the doors. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const bend = 17.9;
  const middle: Place = [8, 2];
  // Seen from the street, left to right.
  const run = straight(street(GLASS_END, EAVES), BEND, 20);
  const porch = straight(BEND, DOOR, 8);

  const panes = (stations: Station[], start: number, sill: number) => {
    for (let i = 1; i < stations.length; i++) {
      const [p, q] = [stations[i - 1], stations[i]];
      const head: [number, number] = [soffitAt(...p.at), soffitAt(...q.at)];
      const place = { bay: start + i, off: 0 };

      glass.bay(p, q, {
        ...place,
        foot: [sill, sill],
        head: [BAND[0], BAND[0]],
        lookAt: CLEAR,
      });
      glass.bay(p, q, {
        ...place,
        foot: [BAND[1], BAND[1]],
        head,
        sill: 4.5,
        rise: 6,
        lookAt: CLEAR,
      });
    }
  };

  panes(run, 0, FLOOR + 0.55);
  panes(porch.slice(0, 6), 30, FLOOR + 0.55);
  panes(porch.slice(5), 35, FLOOR);

  // Band, sill, posts at the ends, and the doors' own frame.
  for (const stations of [run, porch]) {
    const [p, q] = [stations[0], stations[stations.length - 1]];

    b.use(FRAME);
    board(b, at(p, 0.06), at(q, 0.06), BAND, 0.24);
    board(b, at(p, 0), at(q, 0), [BAND[1] + 2.2, BAND[1] + 2.28], 0.14);
  }

  b.use(CONCRETE);
  board(b, at(run[0], 0.05), at(run[20], 0.05), [DOWN, FLOOR + 0.55], 0.3);
  board(b, at(porch[0], 0.05), at(porch[5], 0.05), [DOWN, FLOOR + 0.55], 0.3);
  b.use(FRAME);

  for (const [s, w] of [
    [run[20], 0.5],
    [porch[5], 0.42],
    [porch[8], 0.5],
    [run[0], 0.5],
  ] as const) {
    const [x, z] = s.at;
    b.box(
      [x - w / 2, DOWN, z - w / 2],
      [x + w / 2, soffitAt(x, z) + 0.1, z + w / 2]
    );
  }

  const doors = [porch[5], porch[8]];
  board(b, at(doors[0], 0.1), at(doors[1], 0.1), [1, 1.14], 0.16);

  for (const k of [0.33, 0.5, 0.67]) {
    const [x, z] = between(doors[0], doors[1], k).at;
    b.box([x - 0.05, FLOOR, z - 0.05], [x + 0.05, 1.05, z + 0.05]);
  }

  // Its name on the band over them.
  b.use(WHITE, 0xe8e8e8);
  const [p, q] = [doors[0], doors[1]];
  const way = unit(sub(q.at, p.at));
  const wide = Math.hypot(...sub(q.at, p.at));
  const size = (0.62 * wide) / widthOf("Waitohi", "slab");
  const [x, z] = along(at(p, 0.3), way, 0.2 * wide);
  sign(b, "Waitohi", [x, BAND[1] + 0.02, z], way, {
    size,
    weight: 0.19,
    font: "slab",
  });

  // The round posts out under the roof's edge.
  b.use(FRAME);

  for (const t of [13.4, 8.6]) {
    const [u, v] = street(t, 2.1);
    b.cylinder([u, DOWN, v], [u, soffitAt(u, v) + 0.1, v], 0.17);
  }

  // The bus stop's canopy, hung off the front.
  b.use(PALE);
  const [near, far] = [bend + 0.4, GLASS_END - 2];

  b.loft(
    [near, far].map((t): Vec[] => {
      const [a, c] = [street(t, EAVES - 0.1), street(t, -0.5)];

      return [
        [a[0], 2.72, a[1]],
        [c[0], 2.72, c[1]],
        [c[0], 2.5, c[1]],
        [a[0], 2.36, a[1]],
      ];
    })
  );
  b.use(FRAME);

  for (let t = near + 1.5; t < far; t += 4.3) {
    const [a, c] = [street(t, EAVES), street(t, 0.2)];
    b.cylinder([a[0], 5, a[1]], [c[0], 2.7, c[1]], 0.03);
  }

  // South of the glass: panels with slots of it, on a concrete wall.
  const end = straight(street(FRONT_END, 1.4), street(GLASS_END, 1.4), 11);
  b.use(CONCRETE);
  board(b, at(end[0], 0), at(end[11], 0), [DOWN, 1.3], 0.3);

  for (let i = 1; i < end.length; i++) {
    const [s, e] = [end[i - 1], end[i]];
    const head: [number, number] = [soffitAt(...s.at), soffitAt(...e.at)];

    if (i % 3 === 0 || i === 7)
      glass.bay(s, e, {
        bay: 60 + i,
        off: 0,
        foot: [1.3, 1.3],
        head,
        lookAt: DIM,
      });
    else {
      b.use(i % 2 ? PANEL : 0x484848);
      wall(b, s.at, e.at, 1.3, soffitAt, middle);
    }
  }

  b.use(PANEL);
  wall(
    b,
    street(GLASS_END, 1.4),
    street(GLASS_END, EAVES),
    DOWN,
    soffitAt,
    middle
  );
}

const at = (s: Station, off: number): Place => {
  const [x, , z] = from(s, off, 0);

  return [x, z];
};

/** The fins down the porch's north side: nine boards on steel feet. */
function fins(b: ModelBuilder) {
  // Their faces are turned to the street, so the gaps close as you pass.
  const turn = (52 * Math.PI) / 180;

  const face: Place = [
    SIDE[0] * Math.cos(turn) + SIDE_IN[0] * Math.sin(turn),
    SIDE[1] * Math.cos(turn) + SIDE_IN[1] * Math.sin(turn),
  ];

  for (let i = 0; i < 9; i++) {
    const c = side(0.9 + i * 1.36, 0.25);
    const top = roofAt(...c) - 2.95;
    b.use(TIMBER, 0x050505);
    board(b, along(c, face, -0.35), along(c, face, 0.35), [top - 6, top], 0.1);
    b.use(FRAME);
    b.box(
      [c[0] - 0.05, DOWN, c[1] - 0.05],
      [c[0] + 0.05, top + 0.2, c[1] + 0.05]
    );
  }

  // The bench under them.
  b.use(CONCRETE);
  const [p, q] = [side(8.6, 1.6), side(5.8, 1.6)];
  board(b, p, q, [DOWN, FLOOR + 0.45], 0.6);
}

/** Tussock in dark planters, along the edge of the footpath before the porch. */
function planters(b: ModelBuilder) {
  const roll = (n: number) => Math.abs(Math.sin(n) * 43758.5453) % 1;

  for (let i = 0; i < 8; i++) {
    const [t, e] = [1.4 + i * 2.05, 1.4 + i * 2.05 + 1.92];
    b.use(PANEL);
    board(b, street(t, 0.55), street(e, 0.55), [DOWN, FLOOR + 0.62], 0.75);

    for (let k = 0; k < 11; k++) {
      const seed = i * 97 + k * 13;

      const [x, z] = street(
        t + 0.15 + (k / 10) * 1.6,
        0.55 + (roll(seed + 1.3) - 0.5) * 0.4
      );

      b.use(roll(seed + 2.1) > 0.5 ? 0x8c8c8c : 0x767676);

      for (let n = 0; n < 9; n++) {
        const angle = ((n + roll(seed + n)) / 9) * Math.PI * 2;
        const [c, d] = [Math.cos(angle), Math.sin(angle)];
        const reach = 0.12 + 0.36 * roll(seed + n * 7.7);
        const high = 0.45 + 0.35 * roll(seed + n * 3.3);
        const y = FLOOR + 0.6;

        b.triangle(
          [x - c, y, z - d],
          [x - d * 0.035, y, z + c * 0.035],
          [x + d * 0.035, y, z - c * 0.035],
          [x + c * reach, y + high, z + d * reach]
        );
      }
    }
  }
}

/** The library as it shows through the front. */
function library(b: ModelBuilder) {
  const inner = (t: number, off: number) => street(t, EAVES + off);
  const back = 15;
  // Where the back wall meets the north side, and how far down the street.
  const [north, first] = [side(22, 0.35), 13.3];

  b.use(0x4a4a4a, 0x3a3a3a);
  flat(
    b,
    [inner(15, 0.1), inner(GLASS_END, 0.1), inner(GLASS_END, back), north],
    () => FLOOR
  );
  flat(b, [street(-1, 0), inner(17, 0.1), north, side(PORCH, 0)], () => FLOOR);

  // A timber ceiling, and white past it.
  const ceiling = (x: number, z: number) => soffitAt(x, z) - 0.06;
  b.use(WOOD, 0xa6a6a6);
  flat(
    b,
    [
      inner(17, 0.15),
      inner(GLASS_END, 0.15),
      inner(GLASS_END, 5.5),
      inner(10.4, 5.5),
    ],
    ceiling,
    false
  );
  b.use(PALE, 0x949494);
  flat(
    b,
    [
      inner(10.4, 5.5),
      inner(GLASS_END, 5.5),
      inner(GLASS_END, back),
      north,
      side(PORCH, 0.35),
    ],
    ceiling,
    false
  );

  // The back wall, timber below and the mezzanine's rail above, in bays.
  const bays = 15;

  for (let i = 0; i < bays; i++) {
    const [t, e] = [i, i + 1].map(
      (k) => first + (k / bays) * (GLASS_END - first)
    );

    const [p, q] = [inner(t, back), inner(e, back)];
    const roll = Math.abs(Math.sin((i + 3) * 12.9898) * 43758.5453) % 1;
    const outside = inner(t, back + 5);

    for (const [low, high, tone, glow] of [
      [FLOOR, 1.7, WOOD, roll > 0.6 ? 0xb8b8b8 : 0xa0a0a0],
      [1.7, 2.1, FRAME, 0],
      [2.1, 3.2, 0x8c8c8c, 0x7c7c7c],
      [3.2, 8.6, PALE, roll > 0.5 ? 0x929292 : 0x767676],
    ]) {
      b.use(tone, glow);
      wall(b, p, q, low, high, outside);
    }
  }

  b.use(WOOD, 0xb0b0b0);
  wall(b, side(PORCH, 0.4), north, FLOOR, 8.6, [60, -60]);
  b.use(PANEL, 0x303030);
  wall(b, inner(GLASS_END, 0), inner(GLASS_END, back), FLOOR, 9, [-20, 40]);

  // Its columns are whole trunks, and its braces steel tubes in Vs.
  for (let t = 14; t < GLASS_END; t += 6.4) {
    b.use(WOOD, 0x7a7a7a);
    const [x, z] = inner(t, 5.6);
    b.cylinder([x, FLOOR, z], [x, ceiling(x, z), z], 0.33);
    const [u, v] = inner(t + 2, 11.5);
    b.cylinder([u, FLOOR, v], [u, ceiling(u, v), v], 0.3);
  }

  b.use(FRAME);

  for (let t = 22; t < GLASS_END - 2; t += 6.4) {
    const foot = inner(t, 0.9);

    for (const k of [-2.3, 2.3]) {
      const head = inner(t + k, 0.7);
      b.cylinder(
        [foot[0], FLOOR, foot[1]],
        [head[0], ceiling(...head), head[1]],
        0.13
      );
    }
  }

  // Bookcases against the back wall, their shelves lit.
  for (let t = first + 1; t < GLASS_END - 3; t += 3.1) {
    const roll = Math.abs(Math.sin(t * 7.13) * 43758.5453) % 1;

    if (roll > 0.8) continue;
    const [p, q] = [inner(t, back - 0.5), inner(t + 2.5, back - 0.5)];
    const high = FLOOR + 1.7 + 0.6 * roll;
    b.use(0x4a4a4a, 0x3c3c3c);
    board(b, p, q, [FLOOR, high], 0.5);
    b.use(PALE, 0x8c8c8c);

    for (let y = FLOOR + 0.42; y < high - 0.2; y += 0.42)
      board(b, along(p, IN, -0.27), along(q, IN, -0.27), [y, y + 0.05], 0.04);
  }

  // Shelves and seats, low enough to see over.
  for (let i = 0; i < 22; i++) {
    const roll = (n: number) =>
      Math.abs(Math.sin((i + 1) * n) * 43758.5453) % 1;

    const p = inner(18 + roll(12.99) * 29, 1.8 + roll(78.23) * 10);
    const q = along(p, roll(37.7) > 0.5 ? STREET : IN, 2.4);
    const shade = Math.round(70 + 110 * roll(93.9));
    b.use(shade * 0x010101, 0x303030);
    board(b, p, q, [FLOOR, FLOOR + 0.8 + 0.6 * roll(51.3)], 0.55);
  }

  // Lamps let into the ceiling every which way, like fallen branches.
  b.use(LAMP_OFF, LAMP);

  for (let i = 0; i < 52; i++) {
    const roll = (n: number) =>
      Math.abs(Math.sin((i + 7) * n) * 24634.6345) % 1;

    const c = inner(13.5 + roll(12.99) * 35, 1 + roll(78.23) * 12.5);
    const angle = (Math.floor(roll(37.7) * 5) - 2) * 0.5;

    const d: Place = [
      STREET[0] * Math.cos(angle) + IN[0] * Math.sin(angle),
      STREET[1] * Math.cos(angle) + IN[1] * Math.sin(angle),
    ];

    const half = 0.6 + 0.9 * roll(93.9);
    bar(
      b,
      along(c, d, -half),
      along(c, d, half),
      (x, z) => ceiling(x, z) - 0.03,
      0.07
    );
  }
}

/** The north side past the porch: panels, and the way in from the lane. */
function northSide(b: ModelBuilder) {
  const middle: Place = [8, 2];

  for (let i = 0; i < 17; i++) {
    const [t, e] = [i, i + 1].map((k) => PORCH + (k / 17) * 24.8);
    b.use(i % 2 ? PANEL : 0x4d4d4d);
    wall(b, side(t, 0), side(e, 0), DOWN, roofAt, middle);
  }

  b.use(0x141414);
  const [p, q] = [side(23.2, -0.04), side(28, -0.04)];
  wall(b, p, q, DOWN, 0.9, middle);
}

// The courtyard's side, which runs a little west of south.
const COURT_START: Place = [-8.25, -25.1];
const COURT_WAY = unit([-0.2125, 0.977]);
const COURT_IN: Place = [COURT_WAY[1], -COURT_WAY[0]];

const court = (s: number, off = 0) =>
  along(along(COURT_START, COURT_WAY, s), COURT_IN, off);

/** How far back it goes, by which floors are how long. */
const UPPER = 27.4;
const TALL = 13.1;

function courtyard(b: ModelBuilder, glass: PaneBuilder) {
  // From outside, left to right, is north to south.
  const station = (s: number): Station => ({
    at: court(s),
    out: [-COURT_IN[0], -COURT_IN[1]],
  });

  const middle = court(12, 8);
  const [canopy, top] = [6.1, 10.7];

  // Upstairs: tall windows between metal panels.
  const windows: [number, number, number][] = [
    [1.45, 4.75, 2],
    [6.9, 8.45, 1],
    [9.35, 10.2, 1],
    [12.15, 13, 1],
    [13.9, 15.4, 1],
    [17, 19.4, 2],
    [19.9, 20.7, 1],
    [22, 23.2, 1],
    [24.6, 25.5, 1],
    [26.2, 27.1, 1],
  ];

  let done = 0;

  const panel = (s: number, e: number) => {
    b.use(PANEL);
    wall(b, court(s), court(e), canopy, top, middle);
  };

  windows.forEach(([s, e, panes], i) => {
    panel(done, s);
    done = e;
    b.use(PANEL);
    wall(b, court(s), court(e), top - 0.2, top, middle);

    for (let k = 0; k < panes; k++)
      glass.bay(
        station(s + ((e - s) * k) / panes),
        station(s + ((e - s) * (k + 1)) / panes),
        {
          bay: 100 + i * 4 + k,
          off: -0.04,
          foot: [canopy, canopy],
          head: [top - 0.2, top - 0.2],
          sill: 8.75,
          rise: 2.05,
          lookAt: COATED,
        }
      );
  });
  panel(done, UPPER);

  // The rooms behind them.
  b.use(0x8a8a8a, 0x8a8a8a);
  wall(b, court(0.2, 4), court(UPPER, 4), canopy, top, court(12, 20));
  b.use(PALE, 0x7a7a7a);
  flat(
    b,
    [court(0.2, 0.1), court(UPPER, 0.1), court(UPPER, 4), court(0.2, 4)],
    () => 9.9,
    false
  );
  b.use(LAMP_OFF, LAMP);

  for (let s = 2; s < UPPER; s += 2.6)
    bar(b, court(s, 1.6), court(s + 1.3, 1.6), () => 9.86, 0.12);

  // Blades of pierced metal stand out from it, on arms.
  for (const s of [
    -0.1, 0.65, 5.3, 6.6, 8.8, 10.7, 11.35, 12.65, 15.8, 16.8, 21.3, 23.6, 24.4,
    26,
  ]) {
    b.use(BLADE);
    board(b, court(s, -0.35), court(s, -1.2), [6.75, 11.4], 0.06);
    b.use(FRAME);

    for (const y of [6.9, 8.8, 10.6])
      board(b, court(s + 0.05, 0), court(s + 0.05, -0.4), [y, y + 0.08], 0.05);
  }

  // The screen round the plant on the roof: posts, close together.
  for (const [p, q, n] of [
    [court(0, 0.05), court(TALL, 0.05), 66],
    [court(0, 0.05), court(0, 5), 24],
  ] as const) {
    const way = unit(sub(q, p));
    const length = Math.hypot(...sub(q, p));
    b.use(BATTEN);

    for (let i = 0; i <= n; i++) {
      const c = along(p, way, (i / n) * length);
      const w: Place = [-way[1], way[0]];
      board(b, along(c, w, -0.09), along(c, w, 0.09), [top, 12.3], 0.05);
    }

    board(b, p, q, [12.25, 12.34], 0.2);
  }

  // Downstairs: dark boards, and glass where the doors and the café are.
  const openings: [number, number, number][] = [
    [0.75, 4.7, 4],
    [7.6, 12.5, 4],
    [14, 18, 4],
    [20.6, 25.6, 4],
  ];

  done = -0.9;

  const boards = (s: number, e: number) => {
    b.use(BATTEN);
    wall(b, court(s), court(e), DOWN + 4, canopy, middle);

    for (let u = s + 0.1; u < e; u += 0.34) {
      b.use(0x484848);
      board(
        b,
        court(u, -0.03),
        court(u + 0.05, -0.03),
        [DOWN + 4, canopy - 0.2],
        0.07
      );
    }
  };

  openings.forEach(([s, e, panes], i) => {
    boards(done, s);
    done = e;
    b.use(BATTEN);
    wall(b, court(s), court(e), 5.05, canopy, middle);

    for (let k = 0; k < panes; k++)
      glass.bay(
        station(s + ((e - s) * k) / panes),
        station(s + ((e - s) * (k + 1)) / panes),
        {
          bay: 150 + i * 5 + k,
          off: -0.25,
          foot: [COURT, COURT],
          head: [5.05, 5.05],
          sill: 4.6,
          rise: 3,
          lookAt: CLEAR,
        }
      );
  });
  boards(done, UPPER);
  b.use(0x5a5a5a, 0x3e3e3e);
  flat(
    b,
    [court(0, 0), court(UPPER, 0), court(UPPER, 7), court(0, 7)],
    () => COURT - 0.02
  );

  for (let i = 0; i < 16; i++) {
    const [p, q] = [i, i + 1].map((k) => court((k / 16) * UPPER, 7));
    const roll = Math.abs(Math.sin((i + 2) * 78.233) * 43758.5453) % 1;
    const lit = Math.round(80 + 110 * roll) * 0x010101;
    b.use(roll > 0.45 ? WOOD : 0x6a6a6a, lit);
    wall(b, p, q, COURT - 0.1, 3 + roll, court(12, 20));
    b.use(PALE, 0x8c8c8c);
    wall(b, p, q, 3 + roll, canopy, court(12, 20));
  }

  b.use(0x303030, 0x101010);
  flat(
    b,
    [court(0, 0.1), court(UPPER, 0.1), court(UPPER, 7), court(0, 7)],
    () => 5.4,
    false
  );
  b.use(LAMP_OFF, LAMP);

  for (let s = 1.2; s < UPPER; s += 2.1)
    bar(b, court(s, 2.5), court(s + 0.9, 3.4), () => 5.36, 0.07);

  // The glass canopy on its rafters, and the name standing on it.
  for (const [s, e] of [
    [-1.2, 5],
    [5.15, 11.4],
    [11.55, 17.8],
    [17.95, 28],
  ]) {
    const ends = [station(s), station(e)];
    b.use(METAL);
    board(b, court(s, -2.9), court(e, -2.9), [5.55, 5.85], 0.12);
    board(b, court(s, -0.1), court(e, -0.1), [5.6, 5.9], 0.12);

    for (let u = s + 0.3; u < e; u += 1.5)
      board(b, court(u, -0.1), court(u, -3), [5.6, 5.82], 0.08);

    for (let k = 0; k < 4; k++) {
      const p = between(ends[0], ends[1], k / 4);
      const q = between(ends[0], ends[1], (k + 1) / 4);
      const tone = 0x828282;
      b.use(tone);

      const loop = (st: Station): Vec[] => [
        from(st, 0, 5.98),
        from(st, 3.2, 5.95),
        from(st, 3.2, 5.91),
        from(st, 0, 5.94),
      ];

      b.loft([loop(p), loop(q)]);
    }
  }

  b.use(WHITE, 0x909090);
  const size = 0.72;
  const [x, z] = court(0.6, -2.6);
  sign(b, "Waitohi", [x, 6.02, z], COURT_WAY, {
    size,
    weight: 0.2,
    font: "slab",
  });
}

/** The roofs over the back, and the kindergarten's yard in its timber box. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const plant: Place[] = [court(0), [9.8, -21.3], [7.3, -8.3], court(TALL)];

  const kitchen: Place[] = [
    court(TALL),
    [-2.2, -10.4],
    [-5.5, 5.1],
    court(UPPER),
  ];

  const inPlant: Place = [0, -17];
  b.use(PANEL);
  wall(b, plant[0], plant[1], 6, 12.3, inPlant);
  wall(b, plant[1], plant[2], 6, 12.3, inPlant);
  wall(b, plant[2], plant[3], 6, 12.3, inPlant);
  wall(b, plant[0], NORTH, DOWN + 3, 8, inPlant);
  // The plant's own yard is sunk behind the screen.
  const [p, q] = [court(0, 5.2), court(TALL, 5.6)];
  b.use(ROOFING);
  flat(b, [p, plant[1], plant[2], q], () => 12.3);
  b.use(0x3a3a3a);
  flat(b, [plant[0], p, q, plant[3]], () => 10.7);
  wall(b, p, q, 10.7, 12.3, [8, -15]);
  b.use(0xa9a9a9);

  for (const [s, off, r] of [
    [3.4, 2.4, 0.9],
    [6, 1.9, 0.8],
  ]) {
    const [x, z] = court(s, off);
    b.cylinder([x, 10.7, z], [x, 12.9, z], r);
  }

  board(b, court(8.2, 2.4), court(11.6, 2.4), [10.7, 12.4], 2.4);

  for (const [x, z] of [
    [1.6, -21.4],
    [1.2, -16.2],
    [0.4, -12.9],
  ])
    b.box([x - 0.6, 12.3, z - 0.6], [x + 0.6, 12.95, z + 0.6]);

  b.use(PANEL);
  const inKitchen: Place = [-8, -3];
  wall(b, kitchen[1], kitchen[2], 6, 10.7, inKitchen);
  wall(b, kitchen[2], kitchen[3], 6, 10.7, inKitchen);
  b.use(ROOFING);
  flat(b, kitchen, () => 10.7);

  // The yard: its west face is battens, closer together at the far end.
  const BOX = [5.3, 9.6] as const;

  const west: [Place, Place] = [
    [-15.5, 2.4],
    [-20.7, 25.9],
  ];

  const south: Place = [-10.7, 27.7];
  const inYard: Place = [-13, 15];
  b.use(TIMBER_BACK);
  wall(b, west[0], west[1], BOX[0], BOX[1], inYard);
  wall(b, west[1], south, BOX[0] - 1.2, BOX[1], inYard);
  wall(b, west[0], court(UPPER, 1), BOX[0], BOX[1], inYard);

  for (const [from0, to, low] of [
    [west[0], west[1], BOX[0]],
    [west[1], south, BOX[0] - 1.2],
  ] as const) {
    const way = unit(sub(to, from0));
    const length = Math.hypot(...sub(to, from0));
    const out: Place = [way[1], -way[0]];

    const sense =
      out[0] * (from0[0] + 13) + out[1] * (from0[1] - 15) > 0 ? 1 : -1;

    b.use(TIMBER, 0x030303);

    for (let d = 0.1; d < length; d += d < 8.4 ? 0.36 : 0.24) {
      const c = along(from0, way, d);
      board(
        b,
        along(c, out, 0.02 * sense),
        along(c, out, 0.16 * sense),
        [low - 0.1, BOX[1] + 0.08],
        0.07
      );
    }
  }

  const step: Place[] = [court(UPPER), [-5.8, 5.2], [-7.8, 13.1], [-17.9, 11]];
  b.use(LIGHT_ROOF);
  flat(b, [step[0], step[1], step[2], [-17.9, 11.1]], () => 9.55);
  b.use(0x6e6e6e);
  flat(b, [[-17.9, 11.1], [-7.8, 13.1], south, west[1]], () => 6.4);
  b.use(PANEL);
  wall(b, [-17.9, 11.1], [-7.8, 13.1], 6.4, 9.5, [-12, 5]);
  wall(b, [-7.8, 13.1], WEST, 6.4, 9.6, [0, 20]);
  b.use(FRAME);
  flat(b, [west[0], [-7, 4], south, west[1]], () => BOX[0], false);

  // Under it, set back: glass between dark piers on a concrete wall.
  const low = straight(
    along(west[0], [1, 0.2], 1.3),
    along(west[1], [1, 0.2], 1.3),
    12
  );

  for (let i = 1; i < low.length; i++) {
    const [s, e] = [low[i - 1], low[i]];

    if (i % 4 === 0) {
      b.use(BATTEN);
      wall(b, s.at, e.at, DOWN, BOX[0], inYard);
      continue;
    }

    glass.bay(s, e, {
      bay: 200 + i,
      off: 0,
      foot: [2.2, 2.2],
      head: [BOX[0], BOX[0]],
      lookAt: DIM,
    });
    b.use(CONCRETE);
    wall(b, s.at, e.at, DOWN, 2.2, inYard);
  }

  b.use(0x606060, 0x5a5a5a);
  wall(
    b,
    along(low[0].at, [1, 0.2], 4),
    along(low[12].at, [1, 0.2], 4),
    1,
    BOX[0],
    [0, 14]
  );

  // The south end: dark glass under the box, and panels over concrete.
  const end = straight(
    along(west[1], [0.1, -1], 0.8),
    along(south, [0.1, -1], 0.8),
    6
  );

  end.slice(1).forEach((e, i) => {
    glass.bay(end[i], e, {
      bay: 220 + i,
      off: 0,
      foot: [-0.4, -0.4],
      head: [BOX[0], BOX[0]],
      sill: 1.9,
      rise: 2.3,
      lookAt: DIM,
    });
  });
  b.use(CONCRETE);
  wall(b, end[0].at, end[6].at, DOWN, -0.4, inYard);
  b.use(0x505050, 0x4a4a4a);
  wall(
    b,
    along(end[0].at, [0.2, -1], 4),
    along(end[6].at, [0.2, -1], 4),
    -1,
    BOX[0],
    [-12, 5]
  );
  const last = street(FRONT_END, 1.4);
  b.use(PANEL);
  wall(b, south, last, 3.9, soffitAt, inYard);
  b.use(CONCRETE);
  wall(b, south, last, DOWN, 1.3, inYard);
  b.use(0x262626);
  wall(b, south, last, 1.3, 3.9, inYard);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  leaningRoof(b);
  front(b, glass);
  fins(b);
  planters(b);
  library(b);
  northSide(b);
  courtyard(b, glass);
  back(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const waitohi: Civic = {
  id: "waitohi",
  name: "Waitohi",
  osm: 766403082,
  site: WAITOHI,
  instead: "building",
  create,
};
