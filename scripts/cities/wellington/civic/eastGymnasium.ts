import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  CONCRETE,
  CREAM,
  DARK,
  FRAME,
  front,
  lamp,
  type Light,
  ribs,
  roof,
  WHITE,
} from "./eastParts";
import type { Elevation, Span } from "./elevation";
import { patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Tawa Tawa, Wellington East Girls' College's gymnasium: a long hall under a
// low gable, dark ribbed metal to the bank and cream boards to the courts,
// with a lower block of cream boards across its north end.
//
// From the two photos its builder Naylor Love took after cladding it again in
// 2016, the council's oblique photos of 2022, and the 2025 aerial photo, which
// has the strip of roof that lets in light. Heights are from the lidar.
//
// Left out: the sign over the way in, and what's inside. Guessed: the south
// end's panels, which are only seen in shade.

const { at, side, block, deck, outline } = axes(348.8);

const FOOT = -1;
const [SOUTH, NORTH] = [-34.1, 1.7];
const [WEST, RIDGE, EAST] = [-12.6, 2.7, 13.5];
const [LOW, HIGH, TOP] = [6.45, 7.65, 10.45];

/** The north block, which steps out to the west at its far end. */
const END = 12.7;
const PORCH = -12;
const NOSE = -13.7;

const NAVY = 0x464646;
const RIB = 0x525252;
const BOARD = 0xb2b2b2;
const JOINT = 0x9a9a9a;
const FASCIA = 0x4a4a4a;
const ROOFS = { paint: 0x949494, seam: 0x9e9e9e, edge: FASCIA };

/** The shadows under weatherboards, but not across the windows. */
function boards(wall: Elevation, span: Span, rise: Span, lights: Light[]) {
  wall.b.use(JOINT);

  for (let y = rise[0] + 0.45; y < rise[1] - 0.1; y += 0.45) {
    let from = span[0];

    const cuts = lights
      .filter((light) => light.y[0] - 0.05 < y && light.y[1] + 0.05 > y)
      .toSorted((p, q) => p.u[0] - q.u[0])
      .map((light) => light.u);

    for (const [to, next] of [...cuts, [span[1], span[1]]]) {
      if (to - from > 0.05) patch(wall, [from, to], [y, y + 0.03], 0.012);

      from = next;
    }
  }
}

/** A wall of cream boards, and its windows. */
function boarded(
  b: ModelBuilder,
  glass: PaneBuilder,
  from: Span,
  to: Span,
  high: number,
  lights: Light[] = []
) {
  const wall = side(b, from, to);
  const span: Span = [0, wall.length];
  front(wall, glass, span, [FOOT, high], BOARD, lights, WHITE);
  boards(wall, span, [0, high], lights);

  return wall;
}

/** The courts' side: four bays to shelter in, with small windows over them. */
function courts(b: ModelBuilder, glass: PaneBuilder) {
  const m = (u: number) => 13 - u;
  const from = NORTH;
  const off = (along: number) => along - m(from);
  const pair = { across: 2, up: 1 };

  const bays = [16.6, 22.4, 28.2, 34];

  const lights: Light[] = [
    { u: [off(13.6), off(15.2)], y: [4.4, 5.5], ...pair },
    ...bays.flatMap((l): Light[] => [
      { u: [off(l + 0.5), off(l + 2)], y: [4.4, 5.35], ...pair },
      { u: [off(l + 3.1), off(l + 4.6)], y: [4.4, 5.35], ...pair },
    ]),
  ];

  const wall = boarded(b, glass, [from, WEST], [SOUTH, WEST], LOW, lights);
  b.use(NAVY);
  wall.block([off(13.7), off(14.9)], [-0.1, 2.15], 0.05);
  b.use(DARK);

  for (const l of bays) {
    // In the shade: a pale panel with a bench along its foot.
    b.use(0x9a9a9a);
    patch(wall, [off(l + 0.2), off(l + 5.4)], [0.1, 2.5], 0.02);
    b.use(0x5a5a5a);
    wall.block([off(l + 0.5), off(l + 5.1)], [0.45, 0.55], 0.5, 0.05);
    patch(wall, [off(l + 0.2), off(l + 5.4)], [FOOT, 0.12], 0.03);
  }

  b.use(BOARD);

  for (const u of [16.1, 22, 27.8, 33.6, 39.4])
    wall.block([off(u), off(u) + 0.55], [FOOT, 2.65], 1.5);

  b.use(0x6e6e6e);
  wall.block([off(15.9), off(40.2)], [2.65, 2.82], 1.75);
  b.use(0x929292);
  patch(wall, [off(15.9), off(40.2)], [2.66, 2.8], 1.76);
  gutter(wall, [0, wall.length], LOW);
  b.use(FRAME);

  for (const u of [16.2, 27.9, 39.6])
    wall.block([off(u), off(u) + 0.1], [2.8, LOW - 0.1], 0.12, 0, "upright");

  for (const l of bays) lamp(wall, [off(l + 2.8), 2.3]);
}

function gutter(wall: Elevation, [l, r]: Span, y: number) {
  wall.b.use(FASCIA);
  wall.block([l - 0.2, r + 0.2], [y - 0.32, y - 0.04], 0.55, 0.42);
}

/** The bank's side and the south end, in dark ribbed metal. */
function bank(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [SOUTH, EAST], [NORTH + 0.7, EAST]);
  const span: Span = [0, wall.length];

  front(
    wall,
    glass,
    span,
    [1.5, HIGH],
    NAVY,
    [6.9, 12.4, 18, 23.5].map((l) => ({
      u: [l, l + 5.1],
      y: [5.75, 6.85],
      across: 6,
      up: 1,
    }))
  );
  ribs(wall, span, [1.6, 5.7], RIB, { every: 0.45 });
  b.use(CONCRETE);
  wall.block(span, [FOOT, 1.55], 0.06);
  b.use(DARK);

  for (const u of [6.6, 17.75, 28.9])
    wall.block([u - 0.06, u + 0.06], [1.5, HIGH - 0.1], 0.1, 0, "upright");

  gutter(wall, span, HIGH);

  // The stair up its side is shut in, under a pale sloping edge.
  const box: Span[] = [
    [27.4, 0.4],
    [36.4, 0.4],
    [36.4, 5.5],
    [34.2, 5.5],
    [29.4, 3.2],
    [27.4, 3.2],
  ];

  b.use(NAVY);

  for (const points of [
    [box[0], [29.4, 0.4], box[4], box[5]],
    [[29.4, 0.4], [34.2, 0.4], box[3], box[4]],
    [[34.2, 0.4], box[1], box[2], box[3]],
  ] satisfies Span[][])
    wall.shape(points, 1.6);

  b.use(0x9a9a9a);
  wall.band([box[2], box[3], box[4], box[5]], -0.16, 1.68, -0.02);

  // The south end: plain panels under metal, and two pairs of doors.
  const end = side(b, [SOUTH, WEST], [SOUTH, EAST]);

  const doors: Light[] = [
    { u: [9.2, 11.1], y: [0.2, 2.6], across: 2, up: 1, tone: 0x5a5a5a },
    { u: [21.2, 23.1], y: [0.2, 2.6], across: 2, up: 1, tone: 0x5a5a5a },
  ];

  front(end, glass, [0, end.length], [FOOT, 4.3], 0x8c8c8c, doors);
  b.use(NAVY);
  sheet(
    end,
    [
      [0, 4.3],
      [end.length, 4.3],
      [end.length, HIGH],
      [RIDGE - WEST, TOP],
      [0, LOW],
    ],
    0
  );
  ribs(end, [0.3, end.length - 0.2], [4.35, LOW], RIB, { every: 0.5 });
  b.use(CREAM);
  end.block([0, 2.6], [FOOT, LOW - 0.2], 0.05);
  b.use(FASCIA);
  end.block([0, end.length], [4.22, 4.38], 0.06);
  end.band(
    [
      [-0.5, LOW - 0.3],
      [RIDGE - WEST, TOP - 0.2],
      [end.length + 0.5, HIGH - 0.3],
    ],
    0.3,
    0.32
  );

  for (const { u } of doors) lamp(end, [(u[0] + u[1]) / 2, 2.95]);

  // A white store on the path past its corner.
  b.use(0xa8a8a8);
  block(b, [-37.3, -33.2], [13.9, 16.3], [FOOT, 2.8]);
  b.use(0xb8b8b8);
  block(b, [-37.45, -33.05], [13.75, 16.45], [2.8, 2.92]);
}

