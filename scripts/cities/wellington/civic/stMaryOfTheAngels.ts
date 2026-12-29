import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// St Mary of the Angels on Boulcott Street: Frederick de Jersey Clere's Gothic
// church of 1922, in brick panels between ribs of pale concrete. Its twin
// towers with a spired turret at the corner of each, the rose in its great
// arch between them, the screen of shafts over the gable, the three arches of
// the porch, the curved balcony with its name for a motto, and down the sides
// the rows of three-light windows under pierced parapets.
//
// The council's 2022 model has the walls, the roofs and the turrets' plain
// rounds. Everything else is set out in metres on the council's photos of each
// side, down from the towers' tops, with the shapes from Heritage New
// Zealand's photos of the front and of the north side, from before it was
// strengthened, and those of Commons after it (2022). The balcony and its
// stairs are off the council's aerial photo of 2025. How far things stand out
// is a guess, as are the windows of the apse, which trees hide; and the porch
// can't be opened in the council's wall, so it's dark behind its arches.

const CONCRETE = 0xb0b0b0;
const PALE = 0xbcbcbc;
const SHADE = 0x9a9a9a;
const BRICK = 0x7a7a7a;
const GLASS = 0x3c3c3c;
const VOID = 0x3a3a3a;
const DOOR = 0x4a4a4a;
const SLOT = 0x646464;
const LETTERS = 0x6e6e6e;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

/** The towers' tops, which heights are read down from. */
const TOP = 23.28;

const down = (metres: number) => TOP - metres;

export const around = (u: number, half: number): Span => [u - half, u + half];

/** A pointed opening, `half` m either side of `u`. */
export const pointed = (
  u: number,
  half: number,
  [sill, top]: Span,
  rise = half * 1.4
): Opening => ({ u: around(u, half), y: [sill, top], rise, pointed: true });

/** Narrower pointed openings than this are as good with straight heads, m. */
const NARROW = 0.3;

/** An opening's own shape, flat, `v` m out: a pane, or a panel. */
export function pane(wall: Elevation, hole: Opening, v: number) {
  const [l, r] = hole.u;
  const [sill, top] = hole.y;

  const over: Span[] =
    hole.pointed && r - l < NARROW * 2
      ? [
          [l, top - (hole.rise ?? 0) * 0.72],
          [(l + r) / 2, top],
          [r, top - (hole.rise ?? 0) * 0.72],
        ]
      : head(hole);

  wall.face(
    [[l, sill, v], ...over.map(([u, y]) => [u, y, v] as const), [r, sill, v]],
    [0, 0, 1]
  );
}

interface Lights {
  glass?: number;
  glow?: number;
  /** The stone between two lights, m. */
  bar?: number;
  /** A bar across them all at this height. */
  transom?: number;
}

/**
 * A traceried window: stone the shape of the opening, with `count` pointed
 * lights in it and, over those, what's between them and the arch.
 */
export function traceried(
  wall: Elevation,
  hole: Opening,
  count: number,
  v: number,
  {
    stone,
    ...rest
  }: Lights & {
    stone: number;
  }
) {
  wall.b.use(stone);
  pane(wall, hole, v);
  lights(wall, hole, count, v + 0.03, rest);
}

/** The lights of a traceried window alone, on a wall that's `v` m out. */
export function lights(
  wall: Elevation,
  hole: Opening,
  count: number,
  v: number,
  { glass = GLASS, glow = 0x2a2a2a, bar = 0.1, transom }: Lights = {}
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const rise = hole.rise ?? 0;
  const spring = top - rise;
  const wide = (r - l - bar) / count;
  const middle = (l + r) / 2;

  b.use(glass, glow);

  for (let i = 0; i < count; i++) {
    const u = l + bar / 2 + (i + 0.5) * wide;
    const half = (wide - bar) / 2;
    // The middle lights go up into the arch, as far as there's room.
    const room = 1 - Math.abs(u - middle) / ((r - l) / 2);
    const high = spring + (count > 2 ? rise * 0.6 * room : rise * 0.12);
    const foot = sill + bar;

    if (transom !== undefined) {
      const lower = pointed(u, half, [foot, transom - bar], half * 1.1);
      const upper = pointed(u, half, [transom, high], half * 1.3);
      pane(wall, lower, v);
      pane(wall, upper, v);
    } else pane(wall, pointed(u, half, [foot, high], half * 1.3), v);
  }

  if (count === 2)
    wall.disc(middle, spring + rise * 0.5, wide * 0.27, v, { sides: 6 });
  else if (count > 2 && rise > 0.5)
    for (let i = 1; i < count; i++) {
      const u = l + bar / 2 + i * wide;
      const room = 1 - Math.abs(u - middle) / ((r - l) / 2);

      if (room > 0.35)
        wall.disc(u, spring + rise * 0.74 * room, wide * 0.2, v, {
          sides: 6,
        });
    }
}

/** A square in from `half` m each way, about a place on a wall. */
const square = (
  wall: Elevation,
  u: number,
  v: number,
  half: number,
  y: number
) =>
  [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ].map(([x, z]) => wall.at([u + x, y, v + z]));

/** A pinnacle, square on plan: its shaft, and a spirelet that's wider. */
export function pinnacle(
  wall: Elevation,
  [u, v]: Span,
  [low, high]: Span,
  half: number,
  neck = low + (high - low) * 0.45
) {
  const { b } = wall;
  b.loft([square(wall, u, v, half, low), square(wall, u, v, half, neck)], {
    caps: false,
  });

  const foot = square(wall, u, v, half * 1.35, neck);
  const tip = wall.at([u, high, v]);

  foot.forEach((p, i) =>
    b.triangle(wall.at([u, neck, v]), p, foot[(i + 1) % 4], tip)
  );
}

