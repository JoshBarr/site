import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";

// What the three rows of boat sheds at Clyde Quay share: a gable to each shed
// on the water's side with its two doors under it, and roofs that run back
// between them to one brick wall along Oriental Parade.

export const WHITE = 0xc4c4c4;
export const TRIM = 0xb8b8b8;
export const BLUE = 0x868686;
export const RED = 0x4c4c4c;
export const YELLOW = 0x949494;
export const DARK = 0x464646;

const BLUE_LIT = 0x929292;
const BLUE_LINE = 0x5e5e5e;
const IRON = 0x707070;
const FIGURE = 0x3c3c3c;
const BRICK = 0x585858;
const COURSE = 0x4c4c4c;
const COPING = 0x8a8a8a;
const APRON = 0x767676;
const KERB = 0x6e6e6e;

/** How far in the doors and the painted panels are. */
const RECESS = 0.07;

/** Where a wall's feet go, well under the ground. */
const DEEP = -3;

/** Between two places, `t` of the way. */
const mix = (p: Vec, q: Vec, t: number): Vec => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
  p[2] + (q[2] - p[2]) * t,
];

/** Where straight in from the front, `u` along it, meets the line of a wall. */
export function behind(e: Elevation, u: number, line: readonly Place[]): Place {
  const [x, z] = e.place(u, 0);
  const [ax, az] = e.place(u, -1);
  const [dx, dz] = [ax - x, az - z];

  for (let i = 1; i < line.length; i++) {
    const [[px, pz], [qx, qz]] = [line[i - 1], line[i]];
    const [sx, sz] = [qx - px, qz - pz];
    const cross = dx * sz - dz * sx;

    if (Math.abs(cross) < 1e-9) continue;

    const deep = ((px - x) * sz - (pz - z) * sx) / cross;
    const t = ((px - x) * dz - (pz - z) * dx) / cross;

    if (deep > 0 && t >= -1e-6 && t <= 1 + 1e-6)
      return [x + dx * deep, z + dz * deep];
  }

  throw new Error("Nothing behind the front at " + u);
}

/** Along the front, and where it goes back to. */
export interface Line {
  u: number;
  back: Place;
}

interface Roofs {
  /** The lines of the gutters between the roofs, one more than the ridges. */
  valleys: readonly Line[];
  ridges: readonly Line[];
  street: readonly Place[];
  low: number;
  high: number;
  /** How high they are where they meet the street's wall, under its coping. */
  back: number;
  /** How far forward the roofs come. */
  out: number;
  paint: readonly [lit: number, other: number];
  /** Another paint along the ridge, and the share of the slope that has it. */
  cap?: readonly [paint: number, share: number];
}

/**
 * The roofs. Against the street's wall each gutter is filled up to where the
 * ridges meet it, so that the rain runs forward from there.
 */
export function roofs(
  b: ModelBuilder,
  e: Elevation,
  { valleys, ridges, street, low, high, back: meet, out, paint, cap }: Roofs
) {
  const front = (u: number, y: number): Vec => e.at([u, y, out]);
  const top = ([x, z]: Place): Vec => [x, meet, z];
  const under = ([x, y, z]: Vec): Vec => [x, y - 20, z];

  const up = (points: Vec[]) => {
    b.polygon(under(points[0]), points);
  };

  // Where each gutter's filled from.
  const heads = valleys.map(({ u, back }) =>
    mix(front(u, low), [back[0], low, back[1]], 0.77)
  );

  ridges.forEach((ridge, i) => {
    for (const [k, side] of [
      [i, 0],
      [i + 1, 1],
    ]) {
      const crest = front(ridge.u, high);
      const gutter = front(valleys[k].u, low);
      const back = top(ridge.back);
      const share = cap ? cap[1] : 0;

      const [near, far] = [
        mix(crest, gutter, share),
        mix(back, heads[k], share),
      ];

      if (cap) {
        b.use(cap[0]);
        up([crest, back, far, near]);
      }

      b.use(paint[side]);
      up([near, far, heads[k], gutter]);
    }
  });

  b.use(paint[0]);

  valleys.forEach(({ back }, i) => {
    const [from, to] = [ridges[i - 1]?.back ?? back, ridges[i]?.back ?? back];

    // Round any bend of the wall between the two ridges.
    const way: Place = [to[0] - from[0], to[1] - from[1]];
    const long = way[0] ** 2 + way[1] ** 2;

    const bends = street
      .map((p): [number, Place] => [
        ((p[0] - from[0]) * way[0] + (p[1] - from[1]) * way[1]) / long,
        p,
      ])
      .filter(([t]) => t > 0.02 && t < 0.98)
      .toSorted(([s], [t]) => s - t)
      .map(([, p]) => p);

    const edge = [from, ...bends, to];

    for (let k = 1; k < edge.length; k++)
      up([heads[i], top(edge[k - 1]), top(edge[k])]);
  });
}

