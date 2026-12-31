import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  BOARDS,
  boarded,
  CONCRETE,
  downlights,
  further,
  GUTTER,
  grounds,
  gutter,
  handrail,
  ledge,
  ribbon,
  SHADE,
  STEEL,
  sunshade,
  TRIM,
} from "./bowenHospitalParts";
import type { Elevation, Span } from "./elevation";
import {
  type Corner,
  cover,
  jointed,
  lightsIn,
  over,
  panel,
  slope,
} from "./hospitalGrounds";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Bowen Centre, at the gorge end of Bowen Hospital: five floors of 2010
// with brown walls between white posts, wide balconies that step out over the
// bush, cars under the roadward half and a pale blue tower on the hospital's
// side with its name on it. The two-level car park and its ramp go with it.
//
// The roof and the outlines are the council's (2022). The walls were measured
// off the council's own photos from the air (2022). The balconies, the floors
// behind them, the car park and its ramp are from a photo taken across the
// gorge for Bowen Hospital's own site (about 2012), lined up on the roof. The
// photo from above (2025) shows the same roof and balconies.
//
// Guessed: the lowest floor on the car park's side and the posts under the
// ramp, which trees cover; the steps down from the footpath; the glass at the
// back of the cars; and what's behind the windows.

const site: Civic["site"] = [1748029.8, 5431016.5, 87.8];
const hospital = grounds(site);

const PANEL = 0x8e8e8e;
const JOINT = 0x808080;
const POST = 0xb4b4b4;
const PALE = 0xacacac;
const DECK = 0x848484;

/** The corners, on the hospital's grid: the way round is anticlockwise. */
const A: Place = [-36.39, -58.89];
const B: Place = [-29.52, -40.09];
const C: Place = [-6.45, -48.21];
const E: Place = [14.28, -55.51];
const F: Place = [20.5, -68.32];
const G: Place = [2.12, -77];
const H: Place = [-0.37, -71.59];

/** The enclosed half's wall, where the cars stop. */
const [INNER_N, INNER_S]: Place[] = [
  [-18.76, -65.11],
  [-12.26, -46.16],
];

const TOWER: Place[] = [
  [-2.55, -49.05],
  [-1.82, -46.84],
  [10.59, -48.11],
  [10, -53.65],
];

const EAVES: Place[] = [
  [-37.8, -59.56],
  [-30.1, -38.85],
  [-3.4, -48.5],
  [-2.55, -49.05],
  [10, -53.65],
  [10.96, -53.17],
  [15.08, -54.62],
  [21.98, -68.84],
  [1.59, -78.47],
  [-1.18, -72.48],
];

const CEILING = 10.16;
const GARAGE: Span = [4.3, 6.95];
const FOOT = -14.5;

/** Each storey's floor, how far out its glass is, and its balcony's edge. */
const STOREYS = [
  { floor: 7.4, glass: -5.2, edge: 0 },
  { floor: 3.85, glass: -2.3, edge: 2.8 },
  { floor: 0.3, glass: 0.05, edge: 5.3 },
  { floor: -3.25, glass: 2.8, edge: 5.3 },
  { floor: -6.8, glass: 2.8, edge: 5.3 },
] as const;

/** From one floor to the next. */
const RISE = 3.55;

const windowsOf = (floor: number): Span => [floor + 1.15, floor + 2.5];
const shadeOf = (floor: number): Span => [floor + 2.1, floor + 3.3];

/** A white post up a wall. */
function post(wall: Elevation, [l, r]: Span, y: Span, v = 0.3) {
  wall.b.use(POST);
  wall.block([l, r], y, v, -0.1, "upright");
}

/** A window band in white, in brown boards. */
function storey(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  floor: number,
  seed: number
) {
  const top = floor > 7 ? CEILING : floor + RISE - 0.3;
  boarded(wall, [l, r], [floor - 0.3, top], { v: 0 });
  ribbon(wall, glass, [l + 0.1, r - 0.1], windowsOf(floor), { seed });
}