/** A pinnacle that's only its spirelet. */
export function spirelet(
  wall: Elevation,
  [u, v]: Span,
  [low, high]: Span,
  half: number
) {
  const foot = square(wall, u, v, half, low);

  foot.forEach((p, i) =>
    wall.b.triangle(
      wall.at([u, low, v]),
      p,
      foot[(i + 1) % 4],
      wall.at([u, high, v])
    )
  );
}

/** A long ledge, whose ends no one sees. */
export const ledge = (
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

/** A buttress, each stage of it `out` m from the wall up to `top`. */
export function buttress(
  wall: Elevation,
  [l, r]: Span,
  low: number,
  stages: readonly (readonly [top: number, out: number])[],
  back = 0
) {
  stages.forEach(([top, out], i) => {
    const foot = i ? stages[i - 1][0] : low;
    const next = stages[i + 1]?.[1] ?? back;
    const slope = top - (out - next) * 0.9;

    wall.moulding(
      [l, r],
      [
        [out, foot],
        [out, slope],
        [next, top],
      ],
      false
    );

    for (const [u, side] of [
      [l, -1],
      [r, 1],
    ])
      wall.face(
        [
          [u, foot, back],
          [u, foot, out],
          [u, slope, out],
          [u, top, next],
          ...(next > back ? [[u, top, back] as const] : []),
        ],
        [side, 0, 0]
      );
  });
}

/** An opening's stone frame, raised off the wall: `wide` m all round it. */
export const plate = (
  wall: Elevation,
  { u: [l, r], y: [sill, top], rise = 0, pointed: sharp }: Opening,
  wide: number,
  v: number
) => {
  const line = head({
    u: [l - wide, r + wide],
    y: [sill - wide, top + wide * 1.2],
    rise: rise ? rise + wide : 0,
    pointed: sharp,
  });

  wall.shape([[l - wide, sill - wide], ...line, [r + wide, sill - wide]], v);
};

/** A ring of `sides` round a place on plan. */
export const ring = (
  [x, z]: Place,
  radius: number,
  y: number,
  sides = 8,
  turn = 0
) =>
  Array.from({ length: sides }, (_, i): Vec => {
    const angle = ((i + 0.5) / sides) * Math.PI * 2 + turn;

    return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
  });

/** A cross `tall` m high on `foot`, its arms along a wall. */
export function cross(
  wall: Elevation,
  [u, v]: Span,
  foot: number,
  tall: number,
  thick = tall * 0.045
) {
  wall.block(around(u, thick), [foot, foot + tall], v + thick, v - thick);
  wall.block(
    around(u, tall * 0.28),
    [foot + tall * 0.62, foot + tall * 0.62 + thick * 2],
    v + thick,
    v - thick
  );
}

/** A parapet with a rail over a row of slots. */
function parapet(
  wall: Elevation,
  span: Span,
  [low, high]: Span,
  v: number,
  back = 0,
  every = 0.42
) {
  const { b } = wall;
  const tall = high - low;

  b.use(CONCRETE);
  ledge(wall, span, [low, high], v, back);
  b.use(PALE);
  ledge(wall, span, [high - 0.16, high + 0.02], v + 0.1, back);
  ledge(wall, span, [low - 0.05, low + 0.12], v + 0.12, v);
  b.use(SLOT);
  wall.row(
    [span[0] + 0.12, span[1] - 0.12],
    [low + tall * 0.26, high - 0.26],
    v + 0.02,
    every,
    every * 0.48
  );
}

/** Two pairs of lights in the top of a tower, with a buttress between them. */
function bells(wall: Elevation, [l, r]: Span, v: number) {
  const { b } = wall;
  const middle = (l + r) / 2;
  b.use(CONCRETE);
  wall.skin([l, r], [down(8.9), down(1.2)], v, []);

  for (const side of [-0.78, 0.78])
    for (const [low, high] of [
      [4.1, 1.62],
      [7.7, 5],
    ]) {
      const at = middle + side;
      const [foot, tip] = [down(low), down(high)];
      b.use(PALE);
      pane(wall, pointed(at, 0.52, [foot - 0.1, tip + 0.2], 0.62), v + 0.03);
      b.use(GLASS, 0x1a1a1a);
      pane(wall, pointed(at, 0.38, [foot, tip], 0.5), v + 0.06);
    }

  buttress(
    wall,
    around(middle, 0.17),
    down(8.4),
    [
      [down(4.4), v + 0.4],
      [down(0.7), v + 0.26],
    ],
    v
  );
  parapet(wall, [l, r], [down(1.2), down(-0.05)], v + 0.05, 0.02);
  b.use(PALE);
  pinnacle(wall, [middle, 0.2], [down(0.1), down(-1.15)], 0.15);
}

/** A tower's face: its bells, and what's in the brick below them. */
function towerFace(wall: Elevation, [l, r]: Span, middle: number) {
  const { b } = wall;

  b.use(BRICK);
  wall.skin([l, r], [down(24.6), down(9)], 0.05, []);
  bells(wall, [l, r], 0.3);

  // Lines round it, and its foot.
  b.use(PALE);

  for (const [low, mid, high, v] of [
    [9.35, 9.05, 8.75, 0.46],
    [17.3, 16.75, 16.3, 0.46],
  ])
    wall.moulding(
      [l, r],
      [
        [0, down(low)],
        [v, down(mid)],
        [v, down(mid - 0.12)],
        [0.1, down(high)],
      ],
      false
    );

  b.use(CONCRETE);
  wall.skin([l, r], [-6, down(22.9)], 0.16, []);

  // One tall light, in a frame that's more than its own.
  wall.block(around(middle, 0.56), [down(15.2), down(10.25)], 0.16, 0, "hung");
  b.use(PALE);
  wall.block(around(middle, 0.7), [down(10.4), down(10.15)], 0.3);
  wall.block(around(middle, 0.68), [down(15.35), down(15.05)], 0.3);

  const slit = pointed(middle, 0.24, [down(14.3), down(10.65)], 0.4);
  plate(wall, slit, 0.11, 0.24);
  b.use(GLASS, 0x343434);
  pane(wall, slit, 0.26);

  // Four lights under a square label.
  b.use(CONCRETE);
  wall.block(around(middle, 0.98), [down(20.75), down(18.1)], 0.16);
  b.use(PALE);
  wall.block(around(middle, 1.1), [down(18.25), down(18)], 0.34);
  wall.block(around(middle, 1.05), [down(20.95), down(20.65)], 0.32);

  for (const side of [-1.03, 1.03])
    wall.block(
      around(middle + side, 0.07),
      [down(19), down(18.2)],
      0.3,
      0.05,
      "upright"
    );

  b.use(GLASS, 0x343434);

  for (const [u, high, low] of [
    [-0.57, 18.62, 20.35],
    [-0.19, 18.45, 20.35],
    [0.19, 18.45, 20.35],
    [0.57, 18.62, 20.35],
  ])
    pane(wall, pointed(middle + u, 0.15, [down(low), down(high)], 0.2), 0.18);
}

/** A pier up a tower's corner, with a small gable at each step. */
function pier(wall: Elevation, span: Span, low: number) {
  const { b } = wall;
  const middle = (span[0] + span[1]) / 2;
  const half = (span[1] - span[0]) / 2;

  b.use(CONCRETE);
  buttress(wall, span, low, [
    [down(16.2), 0.86],
    [down(8.4), 0.7],
    [down(0.5), 0.52],
  ]);

  // A shaft down the front of it.
  b.use(PALE);

  for (const [foot, top, v] of [
    [16.6, 9.4, 0.76],
    [8.8, 1.1, 0.58],
  ])
    wall.block(
      around(middle, half * 0.42),
      [down(foot), down(top)],
      v,
      0.5,
      "upright"
    );

  wall.shape(
    [
      [span[0] - 0.05, down(17)],
      [span[1] + 0.05, down(17)],
      [middle, down(15.7)],
    ],
    0.96,
    0.4
  );
  pinnacle(wall, [middle, 0.24], [down(1), down(-1.75)], half * 0.62);
}

/** A turret: eight ribbed sides, up to a ring of gables and a spire. */
function turret(b: ModelBuilder, at: Place, turn: number) {
  const stages: [number, number, number][] = [
    [-8, down(17.2), 1.16],
    [down(17.2), down(9), 1.02],
    [down(9), 24.6, 0.93],
  ];

  // Sixteen corners, every other one of them out, for its ribs.
  const ribbed = (radius: number, y: number) =>
    ring(at, radius, y, 16, turn).map((p, i): Vec => {
      const k = i % 2 ? 1 : 0.88;

      return [at[0] + (p[0] - at[0]) * k, y, at[1] + (p[2] - at[1]) * k];
    });

  for (const [low, high, radius] of stages) {
    b.use(CONCRETE);
    b.loft([ribbed(radius + 0.06, low), ribbed(radius + 0.06, high - 0.2)], {
      caps: false,
    });
    // Its weathering, in to the next.
    b.use(PALE);
    b.loft(
      [
        ring(at, radius + 0.14, high - 0.22, 8, turn),
        ring(at, radius - 0.12, high + 0.15, 8, turn),
      ],
      { caps: false }
    );
  }

  b.use(PALE);
  b.loft(
    [
      ring(at, 0.92, 24.6, 8, turn),
      ring(at, 1.12, 25.1, 8, turn),
      ring(at, 1.12, 25.3, 8, turn),
    ],
    { caps: false }
  );

  // Eight small gables lean out round the foot of the spire.
  const [low, mid] = [
    ring(at, 1.1, 25.3, 8, turn),
    ring(at, 1.04, 26.05, 8, turn),
  ];

  low.forEach((p, i) => {
    const q = low[(i + 1) % 8];

    const tip: Vec = [
      (mid[i][0] + mid[(i + 1) % 8][0]) / 2,
      26.25,
      (mid[i][2] + mid[(i + 1) % 8][2]) / 2,
    ];

    b.triangle([at[0], 25.4, at[1]], p, q, tip);
  });
  b.use(CONCRETE);
  b.loft(
    [
      ring(at, 0.98, 25.3, 8, turn),
      ring(at, 0.96, 26, 8, turn),
      ring(at, 0.09, 29, 8, turn),
    ],
    {
      caps: false,
    }
  );
  b.use(PALE);
  b.loft(
    [ring(at, 0.06, 28.9, 4), ring(at, 0.2, 29.1, 4), ring(at, 0.04, 29.55, 4)],
    { caps: false }
  );
}

/** The bay between the towers, over the porch. */
function middleBay(front: Elevation) {
  const { b } = front;
  const middle = 13.02;
  const [l, r]: Span = [9.1, 16.94];
  const face = 0.62;

  const arch = pointed(middle, 3.36, [down(17.6), down(8.35)], 3.5);

  // The gable's brick, up to its coping, round the great arch.
  const slope = (u: number) => down(5.4) - Math.abs(u - middle) * 1.13;
  const line = head(arch);
  b.use(BRICK);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    front.face(
      [
        [p[0], p[1], face],
        [q[0], q[1], face],
        [q[0], slope(q[0]), face],
        [p[0], slope(p[0]), face],
      ],
      [0, 0, 1]
    );
  }

  b.use(CONCRETE);

  for (const [from, to] of [
    [l, line[0][0]],
    [line[line.length - 1][0], r],
  ])
    front.face(
      [
        [from, down(17.6), face],
        [to, down(17.6), face],
        [to, slope(to), face],
        [from, slope(from), face],
      ],
      [0, 0, 1]
    );

  // The arch, in rings that step back to the window.
  for (const [inset, wide, v, tint] of [
    [-0.42, 0.42, face + 0.16, PALE],
    [0, 0.3, face - 0.05, CONCRETE],
    [0.3, 0.3, 0.38, PALE],
    [0.6, 0.34, 0.2, CONCRETE],
  ]) {
    const inner = pointed(
      middle,
      3.36 - inset - wide,
      [down(17.6), down(8.35) - inset - wide],
      3.5 - inset - wide
    );

    b.use(tint);
    front.band(head(inner), wide, v, 0.02, false);
    const spring = head(inner)[0][1];

    for (const side of [-1, 1])
      front.block(
        around(middle + side * (3.36 - inset - wide / 2), wide / 2),
        [down(17.6), spring],
        v,
        0.02,
        "upright"
      );
  }

  rose(front, middle);

  // The gable's coping, and the screen of shafts over it.
  b.use(PALE);
  front.band(
    [
      [l, slope(l)],
      [middle - 0.8, slope(middle - 0.8)],
    ],
    0.32,
    face + 0.22,
    0
  );
  front.band(
    [
      [middle + 0.8, slope(middle + 0.8)],
      [r, slope(r)],
    ],
    0.32,
    face + 0.22,
    0
  );
  b.use(SLOT);
  front.face(
    [
      [l, slope(l), 0.06],
      [middle, slope(middle), 0.06],
      [middle, down(5.6), 0.06],
      [l, down(5.6), 0.06],
    ],
    [0, 0, 1]
  );
  front.face(
    [
      [middle, slope(middle), 0.06],
      [r, slope(r), 0.06],
      [r, down(5.6), 0.06],
      [middle, down(5.6), 0.06],
    ],
    [0, 0, 1]
  );
  b.use(PALE);
  front.block([l, r], [down(5.62), down(5.2)], face + 0.02, 0);

  for (let i = 0; i < 6; i++)
    for (const side of [-1, 1]) {
      const u = middle + side * (1.12 + i * 0.52);
      front.block(
        around(u, 0.12),
        [slope(u) + 0.2, down(5.6)],
        face - 0.1,
        0.06,
        "upright"
      );
      front.block(around(u, 0.09), [down(5.2), down(4.8)], 0.4, 0.2, "upright");
    }

  // Our Lady in her niche, on a bracket, under a gable with a cross.
  const v = face + 0.1;
  b.use(CONCRETE);
  front.block(around(middle, 0.84), [down(8), down(4.2)], v, 0);
  b.use(SHADE);
  pane(front, pointed(middle, 0.5, [down(7.55), down(4.75)], 0.6), v + 0.02);
  b.use(PALE);
  front.surround(
    pointed(middle, 0.5, [down(7.55), down(4.75)], 0.6),
    0.13,
    v + 0.3,
    v
  );
  front.shape(
    [
      [middle - 0.95, down(4.2)],
      [middle + 0.95, down(4.2)],
      [middle, down(3.1)],
    ],
    v + 0.2,
    0
  );

  for (const side of [-1, 1])
    pinnacle(
      front,
      [middle + side * 0.88, v - 0.05],
      [down(7.6), down(3)],
      0.17,
      down(4.2)
    );

  front.moulding(around(middle, 0.55), [
    [v, down(8.5)],
    [v + 0.55, down(7.75)],
    [v + 0.55, down(7.55)],
    [v, down(7.55)],
  ]);
  b.loft(
    [
      [0.2, 7.55],
      [0.24, 6.9],
      [0.22, 5.95],
      [0.12, 5.75],
      [0.13, 5.45],
      [0.05, 5.2],
    ].map(([half, y]) => square(front, middle, v + 0.28, half, down(y)))
  );
  cross(front, [middle, 0.45], down(3.15), 1.5);
}

