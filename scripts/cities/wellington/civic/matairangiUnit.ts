import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import { Elevation, type Span } from "./elevation";
import {
  type Corner,
  cover,
  flatRoof,
  type Frame,
  jointed,
  lightsIn,
  panel,
  shell,
  slope,
} from "./hospitalGrounds";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Te Whare o Matairangi, on the slope between Mein Street and the hospital's
// car park: a two-storey block of pale concrete with a strip of small panes
// under its roof, a long low one with a black roof full of skylights, and white
// roofed rooms round the gardens between them. The medical school's raised tube
// comes in at its west end.
//
// Everything's measured off the council's 2022 blocks and its own aerial photos
// of that year, the only pictures there are of the outside; the roofs are off
// the one of 2025, and the name off the hospital's map of December 2023.
//
// Guessed: what trees and shadows hide, which is most of the west side, the
// long block's east end and the foot of the south one.

/** `u` is up the slope towards the north, `v` along it to the east. */
const ax = axes(-12);

const PALE = 0xa6a6a6;
const CONCRETE = 0x8a8a8a;
const GREY = 0x6e6e6e;
const PLINTH = 0x5c5c5c;
const EDGE = 0xb6b6b6;
const FRAME = 0xa0a0a0;
const BRICK = 0x666666;
const BLACK = 0x3e3e3e;
const LIGHT_ROOF = 0xa2a2a2;

/** How far down walls go on the side where the ground falls away. */
const DEEP = -9;

const ring = (corners: readonly Place[]) =>
  corners.map(([u, v]) => ax.place(u, v));

/** The four corners of something square to the buildings. */
const square = ([south, north]: Span, [west, east]: Span): Place[] =>
  ring([
    [south, west],
    [south, east],
    [north, east],
    [north, west],
  ]);

const window: Frame = { paint: FRAME, bars: [], v: 0.08 };

/** The two-storey block, with its strip of panes and its lift and stair. */
function west(b: ModelBuilder, glass: PaneBuilder) {
  const along: Span = [-10.95, 12.7];
  const across: Span = [-37.3, -5.75];
  const eave = 6.95;

  shell(b, square(along, across), [DEEP, eave], GREY);

  const sides = [
    ax.side(b, [along[0], across[0]], [along[0], across[1]]),
    ax.side(b, [along[0], across[1]], [along[1], across[1]]),
    ax.side(b, [along[1], across[1]], [along[1], across[0]]),
    ax.side(b, [along[1], across[0]], [along[0], across[0]]),
  ];

  for (const [i, wall] of sides.entries()) {
    const { length } = wall;

    // The panes run all round under the roof, which stands out over them.
    const n = Math.round(length / 5.2);

    for (let k = 0; k < n; k++) {
      const [l, r] = [k, k + 1].map((t) => 0.7 + ((length - 1.4) * t) / n);
      lightsIn(wall, glass, [l + 0.06, r - 0.06], [5.95, 6.6], {
        ...window,
        across: 7,
        thin: 0.1,
        lit: 0.5,
      });
    }

    b.use(PLINTH);
    patch(wall, [0, length], [DEEP, 2.2], 0.02);

    // On the garden's side the lower wall's all pale: elsewhere it's a band.
    const low = i === 1 ? 0 : 2.2;
    panel(wall, [0, length], [low, i === 1 ? 5.7 : 4.35], PALE, 0.22);
    b.use(PALE);
    bar(wall, [0, length], [low, i === 1 ? 5.7 : 4.35], 0.22);

    if (i === 1) continue;

    for (let u = i ? 13 : 1.4; u < length - 1.4; u += 2.15)
      lightsIn(wall, glass, [u, u + 0.95], [2.55, 3.85], {
        ...window,
        v: 0.29,
        wide: 0.05,
      });
  }

  // The roof: a white edge, a slope up from it, and a flat grey top.
  const [rim, top] = [0.35, 0.75].map((by, k) =>
    k
      ? square([along[0] + by, along[1] - by], [across[0] + by, across[1] - by])
      : square([along[0] - by, along[1] + by], [across[0] - by, across[1] + by])
  );

  shell(b, rim, [eave - 0.05, eave + 0.2], EDGE);
  b.use(GREY);
  cover(b, rim, eave - 0.05, false);
  b.use(EDGE);

  rim.forEach((p, i) => {
    const j = (i + 1) % 4;
    slope(b, [
      [...p, eave + 0.2],
      [...rim[j], eave + 0.2],
      [...top[j], 7.95],
      [...top[i], 7.95],
    ]);
  });

  b.use(0x828282);
  cover(b, top, 7.95);
  b.use(0x747474);

  for (const u of [-6.2, -1.2, 4, 8.8])
    ax.deck(b, [u, u + 0.08], [across[0] + 1, across[1] - 1], 7.97);

  // The way across it between the stairs, with its white rail.
  b.use(EDGE);
  ax.deck(b, [-4.6, -4.1], [-37, -20.4], 7.98);
  ax.deck(b, [-4.6, 7.2], [-20.9, -20.4], 7.98);
  ax.deck(b, [6.7, 7.2], [-20.4, -10], 7.98);

  for (const [u, v, half, high] of [
    [4.6, -15.5, 0.45, 0.7],
    [-1.9, -23, 0.45, 0.6],
    [-3.3, -18.2, 0.5, 0.7],
    [-2.9, -28, 0.3, 0.4],
    [2.5, -35, 0.25, 0.5],
    [-3.4, -25.5, 0.25, 0.4],
  ]) {
    b.use(0xb0b0b0);
    ax.block(b, [u - half, u + half], [v - half, v + half], [7.9, 7.95 + high]);
  }

  // Small dark hatches along its edges.
  b.use(0x5a5a5a);

  for (const [u, v] of [
    [11, -36],
    [10.8, -28.4],
    [10.6, -21.5],
    [10.4, -14.7],
    [10.2, -8.3],
    [-9.2, -34],
    [-9.4, -27],
    [-9.6, -20.3],
    [-9.4, -13.6],
    [-9.6, -7.2],
  ])
    ax.deck(b, [u - 0.3, u + 0.3], [v - 0.5, v + 0.5], 7.98);
}

