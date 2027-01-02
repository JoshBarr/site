import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { block, sheet, sides } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { outside, Panes, sweep, wallsOf } from "./quayParts";
import type { Look } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// 40 Lady Elizabeth Lane, the offices of 2022 on North Kumutoto's Site 9, by
// Athfield Architects: a terracotta frame round three floors of windows and
// brown panels on the harbour side, and a grey block of concrete and glass
// behind it, a floor taller, on the quay's. The council's survey is from before
// it was finished, so this is the whole building.
//
// Its plan is OpenStreetMap's outline, moved to fit the council's aerial photo
// of 2025, and its heights are the 2025 lidar's. Which bays are windows, panels
// and fins is read off L T McGuinness's photos of the east, south and west,
// flattened onto the walls.
//
// Guesses: the rooms and which are lit, what's on the roof besides the plant's
// screen and its fans, and the north end of the ground floor's east side, which
// trees hide. The tenants' signs are left off.

/** Its middle, from WATERFRONT_ORIGIN, and the ground there. */
const [EAST, NORTH, GROUND] = [-29, 372, 1.9];

const at = (e: number, n: number): Place => [e - EAST, NORTH - n];

/** Heights are given above the sea. */
const up = (height: number) => height - GROUND;

const levels = (low: number, high: number): Span => [up(low), up(high)];

// The corners, going round it left to right as it's seen from outside.
const SOUTH_EAST = at(-32.8, 340.1);
const NORTH_EAST = at(-10.5, 390.2);
const NOTCH = at(-14.4, 396.8);
const STAIR = at(-13.9, 399.5);
const NORTH_WEST = at(-19.3, 402.8);
const BEND = at(-32.4, 384.4);
const WEST = at(-44.9, 355.8);
const SOUTH_WEST = at(-48.3, 345.8);
const SOUTH = at(-43.3, 343.5);

/** The terracotta frame's walls: west, south in two lengths, east and north. */
const FRAME = [WEST, SOUTH_WEST, SOUTH, SOUTH_EAST, NORTH_EAST, NOTCH];

/** The grey block's, along the quay. */
const QUAY = [STAIR, NORTH_WEST, BEND, WEST];
const WHOLE = [...FRAME, ...QUAY.slice(0, -1)];

/** The top floor, which is the grey block's alone. */
const TOP = [
  WEST,
  at(-31.2, 349.3),
  at(-12.8, 389.9),
  at(-17.3, 391.8),
  STAIR,
  NORTH_WEST,
  BEND,
];

/** The ground floor's, which goes straight past the stair between the two. */
const BASE = [
  SOUTH_EAST,
  NORTH_EAST,
  STAIR,
  NORTH_WEST,
  BEND,
  WEST,
  SOUTH_WEST,
  SOUTH,
];

const CORE = [
  at(-35.6, 362),
  at(-30.6, 359.8),
  at(-21.2, 381),
  at(-26.2, 383.2),
];

const TERRACOTTA = 0x7e7e7e;
const PANEL = 0x565656;
const SMOOTH = 0x646464;
const STEEL = 0x4a4a4a;
const CONCRETE = 0x969696;
const BRICK = 0x545454;
const DOOR = 0x2e2e2e;
const SHADE = 0x343434;
const PAVERS = 0xa0a0a0;

const WINDOW: Look = { tone: 0.05, day: 0.66, night: 0.2, mesh: 0 };
const SHOP: Look = { tone: 0.05, day: 0.5, night: 0.16, mesh: 0 };
const RAIL: Look = { tone: 0.2, day: 0.3, night: 0.3, mesh: 0 };

/** How far back the frame's windows and panels are, m. */
const DEEP = 0.34;

/** What's between its bands. */
const STOREYS = [
  levels(6.35, 9.3),
  levels(9.55, 12.8),
  levels(13.05, 16.35),
] as const;

const TERRACE = up(16.4);
const ROOF = up(19.85);