/** The rose: eight petals round its eye, circles between, lights below. */
function rose(front: Elevation, middle: number) {
  const { b } = front;
  const v = 0.06;
  const centre = down(10.95);

  b.use(CONCRETE);
  pane(front, pointed(middle, 2.45, [down(17), down(8.85)], 2.6), v);
  b.use(GLASS, 0x5a5a5a);

  const petal = (angle: number, from: number, to: number, half: number) => {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];

    front.face(
      [
        [from, 0],
        [from + (to - from) * 0.3, half * 0.66],
        [from + (to - from) * 0.75, half],
        [to, half * 0.4],
        [to, -half * 0.4],
        [from + (to - from) * 0.75, -half],
        [from + (to - from) * 0.3, -half * 0.66],
      ].map(
        ([along, side]) =>
          [
            middle + c * along - s * side,
            centre + s * along + c * side,
            v + 0.03,
          ] as const
      ),
      [0, 0, 1]
    );
  };

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    petal(angle, 0.5, 1.8, 0.38);

    const between = angle + Math.PI / 8;
    front.disc(
      middle + Math.cos(between) * 1.88,
      centre + Math.sin(between) * 1.88,
      0.2,
      v + 0.03,
      { sides: 6 }
    );
  }

  front.disc(middle, centre, 0.3, v + 0.03, { sides: 8 });

  // Seven lights, the outer ones taller round the rose.
  for (let i = -3; i <= 3; i++) {
    const high = down(13.6) + Math.abs(i) ** 2 * 0.1;
    pane(
      front,
      pointed(middle + i * 0.66, 0.24, [down(15.2), high], 0.34),
      v + 0.03
    );
  }

  // Its rim and spokes stand out.
  b.use(PALE);

  const rim = Array.from({ length: 17 }, (_, i): Span => {
    const angle = Math.PI - (i / 16) * Math.PI * 2;

    return [middle + Math.cos(angle) * 2.12, centre + Math.sin(angle) * 2.12];
  });

  front.band(rim, 0.14, v + 0.12, v, false);
  front.block(around(middle, 2.45), [down(15.6), down(15.3)], v + 0.3, v);
}