/** The front's gables, and the boards along their edges. */
export function gables(
  e: Elevation,
  valleys: readonly Line[],
  ridges: readonly Line[],
  [low, high]: Span,
  /** Each board's paint, how wide it is and how far out, the outer one first. */
  barges: readonly (readonly [paint: number, wide: number, out: number])[]
) {
  const { b } = e;

  ridges.forEach(({ u }, i) => {
    const [l, r] = [valleys[i].u, valleys[i + 1]?.u ?? u];
    b.use(WHITE);
    e.face(
      [
        [l, low, 0],
        [r, low, 0],
        [u, high, 0],
      ],
      [0, 0, 1]
    );

    let down = 0;

    for (const [paint, wide, out] of barges) {
      b.use(paint);

      for (const [end, way] of [
        [l, -1],
        [r, 1],
      ]) {
        const run = Math.abs(end - u);

        if (run < 0.1) continue;

        // Upright cuts at the crest and in the gutter.
        const slope = [
          [end, low - down],
          [u, high - down],
          [u, high - down - wide],
          [end, low - down - wide],
        ].map(([p, y]): [number, number, number] => [p, y, out]);

        e.face(slope, [0, 0, 1]);
        e.face(
          [
            slope[3],
            slope[2],
            [slope[2][0], slope[2][1], 0],
            [slope[3][0], slope[3][1], 0],
          ],
          [-way * (high - low), -run, 0]
        );
      }

      down += wide;
    }
  });
}

/** Two doors of boards on strap hinges, and the shed's number if it's known. */
export function doors(
  e: Elevation,
  middle: number,
  wide: number,
  [foot, head]: Span,
  number?: string
) {
  const { b } = e;
  const v = -RECESS;
  const [l, r] = [middle - wide / 2, middle + wide / 2];

  b.use(BLUE);
  strip(e, [l, r], [foot, head], v);
  b.use(BLUE_LINE);

  for (const [from, to] of [
    [l, middle],
    [middle, r],
  ]) {
    const boards = Math.round((to - from - 0.3) / 0.17);

    for (let i = 0; i <= boards; i++) {
      const u = from + 0.15 + ((to - from - 0.3) * i) / boards;
      strip(e, [u - 0.008, u + 0.008], [foot + 0.24, head - 0.26], v + 0.004);
    }
  }

  // Their rails, proud of the boards, and the gap where they meet.
  b.use(BLUE_LIT);

  for (const y of [
    [foot + 0.03, foot + 0.24],
    [head - 0.26, head - 0.02],
  ] satisfies Span[])
    strip(e, [l + 0.02, r - 0.02], y, v + 0.01);

  b.use(FIGURE);
  strip(e, [middle - 0.013, middle + 0.013], [foot, head], v + 0.016);
  strip(e, [l, r], [foot, foot + 0.03], v + 0.016);
  b.use(IRON);

  for (const y of [foot + 0.15, head - 0.13])
    for (const [from, to] of [
      [l - 0.09, l + 0.5],
      [r - 0.5, r + 0.09],
    ] satisfies Span[])
      e.block([from, to], [y - 0.035, y + 0.035], 0.02, v, "upright");

  strip(e, [middle + 0.07, middle + 0.1], [foot + 0.82, foot + 1.1], v + 0.03);

  if (!number) return;
  b.use(FIGURE);
  e.letters(number, [middle - 0.13, foot + 1.24, v + 0.02], 0.15, {
    depth: 0,
    flat: true,
  });
}

/** The board over a pair of doors that throws the rain off them. */
export function hood(e: Elevation, [l, r]: Span, y: number, tall = 0.17) {
  e.b.use(DARK);
  e.moulding(
    [l, r],
    [
      [0, y],
      [0.15, y],
      [0.15, y + tall * 0.55],
      [0, y + tall],
    ]
  );
}

