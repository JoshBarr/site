import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Public Trust Building on the corner of Stout Street and Lambton Quay,
// John Campbell's, opened in 1909: a round tower with a copper dome over the
// door, three pavilions of paired columns under arched gables, and brick with
// quoined windows between them, all on a base of cut stone.
//
// The council's 2022 model has the walls, the gables' outlines, the dormers
// and the dome as a lump. Where everything goes along Stout Street and how
// high was measured off the council's aerial photos (2022). What it looks like
// is from photos on Wikimedia Commons: the corner's, the dome's, the doorway's
// and Lambton Quay's by Michal Klajban (2014) and Stout Street's by Daderot
// (2024). Lambton Quay's pavilion has a tree and wires before it from the air,
// so it's Stout Street's over again, as it looks to be. The base is a metre or
// so taller than in life, to reach the scene's pavement. The carving is only
// hinted at. The walls behind and against the neighbours are left plain.

const STONE = 0x9e9e9e;
const PALE = 0xaeaeae;
const JOINT = 0x787878;
const BRICK = 0x666666;
const FRIEZE = 0x808080;
const COPPER = 0x868686;
const RIB = 0x969696;
const DARK = 0x3e3e3e;
const POLISHED = 0x6c6c6c;

const DOWN = -2.2;

/** Up the walls: the base's ledge and cornice, and the main cornice. */
const LEDGE = 2.6;
const CORNICE: Span = [7.55, 8.15];
const TOP = 19.35;

const FIRST: Span = [8.85, 11];
const SECOND: Span = [12.85, 15.1];
const THIRD: Span = [17.25, 19.2];

const around = (u: number, half: number): Span => [u - half, u + half];

const BASE_CORNICE: Span[] = [
  [0, CORNICE[0]],
  [0.28, 7.7],
  [0.6, 7.86],
  [0.62, 8],
  [0, CORNICE[1]],
];

const MAIN_CORNICE: Span[] = [
  [0, 19.2],
  [0.26, 19.5],
  [0.72, 19.62],
  [0.78, 19.85],
  [0, 20.02],
];

/** A column's near half, `v` m out from the wall to its middle. */
function post(
  wall: Elevation,
  [u, v]: Span,
  [low, high]: Span,
  radius: number
) {
  const line = [-1, -0.62, 0, 0.62, 1].map((t): Span => [
    u + t * radius,
    v + Math.sqrt(1 - t * t) * radius,
  ]);

  for (let i = 1; i < line.length; i++) {
    const [[p, near], [q, far]] = [line[i - 1], line[i]];

    wall.face(
      [
        [p, low, near],
        [q, low, far],
        [q, high, far],
        [p, high, near],
      ],
      [(p + q) / 2 - u, 0, (near + far) / 2 - v]
    );
  }
}

/** The front of something long, its top and its underside, with no ends. */
const bar = (
  wall: Elevation,
  span: Span,
  [low, high]: Span,
  v: number,
  back = 0
) =>
  wall.moulding(
    span,
    [
      [back, low],
      [v, low],
      [v, high],
      [back, high],
    ],
    false
  );

/** A flat patch on a wall. */
const patch = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** A flat ring of stones round an arch, `wide` m. */
function ring(wall: Elevation, hole: Opening, wide: number, v: number) {
  const line = head(hole);
  const middle = (hole.u[0] + hole.u[1]) / 2;
  const half = hole.u[1] - middle;
  const spring = line[0][1];

  const over = line.map(([u, y]): Span => [
    middle + ((u - middle) * (half + wide)) / half,
    spring + ((y - spring) * (half + wide)) / half,
  ]);

  for (let i = 1; i < line.length; i++)
    wall.face(
      [line[i - 1], line[i], over[i], over[i - 1]].map(
        ([u, y]) => [u, y, v] as const
      ),
      [0, 0, 1]
    );
}