/** The porch: three arches under a parapet, dark behind. */
function porch(front: Elevation) {
  const { b } = front;
  const [l, r]: Span = [9.15, 16.9];
  const face = 1;
  const floor = down(23.5);

  const arches = [
    pointed(10.72, 1.02, [floor, down(19.35)], 1.12),
    pointed(13.02, 1.02, [floor, down(19.35)], 1.12),
    pointed(15.32, 1.02, [floor, down(19.35)], 1.12),
  ];

  b.use(CONCRETE);
  front.skin([l, r], [floor, down(18.9)], face, arches, 0.3);
  b.use(VOID, 0x5a5a5a);
  front.block([l, r], [floor, down(19)], 0.3, 0);

  for (const { u } of arches) {
    const middle = (u[0] + u[1]) / 2;
    b.use(DOOR, 0x7c7c7c);
    pane(front, pointed(middle, 0.78, [floor, down(19.9)], 0.9), 0.33);
    b.use(VOID);
    front.block(around(middle, 0.03), [floor, down(20)], 0.36, 0.3);
  }

  b.use(PALE);

  for (const arch of arches) {
    front.band(head(arch), 0.2, face + 0.14, face, false);
  }

  for (const u of [9.5, 11.87, 14.17, 16.54])
    for (const side of [-0.12, 0.12]) {
      const at = front.place(u + side, face - 0.02);
      b.loft([ring(at, 0.13, floor, 5), ring(at, 0.13, down(20.45), 5)], {
        caps: false,
      });
    }

  for (const u of [9.5, 11.87, 14.17, 16.54])
    front.block(around(u, 0.3), [down(20.55), down(20.35)], face + 0.14, 0.5);

  // The balcony over it: blind arches, and a pinnacle at each pier.
  b.use(CONCRETE);
  front.block([l, r], [down(19), down(17.65)], face + 0.06, 0);
  b.use(PALE);
  front.block([l, r], [down(17.75), down(17.5)], face + 0.2, 0);
  front.block([l, r], [down(19.15), down(18.95)], face + 0.18, 0.3);
  b.use(SLOT);

  for (let i = 0; i < 14; i++) {
    const u = 9.62 + (i * 6.8) / 13;
    pane(front, pointed(u, 0.14, [down(18.8), down(18)], 0.2), face + 0.08);
  }

  b.use(PALE);

  for (const u of [9.35, 10.72, 11.87, 13.02, 14.17, 15.32, 16.7])
    pinnacle(
      front,
      [u, face + 0.12],
      [down(19.1), down(16.75)],
      0.09,
      down(17.4)
    );
}

