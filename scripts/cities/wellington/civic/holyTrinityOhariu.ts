import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  bar,
  barges,
  boards,
  cross,
  type Gable,
  light,
  oblong,
  pitched,
  slopeAt,
  strip,
} from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Holy Trinity Anglican Church, Ohariu Valley: a tiny white timber church of
// 1870 by the blacksmith George Kilsby and his son, with a steep dark iron
// roof, two small gables to the churchyard and an open belfry on its ridge.
//
// All of it is modelled, as the council's block is only a box. Its length and
// width are the block's; every height, the porch, the matching bay beside it,
// the belfry and the churchyard's windows are measured off one photo on
// Heritage New Zealand's list, and the three windows over the altar off
// another; DB Thats-Me's photos on Wikimedia Commons show the same.
//
// Unseen, so left as plain boards: the side away from the churchyard and the
// gable under the belfry. The belfry's far side is a copy of its near one.

const BOARDS = 0xbcbcbc;
const JOINT = 0x8a8a8a;
const CORNER = 0x868686;
const PALE = 0xb8b8b8;
const RED = 0x585858;
const ROOF = 0x545454;
const RIB = 0x444444;
const UNDER = 0x6c6c6c;
const DARK = 0x3c3c3c;

/** The church's floor, over the council's ground at its middle. */
const FLOOR = 0.4;
const LOW = -1;

const LONG = 11.1;
const WIDE = 5.25;

const START: Place = [-4.71, -2.05];
const END: Place = [5.22, 2.9];

const ROOFS = { paint: ROOF, line: RIB, under: UNDER, ribs: 0.23 };
const EDGES = { wide: 0.13, paint: RED, edge: PALE };

const NAVE: Gable = {
  middle: WIDE / 2,
  top: FLOOR + 6.55,
  pitch: 1.37,
  reach: 2.97,
  out: 0.32,
};

/** The two small gables, by how far along they start and finish. */
const PORCH: Span = [0.63, 3.03];
const BAY: Span = [8, 10.32];
const FORWARD = 2.1;

const small = ([l, r]: Span, top: number): Gable => ({
  middle: (l + r) / 2,
  top: FLOOR + top,
  pitch: 1.43,
  reach: (r - l) / 2 + 0.36,
  out: 0.2,
});

/** A boarded wall, up into its gable if it has one, with its corners painted. */
function wall(
  e: Elevation,
  [l, r]: Span,
  high: number,
  {
    gable,
    holes = [],
    v = 0,
  }: { gable?: Gable; holes?: Opening[]; v?: number } = {}
) {
  const { b } = e;
  b.use(BOARDS);
  e.skin([l, r], [LOW, high], v, holes, v - 0.12);

  if (gable)
    e.face(
      [
        [l, high, v],
        [r, high, v],
        [r, slopeAt(gable, r) - 0.05, v],
        [gable.middle, gable.top - 0.05, v],
        [l, slopeAt(gable, l) - 0.05, v],
      ],
      [0, 0, 1]
    );

  boards(
    e,
    [LOW + 0.5, gable ? gable.top - 0.4 : high],
    (y) => {
      if (!gable) return [l, r];
      const half = (gable.top - 0.1 - y) / gable.pitch;

      return [
        Math.max(l, gable.middle - half),
        Math.min(r, gable.middle + half),
      ];
    },
    { paint: JOINT, every: 0.17, v: v + 0.008, skip: holes }
  );

  b.use(CORNER);

  for (const u of [l - 0.02, r - 0.1])
    e.block(
      [u, u + 0.12],
      [LOW, gable ? slopeAt(gable, u + 0.06) - 0.12 : high],
      v + 0.03,
      v,
      "upright"
    );
}

/** A slim window: panes in red bars, the top one cut to a point. */
function slim(
  e: Elevation,
  glass: PaneBuilder,
  { u: [l, r], y: [sill, top] }: Opening,
  { v, every, point = 0.32 }: { v: number; every: number; point?: number }
) {
  const { b } = e;
  const inner: Span = [l + 0.045, r - 0.045];
  const middle = (l + r) / 2;
  b.use(RED);
  strip(e, [l, r], [sill, top], v);

  light(e, glass, oblong(inner, [sill + 0.05, top - 0.05]), {
    v: v + 0.05,
    glow: 0x88,
    across: 1,
  });
  b.use(RED);

  for (let y = top - point - 0.04; y > sill + 0.2; y -= every)
    e.block(inner, [y - 0.02, y + 0.02], v + 0.07, v + 0.04, "hung");

  if (!point) return;

  // What fills the corners beside its point.
  for (const u of inner)
    e.face(
      [
        [u, top - point, v + 0.065],
        [middle, top - 0.05, v + 0.065],
        [u, top - 0.05, v + 0.065],
      ],
      [0, 0, 1]
    );
}

