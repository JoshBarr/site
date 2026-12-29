import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sign } from "./letters";
import { along, type Place, sub, unit } from "./plan";
import { type Look, PaneBuilder, type Station } from "./shapes";
import type { Civic } from "./types";

// Karori Pool: only its way in, down the steps under a leaning triangle of a
// canopy at the east corner.
//
// Off two photos of the outside from the top of the steps: the one on the
// Karori Business Association's page for it (undated), square on to the doors,
// and a visitor's on Wanderlog (after 2020), which has the canopy's dark red
// underside, the sign as it is now and the posts' tops. The council's 2022 model
// has the canopy, its end posts and the walls under it, and heights are fitted
// to those: its ceiling's higher over the doors than it looks in life, so
// they're a little taller too. Where the middle post stands is a guess, and so
// is how far the walls either side of the steps go. The rest of the pool was in
// no photo and is left as it was.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

const POOL = [1745814.7, 5428128.5, 171.3] as const;

const WHITE = 0xe6e6e6;

/** The canopy's dark red, and the joints between its sheets. */
const CEILING = 0x3e3e3e;
const EDGE = 0x505050;
const JOINT = 0x9a9a9a;
const BRACKET = 0x747474;

/** The blue of the sign and of the panel over the doors. */
const PANEL = 0x8c8c8c;
const POST = 0x969696;
const FRAME = 0x464646;
const IRON = 0xb4b4b4;
const CONCRETE = 0xa2a2a2;
const RAIL = 0x8a8a8a;
const ROOM = 0x3a3a3a;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const CLEAR: Look = { tone: 0.03, day: 0.2, night: 0.06, mesh: 0 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A straight wall, left to right as it's seen from outside. */
function face(a: Place, b: Place) {
  const way = unit(sub(b, a));
  const out: Place = [-way[1], way[0]];

  return {
    length: Math.hypot(...sub(b, a)),
    /** A place on it: along, up and out. */
    at(u: number, y: number, off = 0.03): Vec {
      const [x, z] = along(along(a, way, u), out, off);

      return [x, y, z];
    },
    station: (u: number): Station => ({ at: along(a, way, u), out }),
    way,
  };
}

type Face = ReturnType<typeof face>;

type Pair = readonly [number, number];

const DOORS = face([12, 18.5], [12.5, 16]);
const RETURN = face([12.5, 16], [14.9, 15.1]);
const FRONT = face([14.9, 15.1], [13.7, 11.8]);
const LEAN_TO = face([15.7, 11.1], [14, 6.3]);
const LEAN_TO_END = face([13.7, 11.8], [15.7, 11.1]);

/** An upright panel on a wall, its top as high as `high` at each end. */
function panel(
  b: ModelBuilder,
  f: Face,
  [l, r]: Pair,
  [low, high]: readonly [number, Pair],
  off = 0.03
) {
  b.quad(
    f.at((l + r) / 2, low, off - 5),
    f.at(l, low, off),
    f.at(r, low, off),
    f.at(r, high[1], off),
    f.at(l, high[0], off)
  );
}

/** A box on a wall. */
function block(
  b: ModelBuilder,
  f: Face,
  [l, r]: Pair,
  [low, high]: Pair,
  [near, far]: Pair
) {
  b.loft(
    [near, far].map((off) => [
      f.at(l, low, off),
      f.at(r, low, off),
      f.at(r, high, off),
      f.at(l, high, off),
    ])
  );
}

/** Iron with its waves level, up to a top that may slope up to the right. */
function iron(b: ModelBuilder, f: Face, low: number, [left, right]: Pair) {
  const WAVE = 0.17;
  const rise = right - left;
  b.use(IRON);

  for (let y = low; y < right - 0.02; y += WAVE) {
    const top = Math.min(y + WAVE, right);

    const start = (up: number) =>
      up <= left ? 0 : (f.length * (up - left)) / rise;

    const middle = (y + top) / 2;

    for (const [from, to, near, far] of [
      [y, middle, 0.02, 0.06],
      [middle, top, 0.06, 0.02],
    ])
      b.quad(
        f.at(f.length / 2, middle, -5),
        f.at(start(from), from, near),
        f.at(f.length, from, near),
        f.at(f.length, to, far),
        f.at(start(to), to, far)
      );
  }
}

/** Where the glass stands, and the bars across it. */
const FLOOR = 0.1;
const BAR = 2.12;
const HEAD = 3;

/** The doors with a light over each, and the glass round the corner from them. */
function doors(b: ModelBuilder, glass: PaneBuilder) {
  const { length } = DOORS;
  b.use(PANEL);
  panel(b, DOORS, [0, length], [HEAD, [4.12, 5.1]]);

  const bays: [Face, Pair][] = [
    [DOORS, [0.28, 1.02]],
    [DOORS, [1.02, 1.79]],
    [DOORS, [1.79, 2.5]],
    [RETURN, [0.06, 0.5]],
    [RETURN, [0.5, 0.94]],
  ];

  bays.forEach(([f, [l, r]], i) => {
    // The shop's wall behind, over a darker floor.
    b.use(ROOM, 0x5c5c5c);
    panel(b, f, [l, r], [FLOOR - 0.6, [1.2, 1.2]], 0.03);
    b.use(ROOM, 0xa8a8a8);
    panel(b, f, [l, r], [1.2, [HEAD, HEAD]], 0.03);
    b.use(ROOM, 0x303030);
    // Something on its hangers.
    panel(b, f, [mix(l, r, 0.55), mix(l, r, 0.82)], [2.42, [2.86, 2.86]], 0.04);

    for (const [low, high] of [
      [FLOOR, BAR],
      [BAR + 0.2, HEAD],
    ])
      glass.bay(f.station(l), f.station(r), {
        bay: i * 2 + (low > 1 ? 1 : 0),
        off: 0.09,
        foot: [low, low],
        head: [high, high],
        lookAt: CLEAR,
      });
  });

  b.use(FRAME);
  block(b, DOORS, [0, 0.28], [FLOOR - 0.6, HEAD], [0.02, 0.16]);

  for (const [f, uprights, right] of [
    [DOORS, [1.02, 1.79, 2.5], length],
    [RETURN, [0.06, 0.5, 0.94], 0.98],
  ] as const) {
    for (const u of uprights)
      block(b, f, [u - 0.04, u + 0.04], [FLOOR - 0.6, HEAD], [0.03, 0.13]);

    for (const [low, high] of [
      [BAR, BAR + 0.08],
      [BAR + 0.15, BAR + 0.23],
      [HEAD - 0.08, HEAD + 0.04],
    ])
      block(b, f, [0.04, right], [low, high], [0.03, 0.13]);
    b.use(POST);
    panel(b, f, [0.04, right], [BAR + 0.06, [BAR + 0.17, BAR + 0.17]], 0.1);
    b.use(FRAME);
  }

  // The waves on them.
  b.use(0xdcdcdc, 0x585858);

  for (const [from, to, rows] of [
    [1.1, 1.75, 7],
    [0.36, 0.96, 6],
    [1.84, 2.08, 4],
  ])
    for (let row = 0; row < rows; row++) {
      const y = 1.55 - row * 0.14 * (rows === 4 ? 1.8 : 1);
      const steps = Math.round((to - from) / 0.06);

      const point = (i: number, up: number) => {
        const u = mix(from, to, i / steps);

        return DOORS.at(u, y + 0.025 * Math.sin(u * 26) + up, 0.115);
      };

      for (let i = 0; i < steps; i++)
        b.quad(
          DOORS.at(1.2, y, -5),
          point(i, 0),
          point(i + 1, 0),
          point(i + 1, 0.035),
          point(i, 0.035)
        );
    }
}

/** The walls round it: ribbed iron over concrete, with the sign across. */
function walls(b: ModelBuilder) {
  iron(b, RETURN, HEAD, [5.1, 5.28]);
  iron(b, FRONT, HEAD, [5.3, 6.6]);
  iron(b, LEAN_TO_END, 2.4, [6.45, 6.45]);
  iron(b, LEAN_TO, 2.4, [6.45, 6.45]);
  b.use(CONCRETE);
  panel(b, RETURN, [0.98, RETURN.length], [-0.6, [HEAD, HEAD]], 0.05);
  panel(b, FRONT, [0, FRONT.length], [0, [HEAD, HEAD]], 0.05);
  b.use(WHITE);
  // White trim at the corners, along the foot and over the lean-to.
  block(b, FRONT, [-0.03, 0.05], [HEAD - 0.1, 5.25], [0, 0.09]);
  block(b, FRONT, [0, FRONT.length], [HEAD - 0.12, HEAD], [0.03, 0.1]);
  block(b, RETURN, [0.98, RETURN.length], [HEAD - 0.12, HEAD], [0.03, 0.1]);
  block(b, LEAN_TO, [-0.05, 0.05], [2, 6.45], [0, 0.09]);
  block(b, LEAN_TO, [-0.1, LEAN_TO.length + 0.1], [6.42, 6.58], [0, 0.12]);
  block(b, LEAN_TO_END, [0, LEAN_TO_END.length], [6.42, 6.58], [0, 0.12]);

  // A lamp by the doors.
  b.use(LAMP_OFF, LAMP);
  block(b, RETURN, [0.45, 0.63], [4, 4.34], [0.05, 0.14]);

  // The heat pump on its bracket, and the round lamp up beside it.
  b.use(WHITE);
  block(b, FRONT, [0.1, 0.9], [3.2, 3.77], [0.16, 0.48]);
  disc(b, [1.02, 4.02], 0.14, 0.16);
  b.use(0x6e6e6e);
  disc(b, [0.4, 3.485], 0.23, 0.49);

  // The sign, out in front of the corner and past it, hung from the canopy.
  const [left, right] = [-0.85, 1.95];
  b.use(PANEL);
  block(b, FRONT, [left, right], [4.42, 4.76], [0.44, 0.56]);
  b.use(0xc4c4c4);

  for (const u of [-0.3, 1.25]) {
    const [x, y, z] = FRONT.at(u, 4.74, 0.5);
    b.cylinder([x, y, z], [x, under(x, z), z], 0.035);
  }

  b.use(WHITE, 0x202020);
  sign(b, "Karori Pool", FRONT.at(left + 0.1, 4.5, 0.57), FRONT.way, {
    size: 0.19,
    weight: 0.26,
    depth: 0.015,
  });
}

/** A round face on the front wall. */
function disc(b: ModelBuilder, [u, y]: Pair, radius: number, off: number) {
  const ring = Array.from({ length: 12 }, (_, i): Vec => {
    const angle = (i / 12) * Math.PI * 2;

    return FRONT.at(
      u + radius * Math.cos(angle),
      y + radius * Math.sin(angle),
      off
    );
  });

  b.polygon(FRONT.at(u, y, -5), ring);
}

/** The council's canopy's underside, corner by corner. */
const CANOPY: Record<"a" | "b" | "c" | "d" | "e" | "f" | "g", Vec> = {
  a: [19.75, 6.1, 12.25],
  b: [14.25, 6.1, 13.1],
  c: [14.95, 5.3, 15.1],
  d: [12.55, 5.1, 16],
  e: [12.05, 4.1, 18.5],
  f: [10.4, 4, 19.05],
  g: [10.25, 3, 21.95],
};

/** How far down the canopy's slope a place is from its high end, m. */
const down = (x: number, z: number) => {
  const [ax, , az] = CANOPY.a;
  const [wx, wz] = unit([CANOPY.b[0] - ax, CANOPY.b[2] - az]);

  return (z - az) * -wx + (x - ax) * wz;
};

/** How high the canopy's underside is at a place. */
const under = (x: number, z: number) => {
  const { a, g } = CANOPY;

  return mix(a[1], g[1], down(x, z) / down(g[0], g[2])) - 0.05;
};

function canopy(b: ModelBuilder) {
  const { a, b: near, c, d, e, f, g } = CANOPY;
  const ABOVE: Vec = [14, 40, 16];
  const below = ([x, y, z]: Vec, by: number): Vec => [x, y - by, z];

  const sheets = [
    [a, near, c],
    [a, c, e],
    [c, d, e],
    [a, e, g],
    [e, f, g],
  ];

  b.use(CEILING, 0x0c0c0c);

  for (const [p, q, r] of sheets)
    b.triangle(ABOVE, below(p, 0.05), below(q, 0.05), below(r, 0.05));

  // The joints run level across it, a sheet's width apart.
  b.use(JOINT);

  for (let from = 0.9; from < 8; from += 1.2)
    for (const corners of sheets) {
      const cut = (at: number) =>
        corners.flatMap((p, i): Vec[] => {
          const q = corners[(i + 1) % 3];
          const [s, t] = [down(p[0], p[2]), down(q[0], q[2])];

          if (s < at === t < at) return [];
          const k = (at - s) / (t - s);

          return [
            [mix(p[0], q[0], k), mix(p[1], q[1], k) - 0.06, mix(p[2], q[2], k)],
          ];
        });

      const [start, end] = [cut(from), cut(from + 0.025)];

      if (start.length < 2 || end.length < 2) continue;

      // Each cut goes round the sheet the same way, so its ends match.
      b.quad(ABOVE, start[0], start[1], end[1], end[0]);
    }

  // Its edges, along the steps and across the high end.
  b.use(EDGE);

  for (const [p, q] of [
    [g, a],
    [a, near],
  ]) {
    const way = unit([q[0] - p[0], q[2] - p[2]]);
    const [x, z] = [-way[1], way[0]];

    const edge = ([px, py, pz]: Vec, off: number): Vec[] =>
      [
        [off, -0.1],
        [off, 0.26],
      ].map(([k, up]) => [px + x * k, py + up, pz + z * k]);

    const [p0, p1] = [edge(p, -0.02), edge(p, 0.1)];
    const [q0, q1] = [edge(q, -0.02), edge(q, 0.1)];
    b.loft([
      [p0[0], p0[1], p1[1], p1[0]],
      [q0[0], q0[1], q1[1], q1[0]],
    ]);
  }

  // Round posts, each with a bracket on its head: the end two go round the
  // block's, which run on up to the canopy.
  const posts: readonly [x: number, z: number, foot: number, top: number][] = [
    [18.16, 13.42, 1.6, 5.72],
    [14.9, 16.92, 0.3, 4.42],
    [10.45, 21.3, -1, 3.08],
  ];

  b.sides = 14;

  for (const [x, z, foot, top] of posts) {
    const head = top - 0.45;
    b.use(POST);
    b.cylinder([x, foot, z], [x, head, z], 0.385);
    b.use(0x828282);

    for (let y = foot + 0.4; y < head - 0.1; y += 0.4)
      b.cylinder([x, y, z], [x, y + 0.012, z], 0.387);
    b.use(BRACKET);

    if (z !== posts[1][1]) {
      b.cylinder([x, head, z], [x, top + 0.02, z], 0.375);
      continue;
    }

    // A plate that narrows as it goes up to the edge.
    b.loft(
      [
        [head, 0.17],
        [under(x, z), 0.06],
      ].map(([y, half]): Vec[] => [
        [x - half, y, z - 0.05],
        [x + half, y, z - 0.05],
        [x + half, y, z + 0.05],
        [x - half, y, z + 0.05],
      ])
    );
  }

  b.sides = 8;
}

/** Low concrete walls either side of the steps, and their rails. */
function steps(b: ModelBuilder) {
  /** Each corner of a wall's line, and how high its top is there. */
  type Line = readonly Vec[];

  const lowWall = (line: Line, half: number) => {
    b.use(CONCRETE);
    line.slice(1).forEach((q, i) => {
      const p = line[i];
      const [x, z] = unit([q[0] - p[0], q[2] - p[2]]);

      b.loft(
        [p, q].map(([px, py, pz]): Vec[] => [
          [px - z * half, py - 2, pz + x * half],
          [px + z * half, py - 2, pz - x * half],
          [px + z * half, py, pz - x * half],
          [px - z * half, py, pz + x * half],
        ])
      );
    });
  };

  const rail = (line: Line, up: number, posts: number) => {
    b.use(RAIL);
    line.slice(1).forEach((q, i) => {
      const p = line[i];

      const lift = (t: number, h: number): Vec => [
        mix(p[0], q[0], t),
        mix(p[1], q[1], t) + h,
        mix(p[2], q[2], t),
      ];

      b.sides = 6;
      b.cylinder(lift(0, up), lift(1, up), 0.03);
      const count = Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / posts);

      b.sides = 3;

      for (let k = 0; k <= count; k++)
        b.cylinder(lift(k / count, 0), lift(k / count, up), 0.014);
    });
    b.sides = 8;
  };

  // The bed's side: from the corner of the building up past the end post.
  const bed: Line = [
    [15.05, 3, 14.85],
    [17.7, 3.05, 12.85],
    [20.4, 2.9, 11.95],
  ];

  lowWall(bed, 0.12);
  // Its rail follows the steps down to the doors.
  b.use(FRAME);
  b.sides = 6;

  const hand: Line = [
    [20.3, 3.1, 12.2],
    [17.75, 2.95, 13.02],
    [15.15, 2.2, 15],
    [13.6, 1.25, 15.72],
  ];

  hand.slice(1).forEach((q, i) => b.cylinder(hand[i], q, 0.035));
  b.sides = 8;

  // The other side, between the steps and the ramp.
  const ramp: Line = [
    [18.5, 2.6, 15.3],
    [15, 1.75, 18.4],
    [13.6, 1.1, 19.5],
  ];

  lowWall(ramp, 0.12);
  rail(ramp, 0.75, 0.16);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  doors(b, glass);
  walls(b);
  canopy(b);
  steps(b);

  return { solid: b.build(), glass: glass.build() };
}

export const karoriPool: Civic = {
  id: "karori-pool",
  name: "Karori Pool",
  osm: 587376752,
  site: POOL,
  create,
};
