import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { barges, boards, gableWall, light, ruled, strip } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Sexton's Cottage at 26 Bolton Street, 1857, by the cemetery gates: cream
// boards under red iron, with a steep gable over its door and a smaller one on
// the porch in front of that.
//
// All of it is modelled, as the council's block runs the gables together. Its
// plan and its heights are off that block of 2022. The front and the end to
// the street are off Tom Ackroyd's photos (2026) and Michal Klajban's (2015),
// on Wikimedia Commons.
//
// Guessed: the two sides away from the street, which trees hide, so they're
// blank but for a window each.

const WALL = 0xa0a0a0;
const JOINT = 0x747474;
const TRIM = 0xc8c8c8;
const IRON = 0x606060;
const RIB = 0x505050;
const DOOR = 0x484848;
const PANEL = 0x565656;
const BRICK = 0x646464;
const STEP = 0x7c7c7c;

const BOARDS = { wall: WALL, joint: JOINT, trim: TRIM };

/** How a pitched piece of roof looks. */
interface Iron {
  paint: number;
  /** Lines up it for corrugated iron, or across it for shingles, m apart. */
  line: number;
  ribs?: number;
  courses?: number;
  /** The grey of its underside, and how thick it is. */
  under?: number;
  thick?: number;
}

const mix = (p: Vec, q: Vec, t: number): Vec => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
  p[2] + (q[2] - p[2]) * t,
];

/** A flat convex piece of sloping roof, with lines up it or across it. */
export function roof(
  b: ModelBuilder,
  corners: Vec[],
  { paint, line, ribs = 0, courses = 0, under = 0x808080, thick = 0.06 }: Iron
) {
  const [o, p, q] = corners;
  const [u, v] = [p, q].map((c) => c.map((k, i) => k - o[i]));

  const cross = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0],
  ];

  const size = Math.hypot(...cross) * Math.sign(cross[1] || 1);
  const up: Vec = [cross[0] / size, cross[1] / size, cross[2] / size];

  // Downhill on plan, and level across the slope.
  const steep = Math.hypot(up[0], up[2]) || 1;
  const down: Place = [up[0] / steep, up[2] / steep];

  const middle = corners.reduce((sum, c) => mix(sum, c, 0.5), o);

  const lifted = ([x, y, z]: Vec): Vec => [
    x + up[0] * 0.012,
    y + up[1] * 0.012,
    z + up[2] * 0.012,
  ];

  const beneath = ([x, y, z]: Vec): Vec => [x, y - thick, z];
  const inside: Vec = [middle[0], middle[1] - 6, middle[2]];

  b.use(paint);
  b.polygon(inside, corners);

  corners.forEach((c, i) => {
    const d = corners[(i + 1) % corners.length];
    b.quad(beneath(middle), c, d, beneath(d), beneath(c));
  });

  b.use(under);
  b.polygon([middle[0], middle[1] + 6, middle[2]], corners.map(beneath));
  b.use(line);

  for (const [every, way, half] of [
    [ribs, [-down[1], down[0]], 0.02],
    [courses, down, 0.014],
  ] as const) {
    if (!every) continue;

    const along = ([x, , z]: Vec) => x * way[0] + z * way[1];
    const reach = corners.map(along);
    const [low, high] = [Math.min(...reach), Math.max(...reach)];
    const n = Math.round((high - low) / every);

    /** Where a line across the roof comes in and goes out. */
    const chord = (at: number) =>
      corners.flatMap((c, i) => {
        const d = corners[(i + 1) % corners.length];
        const [s, t] = [along(c) - at, along(d) - at];

        return s * t < 0 ? [mix(c, d, s / (s - t))] : [];
      });

    for (let i = 1; i < n; i++) {
      const at = low + ((high - low) * i) / n;
      const [near, far] = [chord(at - half), chord(at + half)];

      if (near.length !== 2 || far.length !== 2) continue;

      // Both the same way round, so that the strip doesn't cross itself.
      const same =
        Math.hypot(near[0][0] - far[0][0], near[0][2] - far[0][2]) <
        Math.hypot(near[0][0] - far[1][0], near[0][2] - far[1][2]);

      const [e, f] = same ? far : [far[1], far[0]];

      b.polygon(inside, [near[0], near[1], f, e].map(lifted));
    }
  }
}