/** The ground floor's walls are this far in under the rest. */
const IN = -1.5;
const SOFFIT = up(5);

/** A flat part of a wall, seen from outside it or from in the room. */
function flat(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  way = 1
) {
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, way]
  );
}

/** One that's a wall from both sides, so a room behind it is shut in. */
function wall(e: Elevation, u: Span, y: Span, v: number, paint: number) {
  e.b.use(paint);
  flat(e, u, y, v);
  e.b.use(0x8c8c8c, 0x242424);
  flat(e, u, y, v - 0.12, -1);
}

/** One storey of a wall: bays from left to right, and the fins between. */
interface Bays {
  /** Where each window or panel starts, and where the last one ends. */
  lines: readonly number[];
  /** W for a window, P for a panel. */
  kinds: string;
  fins: readonly number[];
}

function storey(
  e: Elevation,
  glass: Panes,
  y: Span,
  { lines, kinds, fins }: Bays
) {
  const fin = (u: number) => fins.some((other) => Math.abs(other - u) < 0.02);

  for (let i = 0; i < kinds.length;) {
    // Windows side by side are one sheet, if there's no fin between them.
    let j = i + 1;

    while (
      j < kinds.length &&
      kinds[j] === kinds[i] &&
      !(kinds[i] === "W" && fin(lines[j]))
    )
      j++;

    const u: Span = [lines[i], lines[j]];

    if (kinds[i] === "W") glass.add(e, { u, y }, -DEEP, j - i, 1, WINDOW);
    else {
      wall(e, u, y, -DEEP + 0.07, PANEL);
      e.b.use(SHADE);

      for (const side of u)
        flat(e, [side - 0.03, side + 0.03], y, -DEEP + 0.08);

      for (let k = i + 1; k < j; k++)
        flat(e, [lines[k] - 0.02, lines[k] + 0.02], y, -DEEP + 0.08);
    }

    i = j;
  }

  e.b.use(TERRACOTTA);

  for (const u of fins) e.block([u - 0.07, u + 0.07], y, 0, -DEEP, "upright");

  // Its two ends.
  const [l, r] = [lines[0], lines.at(-1)!];
  e.block([l, l + 0.12], y, 0, -DEEP, "upright");
  e.block([r - 0.12, r], y, 0, -DEEP, "upright");
}

/** The long side's bays are all as wide but the first. */
const EAST_LINES = Array.from({ length: 46 }, (_, i) =>
  i ? 0.93 + 1.2255 * (i - 1) : 0
).with(-1, 54.84);

const after = (bays: number[]) => bays.map((i) => EAST_LINES[i + 1]);

const EAST_ODD: Bays = {
  lines: EAST_LINES,
  kinds: "WWPWPWWPPWWWPWPWWWWPPWWPWPWWWWPPWWWPWPWWWWPPW",
  fins: after([
    0, 1, 5, 6, 9, 10, 11, 15, 16, 17, 21, 22, 26, 27, 28, 32, 33, 34, 38, 39,
    40,
  ]),
};

const EAST_EVEN: Bays = {
  lines: EAST_LINES,
  kinds: "WWWWPPWWWPWPWWWPPWWWWWPPWWWWPWPWWWPPWWWPWPWWW",
  fins: after([
    0, 2, 6, 7, 12, 13, 18, 19, 20, 24, 25, 26, 31, 32, 36, 37, 38, 42, 43,
  ]),
};

const WEST_ODD: Bays = {
  lines: [1.5, 2.7, 3.8, 4.95, 6.1, 7.25, 8.65, 10.4],
  kinds: "PWWPPWW",
  fins: [2.7, 3.8, 4.95, 7.25, 8.65],
};

const WEST_EVEN: Bays = {
  lines: [1.5, 2.7, 3.9, 5, 6.1, 7.3, 8.82, 10.4],
  kinds: "PPWPWPW",
  fins: [3.9, 5, 6.1, 7.3],
};

