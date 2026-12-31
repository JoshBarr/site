import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { mottled, mullions, shifted, strip } from "./willisParts";

// Wellington Central Police Station, on the corner of Victoria and Harris
// Streets: an eight-sided tower hung in a cage of raw concrete, with a great
// cross over every two floors, and a skirt of sloping glass over the pavement.
//
// The tower is modelled whole, as the council's block has no cage. Its shape,
// floors, columns and crosses were measured off the council's photos (2022);
// what it's like up close is from photos on Wikimedia Commons by Tom Ackroyd
// (2020) and Panamitsu (January 2026). The longer block behind, on Harris
// Street, is the council's, with its louvres and the end of the skirt on it.
//
// Guessed: how far back the glass is behind the cage, the ground floor's wall
// under the skirt, and where its door is.

const CONCRETE = 0x808080;
const PALE = 0x8c8c8c;
const STAINED = 0x727272;
const DARK = 0x3a3a3a;
const FRAME = 0xb4b4b4;
const PIPE = 0x585858;
const SKIRT = 0x606060;
const RIB = 0xa6a6a6;

/** The cage's corners on plan, left to right from Victoria Street's left end. */
const CAGE: Place[] = [
  [-30.35, -30.45],
  [-41.05, -6.4],
  [-38.05, 1.4],
  [-20.6, 9.3],
  [-12.75, 6.35],
  [-1.9, -17.75],
  [-4.9, -25.75],
  [-22.3, -33.5],
];

/** Its long sides, which have the crosses; the rest cut the corners off. */
const isLong = (side: number) => side % 2 === 0;

const ROOF = 38.73;
const STOREY = 3.83;
const STREET = -0.7;

/** The middle of each floor's edge, from the roof down. */
const beam = (floor: number) => ROOF - STOREY * floor;

const FLOORS = Array.from({ length: 8 }, (_, i) => i);

const sidesOf = (b: ModelBuilder, ring: readonly Place[]) =>
  ring.map((p, i) => new Elevation(b, p, ring[(i + 1) % ring.length]));

/** A band all round, its front on `outer` and its top and underside in to `inner`. */
function hoop(
  b: ModelBuilder,
  outer: readonly Place[],
  inner: readonly Place[],
  [low, high]: Span
) {
  outer.forEach((p, i) => {
    const next = (i + 1) % outer.length;
    const [q, r, s] = [outer[next], inner[next], inner[i]];
    const e = new Elevation(b, p, q);
    patch(e, [0, e.length], [low, high], 0);
    flat(b, [p, q, r, s], high);
    flat(b, [p, q, r, s], low, false);
  });
}

/** One of a cross's four arms: the near half of a round bar. */
function arm(e: Elevation, [u, y]: Span, [w, z]: Span, radius: number) {
  const length = Math.hypot(w - u, z - y);
  const [du, dy] = [(w - u) / length, (z - y) / length];

  const line = [-1, -0.5, 0.5, 1].map((t) => [
    t * radius,
    Math.sqrt(1 - t * t) * radius - 0.3,
  ]);

  for (let i = 1; i < line.length; i++) {
    const [[a, near], [c, far]] = [line[i - 1], line[i]];
    const side = (a + c) / 2;

    e.face(
      [
        [u - dy * a, y + du * a, near],
        [w - dy * a, z + du * a, near],
        [w - dy * c, z + du * c, far],
        [u - dy * c, y + du * c, far],
      ],
      [-dy * side, du * side, 0.3]
    );
  }
}