/** The wall to the churchyard, with the window between the two gables. */
function nave(b: ModelBuilder, glass: PaneBuilder) {
  const side = new Elevation(b, START, END);
  const back = new Elevation(b, side.place(LONG, -WIDE), side.place(0, -WIDE));
  const near = new Elevation(b, side.place(0, -WIDE), side.place(0, 0));
  const altar = new Elevation(b, side.place(LONG, 0), side.place(LONG, -WIDE));
  const eaves = slopeAt(NAVE, 0);

  wall(side, [0, LONG], eaves);
  wall(back, [0, LONG], eaves);
  wall(near, [0, WIDE], eaves, { gable: NAVE });
  wall(altar, [0, WIDE], eaves, { gable: NAVE });

  slim(side, glass, oblong([5.3, 5.76], [FLOOR + 0.8, FLOOR + 2.56]), {
    v: 0.03,
    every: 0.52,
    point: 0,
  });
  b.use(RED);
  side.block([5.18, 5.88], [FLOOR + 0.7, FLOOR + 0.8], 0.13);

  // The three windows over the altar, the middle one taller.
  const { middle } = NAVE;

  for (const [from, to, top] of [
    [-0.72, -0.38, 3.36],
    [-0.26, 0.26, 4.42],
    [0.38, 0.72, 3.36],
  ]) {
    const u: Span = [middle + from, middle + to];
    slim(altar, glass, oblong(u, [FLOOR + 0.84, FLOOR + top]), {
      v: 0.03,
      every: 0.62,
      point: to - from > 0.4 ? 0.52 : 0.34,
    });

    b.use(CORNER);
    altar.block(
      [u[0] - 0.12, u[1] + 0.12],
      [FLOOR + top, FLOOR + top + 0.09],
      0.12
    );

    for (const at of [u[0] - 0.06, u[1] + 0.06])
      altar.block(
        [at - 0.055, at + 0.055],
        [FLOOR + 0.84, FLOOR + top],
        0.1,
        0,
        "upright"
      );
  }

  b.use(RED);
  altar.block(
    [middle - 0.92, middle + 0.92],
    [FLOOR + 0.72, FLOOR + 0.84],
    0.15
  );

  pitched(altar, NAVE, -LONG - NAVE.out, ROOFS);

  for (const e of [near, altar]) {
    barges(e, NAVE, { ...EDGES, wide: 0.15 });

    // The pale board outside the red one, and its bracket at each foot.
    b.use(PALE);
    const lean = Math.hypot(1, NAVE.pitch);

    e.band(
      [-1, 0, 1].map((k): Span => {
        const u = middle + k * NAVE.reach;

        return [u, slopeAt(NAVE, u) - 0.13 * lean];
      }),
      0.13,
      NAVE.out + 0.05,
      NAVE.out - 0.02
    );

    for (const u of [0.05, WIDE - 0.05])
      e.moulding(
        [u - 0.04, u + 0.04],
        [
          [0, eaves - 0.75],
          [0.06, eaves - 0.7],
          [0.1, eaves - 0.4],
          [NAVE.out, eaves - 0.12],
          [NAVE.out, eaves - 0.02],
          [0, eaves - 0.02],
        ]
      );
  }

  // The thin finial at the altar's end of the ridge.
  b.use(PALE);

  const spike = (y: number, half: number) =>
    [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([m, n]): Vec =>
      altar.at([middle + m * half, NAVE.top + y, NAVE.out + n * half])
    );

  b.loft([
    spike(-0.35, 0.05),
    spike(0.15, 0.05),
    spike(0.24, 0.09),
    spike(0.33, 0.04),
    spike(0.75, 0.01),
  ]);
}

/** One of the small gables: its walls, its roof and the cross on it. */
function wing(b: ModelBuilder, span: Span, top: number, holes: Opening[]) {
  const side = new Elevation(b, START, END);
  const [l, r] = span;

  const front = new Elevation(
    b,
    side.place(0, FORWARD),
    side.place(LONG, FORWARD)
  );

  const gable = small(span, top);
  const eaves = slopeAt(gable, l);

  wall(front, span, eaves, { gable, holes });

  for (const [p, q] of [
    [side.place(l, 0), side.place(l, FORWARD)],
    [side.place(r, FORWARD), side.place(r, 0)],
  ])
    wall(new Elevation(b, p, q), [0, FORWARD], eaves);

  // Back to where the big roof comes up through it.
  pitched(front, gable, -FORWARD - 1.05, ROOFS);
  barges(front, gable, EDGES);

  // The cross, and the pendant that goes on down from it.
  b.use(PALE);
  const { middle, out } = gable;
  cross(front, [middle, gable.top - 0.05, out], {
    high: 0.72,
    wide: 0.6,
    half: 0.03,
  });

  front.shape(
    [
      [middle, gable.top - 0.75],
      [middle + 0.05, gable.top - 0.55],
      [middle + 0.05, gable.top - 0.1],
      [middle - 0.05, gable.top - 0.1],
      [middle - 0.05, gable.top - 0.55],
    ],
    out + 0.09,
    out + 0.02
  );

  return front;
}