/** A shaft with one rounded end, towards the east. */
function shaft(
  b: ModelBuilder,
  [south, north]: Span,
  [from, to]: Span,
  top: number
) {
  const round = 0.7;

  const corners: Place[] = [
    [south, from],
    [south, to - round],
    [south + round * 0.3, to - round * 0.3],
    [south + round, to],
    [north - round, to],
    [north - round * 0.3, to - round * 0.3],
    [north, to - round],
    [north, from],
  ];

  shell(b, ring(corners), [-1, top], CONCRETE);
  b.use(0x949494);
  cover(b, ring(corners), top - 0.02);

  // Where one lift of concrete met the next.
  b.use(0x787878);

  for (const y of [3.4, 6.8, 10.2]) {
    const face = ax.side(b, [south + round, to], [north - round, to]);
    patch(face, [0, face.length], [y, y + 0.06], 0.012);

    for (const wall of [
      ax.side(b, [north, to - round], [north, from]),
      ax.side(b, [south, from], [south, to - round]),
    ])
      patch(wall, [0, wall.length], [y, y + 0.06], 0.012);
  }
}

/** The lift and stair at the entrance's corner. */
function shafts(b: ModelBuilder, glass: PaneBuilder) {
  shaft(b, [7.15, 9.9], [-10.4, -1.2], 12.1);
  shaft(b, [3.2, 6.6], [-11.4, -3], 11.05);

  // The stair's tall window, up the edge of its north side.
  const north = ax.side(b, [9.9, -1.9], [9.9, -5.7]);
  lightsIn(north, glass, [0.1, 1], [0.4, 11.2], {
    ...window,
    bars: [0.24, 0.32, 0.55, 0.63, 0.86],
    lit: 1,
    glow: 0x58,
  });

  // Between them it's glass too.
  const gap = ax.side(b, [6.6, -2.6], [7.15, -2.6]);
  panel(gap, [0, 0.55], [0, 10.8], 0x444444, 0, 0x101010);
}

