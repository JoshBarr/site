import type { BufferGeometry } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { fill } from "./glass";
import type { Place } from "./plan";
import { type Look, PaneBuilder, type Station } from "./shapes";
import type { Civic } from "./types";

// Wellington Airport's control tower (Studio Pacific and Beca, 2018), which
// leans north into the wind it's named for: glass on its two ends, folded
// panels down its sides, and the cab on top. It's all here, as the council's
// block has no glass and its cab goes straight up.
//
// The body, its lean and the rows of folds, windows and louvres are measured
// off the council's model and aerial photos (2022). The cab's lean, the glass
// ends and the way in are off Studio Pacific's photos of the finished tower
// from the east, the south-west and, after dark, the north-west. The roofs are
// off the aerial photo of 2025.
//
// Guessed: the rooms behind the glass, which floors are lit, what's in the
// cab, and how far the folds stand out. I found no photo of it square on from
// the south, so its panes there are counted off one from the south-west.

/** The foot's south-east corner, and the ways east and south from it. */
const CORNER: Place = [6, 12.35];
const EAST: Place = [0.9987, 0.0507];
const SOUTH: Place = [-0.0507, 0.9987];

const WIDE = 10.8;
const DEEP = 14.5;

/** How far north it goes for each metre up, from the height it's set out at. */
const LEAN = 0.2087;
const LEVEL = -0.2;

/** Under the ground all round. */
const DOWN = -1.6;
const TOP = 25.2;

/** The room over the south end's glass: its underside, and how far out. */
const JUT = 23.2;
const JUTS = 3.4;

/** A floor's height, and the top one's ceiling. */
const FLOOR = 3.27;
const CEILING = 24.1;
const FLOORS = 7;

/** Down from each ceiling to where a panel's fold is deepest. */
const FOLD = 1;

/** Along the sides: the first fold, and from each to the next. */
const FIRST = 1.45;
const EVERY = 1.385;
const FOLDS = 9;

/** Across the ends: the edges of the panes. */
const PANES = [0.25, 1.1, 1.95, 3.68, 5.4, 7.12, 8.85, 9.7, 10.55];

/** Glass is this far in from the edges of the sides. */
const SET = 0.22;

const PANEL = 0xa6a6a6;
const SHADOW = 0x707070;
const JOINT = 0x6c6c6c;
const RIM = 0xb4b4b4;
const ROOF = 0x505050;
const BAND = 0x565656;
const LOUVRE = 0x3a3a3a;
const FRAME = 0x3e3e3e;
const STEEL = 0x4a4a4a;
const SKIRT = 0x8c8c8c;
const POLE = 0x8a8a8a;
const DOOR = 0xb0b0b0;
const LAMP_OFF = 0x808080;

const NORTH_GLASS: Look = { tone: 0.06, day: 0.6, night: 0.16, mesh: 0 };
const SOUTH_GLASS: Look = { tone: 0.1, day: 0.72, night: 0.3, mesh: 0 };
const CAB_GLASS: Look = { tone: 0.05, day: 0.4, night: 0.12, mesh: 0 };

const lift = ([x, y, z]: Vec): Vec => {
  const north = LEAN * (y - LEVEL);

  return [x - SOUTH[0] * north, y, z - SOUTH[1] * north];
};

/** Builds upright, and leans what it's built unless it's told not to. */
class Leaning extends ModelBuilder {
  leans = true;

  override triangle(inside: Vec, p: Vec, q: Vec, r: Vec) {
    if (this.leans) super.triangle(lift(inside), lift(p), lift(q), lift(r));
    else super.triangle(inside, p, q, r);
  }
}

/** On plan: `a` m from the west side, and `d` m south of the north end. */
const place = (a: number, d: number): Place => [
  CORNER[0] + EAST[0] * (a - WIDE) + SOUTH[0] * (d - DEEP),
  CORNER[1] + EAST[1] * (a - WIDE) + SOUTH[1] * (d - DEEP),
];