/** The balconies over the gorge, and the glass behind each. */
function balconies(b: ModelBuilder, glass: PaneBuilder) {
  const front = hospital.side(b, F, G);
  const wide = front.length;

  for (const [i, { floor, glass: v, edge }] of STOREYS.entries()) {
    const wall = further(front, v);
    const top = i ? floor + RISE - 0.5 : CEILING;

    b.use(BOARDS);
    patch(wall, [0, wide], [floor, top], -0.06);
    b.use(POST);

    for (const u of [
      [0, 0.6],
      [wide - 0.6, wide],
    ] as const)
      wall.block(u, [floor, top], 0.12, -0.5, "upright");

    // Sliding doors at each end, and wide windows between them.
    const bays: Span[] = [
      [0.75, 3.25],
      [3.35, 5.75],
      [6.55, 10.6],
      [10.75, 14.8],
      [14.95, 17.2],
      [17.3, wide - 0.75],
    ];

    for (const [k, u] of bays.entries())
      lightsIn(wall, glass, u, [floor + 0.1, floor + 2.75], {
        paint: STEEL,
        across: k === 2 || k === 3 ? 3 : 2,
        bars: k % 5 ? [0.36, 0.76] : [0.76],
        wide: 0.09,
        thin: 0.07,
        v: 0.06,
        lit: 0.42,
        glow: 0x80,
        behind: i === 2 && k > 1 && k < 5 ? 0x8c : 0x36,
        seed: i * 11 + k * 3,
      });

    // The slab runs back over the storey below, which stands further out.
    b.use(TRIM);
    front.block([0, wide], [floor - 0.5, floor + 0.04], edge, v - 0.1);
    b.use(DECK);
    front.block([0.12, wide - 0.12], [floor, floor + 0.055], edge - 0.12, v);

    ledge(
      front,
      [0.25, wide - 0.25],
      [floor - 0.85, floor - 0.5],
      [edge - 0.9, edge - 0.55],
      BOARDS
    );

    b.use(STEEL);
    const at = (u: number, out: number) => front.at([u, floor + 0.04, out]);
    const near = edge - 0.08;

    handrail(
      b,
      [
        at(0.1, v + 0.15),
        at(0.1, near),
        at(wide - 0.1, near),
        at(wide - 0.1, v + 0.15),
      ],
      { tall: 1.1 }
    );
  }

  b.use(POST);

  for (const u of [0.15, 6.4, 14.7, wide - 0.15])
    front.block([u - 0.07, u + 0.07], [7.44, CEILING], -0.1, -0.24, "upright");

  const base = further(front, 2.8);
  panel(base, [0, wide], [FOOT, -7.3], CONCRETE, -0.05);
}

/** The two ends of the balconied half, which step out with its floors. */
function ends(b: ModelBuilder, glass: PaneBuilder) {
  const east = hospital.side(b, E, F);
  const front = hospital.side(b, F, G);
  const [x, z] = front.place(front.length, 3);
  const [ox, oz] = hospital.place([0, 0]);
  const west = hospital.side(b, [x - ox, z - oz], H);

  // From the bend to where each storey's glass is.
  for (const [i, { floor, glass: v }] of STOREYS.entries()) {
    const end = east.length + v;
    storey(east, glass, [0.5, end - 0.55], floor, i + 20);
    panel(east, [end - 0.55, end], [floor - 0.3, floor + RISE - 0.5], POST);

    if (i) sunshade(east, [0.1, end - 0.9], shadeOf(floor), [0.15, 0.8]);

    const from = 3 - v;

    if (i) {
      storey(west, glass, [from + 0.5, west.length], floor, i + 30);
      panel(west, [from, from + 0.5], [floor - 0.3, floor + RISE - 0.5], POST);
    }

    if (i > 1)
      sunshade(
        west,
        [from + (i === 2 ? 2.7 : 0.6), west.length - 0.1],
        shadeOf(floor),
        [0.15, 0.8]
      );
  }

  for (const wall of [east, west])
    panel(
      wall,
      [wall === west ? 0.2 : 0, wall === west ? wall.length : 17],
      [FOOT, -7.1],
      CONCRETE,
      -0.02
    );

  post(east, [0, 0.5], [FOOT, CEILING]);
  post(east, [7.9, 8.5], [3.9, CEILING]);
  post(east, [11.4, 12], [0, 7]);
  post(west, [west.length - 0.5, west.length], [FOOT, CEILING]);

  // The short wall between the bend and the tower.
  const [short, back] = hospital.round(b, [[10.2, -53.75], [13.32, -54.88], E]);

  for (const [i, { floor }] of STOREYS.entries()) {
    storey(short, glass, [0, short.length], floor, i + 40);

    if (i) sunshade(short, [0.3, short.length], shadeOf(floor), [0.15, 0.7]);
  }

  panel(short, [0, short.length], [FOOT, -7.1], CONCRETE);
  panel(back, [0, back.length], [FOOT, CEILING], POST);
}

