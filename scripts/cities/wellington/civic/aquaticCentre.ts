import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { along, flat, type Place, sub, unit } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import { sign, widthOf } from "./letters";
import type { Civic } from "./types";

// Wellington Regional Aquatic Centre, Kilbirnie: the gym wing's glass on its
// field and the open corner of its roof, with a round hole in it, and the way
// in on Kilbirnie Crescent.
//
// All of it is the council's 2022 model's outline and roofs with the parts two
// of ClubActive's photos show put on: one of the gym's corner from the field
// and one of the entrance. One of Holmes's, of the whole of the field side,
// agrees with the first, and shows which of its walls are painted blue. How it
// looks behind the glass is made up, and so is anything round a corner from
// those: how far the windows run along the gym's west wall, and the timber's
// extent. In life the entrance is set back under its canopy. The block here is
// solid to the canopy's edge, so the doors and windows are on its face, and the
// canopy reaches a metre further out.
// The pool hall's long sides are off the council's own photos from the air
// (2022). Trees hide a third of the west one, which goes on the same there.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

const AQUATIC = [1750144.9, 5424710.8, 1.8] as const;

/** Below the ground anywhere round it. */
const DOWN = -1.5;

const WHITE = 0xe0e0e0;
const SOFFIT = 0xf0f0f0;
const PLINTH = 0xb8b8b8;
const TIMBER = 0x545454;
const GAP = 0x3c3c3c;
const METAL = 0xc4c4c4;
const RIB = 0x4a4a4a;
const PLATE = 0x868686;
const LIME = 0xbcbcbc;
const BLUE = 0x7c7c7c;
const DARK = 0x3a3a3a;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const TINTED: Look = { tone: 0.05, day: 0.5, night: 0.12, mesh: 0 };
const CLEAR: Look = { tone: 0.1, day: 0.16, night: 0.08, mesh: 0 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The same each time, and different for each: 0 to 1. */
const roll = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;

/** A straight wall, left to right as it's seen from outside. */
function face(a: Place, b: Place) {
  const way = unit(sub(b, a));
  const out: Place = [-way[1], way[0]];
  const length = Math.hypot(...sub(b, a));

  return {
    a,
    b,
    way,
    out,
    length,
    at: (u: number, off = 0): Place => along(along(a, way, u), out, off),
    /** Somewhere well behind it. */
    behind: along(along(a, way, length / 2), out, -20),
  };
}

type Face = ReturnType<typeof face>;

/** A face `off` m out, from `u` to `v` along and `low` to `high`. */
function sheet(
  b: ModelBuilder,
  f: Face,
  [u, v]: readonly [number, number],
  [low, high]: readonly [number, number],
  off: number,
  end: readonly [number, number] = [low, high]
) {
  const [p, q] = [f.at(u, off), f.at(v, off)];
  b.quad(
    [f.behind[0], (low + high) / 2, f.behind[1]],
    [p[0], low, p[1]],
    [q[0], end[0], q[1]],
    [q[0], end[1], q[1]],
    [p[0], high, p[1]]
  );
}

/** Boards lying along a wall, and the gaps between them. */
function boards(
  b: ModelBuilder,
  f: Face,
  [u, v]: readonly [number, number],
  [low, high]: readonly [number, number],
  off = 0.03
) {
  b.use(TIMBER);
  sheet(b, f, [u, v], [low, high], off);
  b.use(GAP);

  for (let y = low + 0.3; y < high - 0.1; y += 0.3)
    sheet(b, f, [u, v], [y, y + 0.05], off + 0.015);
}

/** An upright box on a wall's line, from `near` to `far` out of it. */
function pier(
  b: ModelBuilder,
  f: Face,
  [u, v]: readonly [number, number],
  [near, far]: readonly [number, number],
  [low, high]: readonly [number, number]
) {
  const corners = [f.at(u, near), f.at(v, near), f.at(v, far), f.at(u, far)];
  b.loft([low, high].map((y) => corners.map(([x, z]): Vec => [x, y, z])));
}

/** Panes along part of a wall, over a lit face where the block is solid. */
function panes(
  glass: PaneBuilder,
  f: Face,
  [u, v]: readonly [number, number],
  [low, high]: readonly [number, number],
  {
    count,
    bay,
    rise = 0,
    off = 0.09,
    end = high,
    look = TINTED,
  }: {
    count: number;
    bay: number;
    rise?: number;
    off?: number;
    /** The head at the far end, where it slopes. */
    end?: number;
    look?: Look;
  }
) {
  const run = straight(f.at(u), f.at(v), count);

  for (let i = 0; i < count; i++)
    glass.bay(run[i], run[i + 1], {
      bay: bay + i,
      off,
      foot: [low, low],
      head: [mix(high, end, i / count), mix(high, end, (i + 1) / count)],
      sill: low,
      rise,
      lookAt: look,
    });
}

// The gym's walls: north on to the field, and round the open corner.
const NORTH = face([3.68, -45.9], [-28.85, -48]);
const PORCH_WEST = face([-29.3, -48], [-26.9, -41.6]);
const PORCH_NORTH = face([-26.9, -41.6], [-35.2, -38.5]);
const WEST = face([-35.12, -38.2], [-28.82, -22.5]);

/** The eave over the field, from its east end to the roof's point. */
const EAVE = face([2.2, -47.27], [-41.1, -50.2]);

/** The soffit's height that far along the eave. */
const under = (u: number) => mix(7.18, 6.4, Math.min(u / 31.5, 1));

/** The middles of the piers on the north wall. */
const PIERS = [3.95, 9.6, 15.35, 21.05, 26.75, 31.75];

/** The holes the bake leaves in it: along, and the head. */
const HOLES = [
  [4.11, 9.18, 6.16],
  [9.91, 14.99, 6.16],
  [15.6, 20.58, 6.06],
  [21.41, 26.27, 5.96],
  [27.21, 31.44, 5.86],
] as const;

const SILL = 0.7;

function north(b: ModelBuilder, glass: PaneBuilder) {
  HOLES.forEach(([l, r, head], i) => {
    const [u, v] = [PIERS[i] + 0.35, PIERS[i + 1] - 0.35];
    const [near, far] = [under(u + 1), under(v + 1)];
    b.use(PLINTH);
    pier(b, NORTH, [u, v], [0, 0.3], [DOWN, SILL]);

    // Over, under and beside the hole.
    b.use(DARK, 0x6a6a6a);
    sheet(b, NORTH, [u, v], [head, near], 0.03, [head, far]);
    b.use(DARK, 0x4a4a4a);
    sheet(b, NORTH, [u, v], [SILL, 2.14], 0.03);

    for (const [from0, to] of [
      [u, l],
      [r, v],
    ])
      if (to > from0) sheet(b, NORTH, [from0, to], [2.14, head], 0.03);

    panes(glass, NORTH, [u, v], [SILL, near], {
      count: 4,
      bay: i * 10,
      rise: 1.8,
      end: far,
    });
  });

  PIERS.forEach((u, i) => {
    const top = under(u + 1);
    b.use(WHITE);
    pier(b, NORTH, [u - 0.36, u + 0.36], [0, 1.17], [DOWN, top]);
    b.use(PLATE);
    pier(
      b,
      NORTH,
      [u - 0.41, u + 0.41],
      [0.12, i % 2 ? 1.42 : 1.22],
      [0.2, 1.55]
    );

    // Every other one has the gutter's pipe down it.
    if (i % 2 === 0) return;
    b.use(WHITE);
    const [x, z] = NORTH.at(u, 1.29);
    b.cylinder([x, 1.5, z], [x, top + 0.1, z], 0.1);
  });
}

/** How deep the gutter is, m. */
const DEEP = 0.78;

/** The gutter along the eave: a quarter round of ribbed metal. */
function gutter(b: ModelBuilder) {
  const profile = (u: number, more = 0): Vec[] => {
    const y = under(u) - 0.02;

    const arc = Array.from({ length: 6 }, (_, i): Vec => {
      const angle = (i / 5) * (Math.PI / 2);
      const [x, z] = EAVE.at(u, 0.03 + (DEEP * 0.6 + more) * Math.sin(angle));

      return [x, y + DEEP - (DEEP + more) * Math.cos(angle), z];
    });

    const [x, z] = EAVE.at(u, 0.03);

    return [...arc, [x, y + DEEP, z]];
  };

  b.use(METAL);
  b.loft([profile(0), profile(31.5), profile(EAVE.length)]);

  // Its ribs, and the brackets at the piers with pipes.
  const strip = (u: number, wide: number, more: number) => {
    const [p, q] = [profile(u, more), profile(u + wide, more)];

    for (let i = 0; i < 5; i++)
      b.quad([p[0][0], 20, p[0][2] + 8], p[i], q[i], q[i + 1], p[i + 1]);
  };

  b.use(RIB);

  for (let u = 0.6; u < EAVE.length - 0.05; u += 1.17) strip(u, 0.06, 0.02);

  for (const u of [PIERS[1], PIERS[3], PIERS[5]]) {
    const at = u - 1.45;
    b.loft([profile(at - 0.2, 0.09), profile(at + 0.2, 0.09)]);
  }

  // The soffit between it and the wall.
  b.use(SOFFIT);
  const [p, q] = [EAVE.at(0.2, -1.25), EAVE.at(31.4, -1.25)];

  const middle = EAVE.at(0);
  flat(
    b,
    [EAVE.at(0.2), EAVE.at(31.4), q, p],
    (x, z) => under(Math.hypot(x - middle[0], z - middle[1])) - 0.025,
    false
  );
}

/** The hole in the roof over the corner. */
const HOLE: Place = [-32.75, -43.65];
const RADIUS = 2.92;

function corner(b: ModelBuilder, glass: PaneBuilder) {
  // The soffit, from the hole's edge out to the walls and the roof's edges.
  const y = 6.375;

  const edge: Place[] = [
    [-41.05, -50.15],
    [-28.9, -49.33],
    [-29.3, -48.02],
    [-26.93, -41.65],
    [-35.2, -38.54],
    [-36.22, -38.15],
  ];

  const angleOf = ([x, z]: Place) => Math.atan2(z - HOLE[1], x - HOLE[0]);

  const angles = [
    ...edge.map(angleOf),
    ...Array.from({ length: 24 }, (_, i) => (i / 24 - 0.5) * 2 * Math.PI),
  ].sort((p, q) => p - q);

  /** Where the edge is, that way from the hole's middle. */
  const reach = (angle: number) => {
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    let far = 0;

    edge.forEach((p, i) => {
      const q = edge[(i + 1) % edge.length];
      const [ex, ez] = sub(q, p);
      const [px, pz] = sub(p, HOLE);
      const cross = dx * ez - dz * ex;
      const k = (px * ez - pz * ex) / cross;
      const t = (px * dz - pz * dx) / cross;

      if (k > 0 && t > -1e-6 && t < 1 + 1e-6) far = Math.max(far, k);
    });

    return far;
  };

  const ring = (angle: number, r: number, h: number): Vec => [
    HOLE[0] + r * Math.cos(angle),
    h,
    HOLE[1] + r * Math.sin(angle),
  ];

  angles.forEach((p, i) => {
    const q = i + 1 < angles.length ? angles[i + 1] : angles[0] + 2 * Math.PI;

    if (q - p < 1e-6) return;
    b.use(SOFFIT, 0x1c1c1c);
    b.quad(
      [HOLE[0], 40, HOLE[1]],
      ring(p, RADIUS, y),
      ring(q, RADIUS, y),
      ring(q, reach(q), y),
      ring(p, reach(p), y)
    );
    b.use(WHITE);
    b.quad(
      ring((p + q) / 2, 40, 6.6),
      ring(p, RADIUS - 0.03, y - 0.02),
      ring(q, RADIUS - 0.03, y - 0.02),
      ring(q, RADIUS - 0.03, 6.97),
      ring(p, RADIUS - 0.03, 6.97)
    );
  });

  // The roof's metal edge down the west side.
  b.use(METAL);
  const side = face([-41.13, -50.25], [-36.2, -38.1]);
  pier(b, side, [0, side.length], [0.02, 0.1], [6.36, 7]);

  // Two floors of glass each way round, and timber where they meet.
  const storeys = (f: Face, [u, v]: [number, number], bay: number) => {
    const count = Math.round((v - u) / 1.25);

    for (let i = 0; i < count; i++) {
      const at: [number, number] = [
        mix(u, v, i / count),
        mix(u, v, (i + 1) / count),
      ];

      const chance = roll(bay + i);
      b.use(DARK, chance > 0.5 ? 0x747474 : 0x565656);
      sheet(b, f, at, [0.1, 2.2], 0.03);
      b.use(DARK, 0x808080);
      sheet(b, f, at, [2.2, 2.95], 0.03);
      b.use(DARK, chance > 0.3 ? 0x6a6a6a : 0x8c8c8c);
      sheet(b, f, at, [2.95, 5.3], 0.03);
      b.use(DARK, 0x9a9a9a);
      sheet(b, f, at, [5.3, y], 0.03);
    }

    panes(glass, f, [u, v], [0.1, 2.95], { count, bay, rise: 2.2 });
    panes(glass, f, [u, v], [3.2, y - 0.02], {
      count,
      bay: bay + 20,
      rise: 1.4,
    });
    b.use(WHITE);
    pier(b, f, [u, v], [0.02, 0.13], [2.95, 3.2]);
  };

  storeys(PORCH_WEST, [0.35, 4.5], 100);
  storeys(PORCH_NORTH, [1.35, 8.4], 140);
  b.use(WHITE);
  pier(b, PORCH_WEST, [-0.05, 0.35], [0, 0.35], [DOWN, y]);
  pier(b, PORCH_WEST, [4.5, 4.95], [0, 0.3], [DOWN, y]);
  pier(b, PORCH_NORTH, [8.4, 8.9], [0, 0.3], [DOWN, y]);
  boards(b, PORCH_WEST, [4.95, 6.82], [DOWN, y]);
  boards(b, PORCH_NORTH, [0.02, 1.35], [DOWN, y]);

  // A glass lobby outside the doors.
  const [l, r, out, high] = [1.87, 3.7, 1.25, 2.75];
  b.use(WHITE);
  pier(b, PORCH_NORTH, [l - 0.05, r + 0.05], [0.1, out + 0.05], [high, 3]);

  for (const u of [l, (l + r) / 2, r])
    pier(b, PORCH_NORTH, [u - 0.05, u + 0.05], [out - 0.1, out], [0, high]);

  panes(glass, PORCH_NORTH, [l, r], [0.05, high], {
    count: 2,
    bay: 180,
    rise: 2.2,
    off: out - 0.05,
    look: CLEAR,
  });
  const [n, w] = [PORCH_NORTH.at(l, 0.12), PORCH_NORTH.at(l, out)];
  const [e, s] = [PORCH_NORTH.at(r, 0.12), PORCH_NORTH.at(r, out)];

  for (const [i, f] of [face(n, w), face(s, e)].entries())
    panes(glass, f, [0, f.length], [0.05, high], {
      count: 1,
      bay: 190 + i * 5,
      rise: 2.2,
      off: 0,
      look: CLEAR,
    });

  // The pier at the roof's point: a box at its head, plate round its foot.
  const post = face([-40.02, -47.92], [-39.55, -48.13]);

  const around = (
    more: number,
    span: readonly [number, number],
    front = more
  ) =>
    pier(
      b,
      post,
      [-more, post.length + more],
      [-1.2 - more, 0.03 + front],
      span
    );

  b.use(WHITE);
  around(0.03, [DOWN, y]);
  const [px, pz] = post.at(post.length / 2, 0.16);
  b.cylinder([px, 1.5, pz], [px, 5.8, pz], 0.1);
  b.use(PLATE);
  around(0.08, [0.2, 1.6], 0.28);
  around(0.12, [5.72, 6.34], 0.34);

  // A low wall between it and the first pier, with glass on posts over it.
  const low = face([-28.55, -48.75], [-39.5, -47.95]);
  const top = 0.72;
  b.use(PLINTH);
  pier(b, low, [0, low.length], [-0.15, 0.1], [DOWN, top]);
  const POSTS = 7;
  b.use(WHITE);

  for (let i = 0; i <= POSTS; i++) {
    const u = mix(0.6, low.length - 0.25, i / POSTS);
    pier(b, low, [u - 0.035, u + 0.035], [-0.05, 0.02], [top, 2.2]);
  }

  panes(glass, low, [0.6, low.length - 0.25], [top + 0.06, 2.15], {
    count: POSTS,
    bay: 200,
    off: 0.06,
    look: CLEAR,
  });

  // The round bed for shrubs beside it.
  const bed: Place = [-40.95, -46.25];

  const round = (h: number, r: number) =>
    Array.from({ length: 20 }, (_, i): Vec => {
      const angle = (i / 20) * 2 * Math.PI;

      return [bed[0] + r * Math.cos(angle), h, bed[1] + r * Math.sin(angle)];
    });

  b.use(BLUE);
  b.loft([round(DOWN, 1.65), round(2.48, 1.65)]);
  b.use(DARK);
  b.polygon([bed[0], 0, bed[1]], round(2.5, 1.45));
}

/** The gym's west wall, and the changing rooms' beside it. */
function west(b: ModelBuilder, glass: PaneBuilder) {
  const { length } = WEST;
  const head = (u: number) => mix(6.76, 7.96, u / length);
  boards(b, WEST, [0, 11.8], [DOWN, 4.7]);
  b.use(DARK, 0x747474);
  sheet(b, WEST, [0, length], [4.7, head(0)], 0.03, [4.7, head(length)]);
  panes(glass, WEST, [0, length], [4.7, head(0)], {
    count: 12,
    bay: 240,
    end: head(length),
  });
  b.use(WHITE);

  for (const u of [0, 5.5, 11, length - 0.35])
    pier(b, WEST, [u, u + 0.35], [0, 0.2], [u < 11 ? DOWN : 4.7, head(u)]);

  // Slats to keep the sun off the first of the windows.
  b.use(TIMBER);

  for (let y = 4.4; y < 6; y += 0.2)
    pier(b, WEST, [2.4, 9.5], [0.75, 0.8], [y, y + 0.1]);
  b.use(WHITE);

  for (const u of [2.4, 5.95, 9.5])
    pier(b, WEST, [u - 0.04, u + 0.04], [0.65, 0.75], [4.3, head(u)]);

  const rooms = [
    face([-32.2, -27.2], [-38.7, -24.6]),
    face([-38.7, -24.6], [-36.7, -19.6]),
  ];

  boards(b, rooms[0], [0.1, rooms[0].length], [DOWN, 2.2]);
  boards(b, rooms[1], [0, rooms[1].length], [DOWN, 3.6]);
  b.use(LIME);
  sheet(b, rooms[0], [0.1, rooms[0].length], [2.2, 4.4], 0.03);
  sheet(b, rooms[1], [0, rooms[1].length], [3.6, 4.4], 0.03);
  b.use(PLATE);

  for (const f of rooms) pier(b, f, [0, f.length], [0, 0.08], [4.4, 4.66]);

  // The wall that stands on its own between those and the entrance.
  const screen = face([-40.1, -23], [-38.4, -18.9]);
  const across: readonly [number, number] = [0, screen.length];
  boards(b, screen, across, [DOWN, 2.55]);
  b.use(LIME);
  sheet(b, screen, across, [2.55, 3.42], 0.03);
  b.use(PLATE);
  pier(b, screen, across, [-0.34, 0.06], [3.42, 3.56]);

  // A timber box at the north wall's other end, with a screen on it.
  const box = face([7.1, -46.03], [4.1, -44.93]);
  const end = face([7.62, -44.6], [7.1, -46.03]);

  for (const f of [box, end]) {
    boards(b, f, [0, f.length], [3.6, 7.05]);
    b.use(BLUE);
    sheet(b, f, [0, f.length], [DOWN, 3.6], 0.03);
  }

  b.use(DARK);
  pier(b, box, [0.6, 2.4], [0.05, 0.2], [4.4, 5.6]);
}

/** The way in: glass, doors and a timber wall under a white canopy. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const front = face([-42.9, -15.05], [-44.22, -6.1]);
  const OUT = 1;
  const roof = 3.5;
  const { length } = front;

  // The canopy: two steps of white edge, boards under it, and its lamps.
  b.use(WHITE);
  pier(b, front, [0.05, length], [0, OUT], [roof + 0.02, roof + 0.4]);
  pier(b, front, [0.05, length], [0, OUT - 0.12], [roof + 0.4, 4.28]);
  b.use(0x6a6a6a, 0x242424);
  flat(
    b,
    [
      front.at(0.1, 0.02),
      front.at(length - 0.05, 0.02),
      front.at(length - 0.05, OUT - 0.05),
      front.at(0.1, OUT - 0.05),
    ],
    roof,
    false
  );
  b.use(LAMP_OFF, LAMP);

  for (let i = 0; i < 6; i++) {
    const [x, z] = front.at(0.9 + i * 1.45, i % 2 ? 0.35 : 0.68);
    b.polygon(
      [x, 40, z],
      Array.from({ length: 6 }, (_, n): Vec => {
        const angle = (n / 6) * 2 * Math.PI;

        return [
          x + 0.11 * Math.cos(angle),
          roof - 0.015,
          z + 0.11 * Math.sin(angle),
        ];
      })
    );
  }

  // The café's windows, dark frames with a pale one round what slides.
  const [u, v] = [0.25, 3.05];
  b.use(WHITE);
  pier(b, front, [u, v], [0, 0.14], [DOWN, 0.5]);

  for (let i = 0; i < 4; i++) {
    const at = [mix(u, v, i / 4), mix(u, v, (i + 1) / 4)] as const;
    b.use(DARK, roll(i + 300) > 0.5 ? 0x7c7c7c : 0x949494);
    sheet(b, front, at, [2.35, roof], 0.03);
    b.use(DARK, roll(i + 310) > 0.5 ? 0x646464 : 0x808080);
    sheet(b, front, at, [0.5, 2.35], 0.03);
  }

  for (const [low, high] of [
    [0.5, 1.15],
    [1.15, 2.35],
    [2.35, roof],
  ])
    panes(glass, front, [u, v], [low, high], { count: 4, bay: 300 });
  b.use(DARK);

  for (const at of [u, (u + v) / 2, v])
    pier(b, front, [at - 0.06, at + 0.06], [0.02, 0.15], [0.5, roof]);
  b.use(WHITE);

  const middle = (u + v) / 2;

  for (const [l, r] of [
    [u + 0.06, middle - 0.06],
    [middle + 0.06, v - 0.06],
  ]) {
    for (const y of [1.12, 2.3])
      pier(b, front, [l, r], [0.05, 0.16], [y, y + 0.08]);

    for (const side of [l, r - 0.07])
      pier(b, front, [side, side + 0.07], [0.05, 0.16], [1.2, 2.3]);
  }

  // Glass doors, the foyer's light behind them and a dark beam over.
  const [l, r] = [3.15, 5.35];
  b.use(0x5a5a5a);
  pier(b, front, [l, r], [0, 0.12], [2.75, roof]);
  b.use(DARK, 0xb0b0b0);
  sheet(b, front, [l, r], [2.1, 2.75], 0.03);
  b.use(DARK, 0x7c7c7c);
  sheet(b, front, [l, r], [DOWN, 2.1], 0.03);
  b.use(DARK, 0x303030);
  sheet(b, front, [mix(l, r, 0.4), mix(l, r, 0.66)], [DOWN, 2.3], 0.045);
  panes(glass, front, [l, r], [-0.3, 2.75], {
    count: 4,
    bay: 320,
    look: CLEAR,
  });

  // The timber wall with the name on it.
  boards(b, front, [5.4, length], [0.55, roof]);
  b.use(WHITE);
  pier(b, front, [5.4, length], [0, 0.08], [DOWN, 0.55]);
  const words = "WELLINGTON REGIONAL AQUATIC CENTRE";
  const size = 3.3 / widthOf(words);
  const [x, z] = front.at(5.65, 0.06);
  b.use(0xb0b0b0);
  sign(b, words, [x, 2.05, z], front.way, { size, weight: 0.16, depth: 0.04 });
  b.use(PLINTH);
  pier(b, front, [5.75, 6.05], [0.04, 0.09], [1.15, 1.75]);

  // The tall metal sign: plates, a screen on it and a pole beside it.
  const sides = [
    face([-43.62, -16.44], [-43.94, -16.02]),
    face([-43.94, -16.02], [-42.9, -15.1]),
    face([-42.8, -15.75], [-43.62, -16.44]),
  ];

  const tops = [
    [6.12, 6.12],
    [6.12, 6.9],
    [6.9, 6.12],
  ];

  sides.forEach((f, i) => {
    const span = [0, f.length] as const;
    b.use(WHITE);
    sheet(b, f, span, [DOWN, 0.7], 0.03);
    b.use(PLATE);
    sheet(b, f, span, [0.7, 2.7], 0.03);
    b.use(METAL);
    sheet(b, f, span, [2.7, tops[i][0]], 0.03, [2.7, tops[i][1]]);
    b.use(RIB);

    for (const y of [0.7, 1.7, 2.7, 3.7, 4.7, 5.7])
      sheet(b, f, span, [y, y + 0.03], 0.04);
  });
  b.use(DARK);
  pier(b, sides[1], [0.2, 1.25], [0.05, 0.2], [1.75, 2.6]);
  b.use(0x2c2c2c, 0x707070);
  sheet(b, sides[1], [0.3, 1.15], [1.85, 2.5], 0.21);
  b.use(WHITE);
  const [fx, fz] = along([-43.94, -16.3], unit([-0.3, -1]), 0.45);
  b.cylinder([fx, DOWN, fz], [fx, 11.4, fz], 0.06);
}

/** The pool hall's long sides: a wall painted blue at its foot, and its ribs. */
function hall(b: ModelBuilder) {
  // To the street the roof's iron comes down over the wall, which has a pale
  // band under it. The changing rooms' roof is in front of its near end.
  const street = face([-22.91, 9.62], [-0.8, 66.3]);
  const { length } = street;
  const near = 20.6;
  b.use(0x626262);
  sheet(b, street, [0, length], [3.95, 8.62], 0.04);
  b.use(0x8e8e8e);

  for (let y = 4.3; y < 8.5; y += 0.42)
    sheet(b, street, [0, length], [y, y + 0.05], 0.055);

  b.use(WHITE);
  pier(b, street, [near, length], [0.02, 0.2], [2.55, 3.95]);
  b.use(BLUE);
  sheet(b, street, [near, length], [DOWN, 2.55], 0.04);
  b.use(WHITE);

  for (let u = 5.6; u < length; u += 7.98)
    pier(
      b,
      street,
      [u - 0.11, u + 0.11],
      [0.02, 0.3],
      [u < near ? 4.45 : 2.3, 8.62]
    );

  // Behind, pale panels between ribs, down to where the blue starts.
  const yard = face([42.3, 49.14], [33.35, 26.62]);
  const across = [0.1, yard.length - 0.1] as const;
  b.use(0xcacaca);
  sheet(b, yard, across, [3.96, 8.7], 0.04);
  b.use(BLUE);
  sheet(b, yard, across, [DOWN, 3.96], 0.04);
  b.use(0xaaaaaa);

  for (let u = 2.2; u < yard.length - 0.3; u += 2)
    sheet(b, yard, [u - 0.02, u + 0.02], [3.96, 8.7], 0.055);

  b.use(WHITE);

  for (const u of [0.3, 7.95, 15.95, yard.length - 0.35])
    pier(b, yard, [u - 0.13, u + 0.13], [0.02, 0.18], [DOWN, 8.7]);

  b.use(0x8e8e8e);
  pier(b, yard, [20.5, 22.1], [0.02, 0.1], [6.8, 7.8]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  north(b, glass);
  gutter(b);
  corner(b, glass);
  west(b, glass);
  entrance(b, glass);
  hall(b);

  return { solid: b.build(), glass: glass.build() };
}

export const aquaticCentre: Civic = {
  id: "aquatic-centre",
  name: "Wellington Regional Aquatic Centre",
  osm: 191157411,
  site: AQUATIC,
  create,
};