/** The cage on a long side: columns, and a cross over each two floors. */
function cage(e: Elevation, side: number) {
  const { b, length } = e;
  const bays = side % 4 === 0 ? 3 : 2;
  const first = side % 4 === 0 ? 1.75 : 2.3;
  const wide = (length - first * 2) / bays;
  const columns = Array.from({ length: bays + 1 }, (_, i) => first + wide * i);

  b.use(PALE);

  for (const u of columns)
    e.moulding(around(u, 0.46), [
      [-1.2, STREET],
      [0.22, STREET],
      [0.22, 40.9],
      [-0.8, 40.9],
    ]);

  // The columns are cast floor by floor, with a dark joint at each.
  b.use(STAINED);

  for (const u of columns)
    for (const floor of FLOORS)
      patch(e, around(u, 0.46), around(beam(floor) + 0.72, 0.035), 0.225);

  for (let i = 0; i < bays; i++) {
    const [l, r] = [columns[i] + 0.4, columns[i + 1] - 0.4];
    const middle = (l + r) / 2;

    for (const floor of [1, 3, 5, 7, 9]) {
      // One's left out on Victoria Street, over the skirt.
      if (floor === 7 && side === 0 && i === 1) continue;

      const y = beam(floor);
      b.use(CONCRETE);

      for (const [u, way] of [
        [l, -1],
        [r, 1],
      ]) {
        const near = middle + way * 0.45;
        arm(e, [near, y - 0.45], [u, y - STOREY + 0.62], 0.31);

        if (floor < 9) arm(e, [near, y + 0.45], [u, y + STOREY - 0.62], 0.31);
      }

      b.use(PALE);
      e.disc(middle, y, 0.78, 0.16, { sides: 8, back: -0.2 });
    }
  }
}

/** The glass on each floor, and on the short sides its white frames. */
function floors(
  outer: readonly Elevation[],
  glass: PaneBuilder,
  inner: readonly Place[]
) {
  const { b } = outer[0];

  sidesOf(b, inner).forEach((e, side) => {
    const { length } = e;
    const long = isLong(side);

    for (const floor of FLOORS) {
      const [low, high] = [beam(floor + 1) + 0.45, beam(floor) - 0.45];

      strip(e, glass, [0, length], [low, high], {
        panes: long ? Math.round(length / 1.8) : 6,
        rooms: long ? Math.round(length / 4.2) : 2,
        rise: long ? 1.42 : 0,
        seed: side * 9 + floor,
        glow: 0x90,
        lit: 0.42,
      });

      if (long) continue;

      // Two long rails with opening windows between, side by side.
      b.use(FRAME);
      const row: Span = [low + 0.62, low + 1.95];

      for (const y of row) patch(e, [0.1, length - 0.1], around(y, 0.05), 0.09);

      mullions(e, [0.1, length - 0.1], row, 12, 0.085, 0.08);
      patch(e, [0, length], [high - 0.05, high], 0.09);
    }
  });
}