/** The curved balcony before the porch, the stair up to it and the door below. */
function forecourt(front: Elevation) {
  const { b } = front;
  const floor = down(23.5);
  const rail = down(22.55);
  const foot = -7;
  const [l, r]: Span = [9.3, 16.75];

  const reach = (u: number) => 4.75 + 0.95 * (1 - ((u - 13.02) / 3.74) ** 2);

  const count = 8;

  const edge = Array.from({ length: count + 1 }, (_, i): Span => {
    const u = l + ((r - l) * i) / count;

    return [u, reach(u)];
  });

  // Its floor, and its front in eight flats.
  b.use(SHADE);
  b.polygon(front.at([13, floor - 5, 2]), [
    front.at([l, floor, 0.4]),
    ...edge.map(([u, v]) => front.at([u, floor, v])),
    front.at([r, floor, 0.4]),
  ]);

  for (let i = 1; i < edge.length; i++) {
    const [p, q] = [edge[i - 1], edge[i]].map(([u, v]) => front.place(u, v));
    const flat = new Elevation(b, p, q);
    const all: Span = [0, flat.length];

    b.use(CONCRETE);
    flat.skin(all, [floor - 0.35, rail], 0.05, []);
    flat.skin(all, [foot, floor - 0.35], -0.35, []);
    b.use(PALE);
    ledge(flat, all, [rail, rail + 0.14], 0.14, -0.3);
    flat.moulding(
      all,
      [
        [-0.4, floor - 0.6],
        [0.14, floor - 0.35],
        [0.14, floor - 0.18],
      ],
      false
    );
    b.use(SHADE);
    b.quad(
      front.at([13, rail, 9]),
      flat.at([0, floor, -0.24]),
      flat.at([flat.length, floor, -0.24]),
      flat.at([flat.length, rail, -0.24]),
      flat.at([0, rail, -0.24])
    );
  }

  // The words along it, one over each pair of flats.
  for (const [word, from, along] of [
    ["SUB", 1, -0.3],
    ["MARIAE", 3, -0.45],
    ["NOMINE", 5, -0.15],
  ] as const) {
    const [p, q] = [edge[from], edge[from + 2]].map(([u, v]) =>
      front.place(u, v)
    );

    const flat = new Elevation(b, p, q);
    b.use(LETTERS);
    flat.letters(word, [flat.length / 2 + along, floor + 0.14, 0.14], 0.42, {
      weight: 0.18,
      depth: 0.04,
      flat: true,
    });
  }

  // Under it: two windows and a door, in the wall set back.
  for (const [u, half, top, lights] of [
    [10.9, 0.85, -0.95, 3],
    [15.15, 0.85, -0.95, 3],
  ]) {
    const v = reach(u) - 0.28;

    const hole: Opening = {
      u: around(u, half),
      y: [-3.2, top],
      rise: half,
      pointed: true,
    };

    traceried(front, hole, lights, v, { stone: PALE, glow: 0x343434 });
    b.use(PALE);
    front.surround(hole, 0.14, v + 0.1, v - 0.2);
  }

  const middle = 13.02;
  const v = reach(middle) - 0.28;
  const door = pointed(middle, 0.72, [-4.9, -1], 0.95);
  b.use(DOOR, 0x242424);
  pane(front, door, v);
  b.use(PALE);
  front.surround(door, 0.24, v + 0.16, v - 0.2);
  b.use(LAMP_OFF, LAMP);
  front.block(around(middle, 0.1), [-0.92, -0.76], v + 0.4, v + 0.2);

  // The stair down to the left, over its landing, to the street.
  b.use(SHADE);

  const flight = (
    [top, low]: Span,
    [from, to]: Span,
    steps: number,
    [near, far]: Span
  ) => {
    for (let i = 0; i < steps; i++) {
      const u = top + ((low - top) * i) / steps;
      const next = top + ((low - top) * (i + 1)) / steps;
      const y = from + ((to - from) * (i + 1)) / (steps + 1);
      front.face(
        [
          [next, y, near],
          [u, y, near],
          [u, y, far],
          [next, y, far],
        ],
        [0, 1, 0]
      );
      front.face(
        [
          [next, y - (from - to) / steps, near],
          [next, y, near],
          [next, y, far],
          [next, y - (from - to) / steps, far],
        ],
        [-1, 0, 0]
      );
    }
  };

  flight([l, 6.25], [floor, -1.52], 7, [0.95, 4.5]);
  front.block([3.45, 6.25], [foot, -1.52], 4.5, 0.95);
  flight([3.45, 0.6], [-1.52, -3.5], 11, [1.7, 4.5]);

  const wall = (points: Span[], back: number) => {
    b.use(CONCRETE);
    front.shape(
      [...points, ...points.toReversed().map(([u, y]): Span => [u, y - 0.95])],
      back + 0.2,
      back
    );
    b.use(PALE);
    front.band(points, 0.13, back + 0.27, back - 0.07);
    b.use(SLOT);

    const [[u, y], [w, z]] = [points[0], points[points.length - 1]];
    const n = Math.round((w - u) / 0.36);

    for (let i = 0; i < n; i++) {
      const at = u + ((w - u) * (i + 0.5)) / n;
      const high = y + ((z - y) * (i + 0.5)) / n;
      front.face(
        [
          [at - 0.08, high - 0.72, back + 0.22],
          [at + 0.08, high - 0.72, back + 0.22],
          [at + 0.08, high - 0.16, back + 0.22],
          [at - 0.08, high - 0.16, back + 0.22],
        ],
        [0, 0, 1]
      );
    }
  };

  for (const back of [4.5, 0.75]) {
    wall(
      [
        [6.25, -0.62],
        [l, 0.66],
      ],
      back
    );
    wall(
      [
        [3.45, -0.62],
        [6.25, -0.62],
      ],
      back
    );
  }

  wall(
    [
      [0.6, -2.55],
      [3.45, -0.62],
    ],
    4.5
  );
  b.use(PALE);

  for (const [u, y] of [
    [l, 1.15],
    [6.25, -0.2],
    [3.45, -0.2],
    [0.6, -2.1],
  ]) {
    front.block(around(u, 0.24), [foot, y], 4.86, 4.4);
    pinnacle(front, [u, 4.63], [y, y + 0.55], 0.26, y + 0.1);
  }

  b.use(CONCRETE);
  front.block([r - 0.2, r], [foot, rail + 0.1], 4.6, 0.3, "upright");
  b.use(PALE);
  front.block(around(r, 0.24), [foot, 1.15], 5.05, 4.55);
  pinnacle(front, [r, 4.8], [1.15, 1.7], 0.26, 1.25);
}

