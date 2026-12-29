import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import { framed, type Gable, strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { PaneBuilder } from "./shapes";
import { roll, weathered } from "./weathered";

// What the old timber shops of Newtown, Majoribanks Street and Aro Street
// share: two storeys of painted boards under an iron roof, with a verandah
// over the footpath and a shop's window behind it.

const grey = (k: number) =>
  Math.min(Math.max(Math.round(k), 0), 255) * 0x010101;

/**
 * A building's four walls, its front's left end to right along `degrees`. The
 * front is counted along that from the site's middle, the back against it, and
 * the sides out from the front's own line: towards the street on the left one,
 * and away from it on the right.
 */
export function shopWalls(
  b: ModelBuilder,
  degrees: number,
  {
    left,
    right,
    front,
    back,
  }: {
    left: number;
    right: number;
    /** Out from the site's middle, and the back's from there: below zero. */
    front: number;
    back: number;
  }
) {
  const { side } = axes(degrees);

  return {
    front: side(b, [0, front], [1, front]),
    left: side(b, [left, front], [left, front + 1]),
    right: side(b, [right, front], [right, front - 1]),
    back: side(b, [0, front + back], [-1, front + back]),
  };
}

/** Boards in one paint, each only a little lighter or darker than the next. */
export function painted(
  e: Elevation,
  heights: Span,
  edges: Span | ((y: number) => Span),
  tone: number,
  {
    every = 0.19,
    holes = [],
    v = 0,
    seed,
  }: { every?: number; holes?: readonly Opening[]; v?: number; seed: number }
) {
  weathered(e, heights, edges instanceof Function ? edges : () => edges, {
    tones: () => [tone - 3, tone, tone + 2].map(grey),
    joint: grey(tone * 0.68),
    every,
    longest: 7,
    v,
    holes,
    seed,
  });
}

/** The ends of a wall under a gable, at a height. */
export const underGable =
  ({ middle, top, pitch }: Gable, [l, r]: Span) =>
  (y: number): Span => {
    const half = Math.max((top - 0.05 - y) / pitch, 0.01);

    return [Math.max(middle - half, l), Math.min(middle + half, r)];
  };

/**
 * A sash window: dark glass that some nights is lit, its two sashes meeting
 * partway up, and bars that split each into `across` lights.
 */
export function sash(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    paint,
    frame = paint,
    wide = 0.12,
    out = 0.09,
    across = 1,
    meet = 0.5,
    glow = 0x60,
    sill = 0.09,
  }: {
    paint: number;
    /** The sashes' own paint. */
    frame?: number;
    wide?: number;
    out?: number;
    across?: number;
    /** How far up they meet: 0 to 1, or 0 for a window that's all one. */
    meet?: number;
    glow?: number;
    sill?: number;
  }
) {
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  framed(e, glass, hole, { paint, wide, out, sill, across: 1, glow });
  e.b.use(frame);

  const v = 0.082;
  const rim = 0.045;
  strip(e, [l, l + rim], [low, high], v);
  strip(e, [r - rim, r], [low, high], v);
  strip(e, [l, r], [low, low + rim * 1.4], v);
  strip(e, [l, r], [high - rim, high], v);

  if (meet) {
    const y = low + (high - low) * meet;
    strip(e, [l, r], [y - 0.025, y + 0.025], v + 0.004);
  }

  for (let i = 1; i < across; i++) {
    const u = l + ((r - l) * i) / across;
    strip(e, [u - 0.014, u + 0.014], [low, high], v);
  }
}

interface Iron {
  paint: number;
  rib: number;
  under: number;
  /** From one rib to the next, m, and the share of that a rib takes. */
  every?: number;
  share?: number;
}

/** Corrugated iron along a wall, bent to a line of [out, up]s from it. */
export function iron(
  e: Elevation,
  [l, r]: Span,
  line: readonly Span[],
  { paint, rib, under, every = 0.15, share = 0.34 }: Iron
) {
  const { b } = e;
  const n = Math.round((r - l) / every);

  for (let i = 1; i < line.length; i++) {
    const [[v, y], [w, z]] = [line[i - 1], line[i]];
    const facing: Vec = [0, w - v, y - z];

    const face = ([from, to]: Span, lift: number, down = false) =>
      e.face(
        [
          [from, y + lift, v + lift * 0.4],
          [to, y + lift, v + lift * 0.4],
          [to, z + lift, w + lift * 0.4],
          [from, z + lift, w + lift * 0.4],
        ],
        down ? [0, v - w, z - y] : facing
      );

    b.use(paint);
    face([l, r], 0);
    b.use(under);
    face([l, r], -0.03, true);
    b.use(rib);

    for (let k = 0; k < n; k++) {
      const u = l + ((k + 0.3) * (r - l)) / n;
      face([u, u + ((r - l) / n) * share], 0.012);
    }
  }
}