/** Between the glass and the wall under it: the skirt over the pavement. */
function skirt(sides: readonly Elevation[]) {
  const { b } = sides[0];
  const [top, low] = [8.65, 4.35];
  const [near, far] = [0.3, 3.55];

  // Each side's stretch: along at the top, and along at the eaves. The one on
  // Harris Street runs on past the tower to the block behind.
  const cut = (
    inner: readonly Place[],
    outer: readonly Place[],
    side: number
  ) => [inner[side], inner[side + 1], outer[side + 1], outer[side]] as const;

  const inner = shifted(CAGE, () => near);
  const outer = shifted(CAGE, () => far);

  for (const side of [0, 1, 2]) {
    const e = sides[side];

    const [p, q, r, s] = cut(inner, outer, side).map(([x, z]) => {
      const start = CAGE[side];
      const next = CAGE[side + 1];

      const way = [
        (next[0] - start[0]) / e.length,
        (next[1] - start[1]) / e.length,
      ];

      return (x - start[0]) * way[0] + (z - start[1]) * way[1];
    });

    const up: Span = [side ? p : 0, side === 2 ? 26.5 : q];
    const down: Span = [side ? s : 0, side === 2 ? 26.5 : r];

    const at = (t: number, k: number): [number, number, number] => [
      up[0] +
        (up[1] - up[0]) * t +
        ((down[0] - up[0]) * (1 - t) + (down[1] - up[1]) * t) * k,
      top + (low - top) * k,
      near + (far - near) * k,
    ];

    b.use(SKIRT, 0x080808);
    e.face([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], [0, 1, 1]);
    b.use(DARK, 0x101010);
    e.face(
      [at(0, 0), at(1, 0), at(1, 1), at(0, 1)].map(
        ([u, y, v]) => [u, y - 0.12, v - 0.08] as const
      ),
      [0, -1, -1]
    );

    // White bars down it, and one over the hip at a corner.
    b.use(RIB);

    const ribs = Math.round((down[1] - down[0]) / 0.82);

    for (let i = 0; i <= ribs; i++) {
      const u = down[0] + ((down[1] - down[0]) * i) / ribs;

      const k = Math.max(
        0,
        up[0] > u ? (up[0] - u) / (up[0] - down[0]) : 0,
        up[1] < u ? (u - up[1]) / (down[1] - up[1]) : 0
      );

      if (k > 0.96) continue;

      const [from, y] = [near + (far - near) * k, top + (low - top) * k];

      e.face(
        [
          [u - 0.045, y + 0.06, from + 0.04],
          [u + 0.045, y + 0.06, from + 0.04],
          [u + 0.045, low + 0.06, far + 0.04],
          [u - 0.045, low + 0.06, far + 0.04],
        ],
        [0, 1, 1]
      );
    }

    if (side < 2)
      b.cylinder(
        e.at([up[1], top + 0.05, near]),
        e.at([down[1], low + 0.05, far]),
        0.09
      );

    bar(e, up, [top - 0.1, top + 0.14], near + 0.12, 0);

    // A pipe along its foot, and the arms that hold it off the columns.
    b.use(PIPE);
    b.sides = 5;
    b.cylinder(e.at([down[0], low, far]), e.at([down[1], low, far]), 0.13);

    for (let u = up[0] + 1.6; u < up[1] - 0.6; u += side === 1 ? 2.6 : 3.62)
      b.cylinder(e.at([u, low - 0.05, 0.1]), e.at([u, low - 0.05, far]), 0.07);

    b.sides = 8;
  }

  // The end by the next block, on Victoria Street, is open.
  b.use(DARK);
  sides[0].face(
    [
      [0, top, near],
      [0, low, far],
      [0, low, near],
    ],
    [-1, 0, 0]
  );
}

/** Under the skirt: a bank of concrete, a wall with slits, and the signs. */
function ground(
  b: ModelBuilder,
  glass: PaneBuilder,
  sides: readonly Elevation[]
) {
  const wall = shifted(CAGE, () => -1.7);
  const high = beam(8) + 0.5;

  sidesOf(b, wall).forEach((e, side) => {
    const { length } = e;
    b.use(STAINED);
    patch(e, [0, length], [STREET - 0.3, high], 0);
    const street = side < 3;

    if (!street) return;

    // Slits at even steps, the full height of the room.
    const slits = Math.round(length / 1.55);
    b.use(DARK, 0x2c2c2c);

    for (let i = 0; i < slits; i++) {
      const u = ((i + 0.5) * length) / slits;

      if (side === 0 && u > 17.6 && u < 22) continue;

      patch(e, around(u, 0.17), [1.15, 3.3], 0.03);
    }

    b.use(CONCRETE);

    for (let i = 0; i <= slits; i++)
      e.block(around((i * length) / slits, 0.07), [0, 4.4], 0.09, 0, "upright");
  });

  const door = new Elevation(b, wall[0], wall[1]);

  strip(door, glass, [17.7, 21.9], [-0.4, 2.5], {
    v: 0.14,
    panes: 4,
    rooms: 1,
    lit: 1,
    glow: 0xb0,
    behind: 0x4a,
  });
  b.use(PALE);
  door.block([17.5, 22.1], [2.5, 2.9], 0.4);

  // The bank at the foot of the cage, open at the door.
  for (const [side, u] of [
    [0, [0, 17.8]],
    [0, [22.2, sides[0].length]],
    [1, [0, sides[1].length]],
    [2, [0, sides[2].length]],
  ] satisfies [number, Span][]) {
    b.use(STAINED);
    sides[side].moulding(u, [
      [0.75, STREET - 0.2],
      [0.45, 0.35],
      [-0.2, 0.62],
      [-1.7, 0.62],
    ]);
    b.use(PIPE);

    for (const y of [0.95, 1.3])
      bar(sides[side], [u[0] + 0.6, u[1] - 0.6], around(y, 0.05), 0.02, -0.08);
  }

  // A sign to each street, under the skirt by the corner.
  for (const [e, u] of [
    [sides[0], sides[0].length - 1.6],
    [sides[2], 3.2],
  ] satisfies [Elevation, number][]) {
    b.use(0x3c3c3c);
    e.block(around(u, 1.35), [3.25, 4.05], 3.2, 3.05);
    b.use(0xc0c0c0, 0xd0d0d0);
    e.letters("POLICE", [u, 3.47, 3.2], 0.36, { flat: true, depth: 0.02 });
  }
}