interface Sash {
  trim: number;
  /** Its sashes and glazing bars. */
  bars?: number;
  /** Panes across, and up all of it. */
  across?: number;
  up?: number;
  wide?: number;
  /** How far out the wall is that it's on. */
  v?: number;
  glow?: number;
}

/** An old sash window: small panes, a rail where the two meet, and a frame. */
export function sash(
  e: Elevation,
  glass: PaneBuilder,
  { u: [l, r], y: [sill, top] }: Opening,
  {
    trim,
    bars = trim,
    across = 3,
    up = 4,
    wide = 0.12,
    v = 0,
    glow = 0x74,
  }: Sash
) {
  const { b } = e;
  light(
    e,
    glass,
    { u: [l, r], y: [sill, top] },
    { v: v + 0.05, glow, across: 1 }
  );

  b.use(bars);

  for (let i = 0; i <= across; i++) {
    const at = l + ((r - l) * i) / across;
    const half = i % across ? 0.014 : 0.035;
    strip(e, [at - half, at + half], [sill, top], v + 0.062);
  }

  for (let i = 0; i <= up; i++) {
    const at = sill + ((top - sill) * i) / up;
    const half = i % up ? (i * 2 === up ? 0.03 : 0.014) : 0.04;
    strip(e, [l, r], [at - half, at + half], v + 0.064);
  }

  b.use(trim);
  e.block([l - wide, l], [sill, top], v + 0.09, v, "upright");
  e.block([r, r + wide], [sill, top], v + 0.09, v, "upright");
  e.block([l - wide, r + wide], [top, top + wide], v + 0.09, v);
  e.block([l - wide - 0.04, r + wide + 0.04], [sill - 0.08, sill], v + 0.14, v);
}

/** A door in four panels, between white frames. */
export function panelled(
  e: Elevation,
  [l, r]: Span,
  [foot, top]: Span,
  {
    door,
    panel,
    trim,
    wide = 0.12,
    v = 0,
  }: { door: number; panel: number; trim: number; wide?: number; v?: number }
) {
  const { b } = e;
  const third = (r - l) / 2;

  b.use(door);
  strip(e, [l, r], [foot, top], v + 0.03);
  b.use(panel);

  for (const side of [0, 1])
    for (const [low, high] of [
      [0.1, 0.42],
      [0.5, 0.94],
    ])
      strip(
        e,
        [l + third * side + 0.09, l + third * (side + 1) - 0.09],
        [foot + (top - foot) * low, foot + (top - foot) * high],
        v + 0.045
      );

  b.use(trim);
  e.block([l - wide, l], [foot, top], v + 0.08, v, "upright");
  e.block([r, r + wide], [foot, top], v + 0.08, v, "upright");
  e.block([l - wide, r + wide], [top, top + wide], v + 0.08, v);
}

/** A chimney of bricks on a plan of its own, with a cap and a pot. */
export function chimney(
  b: ModelBuilder,
  corner: (m: number, n: number) => Place,
  [low, high]: Span,
  { brick, pot, half = 1 }: { brick: number; pot?: number; half?: number }
) {
  const ring = (more: number, y: number) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([m, n]): Vec => {
      const [x, z] = corner(m * half * more, n * half * more);

      return [x, y, z];
    });

  b.use(brick);
  b.loft([ring(1, low), ring(1, high - 0.24)], { caps: false });
  b.loft([ring(1.14, high - 0.24), ring(1.14, high - 0.12)]);
  b.loft([ring(1.06, high - 0.12), ring(1.06, high)]);

  if (pot === undefined) return;

  const [x, z] = corner(0, 0);
  b.use(pot);
  b.sides = 8;
  b.cylinder([x, high, z], [x, high + 0.36, z], 0.13);
}