/** What closes the end of a verandah: from its line down to a height. */
export function cheek(
  e: Elevation,
  u: number,
  line: readonly Span[],
  low: number,
  side: -1 | 1
) {
  for (let i = 1; i < line.length; i++) {
    const [[v, y], [w, z]] = [line[i - 1], line[i]];

    if (Math.max(y, z) <= low) continue;

    e.face(
      [
        [u, Math.min(low, y), v],
        [u, Math.min(low, z), w],
        [u, Math.max(z, low), w],
        [u, y, v],
      ],
      [side, 0, 0]
    );
  }
}

/** Four corners round a place, along and out from a wall. */
export const square = (
  e: Elevation,
  [u, v]: Span,
  half: number,
  y: number
): Vec[] =>
  [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ].map(([a, c]) => e.at([u + a, y, v + c]));

/** A square post that stands clear of the wall. */
export function prop(
  e: Elevation,
  place: Span,
  [low, high]: Span,
  half: number
) {
  e.b.loft([square(e, place, half, low), square(e, place, half, high)], {
    caps: false,
  });
}

/** A thin bar between two places, along, up and out. */
export function rod(e: Elevation, p: Vec, q: Vec, radius = 0.015, sides = 4) {
  const { b } = e;
  b.sides = sides;
  b.cylinder(e.at(p), e.at(q), radius);
  b.sides = 8;
}

/** A tiled patch, its joints as lines. */
export function tiled(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  { paint, joint, size }: { paint: number; joint: number; size: Span }
) {
  e.b.use(paint);
  strip(e, [l, r], [low, high], v);
  e.b.use(joint);

  const [across, up] = [
    Math.max(Math.round((r - l) / size[0]), 1),
    Math.max(Math.round((high - low) / size[1]), 1),
  ];

  for (let i = 1; i < across; i++) {
    const u = l + ((r - l) * i) / across;
    strip(e, [u - 0.006, u + 0.006], [low, high], v + 0.004);
  }

  for (let i = 1; i < up; i++) {
    const y = low + ((high - low) * i) / up;
    strip(e, [l, r], [y - 0.006, y + 0.006], v + 0.004);
  }
}

/** A striped valance, each stripe with a round foot. */
export function scallops(
  e: Elevation,
  [l, r]: Span,
  /** Its top at each place along it, and how far down it hangs. */
  top: (u: number) => number,
  low: number,
  v: number,
  tones: readonly number[],
  every = 0.2
) {
  const n = Math.max(Math.round((r - l) / every), 1);

  for (let i = 0; i < n; i++) {
    const [p, q] = [i, i + 1].map((k) => l + ((r - l) * k) / n);
    const drop = (q - p) * 0.4;
    e.b.use(tones[i % tones.length]);
    e.face(
      [
        [p, low + drop, v],
        [p + (q - p) * 0.2, low + drop * 0.25, v],
        [(p + q) / 2, low, v],
        [q - (q - p) * 0.2, low + drop * 0.25, v],
        [q, low + drop, v],
        [q, top(q), v],
        [p, top(p), v],
      ],
      [0, 0, 1]
    );
  }
}

/**
 * A sign hung square to the wall, `half` m thick each way from `u`: its box,
 * and its two faces, to put letters on.
 */
export function hanging(
  e: Elevation,
  u: number,
  [near, far]: Span,
  y: Span,
  half: number
) {
  e.block([u - half, u + half], y, far, near);
  e.face(
    [
      [u - half, y[0], near],
      [u + half, y[0], near],
      [u + half, y[1], near],
      [u - half, y[1], near],
    ],
    [0, 0, -1]
  );

  return [
    new Elevation(e.b, e.place(u - half, near), e.place(u - half, far)),
    new Elevation(e.b, e.place(u + half, far), e.place(u + half, near)),
  ] as const;
}

/** Papers stuck up side by side, no two the same. */
export function papers(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  count: number,
  seed: number,
  glow = 0
) {
  const step = (r - l) / count;

  for (let i = 0; i < count; i++) {
    const tone = 0x58 + roll(seed + i * 17) * 0x70;
    const up = (high - low) * 0.18 * roll(seed + i * 29);
    const from = l + step * (i + 0.08 + 0.08 * roll(seed + i * 41));
    e.b.use(grey(tone), grey(tone * glow));
    strip(e, [from, from + step * 0.78], [low + up, high - up * 0.6], v);
  }
}

/**
 * An iron roof whose ends slope up from the eaves to where the ridge ends, or
 * go straight up if the two are at the same place: a gable. `ridge` and `eaves`
 * are out towards the street, the back one first.
 */
