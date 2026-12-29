import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { type Look, type PaneBuilder, type Station, straight } from "./shapes";

// What the small suburban churches share: pointed windows, gables with their
// boards, plain crosses, and roofs and boarded walls for the two that are
// modelled whole.

/** Dark glass with a sheen by day. */
const DIM: Look = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

/**
 * A wall from `p` to `q`, left to right as it's seen from outside, but with
 * its metres along counted from the point square across from the site's
 * middle, as the council's pictures of whole sides are ruled.
 */
export const ruled = (b: ModelBuilder, p: Place, q: Place) =>
  new Elevation(b, ...ends(p, q));

/** Where such a wall is counted from, and as far on from there as it's long. */
export function ends(p: Place, q: Place): [Place, Place] {
  const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
  const length = Math.hypot(dx, dz);
  const way: Place = [dx / length, dz / length];
  const along = p[0] * way[0] + p[1] * way[1];
  const start: Place = [p[0] - way[0] * along, p[1] - way[1] * along];

  return [start, [start[0] + way[0] * length, start[1] + way[1] * length]];
}

/** The ends of such a wall, in its own metres along. */
export function spanOf(p: Place, q: Place): Span {
  const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
  const length = Math.hypot(dx, dz);
  const from = (p[0] * dx + p[1] * dz) / length;

  return [from, from + length];
}

export const lancet = (
  u: number,
  wide: number,
  y: Span,
  rise = wide * 0.85
): Opening => ({ u: [u - wide / 2, u + wide / 2], y, rise, pointed: true });

export const oblong = (u: Span, y: Span): Opening => ({ u, y });

const flat = (e: Elevation, points: readonly Span[], v: number) =>
  e.face(
    points.map(([u, y]): Vec => [u, y, v]),
    [0, 0, 1]
  );

/** A strip of a wall between two heights, or up it. */
export const strip = (
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number
) =>
  flat(
    e,
    [
      [l, low],
      [r, low],
      [r, high],
      [l, high],
    ],
    v
  );

/** Leads that cross to make diamonds, over the straight part of a window. */
function diamonds(
  e: Elevation,
  { u: [l, r], y: [sill, top], rise = 0 }: Opening,
  v: number,
  every: number
) {
  const high = top - rise * 0.55;
  const slope = 1.5;
  const half = 0.011;

  for (const side of [-1, 1])
    for (let y = sill - (r - l) * slope; y < high; y += every) {
      // Where this one comes in and goes out, from the left or the right.
      const from = Math.max((sill - y) / slope, 0);
      const to = Math.min((high - y) / slope, r - l);

      if (to - from < 0.03) continue;
      const at = (t: number) => (side > 0 ? l + t : r - t);

      flat(
        e,
        [
          [at(from), y + from * slope - half],
          [at(to), y + to * slope - half],
          [at(to), y + to * slope + half],
          [at(from), y + from * slope + half],
        ],
        v
      );
    }
}

interface Glazing {
  /** How far out the glass is. */
  v?: number;
  /** What it glows at night. */
  glow?: number;
  /** Panes across, and the height of each: none for one the window's height. */
  across?: number;
  rise?: number;
  /** The size of its diamonds of lead, if it has them. */
  leads?: number;
}

/** Glass in a window, over a dark wall that's lit at night. */
export function light(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    v = 0.07,
    glow = 0x80,
    across = hole.rise ? 1 : 2,
    rise = 0,
    leads = 0,
  }: Glazing = {}
) {
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const line = head(hole);

  e.b.use(0x343434, glow * 0x010101);
  flat(e, [[l, sill], [r, sill], ...line.toReversed()], v - 0.04);

  if (leads) {
    e.b.use(0x707070, 0x141414);
    diamonds(e, hole, v + 0.012, leads);
  }

  const middle = (sill + top) / 2;

  const station = (u: number): Station => {
    const [x, , z] = e.at([u, middle, v]);
    const [x2, , z2] = e.at([u, middle, v + 1]);

    return { at: [x, z], out: [x2 - x, z2 - z] };
  };

  // An arched head is what's under every line of it.
  const cuts = line.slice(1).flatMap((q, i): [number, number][] => {
    const p = line[i];

    if (!hole.rise || q[0] - p[0] < 1e-6) return [];
    const slope = (q[1] - p[1]) / (q[0] - p[0]);

    return [[p[1] + (l - p[0]) * slope, p[1] + (r - p[0]) * slope]];
  });

  for (let i = 0; i < across; i++) {
    const [from, to] = [i / across, (i + 1) / across];

    const here = cuts.map(([a, c]): [number, number] => [
      a + (c - a) * from,
      a + (c - a) * to,
    ]);

    glass.bay(station(l + (r - l) * from), station(l + (r - l) * to), {
      bay: i,
      off: 0,
      foot: [sill, sill],
      head: [top, top],
      sill,
      rise,
      cuts: here,
      lookAt: (t, y) =>
        here.every(([a, c]) => y < a + (c - a) * t + 1e-6) ? DIM : null,
    });
  }
}