/** A wall of weatherboards, with a board up each corner of it. */
export function boarded(
  e: Elevation,
  [l, r]: Span,
  [foot, top]: Span,
  {
    wall,
    joint,
    trim,
    every = 0.19,
  }: { wall: number; joint: number; trim: number; every?: number }
) {
  const { b } = e;
  b.use(wall);
  strip(e, [l, r], [foot, top], 0);
  boards(e, [Math.max(foot, -2.4), top], () => [l, r], { paint: joint, every });
  b.use(trim);

  for (const u of [l, r - 0.14])
    e.block([u, u + 0.14], [foot, top - 0.08], 0.04, 0, "upright");
}

/** `back` from the middle, away from the street, and `over` to the north-east. */
const on = (back: number, over: number): Place => [
  over * 0.8759 - back * 0.4824,
  -over * 0.4824 - back * 0.8759,
];

const at = (back: number, over: number, y: number): Vec => {
  const [x, z] = on(back, over);

  return [x, y, z];
};

const LOW = -2.2;

/** Its walls: the house, its lean-to and the wing at the back. */
const STREET = -6;
const REAR = 1.4;
const FRONT = 2.05;
const SIDE = -4.55;
const RIDGE = { over: -0.45, y: 4.92 };
const KINK = { over: -2.35, y: 3.42 };

const WING = { from: 0.72, to: 4.57, left: -0.7, right: 3.25 };

const SHEET: Iron = {
  paint: IRON,
  line: RIB,
  ribs: 0.26,
  under: 0x909090,
};

/** The main roof's height over its wall, to the front and to the lean-to. */
const height = (over: number) =>
  over > RIDGE.over
    ? RIDGE.y - (over - RIDGE.over) * 0.8
    : over > KINK.over
      ? RIDGE.y - (RIDGE.over - over) * 0.79
      : KINK.y - (KINK.over - over) * 0.32;

