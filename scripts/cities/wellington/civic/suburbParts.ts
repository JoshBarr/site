import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import {
  barges,
  boards,
  gableWall,
  light,
  ruled,
  slopeAt,
  strip,
} from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import type { Place } from "./plan";
import { roof } from "./sextonsCottage";
import type { PaneBuilder } from "./shapes";

// What the hand-made houses of Khandallah, Ngaio, Karori and Miramar share: a
// plan along each house's own lines, and timber windows of several lights.

type Tiles = Parameters<typeof roof>[2];

/**
 * A house's own lines, turned `degrees` from north towards the west: places on
 * it are metres `east` and `south` along them. A wall's metres along are the
 * same numbers: east for one that faces south, less east for north, less south
 * for east, and south for west.
 */
export function lines(b: ModelBuilder, degrees: number) {
  const turn = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];

  const on = (east: number, south: number): Place => [
    east * cos + south * sin,
    south * cos - east * sin,
  ];

  const at = (east: number, south: number, y: number): Vec => {
    const [x, z] = on(east, south);

    return [x, y, z];
  };

  return {
    on,
    at,

    /** From its left end to its right as it's seen from outside. */
    wall: (left: Place, right: Place) =>
      ruled(b, on(left[0], left[1]), on(right[0], right[1])),

    /** A flat piece of roof, from [east, south, up]s. */
    roof: (corners: readonly Vec[], look: Tiles) =>
      roof(
        b,
        corners.map(([east, south, y]) => at(east, south, y)),
        look
      ),
  };
}

interface Lights {
  paint: number;
  /** Panes side by side, each in a frame of its own. */
  lights: number;
  /** Where thin bars cross them, from 0 at the foot to 1. */
  bars?: readonly number[];
  /** Thin bars up each, to split it into as many. */
  split?: number;
  wide?: number;
  /** How far out the wall is, and the frame from there. */
  v?: number;
  out?: number;
  sill?: number;
  glow?: number;
}

/** A timber window: a frame, lights with frames of their own, and thin bars. */
export function casement(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    paint,
    lights,
    bars = [],
    split = 1,
    wide = 0.07,
    v = 0,
    out = 0.09,
    sill = 0.06,
    glow = 0x70,
  }: Lights
) {
  const { b } = e;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const step = (r - l) / lights;
  light(e, glass, hole, { v: v + 0.05, glow, across: 1 });
  b.use(paint);

  for (let i = 0; i < lights; i++) {
    const [p, q] = [l + step * i, l + step * (i + 1)];
    const rim = 0.045;

    for (const [from, to] of [
      [p, p + rim],
      [q - rim, q],
    ])
      strip(e, [from, to], [low, high], v + 0.062);

    for (const [from, to] of [
      [low, low + rim],
      [high - rim, high],
      ...bars.map((t) => {
        const y = low + (high - low) * t;

        return [y - 0.014, y + 0.014];
      }),
    ])
      strip(e, [p, q], [from, to], v + 0.063);

    for (let k = 1; k < split; k++) {
      const u = p + (step * k) / split;
      strip(e, [u - 0.013, u + 0.013], [low, high], v + 0.063);
    }

    if (i)
      e.block(
        [p - wide / 2, p + wide / 2],
        [low, high],
        v + out - 0.01,
        v,
        "upright"
      );
  }

  for (const [from, to] of [
    [l - wide, l],
    [r, r + wide],
  ])
    e.block([from, to], [low, high], v + out, v, "upright");

  e.block([l - wide, r + wide], [high, high + wide], v + out, v);

  if (sill)
    e.block(
      [l - wide - 0.03, r + wide + 0.03],
      [low - sill, low],
      v + out + 0.04,
      v
    );
}

/** A gutter along the foot of a roof, from its left end as it's seen. */
export function gutter(
  e: Elevation,
  [l, r]: Span,
  y: number,
  out: number,
  { high = 0.13, deep = 0.12 } = {}
) {
  e.block([l, r], [y - high, y], out, out - deep);
}

/** A round pipe down a wall. */
export function downpipe(e: Elevation, u: number, [low, high]: Span, v = 0) {
  e.block([u - 0.04, u + 0.04], [low, high], v + 0.1, v + 0.02);
}

interface Clad {
  wall: number;
  joint: number;
  trim: number;
  /** From one board to the next, m: none for plaster. */
  every?: number;
  /** How wide the boards up its corners are: none if they're 0. */
  corner?: number;
}