/** Steps up each side of a pointed frame. */
const STEPS = 5;

/**
 * A moulding round a window. A pointed one's sides are struck from the same
 * places inside and out, so that it's as wide all the way up.
 */
export function rim(
  e: Elevation,
  hole: Opening,
  wide: number,
  v: number,
  back = 0
) {
  if (!hole.pointed || !hole.rise) {
    e.surround(hole, wide, v, back);

    return;
  }

  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const spring = top - hole.rise;
  const half = (r - l) / 2;
  const radius = (half ** 2 + hole.rise ** 2) / (2 * half);
  const inner = Math.acos(Math.min(Math.max((radius - half) / radius, -1), 1));

  const outer = Math.acos(
    Math.min(Math.max((radius - half) / (radius + wide), -1), 1)
  );

  e.block([l - wide, l], [sill, spring], v, back, "upright");
  e.block([r, r + wide], [sill, spring], v, back, "upright");

  for (const side of [-1, 1]) {
    const middle = (l + r) / 2;

    const at = (size: number, turn: number): Span => [
      middle + side * (half - radius + Math.cos(turn) * size),
      spring + Math.sin(turn) * size,
    ];

    for (let i = 0; i < STEPS; i++) {
      const [p, q] = [i, i + 1].map((k) => at(radius, (inner * k) / STEPS));

      const [t, s] = [i, i + 1].map((k) =>
        at(radius + wide, (outer * k) / STEPS)
      );

      flat(e, [p, q, s, t], v);

      for (const [a, c, way] of [
        [p, q, -1],
        [t, s, 1],
      ] as const)
        e.face(
          [
            [a[0], a[1], back],
            [c[0], c[1], back],
            [c[0], c[1], v],
            [a[0], a[1], v],
          ],
          [way * (t[0] - p[0]), way * (t[1] - p[1]), 0]
        );
    }
  }
}

/** A window with a plain frame round it and a sill, all in one paint. */
export function framed(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    paint,
    wide = 0.08,
    out = 0.08,
    back = 0,
    sill = wide,
    ...glazing
  }: Glazing & {
    paint: number;
    wide?: number;
    out?: number;
    back?: number;
    sill?: number;
  }
) {
  light(e, glass, hole, glazing);

  const [l, r] = hole.u;
  e.b.use(paint);
  rim(e, hole, wide, out, back);

  if (sill)
    e.block(
      [l - wide, r + wide],
      [hole.y[0] - sill, hole.y[0]],
      out + 0.03,
      back
    );
}

/** A gable's slopes, where its middle and its top are. */
export interface Gable {
  middle: number;
  top: number;
  pitch: number;
  /** How far its eaves are from its middle, and how far forward its edge is. */
  reach: number;
  out: number;
}

export const slopeAt = ({ middle, top, pitch }: Gable, u: number) =>
  top - Math.abs(u - middle) * pitch;

/** A board hung from a line of [along, up]s, cut plumb at its ends and joints. */
export function verge(
  e: Elevation,
  line: readonly Span[],
  wide: number,
  v: number,
  back: number
) {
  const drops = line
    .slice(1)
    .map(
      ([u, y], i) => wide * Math.hypot(1, (y - line[i][1]) / (u - line[i][0]))
    );

  const under = line.map(([u, y], i): Span => {
    const [a, c] = [
      drops[Math.max(i - 1, 0)],
      drops[Math.min(i, drops.length - 1)],
    ];

    return [u, y - (a + c) / 2];
  });

  for (let i = 1; i < line.length; i++) {
    const [p, q, s, t] = [line[i - 1], line[i], under[i], under[i - 1]];
    const slope = (q[1] - p[1]) / (q[0] - p[0]);

    flat(e, [p, q, s, t], v);

    for (const [a, c, way] of [
      [p, q, 1],
      [t, s, -1],
    ] as const)
      e.face(
        [
          [a[0], a[1], back],
          [c[0], c[1], back],
          [c[0], c[1], v],
          [a[0], a[1], v],
        ],
        [-slope * way, way, 0]
      );
  }

  for (const [i, way] of [
    [0, -1],
    [line.length - 1, 1],
  ])
    e.face(
      [
        [line[i][0], line[i][1], back],
        [line[i][0], line[i][1], v],
        [under[i][0], under[i][1], v],
        [under[i][0], under[i][1], back],
      ],
      [way, 0, 0]
    );
}