/** The porch, with its red doors. */
function porch(b: ModelBuilder) {
  const door = oblong([1.06, 2.62], [FLOOR - 0.02, FLOOR + 2.3]);
  const e = wing(b, PORCH, 4.33, [door]);
  const middle = 1.84;

  b.use(RED);
  strip(e, door.u, door.y, -0.1);
  b.use(DARK);
  e.block([middle - 0.015, middle + 0.015], door.y, -0.08, -0.1, "upright");
  e.row([1.2, 2.5], [FLOOR, FLOOR + 2.28], -0.095, 0.16, 0.012);
  b.use(CORNER);
  e.surround(door, 0.11, 0.05);
  e.block([0.88, 2.8], [FLOOR + 2.41, FLOOR + 2.46], 0.1);
  b.use(DARK);
  e.block([0.9, 2.78], [FLOOR - 0.14, FLOOR - 0.02], 0.3);
}

/** The bay beside it, with one slim window. */
function bay(b: ModelBuilder, glass: PaneBuilder) {
  const e = wing(b, BAY, 4.12, []);
  const hole = oblong([8.98, 9.34], [FLOOR + 0.3, FLOOR + 2.18]);

  slim(e, glass, hole, { v: 0.03, every: 0.46 });
  b.use(CORNER);
  e.surround(hole, 0.11, 0.07);
  e.block([8.82, 9.5], [FLOOR + 2.29, FLOOR + 2.34], 0.12);
  b.use(RED);
  e.block([8.84, 9.48], [FLOOR + 0.21, FLOOR + 0.3], 0.13);
}

/** The little open belfry astride the ridge, under its own iron gable. */
function belfry(b: ModelBuilder) {
  const side = new Elevation(b, START, END);
  const ridge = -WIDE / 2;

  // Its gables face the way the church's do.
  const e = new Elevation(
    b,
    side.place(0.72, ridge),
    side.place(0.72, ridge - 1)
  );

  const [left, right] = [-0.22, 0.58];

  const way: Place = [
    e.place(1, 0)[0] - e.place(0, 0)[0],
    e.place(1, 0)[1] - e.place(0, 0)[1],
  ];

  const roof: Gable = {
    middle: 0,
    top: FLOOR + 8.12,
    pitch: 1.5,
    reach: 0.72,
    out: 0,
  };

  const post = (u: number, half: number, y: number): Vec =>
    side.at([u, FLOOR + y, ridge + half]);

  b.use(PALE);

  for (const half of [-0.36, 0.36]) {
    for (const u of [left, right]) {
      bar(b, post(u, half, 5.9), post(u, half, 7.35), 0.05, way);
      bar(b, post(u, half, 6.95), post(u, half * 1.8, 7.2), 0.03, way);
    }

    for (const y of [6.72, 7.12])
      bar(b, post(left, half, y), post(right, half, y), 0.04, way);

    // The curved braces under its eaves.
    bar(b, post(left, half, 6.78), post(left + 0.24, half, 7.1), 0.03, way);
    bar(b, post(right, half, 6.78), post(right - 0.24, half, 7.1), 0.03, way);
  }

  for (const u of [left, right])
    for (const y of [6.72, 7.12])
      bar(b, post(u, -0.36, y), post(u, 0.36, y), 0.04, way);

  // The bell.
  b.use(DARK);
  const middle = (left + right) / 2;

  b.loft(
    [
      [6.72, 0.17],
      [6.8, 0.13],
      [6.96, 0.09],
      [7.04, 0.03],
    ].map(([y, radius]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (i / 8) * Math.PI * 2;

        return side.at([
          middle + Math.cos(angle) * radius,
          FLOOR + y,
          ridge + Math.sin(angle) * radius,
        ]);
      })
    )
  );

  pitched(e, roof, -1.2, { ...ROOFS, thick: 0.05 });
  barges(e, { ...roof, out: 0.02 }, { wide: 0.08, paint: RED, edge: PALE });

  const far = new Elevation(
    b,
    side.place(-0.48, ridge - 1),
    side.place(-0.48, ridge)
  );

  barges(
    far,
    { ...roof, middle: 1, out: 0.02 },
    { wide: 0.08, paint: RED, edge: PALE }
  );

  b.use(PALE);
  bar(b, post(-0.44, 0, 8.05), post(-0.44, 0, 8.62), 0.03, way);
  bar(b, post(-0.44, -0.08, 8.34), post(-0.44, 0.08, 8.34), 0.025, way);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  nave(b, glass);
  porch(b);
  bay(b, glass);
  belfry(b);

  return { solid: b.build(), glass: glass.build() };
}

export const holyTrinityOhariu: Civic = {
  id: "holyTrinityOhariu",
  name: "Holy Trinity Anglican Church, Ohariu",
  osm: 844548436,
  site: [1749317.5, 5437697.9, 109.1],
  instead: "building",
  create,
};