/** The long side over the car park. */
function parkSide(b: ModelBuilder, glass: PaneBuilder) {
  const wall = hospital.side(b, H, A);
  const long = wall.length;
  const [top, garage, lower, fourth, last] = STOREYS.map((s) => s.floor);

  boarded(wall, [0.4, long - 0.3], [6.95, CEILING], { v: 0 });

  const bays: Span[] = [
    [0.5, 4.6],
    [5.2, 11.2],
    [11.8, 19.4],
    [19.9, 23.9],
    [24.5, 33],
    [33.7, 37.8],
  ];

  for (const [i, u] of bays.entries())
    ribbon(wall, glass, u, windowsOf(top), { seed: i + 3 });

  // The end bay has rooms all the way down.
  for (const [i, floor] of [garage, lower, fourth, last].entries()) {
    storey(wall, glass, [0.4, 4.7], floor, i + 60);

    if (i)
      sunshade(wall, [0.5, i === 1 ? 4.7 : 4.6], shadeOf(floor), [0.15, 0.8]);
  }

  // Two floors of cars, behind white walls.
  for (const [low, high, foot] of [
    [garage + 1, 6.95, garage - 0.75],
    [lower + 1.7, garage - 0.7, lower - 0.65],
  ]) {
    panel(wall, [4.7, 19.5], [low, high], SHADE, -0.35);
    b.use(POST);
    wall.block([4.7, 19.5], [foot, low], 0, -0.35, "hung");
    patch(wall, [4.7, 19.5], [high, high + 0.05], 0);
  }

  panel(wall, [5.2, 8.6], [garage - 0.1, garage + 0.8], BOARDS, 0.02);
  sunshade(wall, [0.6, 19.4], [5.75, 7], [0.2, 0.85], { slats: 7 });

  storey(wall, glass, [4.7, 11.4], fourth, 71);
  boarded(wall, [11.4, 16.2], [fourth - 0.3, lower - 0.65], { v: 0 });

  ribbon(wall, glass, [11.9, 16], windowsOf(fourth), {
    seed: 73,
    drawn: 1,
    light: 1,
  });

  panel(wall, [16.2, 19.5], [FOOT, lower - 0.65], POST);
  panel(wall, [4.7, 16.2], [FOOT, last + 0.4], CONCRETE);
  storey(wall, glass, [4.7, 8.2], last, 74);
  panel(wall, [8.2, 16.2], [last + 0.4, fourth - 0.3], PALE);
  lightsIn(wall, glass, [12, 14.4], [-4.9, -3.9], { paint: TRIM, across: 3 });
  panel(wall, [0.4, 4.7], [FOOT, -7.1], CONCRETE);

  post(wall, [-0.05, 0.45], [FOOT, CEILING]);

  for (const l of [4.6, 11.2, 19.4]) post(wall, [l, l + 0.6], [-9, CEILING]);

  for (const u of [
    [23.9, 24.5],
    [33, 33.7],
    [long - 0.4, long + 0.3],
  ] as const)
    post(wall, u, [4, CEILING]);
}