const SOUTH_LINES = Array.from({ length: 10 }, (_, i) => i * 1.2267);

const SOUTH_ODD: Bays = {
  lines: SOUTH_LINES,
  kinds: "WWPWPPWWW",
  fins: SOUTH_LINES.slice(6, 9),
};

const SOUTH_EVEN: Bays = {
  lines: SOUTH_LINES,
  kinds: "WWPWPWWWP",
  fins: SOUTH_LINES.slice(5, 8),
};

const NORTH_LINES = [0, 1.25, 2.5, 3.75, 5.2, 7.67];

const NORTH_ODD: Bays = {
  lines: NORTH_LINES,
  kinds: "WWWWP",
  fins: NORTH_LINES.slice(1, 4),
};

function frame(b: ModelBuilder, glass: Panes) {
  const [west, smooth, south, east, north] = wallsOf(b, FRAME);

  STOREYS.forEach((y, i) => {
    const odd = i !== 1;
    storey(east, glass, y, odd ? EAST_ODD : EAST_EVEN);
    storey(west, glass, y, odd ? WEST_ODD : WEST_EVEN);
    storey(south, glass, y, odd ? SOUTH_ODD : SOUTH_EVEN);
    storey(north, glass, y, NORTH_ODD);

    // The grey block's glass comes round the corner as far as the frame.
    glass.add(west, { u: [0, 1.3], y }, -0.3, 1, 1, WINDOW);

    // Four smooth panels at the corner, over the frame.
    wall(smooth, [0, smooth.length], y, -0.06, SMOOTH);
    b.use(SHADE);

    for (let k = 0; k <= 4; k++) {
      const u = 0.03 + (k * (smooth.length - 0.06)) / 4;
      flat(smooth, [u - 0.02, u + 0.02], y, -0.05);
    }
  });

  const line = [west.place(1.5, 0), ...FRAME.slice(1)];

  b.use(TERRACOTTA);

  for (const [low, high] of [
    [5.8, 6.35],
    [9.3, 9.55],
    [12.8, 13.05],
  ])
    sweep(b, line, [
      [-DEEP - 0.1, up(low)],
      [0.02, up(low)],
      [0.02, up(high)],
      [-DEEP - 0.1, up(high)],
    ]);

  sweep(b, line, [
    [-DEEP - 0.1, up(16.35)],
    [0.02, up(16.35)],
    [0.02, up(16.65)],
    [-0.45, up(16.65)],
    [-0.45, TERRACE],
  ]);

  // Under it, steel that leans in to the ground floor's ceiling.
  b.use(STEEL);
  sweep(b, FRAME, [
    [-1.6, SOFFIT],
    [-0.45, SOFFIT],
    [-0.1, up(5.35)],
    [-0.02, up(5.8)],
    [-0.5, up(5.8)],
  ]);

  // The stair between the two blocks, with louvres over its glass.
  const gap = new Elevation(b, NOTCH, STAIR);
  glass.add(gap, { u: [0, gap.length], y: levels(5.8, 13.05) }, -0.3, 2, 3);
  b.use(SHADE);
  flat(gap, [0, gap.length], levels(13.05, 16.6), -0.35);
  b.use(0x707070);

  for (let y = 13.1; y < 16.5; y += 0.3)
    gap.block([0, gap.length], levels(y, y + 0.06), -0.1, -0.35);
}

/** What the quay's walls are made of along each length: C concrete, G glass. */
const QUAY_BAYS: readonly (readonly [kind: "C" | "G" | "M", to: number])[][] = [
  [["G", 6.33]],
  [
    ["C", 7.1],
    ["G", 8.3],
    ["M", 8.5],
    ["C", 9.9],
    ["G", 22.59],
  ],
  [
    ["C", 7.9],
    ["G", 11.3],
    ["C", 19.5],
    ["G", 31.21],
  ],
];