/** A round-headed window on a wall `v` m out, in a ring of stones. */
function archway(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  v: number,
  {
    across = 2,
    rise = 1.25,
    wide = 0.4,
    behind = STONE,
  }: { across?: number; rise?: number; wide?: number; behind?: number } = {}
) {
  const { b } = wall;
  const line = head(hole);
  const [l, r] = hole.u;
  const top = hole.y[1];

  wall.glaze(glass, hole, { v: v + 0.06, across, rise, lit: 0.7, glow: 0x90 });

  // The wall over the glass's corners.
  b.use(behind);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const side = p[0] + q[0] < l + r ? l : r;

    wall.face(
      [
        [side, top, v + 0.07],
        [p[0], p[1], v + 0.07],
        [q[0], q[1], v + 0.07],
      ],
      [0, 0, 1]
    );
  }

  b.use(PALE);
  ring(wall, hole, wide, v + 0.09);
}

/** The base's openings: round heads, on a sill a head's height up. */
const arch = (u: number, half = 0.76, foot = 2.95): Opening => ({
  u: around(u, half),
  y: [foot, 6.65],
  rise: half,
});

/** The base: a plinth, cut stone with its joints, and a cornice over it. */
function base(
  wall: Elevation,
  glass: PaneBuilder,
  arches: Opening[],
  [l, r]: Span = [0, wall.length]
) {
  const { b } = wall;
  const doors = arches.filter((hole) => hole.y[0] < 2);

  let from = l;
  b.use(STONE);

  for (const [to, next] of [...doors.map((hole) => hole.u), [r, r]]) {
    wall.block([from, to], [DOWN, LEDGE - 0.2], 0.3, 0, "upright");
    wall.block([from, to], [LEDGE - 0.2, LEDGE], 0.38);
    from = next;
  }

  patch(wall, [l, r], [LEDGE, CORNICE[0]], 0.16);

  for (const hole of arches) {
    archway(wall, glass, hole, 0.16);
    patch(wall, around((hole.u[0] + hole.u[1]) / 2, 0.16), [6.62, 7.6], 0.3);
  }

  // The joints between the courses, clear of the arches.
  b.use(JOINT);

  for (let y = LEDGE + 0.45; y < CORNICE[0] - 0.2; y += 0.95) {
    const cuts = y < 7 ? arches.map((hole) => hole.u) : [];

    let left = l;

    for (const [to, next] of [...cuts, [r, r]]) {
      if (to - left > 0.3) patch(wall, [left, to], [y, y + 0.07], 0.17);

      left = next;
    }
  }

  b.use(PALE);
  wall.moulding([l - 0.3, r + 0.3], BASE_CORNICE);
}

/** A square-headed window in brick, its jambs of long and short stones. */
function quoined(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  v: number,
  crown: "gable" | "arch" | "flat"
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, top] = hole.y;
  const middle = (l + r) / 2;

  wall.glaze(glass, hole, { v: v + 0.07, across: 2, rise: (top - low) / 2 });
  b.use(STONE);
  wall.block([l - 0.2, l], [low, top], v + 0.12, 0, "upright");
  wall.block([r, r + 0.2], [low, top], v + 0.12, 0, "upright");
  wall.moulding(
    [l - 0.34, r + 0.34],
    [
      [v + 0.2, low - 0.2],
      [v + 0.2, low],
      [v, low],
    ],
    false
  );

  const stone = (top - low) / 7;

  for (let i = 1; i < 7; i += 2)
    for (const [from, to] of [
      [l - 0.42, l - 0.2],
      [r + 0.2, r + 0.42],
    ])
      patch(
        wall,
        [from, to],
        [low + stone * i, low + stone * (i + 1)],
        v + 0.12
      );

  patch(wall, [l - 0.42, r + 0.42], [top, top + 0.3], v + 0.14);

  if (crown === "flat") return;
  b.use(PALE);
  bar(wall, [l - 0.5, r + 0.5], [top + 0.3, top + 0.4], v + 0.3, v);

  if (crown === "gable") {
    wall.shape(
      [
        [l - 0.5, top + 0.4],
        [r + 0.5, top + 0.4],
        [middle, top + 0.92],
      ],
      v + 0.3
    );
    b.use(JOINT);
    wall.face(
      [
        [l - 0.1, top + 0.47, v + 0.31],
        [r + 0.1, top + 0.47, v + 0.31],
        [middle, top + 0.76, v + 0.31],
      ],
      [0, 0, 1]
    );

    return;
  }

  wall.shape(
    head({
      u: [l - 0.45, r + 0.45],
      y: [top, top + 0.85],
      rise: 0.45,
    }),
    v + 0.3
  );
}