/** Rails round the roof, the flat of it, and the plant room on top. */
function crown(b: ModelBuilder, sides: readonly Elevation[]) {
  b.use(PIPE);

  for (const y of [39.55, 39.95, 40.35])
    for (const e of sides) bar(e, [0, e.length], around(y, 0.055), 0.02, -0.09);

  b.use(0x808080);
  flat(b, CAGE, beam(0) + 0.5);

  const plant: Place[] = [
    [-22.8, -22.5],
    [-30.1, -6.1],
    [-13.5, 1.3],
    [-6.2, -15.1],
  ];

  b.use(0x9a9a9a);

  for (const e of sidesOf(b, plant)) patch(e, [0, e.length], [39.2, 43.4], 0);

  const eaves = shifted(plant, () => 0.35);
  const ridge: Vec = [-18.2, 45.1, -10.6];

  eaves.forEach((p, i) => {
    const q = eaves[(i + 1) % 4];
    b.triangle(
      [ridge[0], 40, ridge[2]],
      [p[0], 43.4, p[1]],
      [q[0], 43.4, q[1]],
      ridge
    );
  });

  const quay = new Elevation(b, plant[1], plant[2]);
  b.use(0x5a5a5a);

  for (const u of [1.6, 4, 6.4, 8.8])
    patch(quay, [u, u + 1.6], [41.2, 42.6], 0.03);

  for (const u of [12.6, 14.8]) quay.disc(u, 41.8, 0.7, 0.03, { sides: 10 });
}

/** Harris Street's long block: louvres between slabs, over a shorter skirt. */
function louvres(b: ModelBuilder) {
  const front = new Elevation(b, [-15.45, 15.05], [18.05, 30.05]);
  const { length } = front;

  const bays: Span[] = [
    [0.9, 7.5],
    [14.6, 21.4],
    [28.6, length - 0.5],
  ];

  const slabs: Span[] = [
    [0, 0.9],
    [7.5, 11],
    [11, 14.6],
    [21.4, 25],
    [25, 28.6],
    [length - 0.5, length],
  ];

  const rows: Span[] = [
    [STREET - 0.4, 5.2],
    [5.2, 9.1],
    [9.1, 12.9],
    [12.9, 16.6],
  ];

  mottled(front, slabs, rows, 0.12, [CONCRETE, 0x707070, STAINED], 5);
  mottled(front, bays, [rows[0], rows[1]], 0.12, [0x6c6c6c, STAINED], 9);

  b.use(DARK);

  for (const u of bays) patch(front, u, [9.1, 16.6], 0.03);

  for (const u of bays)
    for (const [low, high] of [
      [9.6, 12.4],
      [13.4, 16.1],
    ]) {
      b.use(0x8a8a8a);
      patch(front, [u[0] + 0.1, u[1] - 0.1], [low, high], 0.1);
      b.use(0x6a6a6a);
      mullions(front, [u[0] + 0.1, u[1] - 0.1], [low, high], 5, 0.115, 0.05);

      for (let y = low + 0.45; y < high - 0.1; y += 0.45)
        patch(front, [u[0] + 0.1, u[1] - 0.1], around(y, 0.025), 0.112);
    }

  b.use(CONCRETE);
  front.block([0, length], [12.5, 12.9], 0.2, 0.05);
  front.block([0, length], [16.35, 16.75], 0.24, 0);

  // The skirt goes on along here, only a step out.
  b.use(SKIRT, 0x080808);
  front.face(
    [
      [0, 8.65, 0.12],
      [length, 8.65, 0.12],
      [length, 5.3, 1.3],
      [0, 5.3, 1.3],
    ],
    [0, 1, 1]
  );
  ends(front, [0, length], [5.2, 5.4], 1.3);
  b.use(DARK);
  front.face(
    [
      [0, 5.28, 0.1],
      [length, 5.28, 0.1],
      [length, 5.28, 1.3],
      [0, 5.28, 1.3],
    ],
    [0, -1, 0]
  );
  b.use(RIB);

  for (let i = 0; i <= 45; i++) {
    const u = 0.05 + ((length - 0.1) * i) / 45;

    front.face(
      [
        [u - 0.04, 8.7, 0.16],
        [u + 0.04, 8.7, 0.16],
        [u + 0.04, 5.35, 1.34],
        [u - 0.04, 5.35, 1.34],
      ],
      [0, 1, 1]
    );
  }

  bar(front, [0, length], [8.6, 8.8], 0.24, 0);
  b.use(PIPE);
  bar(front, [0, length], [5.2, 5.38], 1.42, 1.24);

  // Windows along the set-back top floor.
  const attic = new Elevation(b, [-14.2, 11.75], [19.5, 26.75]);
  b.use(DARK, 0x1c1c1c);

  for (const u of [1.6, 8.3, 15, 21.8, 28.6])
    patch(attic, [u, u + 5], [17.4, 19], 0.04);

  b.use(PALE);

  for (const u of [1.6, 8.3, 15, 21.8, 28.6])
    mullions(attic, [u, u + 5], [17.4, 19], 5, 0.05, 0.05);
}