function house(b: ModelBuilder, glass: PaneBuilder) {
  const [near, far] = [STREET - 0.22, REAR + 0.15];

  for (const [from, to] of [
    [FRONT + 0.22, RIDGE.over],
    [KINK.over, RIDGE.over],
    [SIDE - 0.2, KINK.over],
  ])
    roof(
      b,
      [
        at(near, from, height(from)),
        at(far, from, height(from)),
        at(far, to, height(to)),
        at(near, to, height(to)),
      ],
      SHEET
    );

  // Each end is one wall, cut to the slope of its roof.
  const line = [SIDE, KINK.over, RIDGE.over, FRONT];

  for (const [p, q, way] of [
    [on(STREET, SIDE), on(STREET, FRONT), 1],
    [on(REAR, FRONT), on(REAR, SIDE), -1],
  ] as const) {
    const e = ruled(b, p, q);
    b.use(WALL);

    for (let i = 1; i < line.length; i++) {
      const [l, r] = [line[i - 1], line[i]];

      e.face(
        [
          [l * way, LOW, 0],
          [r * way, LOW, 0],
          [r * way, height(r) - 0.05, 0],
          [l * way, height(l) - 0.05, 0],
        ],
        [0, 0, 1]
      );
    }

    // As far as the roof lets each board go.
    const edges = (y: number): Span => {
      const l = y > KINK.y ? RIDGE.over - (RIDGE.y - y) / 0.79 : SIDE;
      const cut = y > height(SIDE) ? KINK.over - (KINK.y - y) / 0.32 : SIDE;
      const r = Math.min(RIDGE.over + (RIDGE.y - y) / 0.8, FRONT);
      const left = y > KINK.y ? l : Math.max(cut, SIDE);

      return way > 0 ? [left, r] : [-r, -left];
    };

    boards(e, [-1, RIDGE.y - 0.3], edges, { paint: JOINT, every: 0.19 });

    // The boards along the roof's edge.
    b.use(TRIM);

    const verge = [SIDE - 0.2, KINK.over, RIDGE.over, FRONT + 0.22];

    for (let i = 1; i < verge.length; i++) {
      const [l, r] = [verge[i - 1], verge[i]];

      const points = [
        [l, height(l) - 0.05],
        [r, height(r) - 0.05],
        [r, height(r) - 0.24],
        [l, height(l) - 0.24],
      ];

      const out = way > 0 ? 0.24 : 0.17;
      e.face(
        points.map(([u, y]): Vec => [u * way, y, out]),
        [0, 0, 1]
      );
      e.face(
        [
          [l * way, height(l) - 0.24, 0],
          [r * way, height(r) - 0.24, 0],
          [r * way, height(r) - 0.24, out],
          [l * way, height(l) - 0.24, out],
        ],
        [0, -1, 0]
      );
    }
  }

  const street = ruled(b, on(STREET, SIDE), on(STREET, FRONT));
  const front = ruled(b, on(STREET, FRONT), on(WING.from, FRONT));
  const side = ruled(b, on(REAR, SIDE), on(STREET, SIDE));

  for (const [e, span, top] of [
    [front, [STREET, WING.from], height(FRONT)],
    [side, [-REAR, -STREET], height(SIDE)],
  ] as const)
    boarded(e, span, [LOW, top], BOARDS);

  b.use(TRIM);
  street.block([SIDE, SIDE + 0.14], [LOW, height(SIDE) - 0.1], 0.04, 0);
  street.block([FRONT - 0.14, FRONT], [LOW, height(FRONT) - 0.1], 0.04, 0);

  // Gutters, and the pipe at the corner.
  front.block([STREET - 0.2, -4.35], [2.6, 2.7], 0.34, 0.2);
  front.block([-0.85, WING.from], [2.6, 2.7], 0.34, 0.2);
  front.block([STREET + 0.2, STREET + 0.28], [-0.5, 2.7], 0.09, 0.01);
  side.block([-REAR - 0.1, -STREET + 0.2], [2.4, 2.5], 0.32, 0.18);

  const small: Opening = { u: [-2.95, -2.1], y: [1.8, 2.62] };

  sash(street, glass, { u: [-0.35, 0.6], y: [1.3, 2.78] }, { trim: TRIM });
  sash(street, glass, small, { trim: TRIM, across: 2, up: 2 });
  sash(front, glass, { u: [-5.35, -4.6], y: [1.22, 2.6] }, { trim: TRIM });
  sash(front, glass, { u: [-0.68, 0.07], y: [1.22, 2.6] }, { trim: TRIM });
  sash(side, glass, { u: [1.6, 2.5], y: [1.2, 2.2] }, { trim: TRIM, up: 2 });

  // The meter box between them.
  b.use(0x949494);
  street.block([-1.25, -0.95], [2, 2.75], 0.16, 0);
}