/** The round stair on the west side, from the roof to the ground. */
function spiral(b: ModelBuilder) {
  const [u, v] = [-3.9, -39.2];
  const [top, foot] = [8, -1.4];
  const steps = 44;
  const each = 0.42;

  b.use(0x8c8c8c);
  b.cylinder(ax.at(u, v, foot), ax.at(u, v, top + 1), 0.09);

  for (let i = 0; i < steps; i++) {
    const y = top - ((top - foot) * i) / steps;

    const [near, far] = [i, i + 1].map((k): Place => [
      u + Math.cos(k * each) * 1.45,
      v + Math.sin(k * each) * 1.45,
    ]);

    b.use(i % 2 ? 0x8a8a8a : 0x7e7e7e);
    slope(b, [
      [...ax.place(u, v), y],
      [...ax.place(...near), y],
      [...ax.place(...far), y],
    ]);
    b.use(0xa8a8a8);

    // Its side goes round it as a pale ribbon: seen from out and from in.
    const [p, q] = [near, far].map(([s, t]) => ax.place(s, t));

    for (const wall of [new Elevation(b, p, q), new Elevation(b, q, p)])
      patch(wall, [0, wall.length], [y - 0.25, y + 0.95], 0);
  }

  b.use(0x8a8a8a);
  ax.block(b, [u - 0.6, u + 0.6], [v + 1.3, -37.5], [top - 0.12, top]);
}