/**
 * One long side, by where things are on the north one: `at` is for turning
 * the south's round.
 */
function flank(
  {
    aisle,
    nave,
    transept,
  }: { aisle: Elevation; nave: Elevation; transept: Elevation },
  at: (u: number) => number,
  out: number
) {
  const { b } = aisle;

  const span = (l: number, r: number): Span => {
    const [p, q] = [at(l), at(r)];

    return p < q ? [p, q] : [q, p];
  };

  // The clerestory: pairs of windows between the ribs, but for a blind pair.
  b.use(CONCRETE);
  nave.skin(span(8.9, 41.8), [down(15.5), down(11.9)], 0.05, []);
  b.use(BRICK);
  nave.skin(span(8.9, 41.8), [down(16.4), down(15.5)], 0.05, []);
  parapet(nave, span(8.9, 41.8), [down(11.95), down(10.85)], 0.14, -0.12, 1.6);
  b.use(PALE);
  ledge(nave, span(8.9, 41.8), [down(15.6), down(15.3)], 0.2);

  for (const u of [8.95, 13.1, 17.15, 21.25, 25.35, 29.45, 33.55, 37.6, 41.7]) {
    b.use(CONCRETE);
    nave.block(
      around(at(u), 0.2),
      [down(16.2), down(10.85)],
      0.34,
      0,
      "upright"
    );
    b.use(PALE);
    spirelet(nave, [at(u), 0.14], [down(10.9), down(9.3)], 0.26);
  }

  for (const u of [
    10.1, 12.1, 18.2, 20.2, 22.3, 24.2, 26.3, 28.3, 30.3, 32.4, 34.4, 36.4,
    38.5, 40.4,
  ]) {
    b.use(PALE);
    nave.skin(around(at(u), 0.9), [down(14.7), down(11.95)], 0.08, []);

    lights(
      nave,
      { u: around(at(u), 0.78), y: [down(14.55), down(12.05)], rise: 0.36 },
      3,
      0.11,
      { bar: 0.14 }
    );
  }

  b.use(SHADE);

  for (const u of [14.2, 16.1])
    pane(
      nave,
      { u: around(at(u), 0.72), y: [down(15.1), down(12.1)], rise: 0.36 },
      0.07
    );

  // The aisle: windows of two lights, and a gabled bay at each end.
  b.use(BRICK);
  aisle.skin(span(8.8, 25), [down(23), down(18.7)], 0.05, []);
  b.use(CONCRETE);
  aisle.skin(span(8.8, 25), [-4, down(23)], 0.12, []);
  parapet(aisle, span(8.8, 25), [down(18.7), down(17.4)], 0.14, -0.1, 1.6);
  b.use(PALE);
  ledge(aisle, span(12.5, 21.6), [down(22.27), down(22.03)], 0.17);

  for (const u of [15.25, 19.25]) {
    b.use(PALE);
    aisle.block(around(at(u), 0.68), [down(22), down(19)], 0.14, 0, "hung");
    aisle.block(around(at(u), 0.8), [down(19.15), down(18.95)], 0.3);
    lights(
      aisle,
      { u: around(at(u), 0.6), y: [down(21.6), down(19.3)], rise: 0.4 },
      2,
      0.17,
      { bar: 0.16, glow: 0x343434 }
    );
  }

  b.use(CONCRETE);

  for (const u of [13, 17.25, 21.3])
    buttress(aisle, around(at(u), 0.24), -4, [[down(17.6), 0.55]]);

  for (const u of [11, 23.25]) {
    const middle = at(u);
    b.use(BRICK);
    aisle.block(
      around(middle, 1.35),
      [-4, down(19.6)],
      out + 0.05,
      0,
      "upright"
    );
    aisle.face(
      [
        [middle - 1.35, down(19.65), out + 0.05],
        [middle + 1.35, down(19.65), out + 0.05],
        [middle, down(18.2), out + 0.05],
      ],
      [0, 0, 1]
    );
    b.use(PALE);
    aisle.band(
      [
        [middle - 1.5, down(19.8)],
        [middle, down(18.2)],
        [middle + 1.5, down(19.8)],
      ],
      0.2,
      out + 0.2,
      0
    );
    aisle.skin(around(middle, 0.11), [down(21.7), down(19.3)], out + 0.12, []);
    aisle.skin(
      around(middle, 0.67),
      [down(20.21), down(19.99)],
      out + 0.12,
      []
    );
    b.use(CONCRETE);
    aisle.block(
      around(middle, 1.45),
      [-4, down(23.2)],
      out + 0.16,
      0,
      "upright"
    );
  }

  // The transept's three great windows, and the sacristy's wall past it.
  b.use(BRICK);
  transept.skin(span(25, 37.7), [down(23), down(15.3)], 0.05, []);
  transept.skin(span(37.7, 47.6), [down(23), down(18.6)], 0.05, []);
  b.use(CONCRETE);
  transept.skin(span(25, 47.6), [-4, down(23)], 0.12, []);
  parapet(
    transept,
    span(25, 37.7),
    [down(15.45), down(14.35)],
    0.14,
    -0.1,
    1.6
  );
  parapet(
    transept,
    span(37.7, 47.6),
    [down(18.75), down(17.4)],
    0.14,
    -0.1,
    1.6
  );
  b.use(PALE);
  ledge(transept, span(25, 37.7), [down(21.1), down(20.85)], 0.2);
  ledge(transept, span(37.7, 47.6), [down(21), down(20.8)], 0.17);

  for (const [u, half, foot] of [
    [27.45, 0.98, 20.55],
    [31.75, 0.94, 18.7],
    [35.85, 0.98, 20.55],
  ]) {
    const hole = pointed(at(u), half, [down(foot), down(16.1)], half * 1.05);
    b.use(PALE);
    pane(
      transept,
      pointed(at(u), half + 0.2, [down(foot + 0.2), down(15.86)], half * 1.25),
      0.12
    );
    lights(transept, hole, 3, 0.15, {
      glow: 0x3a3a3a,
      transom: foot > 19 ? down(18.9) : undefined,
    });
  }

  // Under the middle one, a blind panel with a niche.
  b.use(CONCRETE);
  transept.skin(around(at(31.75), 1.35), [down(21), down(19.2)], 0.14, []);
  b.use(SHADE);
  pane(
    transept,
    pointed(at(31.75), 0.32, [down(20.9), down(20.2)], 0.36),
    0.17
  );

  for (const [u, half, stages, top] of [
    ...[25.45, 29.45, 33.55, 37.45].map(
      (place) =>
        [
          place,
          0.27,
          [
            [20.4, 0.85],
            [14.6, 0.5],
          ],
          12.8,
        ] as const
    ),
    ...[40.7, 44.1, 47.3].map(
      (place) => [place, 0.24, [[17.5, 0.5]], 16.2] as const
    ),
  ]) {
    b.use(CONCRETE);
    buttress(
      transept,
      around(at(u), half),
      -4,
      stages.map(([high, far]) => [down(high), far] as const)
    );
    b.use(PALE);
    spirelet(transept, [at(u), 0.16], [down(top + 1.6), down(top)], 0.27);
  }
}