/** The top floor's windows over the cars, on the road's side and the end. */
function roadSide(b: ModelBuilder, glass: PaneBuilder) {
  const south = hospital.side(b, B, [-2.55, -49.58]);
  const west = hospital.side(b, A, B);

  for (const [wall, posts] of [
    [
      south,
      [
        [-0.3, 0.4],
        [4.4, 5],
        [13.6, 14.2],
        [18.1, 18.7],
        [24.2, 24.8],
      ],
    ],
    [
      west,
      [
        [-0.3, 0.4],
        [5.7, 6.3],
        [13.8, 14.4],
        [19.6, 20.3],
      ],
    ],
  ] as const) {
    boarded(wall, [0, wall.length], [GARAGE[1], CEILING], { v: 0 });

    for (const [i, [, l]] of posts.entries()) {
      const next = posts.at(i + 1);

      if (next)
        ribbon(wall, glass, [l + 0.05, next[0] - 0.05], windowsOf(7.4), {
          seed: i * 3 + wall.length,
        });
    }

    for (const u of posts) post(wall, u, [3.2, CEILING]);
  }

  // The way in from the hospital, past the cars.
  b.use(SHADE);
  patch(south, [18.3, 24.4], [3.4, GARAGE[1]], -0.12);

  for (const [i, l] of [18.8, 21.55].entries())
    lightsIn(south, glass, [l, l + 2.6], [4.35, 6.7], {
      paint: STEEL,
      across: 3,
      bars: [0.8],
      v: 0,
      lit: 0.8,
      seed: i + 5,
    });

  b.use(CONCRETE);
  south.block([0, 24.4], [3.2, 4.32], 0.05, -0.3);
  west.block([0.2, 19.8], [2.6, 5.35], 0.05, -0.2);
}

/** Where the cars go in under the top floor, open on three sides. */
function garage(b: ModelBuilder) {
  const [a, c, n, s] = [A, B, INNER_N, INNER_S].map(hospital.place);

  b.use(0x747474);
  cover(b, [a, c, s, n], GARAGE[0]);
  b.use(0x7a7a7a);
  cover(b, [a, c, s, n], GARAGE[1], false);

  const wall = hospital.side(b, INNER_N, INNER_S);
  panel(wall, [0, wall.length], GARAGE, PALE);
  panel(wall, [7.2, 9.2], [4.3, 6.4], SHADE, 0.02);
  panel(wall, [12.5, 17], [4.3, 6.6], SHADE, 0.02);

  downlights(
    b,
    [3.5, 9, 14.5].flatMap((v) => [4, 10, 16].map((u) => wall.place(u, v))),
    GARAGE[1] - 0.02
  );

  b.use(POST);

  for (const v of [5.2, 14.4])
    for (const u of [7, 13.4])
      wall.block([u, u + 0.4], GARAGE, v + 0.2, v - 0.2, "upright");
}

/** Steps and a landing from the footpath, with white rails. */
function footbridge(b: ModelBuilder) {
  const wall = hospital.side(b, A, B);
  const top = 6.55;
  const landing = 5.75;

  b.use(DECK);
  b.slab(
    [
      wall.at([4.6, top, 4.4]),
      wall.at([5.8, top, 5.6]),
      wall.at([11.2, landing, 1.5]),
      wall.at([10.2, landing, 0.2]),
    ],
    [0, -0.25, 0]
  );
  wall.block([10.2, 14.8], [landing - 0.25, landing], 1.5, 0.05);

  b.use(TRIM);
  handrail(b, [wall.at([4.6, top, 4.4]), wall.at([10.2, landing, 0.3])]);
  handrail(b, [
    wall.at([5.8, top, 5.6]),
    wall.at([11.2, landing, 1.45]),
    wall.at([14.7, landing, 1.45]),
  ]);

  b.use(CONCRETE);

  for (const u of [11.4, 14.3])
    wall.block([u, u + 0.25], [3, landing - 0.25], 1.3, 1.05, "upright");
}