/** A wall whose top is level, of boards with one up each corner, or plain. */
export function sheer(
  e: Elevation,
  [l, r]: Span,
  [foot, top]: Span,
  { wall, joint, trim, every = 0, corner = 0.13 }: Clad,
  skip: readonly Opening[] = []
) {
  e.b.use(wall);
  strip(e, [l, r], [foot, top], 0);

  if (every)
    boards(e, [foot, top], () => [l, r], { paint: joint, every, skip });

  if (!corner) return;

  e.b.use(trim);

  for (const u of [l, r - corner])
    e.block([u, u + corner], [foot, top], 0.035, 0, "upright");
}

/**
 * The end of a house under its gable, with the boards along the roof's edges.
 * `eave` is how high the roof is at `reach` from the middle.
 */
export function gableEnd(
  e: Elevation,
  [l, r]: Span,
  {
    foot,
    eave,
    top,
    middle = (l + r) / 2,
    reach = (r - l) / 2 + 0.16,
    out = 0.14,
    barge = 0.2,
    edge,
  }: {
    foot: number;
    eave: number;
    top: number;
    middle?: number;
    reach?: number;
    out?: number;
    barge?: number;
    /** The grey of the roof's own edge. */
    edge: number;
  },
  { wall, joint, trim, every = 0, corner = 0.13 }: Clad,
  skip: readonly Opening[] = []
) {
  const gable = { middle, top, pitch: (top - eave) / reach, reach, out };
  e.b.use(wall);
  gableWall(e, { ...gable, top: top - 0.04 }, [l, r], foot, 0);

  if (every)
    boards(
      e,
      [foot, top - 0.25],
      (y) => {
        const half = (top - 0.08 - y) / gable.pitch;

        return [Math.max(l, middle - half), Math.min(r, middle + half)];
      },
      { paint: joint, every, skip }
    );

  if (corner) {
    e.b.use(trim);

    for (const u of [l, r - corner])
      e.block(
        [u, u + corner],
        [foot, Math.min(slopeAt(gable, l), slopeAt(gable, r)) - 0.1],
        0.035,
        0,
        "upright"
      );
  }

  barges(e, gable, { wide: barge, paint: trim, edge });
}

/**
 * A dormer that's all gable, set on a slope: its face with its boards, and its
 * two roofs back to where they run into the slope, `back` m behind.
 */
export function dormer(
  e: Elevation,
  {
    middle,
    half,
    foot,
    top,
    back,
    out = 0.16,
  }: {
    middle: number;
    half: number;
    foot: number;
    top: number;
    back: number;
    out?: number;
  },
  clad: Clad,
  tiles: Tiles
) {
  gableEnd(
    e,
    [middle - half + 0.12, middle + half - 0.12],
    {
      foot: foot - 0.1,
      eave: foot,
      top,
      middle,
      reach: half,
      out,
      barge: 0.15,
      edge: tiles.line,
    },
    { ...clad, corner: 0 }
  );

  for (const side of [-1, 1])
    roof(
      e.b,
      [
        e.at([middle, top, out]),
        e.at([middle + side * half, foot, out]),
        e.at([middle, top, -back]),
      ],
      tiles
    );
}

/** A turned post with a curved bracket each way that it's asked for. */
export function bracketed(
  e: Elevation,
  [u, v]: Span,
  [foot, top]: Span,
  ways: readonly (-1 | 1)[],
  half = 0.05
) {
  e.block([u - half, u + half], [foot, top], v + half, v - half, "upright");
  e.face(
    [
      [u - half, foot, v - half],
      [u + half, foot, v - half],
      [u + half, top, v - half],
      [u - half, top, v - half],
    ],
    [0, 0, -1]
  );
  e.block(
    [u - half * 1.5, u + half * 1.5],
    [top - 0.5, top - 0.44],
    v + half * 1.5,
    v - half * 1.5
  );

  for (const way of ways) {
    const curve = [0, 1, 2, 3].map((i): Span => {
      const angle = (i / 3) * (Math.PI / 2);

      return [
        u + way * (half + 0.42 * (1 - Math.cos(angle))),
        top - 0.42 + 0.42 * Math.sin(angle),
      ];
    });

    for (const side of [1, -1])
      for (let i = 1; i < curve.length; i++) {
        const [p, q] = [curve[i - 1], curve[i]];
        e.face(
          [
            [p[0], p[1], v + side * 0.02],
            [q[0], q[1], v + side * 0.02],
            [q[0] - way * 0.05, q[1] + 0.05, v + side * 0.02],
            [p[0] - way * 0.05, p[1] + 0.05, v + side * 0.02],
          ],
          [0, 0, side]
        );
      }
  }
}