/** Between the pavilions: brick, quoined windows, and columns at the top. */
function link(
  wall: Elevation,
  glass: PaneBuilder,
  {
    windows,
    attic,
    columns,
    first = FIRST,
  }: { windows: number[]; attic: number[]; columns: number[]; first?: Span }
) {
  const { b, length } = wall;
  const whole: Span = [0, length];

  const lower = windows.flatMap((u): Opening[] => [
    { u: around(u, 0.46), y: first },
    { u: around(u, 0.46), y: SECOND },
  ]);

  const upper = attic.map((u): Opening => ({ u: around(u, 0.45), y: THIRD }));

  b.use(BRICK);
  patch(wall, whole, [CORNICE[1], 15.35], 0.1);
  patch(wall, whole, [17, TOP], 0.06);

  lower.forEach((hole) =>
    quoined(wall, glass, hole, 0.1, hole.y === SECOND ? "flat" : "gable")
  );

  b.use(PALE);
  wall.moulding(whole, [
    [0, 12.3],
    [0.24, 12.36],
    [0.24, 12.56],
    [0, 12.62],
  ]);
  wall.moulding(whole, [
    [0, 15.35],
    [0.22, 15.35],
    [0.36, 15.6],
    [0.36, 15.75],
    [0.16, 15.8],
    [0.16, 16.85],
    [0.42, 16.95],
    [0.42, 17.12],
    [0, 17.16],
  ]);

  for (const hole of upper)
    wall.glaze(glass, hole, { v: 0.13, across: 2, rise: 0.98 });

  // The columns stand clear of the glass, on the ledge.
  b.use(PALE);

  for (const u of columns) {
    post(wall, [u, 0.22], [17.12, 18.95], 0.18);
    patch(wall, around(u, 0.26), [18.95, 19.22], 0.42);
  }

  wall.moulding(whole, MAIN_CORNICE);
  wall.row([0.1, length - 0.1], [19.38, 19.56], 0.5, 1.6, 0.6, 0.2);
}

/** A band of facets that stands out in a bow, `half` m each side of `u`. */
function bow(
  wall: Elevation,
  u: number,
  half: number,
  [low, high]: Span,
  [near, far]: Span
) {
  const line = Array.from({ length: 6 }, (_, i): Span => {
    const t = i / 2.5 - 1;

    return [u + t * half, near + (far - near) * (1 - t * t)];
  });

  for (let i = 1; i < line.length; i++) {
    const [[p, v], [q, w]] = [line[i - 1], line[i]];

    wall.face(
      [
        [p, low, v],
        [q, low, w],
        [q, high, w],
        [p, high, v],
      ],
      [0, 0, 1]
    );
  }

  for (const [y, up] of [
    [low, -1],
    [high, 1],
  ])
    wall.face(
      [
        [u + half, y, 0],
        [u - half, y, 0],
        ...line.map(([p, v]) => [p, y, v] as const),
      ],
      [0, up, 0]
    );
}