/** The tower, in pale panels, with the building's name. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const top = 14.42;

  const [end, front, side, back] = [...TOWER, TOWER[0]]
    .slice(1)
    .map((to, i) => hospital.side(b, TOWER[i], to));

  for (const [wall, l, low] of [
    [end, 0, 7.2],
    [front, 0, 7.2],
    [front, 7.56, FOOT + 6],
    [side, 0, FOOT + 5],
    [back, 0, 10.3],
  ] as const) {
    const r = wall === front && !l ? 7.56 : wall.length;
    const u: Span = [l ? l : -0.05, r + (r < wall.length ? 0 : 0.05)];

    panel(wall, u, [low, top], PANEL, 0.05);
    jointed(wall, u, [low, top], {
      paint: JOINT,
      across: 1.25,
      up: 1.2,
      v: 0.058,
    });
    b.use(TRIM);
    bar(wall, u, [top - 0.05, top + 0.08], 0.09, -0.3);
  }

  // Its name, in white on two dark plates.
  for (const [text, y] of [
    ["BOWEN", 13.38],
    ["CENTRE", 12.42],
  ] as const) {
    panel(front, [0.15, 2.65], [y - 0.13, y + 0.63], 0x5c5c5c, 0.075);
    b.use(0xc8c8c8, 0x60);
    front.letters(text, [1.4, y, 0.09], 0.5, { flat: true });
  }

  b.use(0x747474);
  end.disc(1.16, 13.05, 1.02, 0.16, { sides: 20, back: 0.05 });
  b.use(0x9c9c9c);
  end.disc(1.16, 13.05, 0.7, 0.17, { sides: 18 });

  lightsIn(front, glass, [3.75, 4.85], [11.15, 12.75], {
    paint: PANEL,
    v: 0.12,
    seed: 4,
  });
  ledge(front, [3.6, 5.05], [12.8, 13.2], [0.05, 0.75], 0x7c7c7c);
  ledge(front, [3.6, 5.05], [10.85, 11.1], [0.05, 0.4], 0x7c7c7c);

  // The stair's window, a stage to each landing.
  for (const [i, y] of (
    [
      [6, 8.2],
      [2.4, 5],
      [-1.5, 1.4],
    ] as const
  ).entries())
    lightsIn(side, glass, [0.7, 3.2], y, {
      paint: PANEL,
      across: 3,
      bars: [0.25],
      wide: 0.14,
      v: 0.1,
      lit: 0.9,
      glow: 0x50,
      seed: i,
    });

  panel(back, [8.75, 9.75], [10.6, 13.1], 0x505050, 0.075);
  ledge(back, [8.6, 9.9], [13.15, 13.35], [0.05, 0.6], TRIM);
}

/** The glazed way across to the wards. */
function link(b: ModelBuilder, glass: PaneBuilder) {
  const west = hospital.side(b, C, [-5.16, -42.61]);
  const east = hospital.side(b, [6.56, -44.12], [5.74, -47.61]);

  panel(west, [0, west.length], [3, 7.1], BOARDS, 0.04);

  for (const [l, r] of [
    [0.3, 2.1],
    [2.3, 4.1],
  ])
    lightsIn(west, glass, [l, r], [4.2, 6.6], {
      paint: STEEL,
      across: 2,
      bars: [0.8],
      v: 0.12,
      lit: 0.8,
      seed: l,
    });

  ledge(west, [0, west.length], [6.8, 7.2], [0.04, 0.16], TRIM);
  ledge(west, [4.3, 5.6], [3, 4.6], [0.04, 0.7], PALE);

  panel(east, [0, east.length], [-1.6, 7.1], PANEL, 0.04);

  for (const y of [
    [1.2, 3.6],
    [4.9, 6.7],
  ] as const)
    lightsIn(east, glass, [0.25, 3.1], y, {
      paint: PANEL,
      across: 2,
      bars: [0.75],
      v: 0.12,
      lit: 0.7,
      seed: y[0],
    });

  ledge(east, [0, east.length], [6.8, 7.2], [0.04, 0.14], TRIM);
}