/** The long low block: its black roof, and a wall with a terrace below it. */
function low(b: ModelBuilder, glass: PaneBuilder) {
  const along: Span = [-36.2, -11.6];
  const across: Span = [-11, 46.45];
  const eave = 3.9;
  const [west, east] = across;

  shell(b, square(along, across), [DEEP, eave], 0x767676);

  // Its white edge, and the roof up to a line along the middle.
  flatRoof(b, square(along, across), [eave - 0.25, eave], {
    kerb: EDGE,
    roof: BLACK,
    wide: 0.5,
  });

  const [ridge, high] = [-24, 5.45];

  const at = (u: number, v: number, y: number): Corner => [
    ...ax.place(u, v),
    y,
  ];

  b.use(BLACK);
  const [s, n, w, e] = [along[0] + 0.5, along[1] - 0.5, west + 0.5, east - 0.5];
  const foot = eave - 0.15;

  slope(b, [
    at(s, w, foot),
    at(s, e, foot),
    at(ridge, e, high),
    at(ridge, 3, high),
  ]);
  slope(b, [at(s, w, foot), at(ridge, 3, high), at(n, w, foot)]);
  slope(b, [
    at(ridge, 3, high),
    at(ridge, 24.4, high),
    at(n, 24.4, foot),
    at(n, w, foot),
  ]);
  b.use(0x4a4a4a);
  slope(b, [
    at(ridge, 24.4, high),
    at(ridge, e, high),
    at(n, e, foot),
    at(n, 24.4, foot),
  ]);

  // The end it slopes up to, on the east.
  const end = ax.side(b, [along[0], e], [along[1], e]);
  b.use(0x767676);
  end.face(
    [
      [0.5, foot, 0],
      [end.length - 0.5, foot, 0],
      [ridge - along[0], high, 0],
    ],
    [0, 0, 1]
  );

  const height = (u: number) =>
    foot +
    (high - foot) * (u < ridge ? (u - s) / (ridge - s) : (n - u) / (n - ridge));

  // Skylights, by their middles on the aerial photo and how wide they are.
  for (const [x, z, wide] of [
    [-0.5, 20.1, 1.7],
    [6.4, 18.6, 1.7],
    [13.4, 15.9, 1.8],
    [19.8, 14.6, 1.7],
    [25.1, 13.4, 1.8],
    [28.5, 15.7, 1.3],
    [31.6, 15, 1.2],
    [3.8, 21.9, 1.2],
    [7, 21.2, 2.3],
    [14.3, 20.3, 1.8],
    [20.2, 17.4, 1.3],
    [4.7, 26.4, 1.2],
    [8.5, 28.4, 1.8],
    [2.3, 29.8, 1.8],
    [14.9, 23.4, 1.7],
    [21.5, 23, 1.2],
    [22.1, 25.6, 1.8],
    [27.5, 24.5, 1.8],
    [27, 21.8, 1.3],
    [33.4, 23.2, 1.8],
    [33.7, 20.5, 1.2],
    [11.2, 20, 1.1],
  ]) {
    const u = -0.2079 * x - 0.9781 * z;
    const v = 0.9781 * x - 0.2079 * z;
    const [half, deep] = [wide / 2, wide > 1.4 ? 0.75 : 0.6];
    const y = height(u) + 0.32;

    b.use(0x9a9a9a);
    ax.block(b, [u - deep, u + deep], [v - half, v + half], [y - 0.8, y]);
    b.use(0x4c4c4c, 0x1c1c1c);

    for (const [l, r] of wide > 1.4
      ? [
          [-half + 0.1, -0.05],
          [0.05, half - 0.1],
        ]
      : [[-half + 0.1, half - 0.1]])
      ax.deck(b, [u - deep + 0.1, u + deep - 0.1], [v + l, v + r], y + 0.02);
  }

  // Vents, and the long white one near its west end.
  b.use(0xb0b0b0);

  for (const [u, v] of [
    [-13.8, 7.5],
    [-15, 13],
    [-14.6, 21],
    [-31.5, 1.5],
    [-30, 12.5],
    [-29.4, 22],
    [-22, 10],
    [-19.8, 29.6],
    [-14.5, 29.9],
    [-14.2, 39.2],
  ])
    ax.block(
      b,
      [u - 0.18, u + 0.18],
      [v - 0.18, v + 0.18],
      [3.8, height(u) + 0.3]
    );

  ax.block(b, [-18.5, -15.2], [-7.6, -7], [3.8, 4.95]);

  // The plant's house at the corner by the road: pale, with louvres below.
  const plant: [Span, Span] = [
    [-32.9, -24.2],
    [31.6, 45.4],
  ];

  shell(b, square(...plant), [3.8, 7.25], CONCRETE);
  flatRoof(b, square(...plant), [7.1, 7.25], {
    kerb: 0x9a9a9a,
    roof: 0x7c7c7c,
  });
  b.use(0x5a5a5a);
  ax.deck(b, [-32.6, -24.5], [40.6, 41.8], 7.12);

  for (const [p, q] of [
    [
      [plant[0][0], plant[1][0]],
      [plant[0][0], plant[1][1]],
    ],
    [
      [plant[0][0], plant[1][1]],
      [plant[0][1], plant[1][1]],
    ],
    [
      [plant[0][1], plant[1][1]],
      [plant[0][1], plant[1][0]],
    ],
  ] as const) {
    const wall = ax.side(b, p, q);
    panel(wall, [0.4, wall.length - 0.4], [4.3, 5.9], 0x4c4c4c, 0.02);
    b.use(0x606060);

    for (let y = 4.5; y < 5.8; y += 0.27)
      patch(wall, [0.4, wall.length - 0.4], [y, y + 0.1], 0.035);
  }

  // Towards Mein Street: a long blank wall, and one strip of windows.
  const road = ax.side(b, [along[0], west], [along[0], east]);
  jointed(road, [0, road.length], [1.7, 3.6], {
    paint: 0x6c6c6c,
    across: 3.05,
    up: 5,
  });
  b.use(EDGE);
  bar(road, [0, road.length], [eave - 0.25, eave], 0.12);
  panel(road, [0, road.length], [DEEP, -1.1], PLINTH, 0.02);

  for (const [l, r] of [
    [4.2, 10],
    [10.4, 16.2],
    [16.6, 21.2],
    [27, 33],
    [33.4, 39.4],
  ]) {
    lightsIn(road, glass, [l, r], [0.1, 1.3], {
      ...window,
      paint: 0x8c8c8c,
      across: 7,
      thin: 0.08,
      wide: 0.06,
    });

    for (const u of [l - 0.05, r - 0.75])
      panel(road, [u, u + 0.8], [0, 1.4], PALE, 0.13);
  }

  for (const [l, r] of [
    [1.8, 3.6],
    [22.2, 25.8],
    [50.6, 52.2],
  ]) {
    panel(road, [l, r], [-1.1, 1.1], PALE, 0.05);
    panel(
      road,
      [(l + r) / 2 - 0.02, (l + r) / 2 + 0.02],
      [-1.1, 1.1],
      GREY,
      0.06
    );
  }

  // The terrace along the foot of it, with a pale parapet.
  const terrace: [Span, Span] = [
    [-39.4, along[0]],
    [west, 26],
  ];

  shell(b, square(...terrace), [DEEP, -2.3], 0x626262);
  b.use(0x7a7a7a);
  ax.deck(b, ...terrace, -2.3);
  b.use(EDGE);
  ax.block(b, [-39.55, -39.3], [west, 26], [-2.7, -1.4]);
  ax.block(b, [-39.4, along[0]], [west - 0.05, west + 0.15], [-2.7, -1.4]);

  // The other three sides, in the gardens and the yard.
  const garden = ax.side(b, [along[1], east], [along[1], 4]);
  b.use(EDGE);
  bar(garden, [0, garden.length], [eave - 0.3, eave], 0.1);

  for (const [l, r] of [
    [17.8, 25.8],
    [29, 41.6],
  ])
    lightsIn(garden, glass, [l, r], [1.2, 3.3], {
      ...window,
      across: Math.round((r - l) / 1.15),
      bars: [0.7],
      thin: 0.08,
      lit: 0.7,
    });

  const yard = ax.side(b, [along[0], east], [along[1], east]);
  panel(yard, [0, yard.length], [-1, 3.6], 0x949494, 0.02);
  b.use(EDGE);
  bar(yard, [0, yard.length], [eave - 0.3, eave], 0.1);
  panel(yard, [11, 24.4], [2.7, 3.1], 0x505050, 0.04);

  for (const [l, r] of [
    [3, 5.4],
    [8, 10.2],
    [12.5, 15.5],
    [17.5, 20.5],
  ])
    lightsIn(yard, glass, [l, r], [0.9, 2.4], { ...window, across: 3 });

  const foot2 = ax.side(b, [-18.2, west], [along[0], west]);
  panel(foot2, [0, foot2.length], [DEEP, -1.1], PLINTH, 0.02);
  b.use(EDGE);
  bar(foot2, [0, foot2.length], [eave - 0.3, eave], 0.1);
  lightsIn(foot2, glass, [4, 9], [0.4, 1.9], { ...window, across: 5 });
}