function quay(b: ModelBuilder, glass: Panes) {
  const walls = wallsOf(b, QUAY);

  for (const [low, joint, high] of [
    [5.75, 9, 12],
    [12.6, 16.25, 19.05],
  ])
    for (const [i, e] of walls.entries()) {
      let from = 0;

      for (const [kind, to] of QUAY_BAYS[i]) {
        const u: Span = [from, to];
        const panes = Math.max(1, Math.round((to - from) / 1.42));
        const whole = levels(low, high);

        if (kind === "G") {
          for (const y of [levels(low, joint), levels(joint, high)])
            glass.add(e, { u, y }, -0.12, panes, 1, WINDOW);
        } else if (kind === "M") wall(e, u, whole, 0.02, SHADE);
        else {
          wall(e, u, whole, 0, CONCRETE);
          b.use(CONCRETE);
          e.block([from, to], whole, 0, -0.12, "upright");
          b.use(0x6c6c6c);
          flat(e, u, levels(joint - 0.02, joint + 0.02), 0.01);

          for (let k = 1; k < panes; k++) {
            const v = from + ((to - from) * k) / panes;
            flat(e, [v - 0.015, v + 0.015], whole, 0.01);
          }
        }

        from = to;
      }
    }

  b.use(STEEL);

  for (const [low, high] of [
    [5.15, 5.75],
    [12, 12.6],
  ])
    sweep(b, QUAY, [
      [-0.3, up(low)],
      [0.12, up(low)],
      [0.12, up(high)],
      [-0.3, up(high)],
    ]);

  b.use(STEEL);
  sweep(b, QUAY, [
    [-1.6, SOFFIT],
    [-0.35, SOFFIT],
    [-0.1, up(5.15)],
  ]);

  // Steel tubes across the concrete, each two floors up.
  b.use(0x585858);
  b.sides = 6;

  for (const [low, high] of [
    [5.3, 12.3],
    [12.2, 19.3],
  ]) {
    const side = walls[1];
    b.cylinder(
      side.at([0.65, up(low), 0.3]),
      side.at([7.2, up(high), 0.3]),
      0.1
    );

    for (const [u, y] of [
      [0.65, low],
      [7.2, high],
    ])
      b.cylinder(side.at([u, up(y), 0]), side.at([u, up(y), 0.42]), 0.13);
  }

  b.sides = 8;
}

/** The top floor: glass to the terrace, and the roof over it. */
function top(b: ModelBuilder, glass: Panes) {
  const y: Span = [TERRACE, up(19.05)];
  const [south, east, inner, stair] = wallsOf(b, TOP);

  glass.add(south, { u: [0, south.length], y }, -0.1, 11, 1, WINDOW);
  glass.add(east, { u: [0, east.length], y }, -0.1, 32, 1, WINDOW);
  wall(inner, [0, inner.length], y, -0.1, STEEL);
  wall(stair, [0, stair.length], y, -0.1, STEEL);

  // The roof's edge is in two steps, all the way round.
  b.use(STEEL);
  sweep(
    b,
    TOP,
    [
      [-0.3, up(19.05)],
      [0.12, up(19.05)],
      [0.12, up(19.6)],
      [0.2, up(19.6)],
      [0.2, ROOF],
      [-0.3, ROOF],
      [-0.3, up(19.7)],
    ],
    true
  );
  b.use(0x8e8e8e);
  sheet(b, outside(TOP, -0.25, true), up(19.7), "up");

  // The plant behind its screen, with its fans at the south end.
  const plant = [
    at(-38, 362.5),
    at(-31.6, 360.2),
    at(-25.8, 373.3),
    at(-32.2, 376),
  ];

  b.use(0x5e5e5e);
  sides(b, plant, [up(19.7), up(22.2)]);
  sides(b, outside(plant, -0.15, true), [up(21), up(22.2)], true);
  b.use(0x424242);
  sheet(b, plant, up(21.2), "up");

  const row = new Elevation(b, plant[1], plant[2]);

  for (let i = 0; i < 6; i++) {
    const [u, v] = [1.8 + Math.floor(i / 2) * 2.1, i % 2 ? -4.6 : -2.2];

    const ring = (r: number, y: number) =>
      Array.from({ length: 8 }, (_, k): Vec => {
        const angle = (k * Math.PI) / 4;
        const [x, z] = row.place(u, v);

        return [x + Math.cos(angle) * r, y, z + Math.sin(angle) * r];
      });

    b.use(0x989898);
    b.loft([ring(0.95, up(21.2)), ring(0.95, up(21.95))]);
    b.use(0x2c2c2c);
    b.polygon([0, 0, 0], ring(0.78, up(21.97)));
  }

  b.use(0x888888);
  block(
    b,
    [
      row.place(8.4, -1),
      row.place(13, -1),
      row.place(13, -5.6),
      row.place(8.4, -5.6),
    ],
    levels(21.2, 22)
  );

  for (const [e, n, long] of [
    [-27, 381, 3.4],
    [-35.5, 356.8, 2.6],
    [-23.5, 388, 2.2],
  ]) {
    const [x, z] = at(e, n);
    const [u, v]: Place = [long * 0.41, -long * 0.91];
    block(
      b,
      [
        [x, z],
        [x + 1.1, z + 0.5],
        [x + 1.1 + u, z + 0.5 + v],
        [x + u, z + v],
      ],
      levels(19.7, 20.5)
    );
  }
}