const at = (a: number, d: number, y: number): Vec => {
  const [x, z] = place(a, d);

  return [x, y, z];
};

const ceiling = (floor: number) => CEILING - FLOOR * floor;

/** A block of the tower, from north-west to south-east. */
const block = (
  b: ModelBuilder,
  [west, east]: Span,
  [north, south]: Span,
  [low, high]: Span
) =>
  b.loft(
    [low, high].map((y) => [
      at(west, north, y),
      at(east, north, y),
      at(east, south, y),
      at(west, south, y),
    ])
  );

/** One panel's fold: a sharp side to the left, and a long slope to the right. */
function fold(side: Elevation, u: number, top: number, deep: number) {
  const { b } = side;
  const kink = top - FOLD;
  const apex = side.at([u - 0.04, kink, 0.02 + deep]);
  const [left, right] = [u - 0.24, u + 1.02];
  const inside = side.at([u + 0.1, kink, -0.6]);

  for (const y of [top - 0.12, top - FLOOR + 0.05]) {
    const tip = side.at([u, y, 0.02]);

    b.use(SHADOW);
    b.triangle(inside, tip, side.at([left, kink, 0.02]), apex);
    b.use(PANEL);
    b.triangle(inside, tip, apex, side.at([right, kink, 0.02]));
  }
}

/** Fine slats, `rise` m apart. */
function louvre(
  side: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  hex: number,
  v = 0.05
) {
  const { b } = side;

  b.use(hex);
  side.block([l, r], [low, high], v);
  b.use(0x5c5c5c);

  for (let y = low + 0.2; y < high - 0.1; y += 0.32)
    side.face(
      [
        [l + 0.05, y, v + 0.01],
        [r - 0.05, y, v + 0.01],
        [r - 0.05, y + 0.1, v + 0.06],
        [l + 0.05, y + 0.1, v + 0.06],
      ],
      [0, 0, 1]
    );
}

/** A long side: its panels, and what takes the place of some of them. */
function side(
  wall: Elevation,
  glass: PaneBuilder,
  {
    windows,
    skip,
  }: {
    /** By floor, the folds with a window to the right of them. */
    windows: readonly (readonly number[])[];
    skip: (floor: number, fold: number) => boolean;
  }
) {
  const { b } = wall;

  for (let floor = 0; floor < FLOORS; floor++) {
    const top = ceiling(floor);

    b.use(JOINT);

    for (const y of [top, top - FOLD])
      wall.face(
        [
          [0, y - 0.02, 0.012],
          [wall.length, y - 0.02, 0.012],
          [wall.length, y + 0.02, 0.012],
          [0, y + 0.02, 0.012],
        ],
        [0, 0, 1]
      );

    for (let i = 0; i < FOLDS; i++) {
      const u = FIRST + EVERY * i;

      if (skip(floor, i)) continue;

      const glazed = windows[floor]?.includes(i);

      if (glazed)
        wall.glaze(
          glass,
          {
            u: [u + 0.1, u + EVERY - 0.36],
            y: [top - FLOOR + 0.12, top - FOLD - 0.04],
          },
          { v: 0.07, across: 1, lit: 1, glow: 0xb0 }
        );
      else fold(wall, u, top, 0.26);
    }
  }
}