/** A pavilion: two pairs of giant columns, and an arched gable over them. */
function pavilion(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const c = length / 2;
  const whole: Span = [0, length];

  base(wall, glass, [arch(c - 1.57), arch(c + 1.57)]);

  const first = [-1.42, 0, 1.42].map((off): Opening => ({
    u: around(c + off, 0.42),
    y: [8.75, 11.1],
  }));

  const second = [-1, 1].map((off): Opening => ({
    u: around(c + off, 0.5),
    y: [13.4, 15.75],
  }));

  const big: Opening = { u: around(c, 1.36), y: [17.35, 20.4], rise: 1.36 };

  b.use(STONE);
  patch(wall, whole, [CORNICE[1], 13.3], 0.1);
  b.use(BRICK);
  patch(wall, whole, [13.3, 20.5], 0.1);

  for (const hole of [...first, ...second])
    wall.glaze(glass, hole, { v: 0.17, across: 2, rise: 1.18 });

  // Squat columns between the three windows, and stones by the two.
  b.use(PALE);

  for (const off of [-0.71, 0.71]) {
    post(wall, [c + off, 0.22], [8.6, 10.95], 0.18);
    wall.block(around(c + off, 0.24), [10.95, 11.2], 0.46, 0, "hung");
  }

  bar(wall, around(c, 2.4), [8.4, 8.62], 0.42);

  b.use(STONE);
  wall.block(around(c, 0.36), [13.3, 15.75], 0.22, 0.1, "upright");

  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++)
      patch(
        wall,
        side < 0
          ? [c - 1.76 - (i % 2) * 0.24, c - 1.52]
          : [c + 1.52, c + 1.76 + (i % 2) * 0.24],
        [13.4 + i * 0.6, 14 + i * 0.6],
        0.16
      );

  bar(wall, around(c, 2.05), [15.75, 16.2], 0.26);
  bar(wall, around(c, 2.2), [16.2, 16.42], 0.5);

  // The big arch, its stones, and the ledge under it.
  b.use(PALE);
  archway(wall, glass, big, 0.1, {
    across: 4,
    rise: 1.02,
    wide: 0.45,
    behind: BRICK,
  });
  patch(wall, [big.u[0] - 0.45, big.u[0]], [17.35, 19.04], 0.19);
  patch(wall, [big.u[1], big.u[1] + 0.45], [17.35, 19.04], 0.19);
  bar(wall, around(c, 1.9), [17.05, 17.35], 0.46);
  wall.shape(
    [
      [c - 0.2, 20.3],
      [c + 0.2, 20.3],
      [c + 0.32, 21.15],
      [c - 0.32, 21.15],
    ],
    0.5,
    0.1
  );

  // The bowed front under the two windows.
  b.use(STONE);
  bow(wall, c, 2.55, [11.5, 12.85], [0.16, 0.56]);
  b.use(PALE);
  bow(wall, c, 2.6, [12.85, 13.12], [0.34, 0.86]);
  wall.disc(c, 12.2, 0.36, 0.62, { sides: 6 });

  for (const side of [-1, 1]) {
    const pair: Span = side < 0 ? [c - 4.6, c - 2.5] : [c + 2.5, c + 4.6];
    const middle = (pair[0] + pair[1]) / 2;

    // Carved brackets, the pedestals they carry, and the columns on those.
    b.use(STONE);
    wall.block(pair, [CORNICE[1], 11.6], 0.32, 0.1, "hung");
    b.use(PALE);
    wall.moulding(around(middle, 0.62), [
      [0.32, 8.7],
      [0.44, 8.8],
      [0.56, 9.7],
      [0.92, 10.9],
      [0.96, 11.6],
      [0.32, 11.6],
    ]);
    b.use(JOINT);
    wall.disc(middle, 9.35, 0.33, 0.6, { sides: 8 });
    b.use(STONE);
    wall.block(pair, [11.6, 13], 1, 0, "hung");
    b.use(PALE);
    wall.block(pair, [13, 13.4], 1.12);

    for (const off of [-0.52, 0.52]) {
      const u = middle + off;

      post(wall, [u, 0.6], [13.4, 13.65], 0.4);
      post(wall, [u, 0.58], [13.65, 18.75], 0.32);
      wall.block(around(u, 0.42), [18.75, TOP], 1.04, 0.1, "hung");
    }

    wall.moulding(
      [pair[0] - 0.12, pair[1] + 0.06],
      [
        [0.1, TOP],
        [1.02, TOP],
        [1.08, 20.1],
        [1.5, 20.25],
        [1.52, 20.5],
        [0.1, 20.55],
      ]
    );
  }

  // The gable: its face, the hood over it, and the round window in it.
  const gable: Opening = { u: around(c, 4.45), y: [20.5, 22.85], rise: 2.35 };

  b.use(STONE);
  wall.face(
    head(gable).map(([u, y]) => [u, y, 0.2] as const),
    [0, 0, 1]
  );
  b.use(PALE);
  wall.band(head(gable), 0.6, 1.3, -0.4);

  b.use(PALE);
  wall.disc(c, 21.72, 0.72, 0.28, { sides: 8 });
  b.use(DARK, 0x101010);
  wall.disc(c, 21.72, 0.48, 0.3, { sides: 8 });
  b.use(PALE);

  // Swags of fruit and leaves each side of it.
  for (const side of [-1, 1])
    for (const [off, y, radius] of [
      [1.05, 21.35, 0.4],
      [1.75, 21, 0.32],
      [2.4, 20.95, 0.22],
    ])
      wall.disc(c + side * off, y, radius, 0.32, { sides: 6 });
}