/** A transept's end, over the aisle: its coping, a niche and its doorway. */
function transeptEnd(wall: Elevation, line: Span[], door: number) {
  const { b } = wall;
  const way = pointed(door, 0.72, [down(23.4), down(20.1)], 0.8);
  const niche = pointed(door, 0.29, [down(16.1), down(14.6)], 0.4);

  b.use(PALE);
  wall.band(line, 0.3, 0.3, -0.35);
  plate(wall, way, 0.2, 0.28);
  wall.block(around(door, 1.15), [down(19.5), down(19.25)], 0.36);
  pane(wall, pointed(door, 0.43, [down(16.24), down(14.42)], 0.56), 0.1);
  b.use(DOOR);
  pane(wall, way, 0.31);
  b.use(GLASS, 0x343434);
  pane(wall, niche, 0.13);
}

/** The apse's end, whose windows no photo shows but from inside. */
function apse(b: ModelBuilder) {
  const north = new Elevation(b, [-21.88, -7.07], [-30.44, -1.9]);
  const south = new Elevation(b, [-26.81, 0.12], [-20.09, 7.53]);
  const west = new Elevation(b, [-24.04, -14.39], [-25.48, -4.49]);

  for (const [wall, l, r] of [
    [north, 0, 4.1],
    [south, 0.8, 5],
  ] as const) {
    parapet(wall, [l, r], [11.35, 12.42], 0.12, -0.1, 1.6);
    b.use(PALE);
    wall.block([l + 0.5, r - 0.5], [8.7, 11.3], 0.08, 0, "hung");

    for (const u of [l + 1.4, r - 1.4])
      lights(wall, { u: around(u, 0.7), y: [8.8, 11.2], rise: 0.36 }, 3, 0.1);
  }

  const great = pointed(12.45, 1.2, [8.7, 14.2], 1.7);
  b.use(PALE);
  plate(west, great, 0.2, 0.2);
  lights(west, great, 3, 0.23, { glow: 0x4a4a4a, transom: 10.8 });
  b.use(PALE);
  west.band(
    [
      [9.4, 12.5],
      [12.45, 16.1],
      [15.5, 12.5],
    ],
    0.28,
    0.25,
    -0.2
  );
}