/** Round the top floor: pavers, gravel, glass to lean on and a sunshade. */
function terrace(b: ModelBuilder, glass: Panes) {
  b.use(PAVERS);
  sheet(b, outside(WHOLE, -0.3, true), TERRACE, "up");
  b.use(0x747474);
  sheet(
    b,
    [at(-44.7, 355.1), at(-47.6, 346.2), at(-43.2, 344.1), at(-39.6, 352.6)],
    TERRACE + 0.03,
    "up"
  );

  const rail = outside([WEST, ...FRAME.slice(1, 5), at(-11.9, 392.8)], -0.6);

  for (const e of wallsOf(b, rail)) {
    const y: Span = [TERRACE, TERRACE + 1.15];
    glass.add(
      e,
      { u: [0, e.length], y },
      0,
      Math.max(1, Math.round(e.length / 1.3)),
      1,
      RAIL
    );
    b.use(0xb0b0b0);
    e.block([0, e.length], [TERRACE + 1.02, TERRACE + 1.07], -0.06, -0.11);
  }

  // The picnic table.
  const [x, z] = at(-39.2, 346.9);
  b.use(0x4e4e4e);

  for (const [v, y, wide] of [
    [0, 0.72, 0.8],
    [-0.75, 0.42, 0.32],
    [0.75, 0.42, 0.32],
  ])
    b.box(
      [x - 1.1, TERRACE + y, z + v - wide / 2],
      [x + 1.1, TERRACE + y + 0.07, z + v + wide / 2]
    );

  for (const side of [-0.7, 0.7])
    b.box(
      [x + side - 0.05, TERRACE, z - 0.7],
      [x + side + 0.05, TERRACE + 0.72, z + 0.7]
    );

  // The sunshade down the east side, from the roof to just short of the edge.
  const edge = new Elevation(b, TOP[1], TOP[2]);
  const reach = (u: number) => 1.75 + (u / edge.length) * 0.35;
  const [near, far] = [-0.4, edge.length + 0.4];
  b.use(0x525252);
  b.slab(
    [
      edge.at([near, up(19.36), 0]),
      edge.at([far, up(19.36), 0]),
      edge.at([far, up(19.36), reach(far)]),
      edge.at([near, up(19.36), reach(near)]),
    ],
    [0, 0.07, 0]
  );
  b.use(0x3c3c3c);

  for (let i = 1; i < 8; i++) {
    const t = i / 8;

    const [p, q] = [near, far].map((u) =>
      edge.at([u, up(19.28), reach(u) * t])
    );

    b.slab(
      [p, q, [q[0], q[1] + 0.1, q[2]], [p[0], p[1] + 0.1, p[2]]],
      [0.03, 0, 0.01]
    );
  }

  // Arms that go past it, a little up, each on a post.
  for (let i = 0; i < 7; i++) {
    const u = 0.55 + i * 7.25;

    if (u > edge.length) break;
    const out = reach(u);
    b.use(STEEL);
    b.loft(
      [
        [0, 19.2, 19.62],
        [out, 19.32, 19.62],
        [out + 0.75, 19.58, 19.68],
      ].map(([v, low, high]) => [
        edge.at([u - 0.06, up(low), v]),
        edge.at([u + 0.06, up(low), v]),
        edge.at([u + 0.06, up(high), v]),
        edge.at([u - 0.06, up(high), v]),
      ])
    );
    const [px, pz] = edge.place(u, out - 0.25);
    b.box([px - 0.06, TERRACE, pz - 0.06], [px + 0.06, up(19.3), pz + 0.06]);
  }
}