/** The open well in the roof, with its machines under a row of beams. */
function plant(b: ModelBuilder) {
  const at = ([x, z]: Place, y: number): Corner => [
    ...hospital.place([x, z]),
    y,
  ];

  const ridge: [Place, Place] = [
    [-23.5, -52.8],
    [6.95, -63.55],
  ];

  const [left, right] = [ridge[0], ridge[1]];
  const long = Math.hypot(right[0] - left[0], right[1] - left[1]);
  const way: Place = [(right[0] - left[0]) / long, (right[1] - left[1]) / long];

  /** `t` along the ridge from its road end, and `s` down its south side. */
  const spot = (t: number, s: number): Place => [
    left[0] + way[0] * t - way[1] * s,
    left[1] + way[1] * t + way[0] * s,
  ];

  const planes = {
    north: [at(left, 15.55), at(right, 15.5), at([-37.8, -59.56], 10.52)],
    south: [at(left, 15.55), at(right, 15.5), at([-30.1, -38.85], 10.52)],
  };

  const on = (t: number, s: number, lift = 0): Corner => {
    const place = spot(t, s);
    const [x, z] = hospital.place(place);
    const plane = s < 0 ? planes.north : planes.south;

    return [x, z, over(plane, [x, z]) + lift];
  };

  const sheet = ([t0, t1]: Span, [s0, s1]: Span, lift: number, hex: number) => {
    b.use(hex);
    slope(b, [
      on(t0, s0, lift),
      on(t1, s0, lift),
      on(t1, s1, lift),
      on(t0, s1, lift),
    ]);
  };

  const WELL: Span = [12.5, 27.6];

  for (const s of [
    [-4.3, -0.001],
    [0, 3.7],
  ] as const) {
    sheet(WELL, s, 0.06, SHADE);

    for (const [t, wide, down, deep] of [
      [13.4, 3.2, 0.4, 1.1],
      [17.6, 2.4, 0.9, 1.5],
      [21, 4.6, 0.3, 0.9],
      [21.4, 2.6, 1.7, 1.1],
    ])
      sheet(
        [t, t + wide],
        s[0] < 0 ? [s[0] + down, s[0] + down + deep] : [down, down + deep],
        0.09,
        0x969696
      );
  }

  // The beams go across it, level with the tiles.
  b.use(GUTTER);

  for (const s of [-4.3, -3.4, -2.5, -1.6, -0.7, 0.3, 1.2, 2.1, 3, 3.7]) {
    const [p, q] = [on(WELL[0], s), on(WELL[1], s)];

    b.slab(
      [
        [p[0], p[2] + 0.06, p[1]],
        [q[0], q[2] + 0.06, q[1]],
        [q[0], q[2] + 0.28, q[1]],
        [p[0], p[2] + 0.28, p[1]],
      ],
      [way[1] * 0.12, 0, -way[0] * 0.12]
    );
  }

  for (const t of [WELL[0], 17.4, 22.4, WELL[1]])
    for (const s of [
      [-4.3, -0.001],
      [0, 3.7],
    ] as const)
      sheet([t - 0.09, t + 0.09], s, 0.3, GUTTER);
}