/** The lane behind: louvres and slabs again, and windows along the top. */
function lane(b: ModelBuilder) {
  const back = new Elevation(b, [35, -7.8], [1.9, -22.5]);
  const { length } = back;

  const bays: Span[] = [
    [0.4, 7.1],
    [14.6, 21.6],
    [29.3, length - 0.2],
  ];

  for (const u of bays) {
    b.use(DARK);

    for (const y of [15, 11.7, 7]) patch(back, u, [y - 0.25, y + 0.15], 0.03);

    b.use(0x848484);

    for (const [low, high] of [
      [12, 14.7],
      [10.1, 11.4],
      [7.2, 9.6],
      [5.2, 6.7],
    ])
      patch(back, u, [low, high], 0.03);

    b.use(STAINED);
    mullions(back, u, [5.2, 14.7], 5, 0.04, 0.05);
    b.use(DARK, 0x202020);
    patch(back, u, [16.8, 19], 0.03);
  }

  b.use(DARK);

  for (const u of [
    [7.9, 13.8],
    [22.4, 28.6],
  ] satisfies Span[])
    patch(back, u, [17.2, 18.8], 0.03);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const sides = sidesOf(b, CAGE);
  const inner = shifted(CAGE, (side) => (isLong(side) ? -1.35 : -0.3));

  for (const floor of [...FLOORS, 8]) {
    b.use(floor % 3 === 1 ? 0x7a7a7a : CONCRETE);
    hoop(b, CAGE, inner, around(beam(floor), floor ? 0.45 : 0.55));
  }

  sides.forEach((e, side) => {
    if (isLong(side)) cage(e, side);
  });

  floors(sides, glass, inner);
  skirt(sides);
  ground(b, glass, sides);
  crown(b, sides);
  louvres(b);
  lane(b);

  return { solid: b.build(), glass: glass.build() };
}

export const centralPolice: Civic = {
  id: "central-police",
  name: "Wellington Central Police Station",
  osm: 62153705,
  site: [1748820.3, 5427790.4, 1.6],
  instead: "building",
  joined: true,
  // The tower and the skirt round it, but not the block behind.
  gone: [
    {
      outline: [
        [-31.5, -33.5],
        [-22, -36],
        [-3.5, -29],
        [2.4, -27.2],
        [1.35, -22.9],
        [-15.75, 15.1],
        [-17.5, 16.5],
        [-42, 5.5],
        [-47, -6.5],
      ],
      high: 50,
    },
  ],
  create,
};