/** A glass end, a room to each floor. `lit` is how bright each is at night. */
function end(
  b: Leaning,
  glass: PaneBuilder,
  {
    left,
    right,
    top,
    look,
    lit,
    banded,
    seed,
  }: {
    left: Place;
    right: Place;
    top: number;
    look: Look;
    lit: readonly number[];
    /** Whether there's a band across each floor's head. */
    banded: boolean;
    seed: number;
  }
) {
  const wall = new Elevation(b, left, right);
  const [first, last] = [PANES[0], PANES[PANES.length - 1]];

  const way: [number, number] = [
    (right[0] - left[0]) / WIDE,
    (right[1] - left[1]) / WIDE,
  ];

  for (let floor = 0; floor < FLOORS; floor++) {
    const foot = Math.max(ceiling(floor + 1), LEVEL);
    const head = Math.min(ceiling(floor), top);
    const sight = banded ? ceiling(floor) - FOLD : head;

    fill(
      b,
      glass,
      {
        at: [left[0], left[1]],
        right: way,
        width: WIDE,
        foot,
        roof: [head, head],
        deep: 5,
        panes: PANES.slice(1).map((r, i) => [
          PANES[i],
          r,
          foot + 0.04,
          sight - 0.04,
        ]),
        doors: [],
      },
      { lit: lit[floor], seed: seed + floor * 613, look }
    );

    if (banded) {
      b.use(BAND, 0x080808);
      wall.block([first, last], [sight - 0.04, head + 0.04], 0.01, -0.3);
    }

    b.use(FRAME);
    wall.block([first, last], [foot - 0.05, foot + 0.05], 0.05, -0.3);
  }

  b.use(FRAME);

  for (const u of PANES)
    wall.block(
      [u - 0.035, u + 0.035],
      [LEVEL - 1, top],
      0.06,
      -0.04,
      "upright"
    );

  return wall;
}

/** Twelve sides round the cab's middle, corners first. */
const MIDDLE: Place = [1.05, 1.9];
const CAB_SIDES = 12;

const around = (radius: number, y: number, turn = 18) =>
  Array.from({ length: CAB_SIDES }, (_, i): Vec => {
    const angle = ((turn + (360 / CAB_SIDES) * i) * Math.PI) / 180;

    return [
      MIDDLE[0] + Math.cos(angle) * radius,
      y,
      MIDDLE[1] + Math.sin(angle) * radius,
    ];
  });

/** The cab's glass, and the skirt over it: heights, and how wide each is. */
const SILL = { y: 26.35, radius: 3.95 };
const HEAD = { y: 28.95, radius: 4.85 };
const BRIM = { y: 32.05, radius: 6.05 };

/** The cab's panes, made upright and then opened out toward their heads. */
function cabGlass(): BufferGeometry {
  const panes = new PaneBuilder();
  const ring = around(SILL.radius, 0);

  const station = (i: number): Station => {
    const [x, , z] = ring[i % CAB_SIDES];

    return {
      at: [x, z],
      out: [(x - MIDDLE[0]) / SILL.radius, (z - MIDDLE[1]) / SILL.radius],
    };
  };

  for (let i = 0; i < CAB_SIDES; i++)
    // Seen from outside, left to right is clockwise from above.
    panes.bay(station(i + 1), station(i), {
      bay: i,
      off: 0,
      foot: [SILL.y, SILL.y],
      head: [HEAD.y, HEAD.y],
      lookAt: CAB_GLASS,
    });

  const geometry = panes.build();
  const { position, normal } = geometry.attributes;
  const slope = (HEAD.radius - SILL.radius) / (HEAD.y - SILL.y);

  for (let i = 0; i < position.count; i++) {
    const wider = 1 + (slope * (position.getY(i) - SILL.y)) / SILL.radius;

    position.setX(i, MIDDLE[0] + (position.getX(i) - MIDDLE[0]) * wider);
    position.setZ(i, MIDDLE[1] + (position.getZ(i) - MIDDLE[1]) * wider);

    const length = Math.hypot(1, slope);
    normal.setXYZ(
      i,
      normal.getX(i) / length,
      -slope / length,
      normal.getZ(i) / length
    );
  }

  return geometry;
}

/** The ends' panes, leant over as the rest is. */
function leant(panes: PaneBuilder): BufferGeometry {
  const geometry = panes.build();
  const { position, normal } = geometry.attributes;

  for (let i = 0; i < position.count; i++) {
    position.setXYZ(
      i,
      ...lift([position.getX(i), position.getY(i), position.getZ(i)])
    );

    const [x, z] = [normal.getX(i), normal.getZ(i)];
    const y = LEAN * (x * SOUTH[0] + z * SOUTH[1]);
    const length = Math.hypot(x, y, z);
    normal.setXYZ(i, x / length, y / length, z / length);
  }

  return geometry;
}