/** The car park's two decks, and the ramp that winds between them. */
function carPark(b: ModelBuilder) {
  const [near, far] = hospital.round(b, [
    [-18.75, -65.63],
    [-20.61, -70.85],
    [-12.55, -80.4],
  ]);

  for (const wall of [near, far]) {
    const long = wall.length;
    panel(wall, [0, long], [3.2, 5.38], POST, 0.06);
    panel(wall, [0, long], [0.1, 3.2], POST, 0.05);
    panel(wall, [0, long], [-9.5, 0.1], CONCRETE, 0.05);
    b.use(0x7c7c7c);
    bar(wall, [0, long], [3.12, 3.22], 0.08, 0.05);
  }

  for (const [wall, l, r] of [
    [near, 0.3, 2.6],
    [near, 2.95, 5.4],
    [far, 0.6, 6.4],
  ] as const) {
    panel(wall, [l, r], [1.05, 2.85], SHADE, 0.065);
    ledge(wall, [l, r], [1.25, 1.35], [0.065, 0.12], STEEL);
  }

  // The ramp's outer edge, from the lower deck up to the road.
  const edge = RAMP.map(([p, y]) => ({ p: hospital.place(p), y }));
  const inner = INNER_EDGE.map(([p, y]) => ({ p: hospital.place(p), y }));

  for (const [i, { p, y }] of edge.slice(0, -1).entries()) {
    const { p: q, y: end } = edge[i + 1];
    const deep = (h: number): Span => [h - 0.6, h + 0.12];

    b.use(PALE);
    b.quad(
      [inner[i].p[0], y, inner[i].p[1]],
      [p[0], deep(y)[0], p[1]],
      [q[0], deep(end)[0], q[1]],
      [q[0], deep(end)[1], q[1]],
      [p[0], deep(y)[1], p[1]]
    );

    b.use(0x707070);
    slope(
      b,
      [
        [...p, deep(y)[0]],
        [...q, deep(end)[0]],
        [...inner[i + 1].p, deep(end)[0]],
        [...inner[i].p, deep(y)[0]],
      ],
      { up: false }
    );
  }

  b.use(STEEL);
  handrail(
    b,
    edge.map(({ p, y }) => [p[0], y + 0.1, p[1]]),
    { every: 0.75, thick: 0.04 }
  );

  // The curved wall behind it, with the way in to the lower deck.
  b.use(CONCRETE);

  for (const [i, [from, y]] of INNER_EDGE.slice(0, -1).entries()) {
    const [to, end] = INNER_EDGE[i + 1];
    const wall = hospital.side(b, from, to);
    const kerb = i ? 1.04 : 0;

    wall.face(
      [
        [0, -9.5, 0.04],
        [wall.length, -9.5, 0.04],
        [wall.length, end + kerb, 0.04],
        [0, y + kerb, 0.04],
      ],
      [0, 0, 1]
    );
  }

  const [way] = hospital.round(b, [INNER_EDGE[0][0], INNER_EDGE[1][0]]);
  panel(way, [0, way.length], [0.9, 4.35], POST);
  panel(way, [0.5, way.length - 0.5], [0.95, 3.1], SHADE, 0.03);

  b.use(CONCRETE);

  for (const [x, z, y, foot] of [
    [-10.6, -84.2, 0.6, -8],
    [-10.4, -88.2, 1.2, -8.5],
    [-11.6, -92.2, 2, -7],
    [-15.6, -95.6, 2.7, -5],
  ]) {
    const [px, pz] = hospital.place([x, z]);
    b.box([px - 0.25, foot, pz - 0.25], [px + 0.25, y, pz + 0.25]);
  }

  // Where it meets the road it's solid again.
  const last = hospital.side(b, [-21.56, -97.15], [-24.91, -95.13]);
  panel(last, [0, last.length], [-3, 4.6], CONCRETE, 0.04);
  ledge(last, [-0.02, last.length], [4.3, 5.7], [0, 0.1], PALE);
  const stop = hospital.side(b, [-19.3, -93.3], [-21.6, -97.17]);
  panel(stop, [0, stop.length], [-9, 3.9], CONCRETE);

  // The white walls round the top deck, on both faces.
  b.use(PALE);

  for (const line of PARAPETS)
    for (const wall of hospital.round(b, line))
      wall.block([-0.03, wall.length + 0.03], [4.3, 5.38], 0.03, -0.36);

  for (const wall of hospital.round(b, [
    [-12.55, -80.4],
    [-16.78, -84.02],
    [-13.42, -87.91],
    [-19.18, -93.01],
  ]))
    panel(wall, [0, wall.length + 0.1], [0.9, 5.37], PALE, 0.16);

  for (const wall of hospital.round(b, [
    [-24.91, -95.13],
    [-41.83, -74.87],
    [-35.6, -56.54],
  ]))
    panel(wall, [0, wall.length], [-4, 5.37], POST, 0.06);

  // Lamps on posts round the top.
  for (const p of [
    [-20.2, -70.9],
    [-16.4, -75.4],
    [-12.95, -80.5],
    [-17, -84.1],
    [-14, -88],
    [-19.1, -92.8],
  ] as const) {
    const [x, z] = hospital.place(p);
    b.use(STEEL);
    b.box([x - 0.05, 5.3, z - 0.05], [x + 0.05, 9.1, z + 0.05]);
    b.box([x - 0.75, 9.05, z - 0.12], [x + 0.1, 9.17, z + 0.12]);
    downlights(b, [[x - 0.5, z]], 9.03, 0.1);
  }
}