/** The tower's middle, and the way its door faces, a quarter of the way round. */
const TOWER: Place = [-9.2, 8.8];
const AXIS = (116 * Math.PI) / 180;
const ROUND = 4.56;

/** Which way is out at an angle to the right of the door, in degrees. */
function outward(angle: number): Place {
  const turned = AXIS - (angle * Math.PI) / 180;

  return [Math.cos(turned), Math.sin(turned)];
}

const spot = (angle: number, radius: number, y: number): Vec => {
  const [x, z] = outward(angle);

  return [TOWER[0] + x * radius, y, TOWER[1] + z * radius];
};

/** An outline of [radius, up], from its foot round to its top, turned. */
function turn(
  b: ModelBuilder,
  outline: Span[],
  [from, to]: Span = [-84, 84],
  steps = 8
) {
  for (let i = 0; i < steps; i++) {
    const [p, q] = [i, i + 1].map((k) => from + ((to - from) * k) / steps);
    const middle = (p + q) / 2;

    for (let k = 1; k < outline.length; k++) {
      const [[r, y], [s, z]] = [outline[k - 1], outline[k]];

      b.quad(
        spot(middle, (r + s) / 2 - (z - y), (y + z) / 2 - (r - s)),
        spot(p, r, y),
        spot(q, r, y),
        spot(q, s, z),
        spot(p, s, z)
      );
    }
  }
}