/** A wall down the middle of a floor, so no one sees out the far side of it. */
function spine(
  b: ModelBuilder,
  [low, high]: Span,
  ends: readonly (readonly [e: number, n: number])[],
  glow: number
) {
  const [p, q] = ends.map(([e, n]) => at(e, n));
  b.use(0x909090, glow);

  for (const [from, to] of [
    [p, q],
    [q, p],
  ])
    flat(
      new Elevation(b, from, to),
      [0, Math.hypot(q[0] - p[0], q[1] - p[1])],
      [low, high],
      0.06
    );
}

/** A floor of offices: what's seen through the windows. */
function rooms(
  b: ModelBuilder,
  outline: readonly Place[],
  floor: number,
  ceiling: number,
  seed: number
) {
  const edge = outside(outline, -0.42, true);
  const [low, high] = levels(floor, ceiling);
  b.use(0x4e4e4e, 0x1c1c1c);
  sheet(b, edge, low, "up");
  b.use(0xa6a6a6, 0x3c3c3c);
  sheet(b, edge, high, "down");
  b.use(0x909090, 0x404040);
  sides(b, CORE, [low, high]);
  spine(
    b,
    [low, high],
    [outline === TOP ? [-36.5, 354.5] : [-41, 346.8], [-17.4, 396.5]],
    0x303030
  );

  // The edge of the floor over it, past the glass.
  b.use(0x5a5a5a);
  sides(b, edge, [high, high + 0.24]);

  // Square lamps in rows, out from the lifts to the glass.
  const walls = wallsOf(b, outline, true);
  const east = new Elevation(b, SOUTH_EAST, NORTH_EAST);

  for (let u = 1.6; u < east.length + 8; u += 3.1)
    for (const v of [-2.4, -5.2, -14.4, -17.2]) {
      const [x, z] = east.place(u, v);

      const clear = walls.every((e) => {
        const [p, q] = [e.at([0, 0, 0]), e.at([0, 0, 1])];
        const off = (x - p[0]) * (q[0] - p[0]) + (z - p[2]) * (q[2] - p[2]);

        return off < -0.9 || e.length < 7;
      });

      if (!clear) continue;

      // People in one part of a floor go home about when the rest of it do.
      const late = roll(seed * 97 + Math.floor(u / 9) * 13 + (v < -9 ? 5 : 0));
      b.use(0xc8c8c8, late < 0.55 ? 0xffffff : 0x202020);

      const corner = (i: number, j: number): Vec => {
        const [px, pz] = east.place(u + i, v + j);

        return [px, high - 0.03, pz];
      };

      b.quad(
        [x, high + 1, z],
        corner(-0.55, 0.15),
        corner(0.55, 0.15),
        corner(0.55, -0.15),
        corner(-0.55, -0.15)
      );
    }
}

/** What a wall at the ground is: from where the last part ends, to here. */
type Base = readonly [
  kind: "glass" | "brick" | "door" | "louvre" | "open",
  to: number,
][];