/** The boards along a gable's edges, under the roof's own. */
export function barges(
  e: Elevation,
  gable: Gable,
  {
    wide,
    paint,
    edge,
    back = gable.out - 0.05,
  }: { wide: number; paint: number; edge: number; back?: number }
) {
  const { middle, reach, out } = gable;

  const line = (down: number) =>
    [middle - reach, middle, middle + reach].map((u): Span => [
      u,
      slopeAt(gable, u) - down,
    ]);

  e.b.use(paint);
  verge(e, line(0.04), wide, out + 0.03, back);
  e.b.use(edge);
  verge(e, line(-0.03), 0.05, out + 0.06, Math.min(back, out - 0.1));
}

/** The wall under a gable, from `foot` or from its eaves up. */
export function gableWall(
  e: Elevation,
  gable: Gable,
  [l, r]: Span,
  foot: number,
  v: number
) {
  flat(
    e,
    [
      [l, foot],
      [r, foot],
      [r, slopeAt(gable, r)],
      [gable.middle, gable.top],
      [l, slopeAt(gable, l)],
    ],
    v
  );
}

/**
 * A gable's two slopes from its front edge back to `end`, with their undersides,
 * and lines on them: up them for iron, or across them for tiles.
 */
export function pitched(
  e: Elevation,
  gable: Gable,
  end: number,
  {
    paint,
    line,
    under,
    ribs = 0,
    courses = 0,
    thick = 0.08,
  }: {
    paint: number;
    line: number;
    under: number;
    ribs?: number;
    courses?: number;
    thick?: number;
  }
) {
  const { b } = e;
  const { middle, top, pitch, reach, out } = gable;
  const lift = 0.012;

  for (const side of [-1, 1]) {
    const at = (t: number, v: number, up = 0): Vec => [
      middle + side * reach * t,
      top - reach * t * pitch + up,
      v,
    ];

    b.use(paint);
    e.face([at(0, out), at(1, out), at(1, end), at(0, end)], [side, 1, 0]);
    e.face(
      [at(1, out), at(1, out, -thick), at(1, end, -thick), at(1, end)],
      [side, 0, 0]
    );
    b.use(under);
    e.face(
      [
        at(0, out, -thick),
        at(1, out, -thick),
        at(1, end, -thick),
        at(0, end, -thick),
      ],
      [-side, -1, 0]
    );

    for (const [v, way] of [
      [out, 1],
      [end, -1],
    ])
      e.face(
        [at(0, v), at(1, v), at(1, v, -thick), at(0, v, -thick)],
        [0, 0, way]
      );

    b.use(line);

    if (ribs) {
      const n = Math.round((out - end) / ribs);

      for (let i = 1; i < n; i++) {
        const v = end + ((out - end) * i) / n;

        e.face(
          [
            at(0.02, v - 0.03, lift),
            at(1, v - 0.03, lift),
            at(1, v + 0.03, lift),
            at(0.02, v + 0.03, lift),
          ],
          [side, 1, 0]
        );
      }
    }

    if (courses) {
      const n = Math.round((reach * Math.hypot(1, pitch)) / courses);

      for (let i = 1; i < n; i++)
        e.face(
          [
            at(i / n, out, lift),
            at(i / n + 0.012, out, lift),
            at(i / n + 0.012, end, lift),
            at(i / n, end, lift),
          ],
          [side, 1, 0]
        );
    }
  }

  // The ridge's cap.
  b.use(paint);
  e.block(
    [middle - 0.08, middle + 0.08],
    [top - 0.08, top + 0.03],
    out - 0.03,
    end + 0.03,
    "all"
  );
}

/**
 * The shadows under a wall's boards, every `every` m, but where `skip` says
 * there's a window. `edges` gives the wall's ends at each height.
 */
export function boards(
  e: Elevation,
  [low, high]: Span,
  edges: (y: number) => Span,
  {
    paint,
    every = 0.2,
    v = 0.008,
    skip = [],
  }: { paint: number; every?: number; v?: number; skip?: readonly Opening[] }
) {
  e.b.use(paint);

  for (let y = low + every; y < high; y += every) {
    const [l, r] = edges(y);

    const cuts = skip
      .filter((hole) => hole.y[0] < y && hole.y[1] > y)
      .toSorted((p, q) => p.u[0] - q.u[0]);

    let from = l;

    for (const [to, next] of [...cuts.map((hole) => hole.u), [r, r]]) {
      if (to - from > 0.05) strip(e, [from, to], [y, y + 0.03], v);

      from = Math.max(from, next);
    }
  }
}