/** The white-roofed rooms between the two, and those round the gardens. */
function rooms(b: ModelBuilder, glass: PaneBuilder) {
  // The way in, whose front to the car park is of brick with one wide window.
  const hall = ring([
    [-11.6, 4.04],
    [-7.4, -0.66],
    [2.9, 9.5],
    [6.8, 9.5],
    [6.9, 0.24],
    [2.6, -3.4],
    [2.6, -5.75],
    [-11.6, -5.75],
  ]);

  shell(b, hall, [-1, 4], PALE);
  flatRoof(b, hall, [3.8, 4.1], { kerb: EDGE, roof: LIGHT_ROOF, wide: 0.45 });

  const front = ax.side(b, [6.8, 9.5], [6.9, 0.24]);
  const corner = ax.side(b, [2.9, 9.5], [6.8, 9.5]);

  for (const wall of [front, corner]) {
    panel(wall, [0, wall.length], [-1, 4], BRICK, 0.03);
    jointed(wall, [0, wall.length], [0, 4], {
      paint: 0x5c5c5c,
      across: 30,
      up: 0.25,
      v: 0.036,
      wide: 0.02,
    });
    b.use(EDGE);
    bar(wall, [-0.05, wall.length + 0.05], [3.85, 4.12], 0.1);
  }

  lightsIn(front, glass, [4, 8.3], [0.9, 3.2], {
    ...window,
    across: 4,
    bars: [0.72],
    v: 0.1,
    lit: 1,
  });

  const garden = ax.side(b, [-7.4, -0.66], [2.9, 9.5]);
  lightsIn(garden, glass, [1.2, 7], [0.9, 3], {
    ...window,
    across: 5,
    bars: [0.7],
  });
  lightsIn(garden, glass, [8.4, 13], [0.9, 3], {
    ...window,
    across: 4,
    bars: [0.7],
  });

  const near = ax.side(b, [-11.6, 4.04], [-7.4, -0.66]);
  lightsIn(near, glass, [0.5, 5.7], [0.5, 2.9], {
    ...window,
    across: 5,
    bars: [0.4, 0.75],
  });

  // Doors, in the short wall by the shafts.
  const doors = ax.side(b, [6.9, 0.24], [2.6, -3.4]);
  lightsIn(doors, glass, [1.2, 4.4], [-0.1, 2.6], {
    ...window,
    across: 4,
    bars: [0.78],
    lit: 1,
    glow: 0x90,
  });

  // Its own skylight.
  b.use(0x9a9a9a);
  ax.block(b, [1, 3.2], [-3.4, -1.4], [3.8, 4.4]);
  b.use(0x4c4c4c, 0x1c1c1c);
  ax.deck(b, [1.15, 3.05], [-3.25, -2.45], 4.42);
  ax.deck(b, [1.15, 3.05], [-2.35, -1.55], 4.42);

  // The square room in the garden, under a low hipped roof, and the way to it.
  const walk = square([-11.6, -2.9], [17.7, 20.3]);
  shell(b, walk, [-1, 3.5], PALE);
  b.use(LIGHT_ROOF);
  cover(b, walk, 3.5);

  const [su, sv] = [-0.8, 18.7];
  const room = square([su - 2.3, su + 2.3], [sv - 2.3, sv + 2.3]);
  shell(b, room, [-1, 3.6], PALE);
  const cap = square([su - 0.5, su + 0.5], [sv - 0.5, sv + 0.5]);
  b.use(0xb0b0b0);

  room.forEach((p, i) => {
    const j = (i + 1) % 4;
    slope(b, [
      [...p, 3.6],
      [...room[j], 3.6],
      [...cap[j], 4.05],
      [...cap[i], 4.05],
    ]);
  });

  b.use(0x5a5a5a, 0x181818);
  ax.block(b, [su - 0.45, su + 0.45], [sv - 0.45, sv + 0.45], [4, 4.3]);

  for (const wall of [
    ax.side(b, [su - 2.3, sv + 2.3], [su + 2.3, sv + 2.3]),
    ax.side(b, [su + 2.3, sv - 2.3], [su - 2.3, sv - 2.3]),
  ])
    lightsIn(wall, glass, [0.8, 3.8], [0.9, 2.9], { ...window, across: 3 });

  // The two at the yard's corner: one has a wide roller door.
  const store = square([-3.2, 0.35], [29.1, 34.4]);
  const tall = square([-11.6, 0.35], [29.05, 34.4]);
  const lower = square([-11.6, -3.2], [34.4, 38.25]);

  shell(b, tall, [-1, 4.9], PALE);
  flatRoof(b, tall, [4.65, 4.9], { kerb: EDGE, roof: LIGHT_ROOF, wide: 0.4 });
  shell(b, lower, [-1, 4.3], PALE);
  flatRoof(b, lower, [4.05, 4.3], { kerb: EDGE, roof: 0x949494, wide: 0.4 });

  const door = new Elevation(b, store[2], store[3]);
  panel(door, [0.8, 4.6], [-1, 3.8], 0x505050, 0.03);
  panel(door, [0.95, 4.45], [-1, 2.9], 0x8a8a8a, 0.05);
  jointed(door, [0.95, 4.45], [0.2, 2.9], {
    paint: 0x787878,
    across: 9,
    up: 0.3,
    v: 0.06,
  });

  // The room at an angle in the lower garden, and the wide passage to it.
  const link = ring([
    [-13.3, -19.2],
    [-18, -13.9],
    [-18.2, -11],
    [-10.9, -11],
    [-10.9, -19.2],
  ]);

  shell(b, link, [-4, 3.7], PALE);
  b.use(LIGHT_ROOF);
  cover(b, link, 3.7);

  const lodge = ring([
    [-17.9, -24],
    [-23, -19.1],
    [-18, -13.85],
    [-13.25, -19.15],
  ]);

  shell(b, lodge, [-4, 3.8], PALE);
  flatRoof(b, lodge, [3.75, 4], { kerb: 0xbcbcbc, roof: 0xb0b0b0, wide: 0.3 });

  for (const [p, q] of [
    [lodge[0], lodge[1]],
    [lodge[1], lodge[2]],
  ]) {
    const wall = new Elevation(b, p, q);
    lightsIn(wall, glass, [0.8, wall.length - 0.8], [0.6, 2.9], {
      ...window,
      across: 5,
      bars: [0.72],
    });
    b.use(EDGE);
    bar(wall, [-0.1, wall.length + 0.1], [3.7, 4], 0.12);
  }
}