function base(
  e: Elevation,
  glass: Panes,
  from: number,
  parts: Base,
  floor: number
) {
  const { b } = e;
  const foot = up(0.6);

  for (const [kind, to] of parts) {
    const u: Span = [from, to];
    const y: Span = [up(floor), SOFFIT];

    b.use(0x868686);
    e.block(u, [foot, up(floor)], IN + 0.06, IN - 0.3);

    if (kind === "glass") {
      glass.add(
        e,
        { u, y },
        IN,
        Math.max(1, Math.round((to - from) / 1.5)),
        1,
        SHOP
      );
      b.use(STEEL);
      e.block(u, [SOFFIT - 0.35, SOFFIT], IN + 0.06, IN - 0.05);
    } else if (kind === "brick") {
      wall(e, u, y, IN, BRICK);
      b.use(BRICK);
      e.block(u, y, IN, IN - 0.3, "upright");
      b.use(0x4a4a4a);

      // A course in every few that stands out from the rest.
      for (let h = y[0] + 0.3; h < y[1]; h += 0.6)
        flat(e, u, [h, h + 0.05], IN + 0.008);
    } else if (kind === "louvre") {
      wall(e, u, y, IN - 0.05, SHADE);
      b.use(0x7a7a7a);

      for (let h = y[0] + 0.05; h < y[1] - 0.1; h += 0.22)
        e.block(u, [h, h + 0.07], IN + 0.02, IN - 0.05);
    } else {
      wall(e, u, y, IN - 0.25, kind === "door" ? DOOR : 0x181818);
      b.use(BRICK);
      e.block(u, [up(4.25), SOFFIT], IN, IN - 0.25);

      if (kind === "open") {
        from = to;
        continue;
      }

      const leaves = Math.max(1, Math.round((to - from) / 1.1));
      b.use(0x8a8a8a);

      for (let k = 0; k < leaves; k++) {
        const handle =
          from + ((to - from) * (k + (k % 2 ? 0.15 : 0.85))) / leaves;

        flat(e, [handle - 0.03, handle + 0.03], levels(2.9, 3.5), IN - 0.22);
      }
    }

    from = to;
  }
}

function ground(b: ModelBuilder, glass: Panes) {
  const [east, north, end, quayNorth, quaySouth, west, smooth, south] = wallsOf(
    b,
    BASE,
    true
  );

  base(
    east,
    glass,
    1.2,
    [
      ["glass", 10.5],
      ["brick", 12],
      ["door", 14],
      ["brick", 16.3],
      ["glass", 25],
      ["brick", 27.5],
      ["glass", 34.5],
      ["brick", 37],
      ["glass", 53.5],
    ],
    2.15
  );
  base(
    north,
    glass,
    0.95,
    [
      ["glass", 7.4],
      ["brick", 8.9],
    ],
    2.15
  );
  base(end, glass, 1.05, [["glass", 5.1]], 2);
  base(
    quayNorth,
    glass,
    1.3,
    [
      ["glass", 15.2],
      ["brick", 19.8],
      ["open", 21.9],
      ["brick", 22.5],
    ],
    1.9
  );
  base(
    quaySouth,
    glass,
    0.1,
    [
      ["brick", 1.2],
      ["door", 2.4],
      ["brick", 7.6],
      ["door", 8.4],
      ["brick", 11],
      ["door", 12.4],
      ["brick", 18],
      ["glass", 21],
      ["door", 22.5],
      ["brick", 27.9],
      ["door", 31.3],
    ],
    1.9
  );
  base(
    west,
    glass,
    0.05,
    [
      ["brick", 5.6],
      ["louvre", 6.5],
      ["glass", 9.1],
    ],
    2.05
  );
  base(smooth, glass, 1.2, [["glass", 5.55]], 2.05);
  base(south, glass, -0.05, [["glass", 9.8]], 2.05);

  // White columns in the way in from the lane.
  b.use(0xbcbcbc);
  b.sides = 10;

  for (const u of [28.6, 33.4])
    b.cylinder(
      east.at([u, up(1.9), IN + 0.75]),
      east.at([u, SOFFIT, IN + 0.75]),
      0.26
    );

  b.sides = 8;

  const room = outside(BASE, IN - 0.05, true);
  b.use(0x6e6e6e, 0x202020);
  sheet(b, room, up(2.16), "up");
  b.use(0x929292, 0x424242);
  sheet(b, room, SOFFIT - 0.01, "down");
  b.use(0x888888, 0x4c4c4c);
  sides(b, outside(CORE, 2.4, true), [up(2.16), SOFFIT]);
  spine(
    b,
    [up(2.16), SOFFIT],
    [
      [-39.5, 347.5],
      [-17.6, 396.5],
    ],
    0x3c3c3c
  );

  // Over the path, and the lamps in it.
  b.use(0x6a6a6a);
  sheet(b, outside(WHOLE, -0.2, true), SOFFIT, "down");

  for (const [e, from, to] of [
    [east, 2, 54],
    [quaySouth, 2, 30],
    [quayNorth, 2, 21],
    [west, 1.5, 9],
  ] as const)
    for (let u = from; u < to; u += 3.25) {
      b.use(0xd8d8d8, 0xffffff);
      e.face(
        [
          [u - 0.09, SOFFIT - 0.02, -0.96],
          [u + 0.09, SOFFIT - 0.02, -0.96],
          [u + 0.09, SOFFIT - 0.02, -0.78],
          [u - 0.09, SOFFIT - 0.02, -0.78],
        ],
        [0, -1, 0]
      );
    }

  entrance(b, smooth, south);
}