/** A square bar from place to place, `half` m from its middle to its sides. */
export function bar(b: ModelBuilder, p: Vec, q: Vec, half: number, way: Place) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const length = Math.hypot(d[0], d[1], d[2]);
  const level = Math.hypot(d[0], d[2]);

  const side: Vec =
    level < length * 0.05
      ? [way[0], 0, way[1]]
      : [-d[2] / level, 0, d[0] / level];

  const over: Vec = [
    (d[1] * side[2] - d[2] * side[1]) / length,
    (d[2] * side[0] - d[0] * side[2]) / length,
    (d[0] * side[1] - d[1] * side[0]) / length,
  ];

  b.loft(
    [p, q].map((end) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([m, n]): Vec => [
        end[0] + (side[0] * m + over[0] * n) * half,
        end[1] + (side[1] * m + over[1] * n) * half,
        end[2] + (side[2] * m + over[2] * n) * half,
      ])
    )
  );
}

/** A plain cross standing at a spot, level with the wall it's over. */
export function cross(
  e: Elevation,
  [u, y, v]: Vec,
  {
    high,
    wide,
    half,
    arm = 0.66,
  }: { high: number; wide: number; half: number; arm?: number }
) {
  const [p, q] = [e.at([0, 0, 0]), e.at([1, 0, 0])];
  const way: Place = [q[0] - p[0], q[2] - p[2]];
  const across = y + high * arm;

  bar(e.b, e.at([u, y, v]), e.at([u, y + high, v]), half, way);
  bar(
    e.b,
    e.at([u - wide / 2, across, v]),
    e.at([u + wide / 2, across, v]),
    half * 0.96,
    way
  );
}

/** Slats across the top of a gable, from `foot` up, as vents its roof. */
export function vent(
  e: Elevation,
  gable: Gable,
  foot: number,
  {
    paint,
    v = 0.02,
    every = 0.17,
  }: { paint: number; v?: number; every?: number }
) {
  const { middle, top, pitch } = gable;
  const n = Math.max(2, Math.round((top - foot) / every));

  e.b.use(0x3c3c3c);
  flat(
    e,
    [
      [middle - (top - foot) / pitch, foot],
      [middle + (top - foot) / pitch, foot],
      [middle, top],
    ],
    v
  );
  e.b.use(paint);

  for (let i = 0; i < n - 1; i++) {
    const [low, high] = [i, i + 0.8].map((k) => foot + ((top - foot) * k) / n);

    const [wide, narrow] = [low, high].map((y) => Math.max(top - y, 0) / pitch);

    e.face(
      [
        [middle - wide, low, v + 0.07],
        [middle + wide, low, v + 0.07],
        [middle + narrow, high, v + 0.015],
        [middle - narrow, high, v + 0.015],
      ],
      [0, 1, 1]
    );
  }
}

/**
 * Part of the block that's of something else than the rest: a face over it, with
 * the shadows of its boards if it has them, and its own windows.
 */
export function clad(
  e: Elevation,
  glass: PaneBuilder,
  span: Span,
  [low, high]: Span,
  {
    paint,
    joint,
    every = 0.2,
    v = 0.03,
    holes = [],
    frame = paint,
    glazing = {},
  }: {
    paint: number;
    joint?: number;
    every?: number;
    v?: number;
    holes?: readonly Opening[];
    frame?: number;
    glazing?: Glazing;
  }
) {
  e.b.use(paint);
  e.skin(span, [low, high], v, [...holes], 0);

  if (joint)
    boards(e, [low, high], () => span, {
      paint: joint,
      every,
      v: v + 0.006,
      skip: holes,
    });

  for (const hole of holes) {
    light(e, glass, hole, { v: 0.05, ...glazing });
    e.b.use(frame);
    rim(e, hole, 0.07, v + 0.04, 0.01);
    e.block(
      [hole.u[0] - 0.07, hole.u[1] + 0.07],
      [hole.y[0] - 0.07, hole.y[0]],
      v + 0.06,
      0.01
    );
  }
}