/** The gable over the door, and the porch's in front of it. */
function porch(b: ModelBuilder) {
  const middle = -2.55;
  const face = ruled(b, on(STREET, FRONT), on(WING.from, FRONT));

  const [big, small] = [
    { middle, top: 4.78, pitch: 1.4, reach: 1.86, out: 0.36 },
    { middle, top: 3.95, pitch: 1.36, reach: 1.24, out: 1.75 },
  ];

  b.use(WALL);
  gableWall(face, big, [middle - 1.62, middle + 1.62], 2.2, 0.02);
  boards(
    face,
    [2.4, 4.5],
    (y) => [middle - (4.7 - y) / 1.4, middle + (4.7 - y) / 1.4],
    { paint: JOINT, every: 0.19, v: 0.03 }
  );

  for (const [gable, end, wide] of [
    [big, -2.4, 0.17],
    [small, 0.02, 0.13],
  ] as const) {
    const { top, pitch, reach, out } = gable;

    for (const way of [-1, 1])
      roof(
        b,
        [
          face.at([middle + way * reach, top - reach * pitch, out]),
          face.at([middle + way * reach, top - reach * pitch, end]),
          face.at([middle, top, end]),
          face.at([middle, top, out]),
        ],
        SHEET
      );

    barges(face, gable, { wide, paint: TRIM, edge: IRON });
  }

  // The porch's own gable is boarded, over two posts.
  const front = small.out - 0.12;
  b.use(WALL);
  face.face(
    [
      [middle - 1.02, 2.52, front],
      [middle + 1.02, 2.52, front],
      [middle, 3.9, front],
    ],
    [0, 0, 1]
  );
  boards(
    face,
    [2.5, 3.8],
    (y) => [middle - (3.9 - y) / 1.36, middle + (3.9 - y) / 1.36],
    { paint: JOINT, every: 0.19, v: front + 0.01 }
  );

  b.use(TRIM);
  face.block(
    [middle - 1.05, middle + 1.05],
    [2.38, 2.52],
    front + 0.03,
    front - 0.09
  );

  for (const side of [-1, 1]) {
    const u = middle + side * 0.98;
    face.block([u - 0.05, u + 0.05], [0.2, 2.4], front + 0.01, front - 0.09);
    face.block([u - 0.04, u + 0.04], [2.38, 2.48], front - 0.09, 0);
  }

  panelled(face, [middle - 0.42, middle + 0.42], [0.34, 2.36], {
    door: DOOR,
    panel: PANEL,
    trim: TRIM,
  });

  // Its floor, and the steps down.
  b.use(STEP);
  face.block([middle - 1.1, middle + 1.1], [LOW, 0.26], small.out - 0.05, 0);
  face.block([middle - 0.7, middle + 0.7], [LOW, 0.02], small.out + 0.25, 0);
  face.block([middle - 0.7, middle + 0.7], [LOW, -0.24], small.out + 0.55, 0);
}

/** The taller wing at the back, blank to the street. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const { from, to, left, right } = WING;
  const middle = (left + right) / 2;
  const top = 5;
  const pitch = 0.72;
  const eave = top - (right - middle) * pitch;
  const reach = right - middle + 0.16;

  for (const way of [-1, 1])
    roof(
      b,
      [
        at(from - 0.12, middle + way * reach, top - reach * pitch),
        at(to + 0.12, middle + way * reach, top - reach * pitch),
        at(to + 0.12, middle, top),
        at(from - 0.12, middle, top),
      ],
      SHEET
    );

  for (const [p, q, m] of [
    [on(from, left), on(from, right), middle],
    [on(to, right), on(to, left), -middle],
  ] as const) {
    const e = ruled(b, p, q);
    const gable = { middle: m, top: top - 0.03, pitch, reach, out: 0.12 };
    const half = right - middle;

    b.use(WALL);
    gableWall(e, gable, [m - half, m + half], LOW, 0);
    boards(
      e,
      [-1, top - 0.25],
      (y) => {
        const wide = Math.min(half, (top - y) / pitch - 0.05);

        return [m - wide, m + wide];
      },
      { paint: JOINT, every: 0.19 }
    );
    barges(e, gable, { wide: 0.12, paint: TRIM, edge: IRON });
  }

  for (const [p, q, span] of [
    [on(from, right), on(to, right), [from, to]],
    [on(to, left), on(from, left), [-to, -from]],
  ] as const) {
    const e = ruled(b, p, q);
    boarded(e, span, [LOW, eave], BOARDS);
    e.block(
      [span[0] - 0.1, span[1] + 0.1],
      [eave - 0.2, eave - 0.08],
      0.28,
      0.14
    );
  }

  const back = ruled(b, on(to, right), on(to, left));
  sash(back, glass, { u: [-1.7, -0.85], y: [1.2, 2.6] }, { trim: TRIM });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  house(b, glass);
  porch(b);
  wing(b, glass);
  chimney(b, (m, n) => on(0.45 + m * 0.3, -0.1 + n * 0.3), [3, 5.5], {
    brick: BRICK,
    pot: 0x707070,
  });

  return { solid: b.build(), glass: glass.build() };
}

export const sextonsCottage: Civic = {
  id: "sextonsCottage",
  name: "Sexton's Cottage",
  osm: 624607131,
  site: [1748583.9, 5428686.8, 23.3],
  instead: "building",
  create,
};