/** Across the north end: the way in, and the rooms towards the pool. */
function northBlock(b: ModelBuilder, glass: PaneBuilder) {
  const tall: Light = { u: [2.3, 3.4], y: [4.1, 5.9], across: 2, up: 3 };

  // The nose, by the drive.
  const nose = boarded(b, glass, [END, NOSE], [7.4, NOSE], 6.5, [tall]);

  const slope = [
    [0, 6.5],
    [nose.length, 6.5],
    [nose.length, 7.7],
  ] satisfies Span[];

  b.use(BOARD);
  sheet(nose, slope, 0);
  boarded(b, glass, [7.4, NOSE], [7.4, PORCH], 7.6);

  const entry = boarded(b, glass, [7.4, PORCH], [NORTH, PORCH], 7.6, [
    { u: [0.4, 3.9], y: [4.4, 6.5], across: 4, up: 3 },
    { u: [0.7, 3.6], y: [0, 2.35], across: 4, up: 1, tone: 0xb0b0b0 },
  ]);

  b.use(BOARD);
  sheet(
    entry,
    [
      [0, 7.6],
      [entry.length, 7.6],
      [entry.length, 8.7],
    ],
    0
  );
  boarded(b, glass, [NORTH, PORCH], [NORTH, WEST], 6.4);

  // A flat hood over the doors, on a wall at one end of it.
  b.use(0x7c7c7c);
  entry.block([-0.2, 5.3], [2.75, 3], 2.6);
  b.use(FASCIA);
  patch(entry, [-0.2, 5.3], [2.76, 2.98], 2.61);
  b.use(BOARD);
  entry.block([4.5, 4.8], [FOOT, 2.75], 2.4);
  b.use(CONCRETE);
  entry.block([0, 5.3], [FOOT, 0.12], 2.2);

  for (const u of [1.3, 3]) lamp(entry, [u, 2.62], 0.1);

  // The side to the pool, from the lean-to at its east end round to the nose.
  const up = { across: 2, up: 2 };

  const rooms = boarded(b, glass, [10.5, 13], [10.5, 3.2], 7, [
    { u: [1.6, 2.9], y: [4.6, 5.9], ...up },
    { u: [4.2, 5.5], y: [4.6, 5.9], ...up },
    { u: [6.8, 8.1], y: [4.6, 5.9], ...up },
  ]);

  rooms.b.use(BOARD);

  const low = boarded(b, glass, [END, 12.2], [END, 3.1], 3.1, [
    { u: [3.6, 4.6], y: [1.6, 2.4], across: 2, up: 1 },
    { u: [5.1, 6.1], y: [1.6, 2.4], across: 2, up: 1 },
  ]);

  b.use(NAVY);
  low.block([0.9, 1.9], [0, 2.1], 0.05);
  boarded(b, glass, [10.5, 12.2], [END, 12.2], 3.1);

  boarded(b, glass, [10.5, 3.2], [END, 3.2], 6.6);

  const wall = boarded(b, glass, [END, 3.2], [END, -1.6], 6.6, [
    { u: [1.5, 4], y: [2.6, 6], across: 3, up: 5 },
  ]);

  boarded(b, glass, [END, -1.6], [11.7, -1.6], 6.7);

  const recess = boarded(b, glass, [11.7, -1.6], [11.7, -5], 6.7, [
    { u: [1, 2.1], y: [0.1, 2.3], across: 1, up: 1, tone: 0x5a5a5a },
  ]);

  lamp(recess, [1.55, 2.6]);
  b.use(0x7c7c7c);
  recess.block([0, 3.4], [2.9, 3.1], 1.7);
  boarded(b, glass, [11.7, -5], [END, -5], 6.6);

  const last = boarded(b, glass, [END, -5], [END, NOSE], 6.5, [
    { u: [1.3, 2.5], y: [4.4, 5.6], ...up },
    { u: [5.6, 6.8], y: [4.4, 5.6], ...up },
    { u: [1.2, 2.2], y: [1.6, 2.3], across: 2, up: 1 },
    { u: [6, 7], y: [1.6, 2.3], across: 2, up: 1 },
  ]);

  // Steps of new timber up to each of its doors.
  b.use(0xa0a0a0);
  low.block([0.5, 2.3], [FOOT, -0.05], 1.2);
  recess.block([0.6, 2.5], [FOOT, 0.02], 2);

  // The bank's side of it is dark, like the hall.
  const dark = side(b, [NORTH + 0.6, 13], [10.5, 13]);
  b.use(NAVY);
  patch(dark, [0, dark.length], [FOOT, 7], 0);
  ribs(dark, [0, dark.length], [0.4, 6.9], RIB, { every: 0.45 });

  gutter(wall, [0, wall.length], 6.65);
  gutter(last, [0, last.length], 6.55);
  b.use(FRAME);

  for (const [e, u] of [
    [nose, 0.12],
    [last, 8.4],
    [wall, 0.2],
    [rooms, 9.5],
    [nose, 5.1],
  ] as const)
    e.block([u - 0.05, u + 0.05], [FOOT, 6.4], 0.12, 0, "upright");
}