/** A flat bit of wall `half` m each side of an angle, square to it. */
function facet(b: ModelBuilder, angle: number, half: number, radius: number) {
  const [x, z] = outward(angle);
  const [cx, , cz] = spot(angle, radius, 0);

  return new Elevation(
    b,
    [cx - z * half, cz + x * half],
    [cx + z * half, cz - x * half]
  );
}

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const out = (outline: Span[]) =>
    outline.map(([v, y]): Span => [ROUND - 0.04 + v, y]);

  b.use(STONE);
  turn(b, [
    [ROUND + 0.34, DOWN],
    [ROUND + 0.34, LEDGE],
    [ROUND + 0.12, LEDGE],
    [ROUND + 0.12, CORNICE[0]],
  ]);
  b.use(JOINT);

  for (let y = LEDGE + 0.45; y < CORNICE[0] - 0.2; y += 0.95)
    for (const side of [-1, 1])
      turn(
        b,
        [
          [ROUND + 0.135, y],
          [ROUND + 0.135, y + 0.06],
        ],
        side < 0 ? [-84, -33.6] : [33.6, 84],
        3
      );

  b.use(PALE);
  turn(b, out(BASE_CORNICE));

  b.use(BRICK);
  turn(b, [
    [ROUND, CORNICE[1] - 0.05],
    [ROUND, 15.35],
  ]);
  b.use(PALE);
  turn(b, [
    [ROUND, 12.3],
    [ROUND + 0.16, 12.36],
    [ROUND + 0.16, 12.6],
  ]);

  // The frieze with the name on it, and the ledge the columns stand on.
  turn(b, [
    [ROUND, 15.3],
    [ROUND + 0.34, 15.6],
    [ROUND + 0.1, 15.8],
  ]);
  b.use(FRIEZE);
  turn(b, [
    [ROUND + 0.1, 15.8],
    [ROUND + 0.1, 16.8],
  ]);
  b.use(PALE);
  turn(b, [
    [ROUND + 0.1, 16.8],
    [ROUND + 0.4, 16.94],
    [ROUND + 0.4, 17.12],
    [ROUND - 0.1, 17.14],
  ]);
  b.use(STONE);
  turn(b, [
    [ROUND - 0.02, 17.1],
    [ROUND - 0.02, 19.3],
  ]);
  b.use(PALE);
  turn(b, out(MAIN_CORNICE));

  // The arched windows beside the door, and the ones over it.
  for (const angle of [-52, 52]) {
    const wall = facet(b, angle, 0.8, ROUND + 0.1);
    const hole = arch(0.8, 0.72);

    b.use(STONE);
    patch(wall, [-0.36, 1.96], [LEDGE, 7.4], 0.12);
    archway(wall, glass, hole, 0.12);
  }

  for (const [i, angle] of [-68, -22, 22, 68].entries())
    for (const y of [FIRST, SECOND])
      quoined(
        facet(b, angle, 0.5, ROUND - 0.06),
        glass,
        { u: [0.04, 0.96], y },
        0.12,
        y === SECOND ? "flat" : i % 3 ? "gable" : "arch"
      );

  for (const angle of [-66, -41, -16, 16, 41, 66])
    facet(b, angle, 0.46, ROUND - 0.06).glaze(
      glass,
      { u: [0, 0.92], y: THIRD },
      { v: 0.12, across: 2, rise: 0.98 }
    );

  b.use(PALE);

  for (const angle of [-80, -53.5, -28.5, -3.6, 3.6, 28.5, 53.5, 80]) {
    const face = facet(b, angle, 0.26, ROUND);

    post(face, [0.26, 0.2], [17.12, 18.98], 0.2);
    face.block([0, 0.52], [18.98, 19.24], 0.46, 0, "hung");
  }

  for (let angle = -80; angle < 82; angle += 12)
    facet(b, angle, 0.22, ROUND).block(
      [0, 0.44],
      [19.38, 19.58],
      0.5,
      0.1,
      "hung"
    );

  // The name, a letter at a time round the curve.
  const name = "PUBLIC TRUST BUILDING";
  b.use(DARK);
  [...name].forEach((letter, i) => {
    if (letter === " ") return;
    facet(b, (i - (name.length - 1) / 2) * 7.6, 0.3, ROUND + 0.12).letters(
      letter,
      [0.3, 16, 0],
      0.6,
      { weight: 0.15, depth: 0.03, flat: true }
    );
  });

  drum(b, glass);
  doorway(b, glass);
}