function cab(b: ModelBuilder) {
  const rings = (hex: number, sections: Vec[][], caps = false, glow = 0) => {
    b.use(hex, glow);
    b.loft(sections, { caps });
  };

  // The deck it stands on, in two steps, and the sill.
  rings(PANEL, [around(4.75, TOP - 0.9), around(4.75, 25.75)], true);
  rings(PANEL, [around(4.35, 25.75), around(4.35, 26.1)], true);
  rings(SHADOW, [around(4.6, 26.1), around(4.6, 26.22)], true);
  rings(FRAME, [around(4.05, 26.22), around(SILL.radius + 0.02, SILL.y)], true);

  // Desks round it under the glass, the stair's lid and the ceiling.
  rings(0x4c4c4c, [around(3.7, 26.3), around(3.8, 27.05)], true, 0x101010);
  rings(0x3c3c3c, [around(1, 26.4), around(1, 27.6)], true);
  rings(
    0x7c7c7c,
    [around(HEAD.radius - 0.02, HEAD.y - 0.02), around(HEAD.radius, HEAD.y)],
    true,
    0x2c2c2c
  );

  // Its corners' posts.
  const [feet, heads] = [
    around(SILL.radius + 0.01, SILL.y),
    around(HEAD.radius + 0.01, HEAD.y),
  ];

  b.use(FRAME);
  b.sides = 4;
  feet.forEach((foot, i) => b.cylinder(foot, heads[i], 0.045));

  // The skirt: a pale lip, tall panels leaning out, and the roof inside it.
  rings(RIM, [around(4.95, 28.85), around(5.02, 29.05)], true);
  rings(SKIRT, [around(5.02, 29.05), around(BRIM.radius, BRIM.y)]);

  const [low, high] = [around(5.04, 29.07), around(BRIM.radius + 0.02, BRIM.y)];

  const mix = (p: Vec, q: Vec, t: number): Vec => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];

  b.use(0x5a5a5a);

  for (let i = 0; i < CAB_SIDES; i++)
    for (const t of [0, 1 / 3, 2 / 3]) {
      const next = (i + 1) % CAB_SIDES;

      b.quad(
        [MIDDLE[0], 30, MIDDLE[1]],
        mix(low[i], low[next], t),
        mix(low[i], low[next], t + 0.025),
        mix(high[i], high[next], t + 0.02),
        mix(high[i], high[next], t)
      );
    }

  b.use(RIM);

  const rim = [
    around(BRIM.radius, BRIM.y),
    around(BRIM.radius - 0.32, BRIM.y),
    around(BRIM.radius - 0.4, BRIM.y - 0.75),
  ];

  for (let i = 0; i < CAB_SIDES; i++) {
    const next = (i + 1) % CAB_SIDES;

    b.quad(
      [MIDDLE[0], BRIM.y - 9, MIDDLE[1]],
      rim[0][i],
      rim[0][next],
      rim[1][next],
      rim[1][i]
    );

    // Its inside, which is seen from the air.
    const out = mix([MIDDLE[0], BRIM.y, MIDDLE[1]], rim[1][i], 3);
    b.quad(out, rim[1][i], rim[1][next], rim[2][next], rim[2][i]);
  }

  b.use(ROOF);
  b.polygon([MIDDLE[0], 0, MIDDLE[1]], rim[2]);

  // On the roof: a hatch, a round rail and the aerials.
  const deck = BRIM.y - 0.75;
  b.use(RIM);
  b.box(
    [MIDDLE[0] - 0.5, deck, MIDDLE[1] - 4.6],
    [MIDDLE[0] + 0.5, deck + 0.45, MIDDLE[1] - 2.9]
  );
  b.use(POLE);
  const rail = around(3.1, deck + 1.1);

  rail.forEach((p, i) => {
    b.cylinder(p, rail[(i + 1) % CAB_SIDES], 0.035);

    if (i % 2 === 0) b.cylinder([p[0], deck, p[2]], p, 0.03);
  });

  for (const [i, tall] of [
    [0, 1.6],
    [2, 2.4],
    [4, 1.5],
    [5, 2.9],
    [7, 2.8],
    [8, 1.7],
    [10, 2.3],
  ])
    b.cylinder(
      [rail[i][0], deck, rail[i][2]],
      [rail[i][0], deck + tall, rail[i][2]],
      0.035
    );
}