export const stMaryOfTheAngels: Civic = {
  id: "stMaryOfTheAngels",
  name: "Saint Mary of the Angels",
  osm: 256656474,
  site: [1748546.9, 5427668.4, 14.1],
  // The council's own balcony and stairs, which are plain walls.
  gone: [
    {
      outline: [
        [12.4, 21.2],
        [15.8, -1.2],
        [24, -0.2],
        [20.7, 22.2],
      ],
      high: 2,
    },
  ],
  create: () => {
    const b = new ModelBuilder();

    // Along each wall from where the council's photo of that side starts.
    const front = new Elevation(b, [12.6, 16.26], [13.97, 6.36]);
    const northTower = new Elevation(b, [20.12, -4.11], [10.22, -5.49]);
    const southTower = new Elevation(b, [-29.43, 5.38], [-19.53, 6.81]);
    const northBack = new Elevation(b, [11.99, -9.24], [10.58, 0.66]);
    const southBack = new Elevation(b, [12.13, -9.22], [10.72, 0.68]);

    towerFace(front, [5.2, 8.75], 6.98);
    towerFace(front, [17.2, 20.8], 19.2);
    towerFace(northTower, [5.1, 8.8], 6.85);
    towerFace(southTower, [39.05, 42.75], 41);
    pier(front, [8.25, 9.15], -7);
    pier(front, [16.9, 17.8], -7);
    pier(northTower, [8.1, 8.85], -5);
    pier(southTower, [39, 39.75], -5);

    // The towers' backs, over the roofs.
    for (const [wall, l, r] of [
      [northBack, 4.2, 7.9],
      [southBack, 16.6, 20.2],
    ] as const) {
      bells(wall, [l, r], 0.08);
      b.use(PALE);
      ledge(wall, [l, r], [down(9.3), down(8.8)], 0.2);

      for (const u of [l + 0.25, r - 0.25])
        pinnacle(wall, [u, -0.1], [down(0.4), down(-1.6)], 0.24);
    }

    const turn = Math.atan2(1.4, 9.9);
    turret(b, [13.55, 11.95], turn);
    turret(b, [15.84, -5.17], turn);

    middleBay(front);
    porch(front);
    forecourt(front);

    flank(
      {
        aisle: new Elevation(b, [20.03, -3.44], [10.13, -4.81]),
        nave: new Elevation(b, [19.77, -1.55], [9.86, -2.87]),
        transept: new Elevation(b, [20.75, -8.69], [10.85, -10.1]),
      },
      (u) => u,
      1.35
    );
    flank(
      {
        aisle: new Elevation(b, [-29.43, 5.37], [-19.53, 6.79]),
        nave: new Elevation(b, [-29.11, 3.05], [-19.2, 4.4]),
        transept: new Elevation(b, [-30.1, 10.22], [-20.2, 11.63]),
      },
      (u) => 47.85 - u,
      0.98
    );

    const ends = new Elevation(b, [-7.62, 13.4], [-6.18, 3.5]);

    transeptEnd(
      ends,
      [
        [21.7, down(10.3)],
        [25.9, down(14.6)],
      ],
      24.05
    );
    transeptEnd(
      ends,
      [
        [-0.1, down(14.6)],
        [4.1, down(10.3)],
      ],
      2.2
    );
    apse(b);

    return { solid: b.build() };
  },
};