/** Over the cornice: a drum with three windows, and the dome. */
function drum(b: ModelBuilder, glass: PaneBuilder) {
  const whole: Span = [-180, 180];
  const wall = 4.3;

  b.use(STONE);
  turn(
    b,
    [
      [wall + 0.12, 20],
      [wall + 0.12, 20.8],
      [wall, 20.85],
      [wall, 23.35],
    ],
    whole,
    16
  );
  b.use(PALE);
  turn(
    b,
    [
      [wall, 23.35],
      [wall + 0.14, 23.7],
      [wall + 0.42, 23.95],
      [wall + 0.42, 24.2],
      [3.9, 24.3],
      [3.9, 24.68],
    ],
    whole,
    16
  );

  for (const angle of [-120, -60, 0, 60, 120]) {
    const face = facet(b, angle, 0.5, wall - 0.04);
    const hole: Opening = { u: [0.06, 0.94], y: [21.15, 22.95] };

    face.glaze(glass, hole, { v: 0.1, across: 2, rise: 0.9 });
    b.use(PALE);
    face.block([-0.2, 0.06], hole.y, 0.24, 0, "upright");
    face.block([0.94, 1.2], hole.y, 0.24, 0, "upright");
    patch(face, [-0.3, 1.3], [22.95, 23.3], 0.24);
    bar(face, [-0.36, 1.36], [20.95, 21.15], 0.4);
  }

  // The trust's monogram, in frames between the windows.
  for (const angle of [-90, -30, 30, 90]) {
    const face = facet(b, angle, 0.5, wall - 0.04);

    b.use(PALE);
    face.block([-0.06, 1.06], [21.3, 22.75], 0.14);
    b.use(JOINT);
    patch(face, [0.06, 0.94], [21.42, 22.63], 0.15);
    b.use(PALE);
    patch(face, [0.18, 0.82], [22.2, 22.36], 0.17);
    patch(face, [0.42, 0.58], [21.55, 22.2], 0.17);
    face.disc(0.5, 21.95, 0.24, 0.16, { sides: 6 });
  }

  const dome: Span[] = [
    [3.78, 24.68],
    [3.62, 25.8],
    [3.05, 27],
    [2.05, 28.15],
    [1.05, 28.8],
    [0.42, 29],
  ];

  b.use(COPPER);
  turn(b, dome, whole, 20);
  b.use(RIB);

  for (let angle = -180; angle < 180; angle += 18)
    for (let k = 1; k < dome.length - 1; k++) {
      const [[r, y], [s, z]] = [dome[k - 1], dome[k]];

      const [near, far] = [r, s].map(
        (radius) => ((0.08 / radius) * 180) / Math.PI
      );

      b.quad(
        spot(angle, (r + s) / 2 - 1, (y + z) / 2 - 0.6),
        spot(angle - near, r + 0.07, y + 0.04),
        spot(angle + near, r + 0.07, y + 0.04),
        spot(angle + far, s + 0.07, z + 0.04),
        spot(angle - far, s + 0.07, z + 0.04)
      );
    }

  // The ball on top, and the flagpole through it.
  const [x, , z] = spot(0, 0, 0);

  const ball: Span[] = [
    [0.42, 28.9],
    [0.3, 29.15],
    [0.46, 29.4],
    [0.46, 29.65],
    [0.12, 29.95],
  ];

  b.use(COPPER);
  turn(b, ball, whole, 6);
  b.use(0xb0b0b0);
  b.cylinder([x, 29.8, z], [x, 35.4, z], 0.06);
}