/** The inner side of the walls round the top deck, each side of the ramp. */
const PARAPETS: readonly (readonly Place[])[] = [
  [
    [-35.41, -59.6],
    [-41.49, -74.8],
    [-24.7, -94.93],
  ],
  [
    [-22.8, -88.41],
    [-19.09, -92.65],
    [-13.83, -87.88],
    [-17.2, -83.99],
    [-12.97, -80.37],
    [-20.94, -70.91],
    [-18.95, -65.35],
  ],
];

const RAMP: readonly (readonly [Place, number])[] = [
  [[-12.55, -80.4], 0.93],
  [[-9.98, -83.27], 1.24],
  [[-8.73, -86.24], 1.7],
  [[-8.73, -89.85], 2.22],
  [[-10.03, -93.15], 2.78],
  [[-12.8, -96.06], 3.05],
  [[-16.57, -97.41], 3.56],
  [[-21.56, -97.15], 3.95],
];

const INNER_EDGE: readonly (readonly [Place, number])[] = [
  [[-12.95, -80.7], 0.9],
  [[-16.8, -84], 1],
  [[-13.2, -87.2], 1.7],
  [[-13.2, -89.2], 2.2],
  [[-13.9, -91.2], 2.8],
  [[-15.5, -92.7], 3.1],
  [[-16.9, -93.1], 3.6],
  [[-19.3, -93.4], 3.9],
];

export const bowenNorth: Civic = {
  id: "bowen-north",
  name: "Bowen Centre",
  osm: 768962583,
  site,
  joined: true,
  gone: [
    {
      outline: [
        A,
        B,
        C,
        [-4.33, -48.96],
        [-2.55, -49.35],
        [10, -53.95],
        [13.32, -54.9],
        E,
        [23.08, -73.63],
        [4.7, -82.31],
        G,
        H,
      ].map(([x, z]) => hospital.place([x, z])),
      high: 10.05,
    },
    ...RAMP.slice(1).map(([to], i) => hospital.wall(RAMP[i][0], to, 5)),
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    balconies(b, glass);
    ends(b, glass);
    parkSide(b, glass);
    roadSide(b, glass);
    garage(b);
    footbridge(b);
    tower(b, glass);
    link(b, glass);
    plant(b);
    carPark(b);

    b.use(0x848484);
    cover(b, EAVES.map(hospital.place), CEILING + 0.02, false);

    for (const [i, p] of EAVES.entries())
      if (i !== 2 && i !== 3 && i !== 4)
        gutter(hospital.side(b, p, EAVES[(i + 1) % EAVES.length]), 10.55);

    return { solid: b.build(), glass: glass.build() };
  },
};