function create() {
  const b = new Leaning();
  const glass = new PaneBuilder();

  // The long sides are panels a hand thick, and stand out past the glass.
  b.use(PANEL);

  for (const across of [
    [0, 0.25],
    [WIDE - 0.25, WIDE],
  ] as const)
    block(b, across, [0, DEEP], [DOWN, TOP]);

  // The roof lies inside a pale rim that goes round the top.
  b.use(ROOF);
  block(b, [0.2, WIDE - 0.2], [0.2, DEEP], [CEILING, TOP - 0.7]);

  b.use(RIM);
  block(b, [0.25, WIDE - 0.25], [0, 0.45], [TOP - 0.72, TOP]);

  for (const across of [
    [0, 0.45],
    [WIDE - 0.45, WIDE],
  ] as const)
    block(b, across, [0.45, DEEP], [TOP - 0.02, TOP + 0.03]);

  const south = new Elevation(b, place(0, DEEP - SET), place(WIDE, DEEP - SET));

  // The glass goes on up the north end over the top floor, but for a line of
  // panel at the very top.
  const north = end(b, glass, {
    left: place(WIDE, SET),
    right: place(0, SET),
    top: CEILING,
    look: NORTH_GLASS,
    lit: [0.3, 0.3, 0.6, 0.7, 0.9, 1, 0.8],
    banded: true,
    seed: 41,
  });

  b.use(BAND, 0x080808);
  north.block([PANES[0], PANES[8]], [CEILING, TOP - 0.1], 0.01);
  b.use(FRAME);

  for (const u of PANES)
    north.block(
      [u - 0.035, u + 0.035],
      [CEILING, TOP - 0.1],
      0.06,
      0,
      "upright"
    );

  end(b, glass, {
    left: place(0, DEEP - SET),
    right: place(WIDE, DEEP - SET),
    top: JUT,
    look: SOUTH_GLASS,
    lit: [0.15, 0.3, 0.3, 0.4, 0.5, 0.5, 0.4],
    banded: false,
    seed: 97,
  });

  // Plant rooms' louvres take the place of some panes.
  for (const [wall, from, to, floor, banded] of [
    [north, 0, 3, 4, true],
    [north, 5, 8, 4, true],
    [south, 0, 3, 3, false],
  ] as const)
    louvre(
      wall,
      [PANES[from], PANES[to]],
      [
        ceiling(floor + 1) + 0.05,
        ceiling(floor) - (banded ? FOLD : FOLD - 0.1),
      ],
      LOUVRE,
      0.04
    );

  // The braces that show through the top floors at night.
  b.use(STEEL, 0x0c0c0c);

  for (const [floor, p, q] of [
    [0, 9.9, 6.2],
    [1, 6, 9.8],
    [2, 9.8, 6],
    [0, 1, 4.6],
    [1, 4.8, 1.2],
    [2, 1.2, 4.8],
  ])
    b.cylinder(
      north.at([p, ceiling(floor + 1), -0.7]),
      north.at([q, ceiling(floor) - 0.2, -0.7]),
      0.17
    );

  const east = new Elevation(b, place(WIDE, DEEP), place(WIDE, 0));
  const west = new Elevation(b, place(0, 0), place(0, DEEP));

  side(east, glass, {
    windows: [
      [6, 7],
      [6, 7],
      [6, 7],
    ],
    skip: (floor, i) =>
      (floor === 0 && i === 8) ||
      (floor === 4 && i > 7) ||
      (floor === 5 && i < 3) ||
      (floor === 6 && i < 3),
  });

  side(west, glass, {
    windows: [[5], [5], [4], [4], [3], [3]],
    skip: (floor, i) => (floor === 3 && i === 8) || (floor === 4 && i === 0),
  });

  louvre(east, [12.15, 13.4], [7.95, 10.05], 0x9a9a9a);
  louvre(east, [1.45, 4.4], [4.55, 6.85], 0x9a9a9a);
  louvre(west, [12.3, 13.1], [11.1, 13.3], LOUVRE);
  louvre(west, [1.05, 2.2], [7.95, 10.05], LOUVRE);

  // The room that sticks out to the south, over a line of steps in its soffit.
  b.use(PANEL);
  b.leans = false;
  // Upright, so it's put where the lean has got to by then.
  const over = DEEP - LEAN * (JUT - LEVEL);

  const foot = (y: number) => DEEP - LEAN * (y - LEVEL) - 0.02;

  b.loft(
    [
      [JUT, foot(JUT)],
      [TOP, foot(TOP)],
      [TOP, over + JUTS],
      [JUT, over + JUTS],
    ].map(([y, d]) => [at(0, d, y), at(WIDE, d, y)]),
    { caps: false }
  );

  for (const a of [0, WIDE])
    b.polygon(
      at(WIDE / 2, over + 1, 24),
      [
        [JUT, foot(JUT)],
        [TOP, foot(TOP)],
        [TOP, over + JUTS],
        [JUT, over + JUTS],
      ].map(([y, d]) => at(a, d, y))
    );

  const jut = new Elevation(b, place(0, over + JUTS), place(WIDE, over + JUTS));
  b.use(JOINT);
  jut.block([0, WIDE], [24.18, 24.22], 0.012, 0, "upright");

  for (let u = 0.9; u < WIDE; u += 1.8)
    jut.block([u - 0.015, u + 0.015], [JUT, TOP], 0.012, 0, "upright");

  b.use(ROOF);
  block(
    b,
    [0.45, WIDE - 0.45],
    [over - 1, over + JUTS - 0.45],
    [TOP, TOP + 0.01]
  );

  // Doors in the east side stand straight up in it.
  const upright = new Elevation(b, place(WIDE, DEEP), place(WIDE, 0));
  b.use(PANEL);
  upright.block([2.2, 4.9], [DOWN, 3.75], 0.1, -1);
  b.use(DOOR);
  upright.block([2.4, 3.53], [-0.45, 3.45], 0.14, 0);
  upright.block([3.57, 4.7], [-0.45, 3.45], 0.14, 0);

  // The way in: glass doors under a thin canopy, toward the airport road.
  const door = new Elevation(b, place(WIDE, 0), place(0, 0));
  const reach = LEAN * (4 - LEVEL);
  b.use(PANEL);
  door.block([3.5, 7.4], [3.9, 4.15], reach + 1.5, 0.4);
  b.use(LAMP_OFF, 0xffffff);

  for (const u of [4.3, 5.45, 6.6])
    door.block([u - 0.12, u + 0.12], [3.86, 3.9], reach + 0.9, reach + 0.66);

  b.use(FRAME);
  door.block([3.6, 3.72], [-0.9, 3.9], reach + 0.1, 0);
  door.block([7.18, 7.3], [-0.9, 3.9], reach + 0.1, 0);

  cab(b);

  // What's in the cab is seen all round, so nothing else needs its back shut.
  const solid = b.build();
  const panes = mergeGeometries([leant(glass), cabGlass()]);

  return { solid, glass: panes };
}

export const controlTower: Civic = {
  id: "controlTower",
  name: "Wellington Airport Control Tower",
  osm: 641368548,
  site: [1750854.1, 5423467.5, 4.4],
  instead: "building",
  create,
};