/** The corner door: marble steps, banded columns, and an arched hood. */
function doorway(b: ModelBuilder, glass: PaneBuilder) {
  const half = 2.3;
  const wall = facet(b, 0, half, ROUND - 0.1);
  const floor = 1;
  const door: Opening = { u: around(half, 0.95), y: [floor, 3.75] };

  const light: Opening = {
    u: around(half, 0.95),
    y: [4.35, 5.35],
    rise: 0.95,
  };

  b.use(STONE);
  wall.skin(
    [0.25, 2 * half - 0.25],
    [DOWN, 7.3],
    0.5,
    [{ u: door.u, y: [floor, light.y[1]], rise: 0.95 }],
    0.02
  );

  for (const [u, side] of [
    [0.25, -1],
    [2 * half - 0.25, 1],
  ])
    wall.face(
      [
        [u, DOWN, 0],
        [u, DOWN, 0.5],
        [u, 7.3, 0.5],
        [u, 7.3, 0],
      ],
      [side, 0, 0]
    );

  b.use(0x4a4a4a, 0x909090);
  wall.face(
    [
      [door.u[0], light.y[0], 0.24],
      [door.u[1], light.y[0], 0.24],
      [door.u[1], light.y[1], 0.24],
      [door.u[0], light.y[1], 0.24],
    ],
    [0, 0, 1]
  );
  wall.glaze(glass, door, { v: 0.26, across: 2, rise: 2.75, lit: 1 });
  b.use(DARK);

  for (const u of [door.u[0] + 0.05, half, door.u[1] - 0.05])
    wall.block(around(u, 0.05), door.y, 0.32, 0.2, "upright");

  b.use(PALE);
  wall.block(door.u, [3.75, 4.35], 0.44, 0.2);
  wall.band(head(light), 0.36, 0.62, 0.5);
  b.use(JOINT);
  wall.letters("PUBLIC TRUST", [half, 3.92, 0.44], 0.24, {
    weight: 0.14,
    depth: 0.02,
    flat: true,
  });

  for (const side of [-1, 1]) {
    const u = half + side * 1.62;

    b.use(STONE);
    wall.block(around(u, 0.42), [DOWN, 1.9], 1.16);
    b.use(POLISHED);
    post(wall, [u, 0.8], [1.9, 5.6], 0.25);
    b.use(PALE);

    for (const y of [1.9, 2.7, 3.5])
      wall.block(around(u, 0.33), [y, y + 0.36], 1.13, 0.46);

    wall.block(around(u, 0.4), [5.55, 6.7], 1.18, 0.4, "hung");
    wall.block(around(u, 0.6), [6.7, 7], 1.44, 0.4);
  }

  const hood: Opening = { u: around(half, 2.05), y: [7, 8.35], rise: 1.35 };

  b.use(PALE);
  wall.band(head(hood), 0.34, 1.44, 0);
  b.use(STONE);
  wall.face(
    head(hood).map(([u, y]) => [u, y, 0.62] as const),
    [0, 0, 1]
  );
  wall.block(around(half, 1.2), [6.2, 7], 0.62, 0.4);
  b.use(PALE);
  wall.disc(half, 7.05, 0.62, 0.86, { sides: 10, back: 0.6 });

  for (const side of [-1, 1])
    wall.disc(half + side * 0.85, 6.95, 0.28, 0.76, { sides: 6 });

  b.use(JOINT);

  // Each step's wider than the one over it.
  b.use(0xb0b0b0);

  for (let i = 0; i < 5; i++) {
    const wide = 1.15 + i * 0.2;

    wall.block(
      around(half, wide),
      [i === 4 ? -0.6 : floor - 0.25 * (i + 1) - 0.02, floor - 0.25 * i],
      0.95 + i * 0.38
    );
  }
}

export const publicTrust: Civic = {
  id: "publicTrust",
  name: "Public Trust Building",
  osm: 256795827,
  site: [1748756.9, 5428522.3, 2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    // Lambton Quay, the corner, then Stout Street, left to right.
    pavilion(new Elevation(b, [-14.86, -2.05], [-14.16, 7.38]), glass);
    tower(b, glass);
    pavilion(new Elevation(b, [-5.25, 11.8], [2.95, 6.36]), glass);

    const long = new Elevation(b, [2.73, 6.03], [14.14, -1.82]);

    base(long, glass, [
      arch(0.72, 0.62),
      arch(3.5),
      arch(6.35, 0.76, 1.2),
      arch(9.2),
      arch(12.1),
    ]);
    link(long, glass, {
      windows: [0.72, 3.5, 6.35, 9.2, 12.1],
      attic: [0.55, 1.95, 3.55, 6.3, 8.85, 10.5, 12.2],
      columns: [1.2, 2.75, 4.5, 5.45, 7.3, 8.2, 9.7, 11.3, 13],
    });

    pavilion(new Elevation(b, [14.5, -1.28], [22.19, -6.4]), glass);

    const short = new Elevation(b, [21.75, -7.06], [29.13, -12.13]);

    base(short, glass, [arch(1), arch(5.75)]);
    link(short, glass, {
      windows: [0.85, 3.55, 6.15],
      attic: [1, 2.6, 4.15, 5.95],
      columns: [0.25, 1.8, 3.4, 4.95, 6.9, 7.7],
    });

    return { solid: b.build(), glass: glass.build() };
  },
};