/** A garden wall: pale, with a top that can be seen from above. */
function wallAlong(
  b: ModelBuilder,
  line: readonly Place[],
  [foot, top]: Span,
  hex: number,
  half = 0.14
) {
  b.use(hex);

  for (let i = 1; i < line.length; i++) {
    const wall = new Elevation(b, line[i - 1], line[i]);
    wall.block(
      [-half * 0.6, wall.length + half * 0.6],
      [foot, top],
      half,
      -half,
      "all"
    );
    b.use(hex);
    const back = new Elevation(b, line[i], line[i - 1]);
    patch(back, [-half * 0.6, back.length + half * 0.6], [foot, top], half);
  }
}

/** The walls round the gardens and the yard, by their places on plan. */
function gardens(b: ModelBuilder) {
  wallAlong(
    b,
    [
      [-29.5, 18.6],
      [-27.6, 22],
      [-24.8, 24.6],
      [-21.8, 26.6],
    ],
    [-3.6, 0.9],
    PALE
  );
  wallAlong(
    b,
    [
      [-13.9, 26.9],
      [-16, 30.4],
      [-13, 32.2],
      [-9.2, 33.2],
      [-6.6, 25.2],
    ],
    [-8, 1.6],
    PALE
  );

  // Steps down between the two.
  b.use(0x808080);

  for (let i = 0; i < 6; i++) {
    const t = i / 6;
    ax.block(
      b,
      [-26.6 - t * 1.8, -26.3 - t * 1.8],
      [-26 + t, -21.4 + t],
      [-5, -0.4 - i * 0.35]
    );
  }

  wallAlong(
    b,
    [
      [16.4, -3.4],
      [10.4, -3],
      [8.8, -4.8],
    ],
    [-1, 1.9],
    0x8c8c8c
  );
  wallAlong(
    b,
    [
      [29.2, -2.6],
      [21, -0.8],
    ],
    [-1, 1.9],
    0x8c8c8c
  );
  wallAlong(
    b,
    [
      [47.6, 1.6],
      [46, -2.3],
      [41.2, -5.6],
      [38.1, -4.9],
    ],
    [-1, 3.4],
    0x989898
  );
}