/** A small lamp in a hood of its own. */
export function lamp(e: Elevation, u: number, y: number) {
  const { b } = e;
  b.use(0x808080, 0xffffff);
  e.block([u - 0.07, u + 0.07], [y - 0.06, y + 0.02], 0.27, 0.13);
  b.use(WHITE);
  e.block([u - 0.09, u + 0.09], [y + 0.02, y + 0.09], 0.31, 0.1);
}

/** A long window of a few lights under the gable, on the face of the wall. */
export function clerestory(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  across: number,
  paint = BLUE
) {
  const { u, y } = hole;
  e.glaze(glass, hole, { v: 0.065, across, lit: 0.12, glow: 0x50 });
  e.b.use(paint);
  e.surround(hole, 0.05, 0.085);
  strip(e, [u[0] - 0.05, u[1] + 0.05], [y[0] - 0.04, y[0] + 0.02], 0.085);

  for (let i = 1; i < across; i++) {
    const at = u[0] + ((u[1] - u[0]) * i) / across;
    strip(e, [at - 0.018, at + 0.018], y, 0.075);
  }
}

/** Two panels beside a pair of doors, in the paint that their number has. */
export function panels(
  e: Elevation,
  spans: readonly Span[],
  y: Span,
  paint: number
) {
  e.b.use(paint);

  for (const u of spans) strip(e, u, y, -RECESS);
}

/** The holes in the front that doors and panels stand in. */
export const recessed = (
  e: Elevation,
  length: number,
  y: Span,
  holes: Opening[]
) => {
  e.b.use(WHITE);
  e.skin([0, length], y, 0, holes, -RECESS);
};

/** The brick wall on the street, with a coping and a pier every so often. */
export function streetWall(
  b: ModelBuilder,
  from: Place,
  to: Place,
  top: number,
  piers: readonly number[] = []
) {
  const e = new Elevation(b, from, to);
  const end = e.length;

  b.use(BRICK);
  strip(e, [0, end], [DEEP, top], 0);

  for (const u of piers) e.block([u - 0.2, u + 0.2], [DEEP, top], 0.07);

  b.use(COURSE);

  for (let y = top - 1.36; y < top - 0.1; y += 0.17)
    strip(e, [0, end], [y - 0.007, y + 0.007], 0.004);

  b.use(COPING);
  e.block([-0.05, end + 0.05], [top, top + 0.13], 0.1, -0.32);
  // The coping's side over the roofs.
  e.face(
    [
      [0, top, -0.32],
      [end, top, -0.32],
      [end, top + 0.13, -0.32],
      [0, top + 0.13, -0.32],
    ],
    [0, 0, -1]
  );
}

/** A row's end: a white wall that stands up as high as the ridges. */
export function endWall(b: ModelBuilder, from: Place, to: Place, top: number) {
  const e = new Elevation(b, from, to);

  b.use(WHITE);
  e.block([0, e.length], [DEEP, top], 0, -0.2);
  e.face(
    [
      [0, 0, -0.2],
      [e.length, 0, -0.2],
      [e.length, top, -0.2],
      [0, top, -0.2],
    ],
    [0, 0, -1]
  );
  b.use(COPING);
  e.block([0, e.length], [top, top + 0.05], 0.03, -0.23);

  return e;
}

/** The concrete in front of the doors, and its edge down to the slip or deck. */
export function apron(
  e: Elevation,
  [l, r]: Span,
  foot: number,
  [out, low]: readonly [out: number, low: number]
) {
  const { b } = e;

  const line: Span[] = [
    [0.02, foot],
    [out, low],
    [out + 0.9, low - 0.65],
  ];

  for (let i = 1; i < line.length; i++) {
    const [[v, y], [w, z]] = [line[i - 1], line[i]];
    b.use(i > 1 ? KERB : APRON);
    e.face(
      [
        [l, y, v],
        [r, y, v],
        [r, z, w],
        [l, z, w],
      ],
      [0, 1, 0]
    );
  }

  b.use(KERB);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    e.face(
      [
        [u, DEEP, 0],
        ...line.map(([v, y]): [number, number, number] => [u, y, v]),
        [u, DEEP, out + 0.9],
      ],
      [side, 0, 0]
    );
}