/** The south end's steps, its low walls and the glass roof on posts. */
function entrance(b: ModelBuilder, smooth: Elevation, south: Elevation) {
  b.use(CONCRETE);

  // A landing at the floor's level, and three steps down from it each way.
  for (const e of [smooth, south])
    for (let i = 0; i < 3; i++)
      e.block(
        [e === smooth ? 0.9 : 0, e === smooth ? e.length : 9.4],
        [up(0.6), up(2.1) - i * 0.14],
        -0.55 + i * 0.36,
        IN
      );

  b.use(0x8a8a8a);

  for (const [u, long] of [
    [0.2, 1.1],
    [4.9, 1.1],
  ])
    south.block([u, u + long], [up(0.8), up(2.65)], 1, -0.9);

  b.use(STEEL);

  for (const u of [0.7, 5.4])
    south.block([u - 0.08, u + 0.08], levels(2.6, 5), 0.75, 0.59);

  // It's tilted, in five leaves.
  for (let i = 0; i < 5; i++) {
    const v = -0.5 + i * 0.42;
    b.slab(
      [
        south.at([-0.3, up(5.02), v]),
        south.at([6.6, up(5.02), v]),
        south.at([6.6, up(5.2), v + 0.38]),
        south.at([-0.3, up(5.2), v + 0.38]),
      ],
      [0, 0.04, 0]
    );
  }

  for (const u of [-0.2, 3.1, 6.5])
    south.block([u - 0.05, u + 0.05], levels(4.92, 5.04), 1.65, -0.5);
}

function create() {
  const b = new ModelBuilder();
  const glass = new Panes();

  frame(b, glass);
  quay(b, glass);
  top(b, glass);
  terrace(b, glass);
  rooms(b, WHOLE, 6.15, 9.2, 1);
  rooms(b, WHOLE, 9.46, 12.7, 2);
  rooms(b, WHOLE, 12.96, 16.14, 3);
  rooms(b, TOP, 16.44, 18.95, 4);
  ground(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const ladyElizabeth40: Civic = {
  id: "lady-elizabeth-40",
  name: "40 Lady Elizabeth Lane",
  osm: 1092889905,
  site: [1749000 + EAST, 5428000 + NORTH, GROUND],
  instead: "building",
  create,
};