export function hipped(
  e: Elevation,
  { middle, top, pitch, reach }: Omit<Gable, "out">,
  ridge: Span,
  eaves: Span,
  {
    paint,
    line,
    edge,
    under = 0x5a5a5a,
    ribs = 0.3,
  }: {
    paint: number;
    line: number;
    /** Its gutters. */
    edge: number;
    under?: number;
    ribs?: number;
  }
) {
  const { b } = e;
  const low = top - reach * pitch;

  const at = (t: number, v: number, lift = 0): Vec => [
    middle + reach * t,
    top - Math.abs(t) * reach * pitch + lift,
    v,
  ];

  for (const side of [-1, 1]) {
    b.use(paint);
    e.face(
      [
        at(0, ridge[0]),
        at(side, eaves[0]),
        at(side, eaves[1]),
        at(0, ridge[1]),
      ],
      [side, 1, 0]
    );
    b.use(edge);
    e.face(
      [
        at(side, eaves[0], 0.02),
        at(side, eaves[1], 0.02),
        at(side, eaves[1], -0.12),
        at(side, eaves[0], -0.12),
      ],
      [side, 0, 0]
    );
    b.use(line);

    const n = Math.round((eaves[1] - eaves[0]) / ribs);

    for (let i = 1; i < n; i++) {
      const v = eaves[0] + ((eaves[1] - eaves[0]) * i) / n;

      // Where a hip cuts it off.
      const from = Math.max(
        v < ridge[0] ? (ridge[0] - v) / (ridge[0] - eaves[0]) : 0,
        v > ridge[1] ? (v - ridge[1]) / (eaves[1] - ridge[1]) : 0,
        0.02
      );

      if (from > 0.95) continue;

      e.face(
        [
          at(side * from, v - 0.03, 0.012),
          at(side, v - 0.03, 0.012),
          at(side, v + 0.03, 0.012),
          at(side * from, v + 0.03, 0.012),
        ],
        [side, 1, 0]
      );
    }
  }

  for (const [from, to, way] of [
    [ridge[0], eaves[0], -1],
    [ridge[1], eaves[1], 1],
  ]) {
    if (Math.abs(from - to) < 0.02) continue;

    b.use(paint);
    e.face([at(0, from), at(-1, to), at(1, to)], [0, 1, way]);
    b.use(edge);
    e.face(
      [at(-1, to, 0.02), at(1, to, 0.02), at(1, to, -0.12), at(-1, to, -0.12)],
      [0, 0, way]
    );
    b.use(line);

    const n = Math.round((reach * 2) / ribs);

    for (let i = 1; i < n; i++) {
      const t = -1 + (2 * i) / n;
      const share = 1 - Math.abs(t);

      if (share < 0.06) continue;
      const u = middle + reach * t;
      const v = to + (from - to) * share;
      const y = low + (top - low) * share;

      e.face(
        [
          [u - 0.03, low + 0.014, to],
          [u + 0.03, low + 0.014, to],
          [u + 0.03, y + 0.014, v],
          [u - 0.03, y + 0.014, v],
        ],
        [0, 1, way]
      );
    }
  }

  b.use(under);
  e.face(
    [
      at(-1, eaves[0], -0.12),
      at(1, eaves[0], -0.12),
      at(1, eaves[1], -0.12),
      at(-1, eaves[1], -0.12),
    ],
    [0, -1, 0]
  );

  // The ridge's cap.
  b.use(edge);
  e.block(
    [middle - 0.09, middle + 0.09],
    [top - 0.07, top + 0.035],
    ridge[1],
    ridge[0]
  );
}

/** A small table with a chair at each side, for what shows through a window. */
export function setting(
  e: Elevation,
  [u, v]: Span,
  floor: number,
  { top = 0xa8, chair = 0x4c, glow = 0.3 } = {}
) {
  const { b } = e;
  b.use(grey(top), grey(top * glow));
  e.block(
    [u - 0.32, u + 0.32],
    [floor + 0.7, floor + 0.74],
    v + 0.32,
    v - 0.32
  );
  b.use(grey(chair), grey(chair * glow));
  prop(e, [u, v], [floor, floor + 0.7], 0.035);

  for (const side of [-1, 1]) {
    const at = u + side * 0.56;
    e.block(
      [at - 0.19, at + 0.19],
      [floor + 0.42, floor + 0.46],
      v + 0.2,
      v - 0.2
    );
    const back = at + side * 0.18;
    e.block(
      [back - 0.02, back + 0.02],
      [floor, floor + 0.85],
      v + 0.19,
      v - 0.19
    );
  }
}