/** A flat face of the block painted over, just clear of it: `out` is its way. */
export function over(b: ModelBuilder, corners: readonly Vec[], out: Vec) {
  const moved = corners.map(([x, y, z]): Vec => [
    x + out[0] * 0.035,
    y + out[1] * 0.035,
    z + out[2] * 0.035,
  ]);

  const [[x, y, z]] = moved;

  b.polygon([x - out[0] * 9, y - out[1] * 9, z - out[2] * 9], moved);
}

/** A buttress with a pale sloping top. */
export function buttress(
  e: Elevation,
  u: number,
  [low, high]: Span,
  {
    paint,
    cap,
    wide = 0.2,
    out = 0.4,
  }: {
    paint: number;
    cap: number;
    wide?: number;
    out?: number;
  }
) {
  const drop = out * 1.3;

  e.b.use(paint);
  e.moulding(
    [u - wide, u + wide],
    [
      [out, low],
      [out, high - drop],
      [0, high],
    ]
  );
  e.b.use(cap);
  e.moulding(
    [u - wide - 0.02, u + wide + 0.02],
    [
      [out + 0.05, high - drop - 0.12],
      [out + 0.05, high - drop + 0.02],
      [0, high + 0.05],
    ],
    false
  );
}

/** A lantern on a wall, lit at night. */
export function lantern(e: Elevation, [u, y]: Span, iron: number) {
  const { b } = e;

  b.use(iron);
  e.block([u - 0.03, u + 0.03], [y + 0.2, y + 0.26], 0.34);
  e.block([u - 0.14, u + 0.14], [y + 0.12, y + 0.2], 0.36, 0.08);
  e.block([u - 0.1, u + 0.1], [y - 0.2, y - 0.15], 0.32, 0.12);
  b.use(0x808080, 0xffffff);
  e.block([u - 0.08, u + 0.08], [y - 0.15, y + 0.12], 0.3, 0.14, "upright");
  e.face(
    [
      [u - 0.08, y - 0.15, 0.14],
      [u + 0.08, y - 0.15, 0.14],
      [u + 0.08, y + 0.12, 0.14],
      [u - 0.08, y + 0.12, 0.14],
    ],
    [0, 0, -1]
  );
}

/**
 * A window that goes up under a gable: panes in columns, each cut off by
 * `headAt`, with bars across at the heights given.
 */
export function gableGlass(
  e: Elevation,
  glass: PaneBuilder,
  {
    u: [l, r],
    sill,
    across,
    headAt,
    bars,
    paint,
    half = 0.03,
    v = 0.08,
    glow = 0x60,
  }: {
    u: Span;
    sill: number;
    across: number;
    headAt: (u: number) => number;
    bars: readonly number[];
    paint: number;
    /** Half a bar's width. */
    half?: number;
    v?: number;
    glow?: number;
  }
) {
  const { b } = e;
  const at = (i: number) => l + ((r - l) * i) / across;

  for (let i = 0; i < across; i++) {
    const [p, q] = [at(i), at(i + 1)];
    const heads: [number, number] = [headAt(p), headAt(q)];

    b.use(0x3a3a3a, Math.round(glow * (0.8 + 0.1 * ((i * 5) % 3))) * 0x010101);
    flat(
      e,
      [
        [p, sill],
        [q, sill],
        [q, heads[1]],
        [p, heads[0]],
      ],
      v - 0.04
    );

    const [from, to] = straight(e.place(p, v), e.place(q, v), 1);

    glass.bay(from, to, {
      bay: i,
      off: 0,
      foot: [sill, sill],
      head: heads,
      cuts: bars.map((y): [number, number] => [y, y]),
      lookAt: DIM,
    });

    // Bars only go as far as the slope lets them.
    b.use(paint);

    for (const y of bars) {
      const [low, high] = [Math.min(...heads), Math.max(...heads)];

      if (y > high - 0.05) continue;
      const share = y > low ? (high - y) / (high - low) : 1;

      const span: Span =
        heads[1] > heads[0]
          ? [q - (q - p) * share, q]
          : [p, p + (q - p) * share];

      strip(e, span, [y - half, y + half], v + 0.02);
    }
  }

  b.use(paint);

  for (let i = 0; i <= across; i++)
    if (headAt(at(i)) - sill > 0.1)
      e.block(
        [at(i) - half, at(i) + half],
        [sill, headAt(at(i))],
        v + 0.03,
        v - 0.04,
        "upright"
      );

  e.block([l - half, r + half], [sill - half * 2, sill], v + 0.05, 0);

  const rim = Array.from({ length: across + 1 }, (_, i): Span => [
    at(i),
    headAt(at(i)) + half,
  ]);

  verge(e, rim, half * 2, v + 0.03, 0);
}