function roofs(b: ModelBuilder) {
  const plane = (
    corners: readonly (readonly [number, number, number])[],
    paint: Parameters<typeof roof>[2] = ROOFS
  ) =>
    roof(
      b,
      corners.map(([u, v, y]): Vec => at(u, v, y)),
      { ...paint, thick: 0.24 }
    );

  const [s, n] = [SOUTH - 0.3, NORTH + 0.6];
  plane([
    [n, WEST - 0.5, LOW],
    [s, WEST - 0.5, LOW],
    [s, RIDGE, TOP + 0.1],
    [n, RIDGE, TOP + 0.1],
  ]);
  plane([
    [s, EAST + 0.5, HIGH],
    [n, EAST + 0.5, HIGH],
    [n, RIDGE, TOP + 0.1],
    [s, RIDGE, TOP + 0.1],
  ]);

  // The part of the ridge that lets light in.
  const up = (v: number) =>
    v < RIDGE
      ? TOP + 0.13 - ((RIDGE - v) / (RIDGE - WEST + 0.5)) * (TOP - LOW)
      : TOP + 0.13 - ((v - RIDGE) / (EAST + 0.5 - RIDGE)) * (TOP - HIGH);

  b.use(0xbcbcbc);

  for (const [from, to] of [
    [1.3, RIDGE],
    [RIDGE, 6.8],
  ])
    b.polygon(at(-16, RIDGE, -20), [
      at(-33, from, up(from)),
      at(0.4, from, up(from)),
      at(0.4, to, up(to)),
      at(-33, to, up(to)),
    ]);

  // A gable shows over the north block's roof, with a dark edge.
  const gable = side(b, [NORTH + 0.3, EAST], [NORTH + 0.3, WEST]);
  b.use(CREAM);
  sheet(
    gable,
    [
      [0, 6.2],
      [gable.length, 6.2],
      [gable.length, LOW],
      [EAST - RIDGE, TOP],
      [0, HIGH],
    ],
    0
  );
  b.use(FASCIA);
  gable.band(
    [
      [-0.4, HIGH - 0.35],
      [EAST - RIDGE, TOP - 0.22],
      [gable.length + 0.4, LOW - 0.35],
    ],
    0.3,
    0.34
  );

  // The north block's falls to the pool, and is hipped towards the bank.
  const [west, far] = [NOSE - 0.45, END + 0.4];
  const fall = (u: number) => 8.85 - ((u - NORTH) / (far - NORTH)) * 2.2;
  plane([
    [far, 3.2, fall(far)],
    [far, west, fall(far)],
    [7.2, west, fall(7.2)],
    [7.2, 3.2, fall(7.2)],
  ]);
  plane([
    [7.2, PORCH - 0.4, fall(7.2)],
    [NORTH - 0.3, PORCH - 0.4, fall(NORTH - 0.3)],
    [NORTH - 0.3, 3.2, fall(NORTH - 0.3)],
    [7.2, 3.2, fall(7.2)],
  ]);
  plane([
    [10.8, 13.3, fall(10.8)],
    [10.8, 3.2, fall(10.8)],
    [NORTH + 0.4, 3.2, fall(NORTH + 0.4)],
    [NORTH + 0.4, 5.6, fall(NORTH + 0.4)],
  ]);
  plane(
    [
      [NORTH + 0.4, 13.3, 6.95],
      [10.8, 13.3, fall(10.8)],
      [NORTH + 0.4, 5.6, fall(NORTH + 0.4)],
    ],
    { ...ROOFS, paint: 0x8c8c8c }
  );
  plane([
    [END + 0.35, 12.5, 3.05],
    [END + 0.35, 2.9, 3.05],
    [10.5, 2.9, 3.9],
    [10.5, 12.5, 3.9],
  ]);

  // The vents along the ridge, in white boxes.
  for (const [u, v] of [
    [-26, 3],
    [-19.8, 4.7],
    [-11.8, 4.7],
    [-5.5, 3],
  ]) {
    const y = up(v);
    b.use(0x8a8a8a);
    block(b, [u - 0.4, u + 0.4], [v - 0.4, v + 0.4], [y - 0.3, y + 0.65]);
    b.use(0xb8b8b8);
    block(b, [u - 0.55, u + 0.55], [v - 0.55, v + 0.55], [y + 0.65, y + 0.9]);
    deck(b, [u - 0.4, u + 0.4], [v - 0.4, v + 0.4], y + 0.93);
  }
}

export const eastGymnasium: Civic = {
  id: "east-gymnasium",
  name: "Wellington East Girls’ College, Gymnasium",
  osm: 645156361,
  site: [1749467.9, 5425958.4, 51.6],
  instead: "building",
  gone: [
    {
      outline: outline([
        [-35.4, -14],
        [6.6, -14],
        [6.6, -15.4],
        [14.2, -15.4],
        [14.2, 14.8],
        [-32.6, 14.8],
        [-32.6, 17.4],
        [-38.4, 17.4],
        [-38.4, 13],
        [-35.4, 13],
      ]),
      high: 14,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    courts(b, glass);
    bank(b, glass);
    northBlock(b, glass);
    roofs(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