/** The tube from the medical school, from where its own model leaves off. */
function tube(b: ModelBuilder) {
  // The tube's floor and top there, from this building's ground.
  const [foot, top] = [0.715, 3.215];

  const [a, c]: [Place, Place] = [
    [-22.7, -12.6],
    [-23.35, -10.35],
  ];

  const [p, q]: [Place, Place] = [
    [-17.2, -11.12],
    [-18.6, -9.07],
  ];

  for (const [from, to] of [
    [c, q],
    [p, a],
  ]) {
    const wall = new Elevation(b, from, to);
    panel(wall, [0, wall.length], [foot, top], 0xa6a6a6);
    b.use(0x7e7e7e);

    for (const u of [1.8, 3.7])
      patch(wall, [u - 0.04, u + 0.04], [foot, top], 0.03);
  }

  b.use(0xb0b0b0);
  cover(b, [a, p, q, c], top);
  b.use(0x464646);
  cover(b, [a, p, q, c], foot, false);

  // The landing it comes to, against the building.
  const landing: readonly Place[] = [
    [-18.3, -9.1],
    [-12.8, -10.25],
    [-13.2, -12],
    [-18.6, -10.85],
  ];

  shell(b, landing, [-4, 3.4], 0x7c7c7c);
  b.use(0x505050);
  cover(b, landing, 3.4);
}

export const matairangiUnit: Civic = {
  id: "matairangi-unit",
  name: "Te Whare o Matairangi",
  osm: 561924355,
  site: [1749148.1, 5425290.7, 34.5],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    west(b, glass);
    shafts(b, glass);
    spiral(b);
    low(b, glass);
    rooms(b, glass);
    gardens(b);
    tube(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
