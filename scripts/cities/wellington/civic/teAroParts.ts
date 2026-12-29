import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { sashes, scroll } from "./cubaParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import type { Look, PaneBuilder } from "./shapes";

// What Te Aro's old hotels and offices share: walls counted off the council's
// pictures of whole sides, and windows with an arch over them, pilasters
// beside them and a keystone up to the ledge above.

const PANES: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };
const LEAD = 0x4c4c4c;

/**
 * Where something is by a wall that faces `way`: `u` along it to the right as
 * it's seen from outside, from the point square across from the site's middle,
 * and `out` from that middle.
 */
export const spot = (way: Place, u: number, out: number): Place => [
  way[0] * out + way[1] * u,
  way[1] * out - way[0] * u,
];

/** Such a wall, its metres along counted the same way. */
export const facing = (b: ModelBuilder, way: Place, out: number) =>
  new Elevation(b, spot(way, 0, out), spot(way, 1, out));

/** Or from one end to the other, counted from its left. */
export const stretch = (
  b: ModelBuilder,
  way: Place,
  [l, r]: Span,
  out: number
) => new Elevation(b, spot(way, l, out), spot(way, r, out));

/** Where two such walls meet. */
export function corner(p: Place, far: number, q: Place, wide: number): Place {
  const cross = p[0] * q[1] - p[1] * q[0];

  return [
    (far * q[1] - p[1] * wide) / cross,
    (p[0] * wide - far * q[0]) / cross,
  ];
}

interface Hood {
  /** How far out the wall's face is, and how far back from that the glass is. */
  v?: number;
  deep?: number;
  tone: number;
  /** The arch's band and the jambs under it: how wide, and out from the wall. */
  wide?: number;
  out?: number;
  /** How far its jambs are from the opening's own sides. */
  jambs?: boolean;
  /** How high the keystone goes, if it has one, and its grey. */
  key?: number;
  keyed?: number;
  /** How far the sill sticks out, or 0. */
  sill?: number;
  brackets?: boolean;
  paint?: number;
  across?: number;
  small?: Span;
  meet?: number;
  lit?: number;
  glow?: number;
}

/**
 * What's in and round an arched opening that's been cut in a wall: its sashes,
 * the band over its arch and down its sides, its sill and its keystone.
 */
export function hooded(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    v = 0,
    deep = 0.2,
    tone,
    wide = 0.18,
    out = 0.08,
    jambs = true,
    key,
    keyed = tone,
    sill = 0.16,
    brackets = false,
    paint = 0x4a4a4a,
    across,
    small,
    meet = 0.5,
    lit,
    glow,
  }: Hood
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const line = head(hole);
  const spring = line[0][1];

  sashes(wall, glass, hole, {
    v: v - deep,
    paint,
    meet,
    across,
    small,
    lit,
    glow,
    frame: 0.06,
  });
  b.use(tone);
  wall.band(line, wide, v + out, v, false);

  if (jambs) {
    for (const [from, to] of [
      [l - wide, l],
      [r, r + wide],
    ] satisfies Span[]) {
      wall.block([from, to], [low, spring], v + out * 0.8, v, "upright");
      wall.block(
        [from - 0.03, to + 0.03],
        [spring - 0.13, spring],
        v + out * 1.5,
        v
      );
    }
  }

  if (sill) {
    wall.block(
      [l - wide - 0.06, r + wide + 0.06],
      [low - 0.14, low],
      v + sill,
      v - deep
    );

    if (brackets)
      for (const u of [l - wide / 2, r + wide / 2])
        wall.block(
          around(u, 0.08),
          [low - 0.42, low - 0.14],
          v + sill * 0.7,
          v
        );
  }

  if (key === undefined) return;

  b.use(keyed);
  scroll(
    wall,
    (l + r) / 2,
    [high - 0.04, key],
    Math.min(0.13, (r - l) * 0.16),
    0.22,
    v
  );
}

/** Courses of stone cut into a pier, as lines of shadow. */
export function coursed(
  wall: Elevation,
  span: Span,
  [low, high]: Span,
  v: number,
  {
    paint,
    every = 0.4,
    half = 0.018,
  }: { paint: number; every?: number; half?: number }
) {
  const n = Math.max(1, Math.round((high - low) / every));
  wall.b.use(paint);

  for (let i = 1; i < n; i++)
    patch(wall, span, around(low + ((high - low) * i) / n, half), v + 0.006);
}

/** A block on a parapet, with a gable for a top, or an arch, or none. */
export function pedestal(
  wall: Elevation,
  u: number,
  half: number,
  [low, high]: Span,
  {
    v,
    back,
    tone,
    top = "gable",
    rise = 0.3,
    over = 0.1,
  }: {
    v: number;
    back: number;
    tone: number;
    top?: "gable" | "arch" | "flat";
    rise?: number;
    /** How far its ledge sticks out. */
    over?: number;
  }
) {
  wall.b.use(tone);
  wall.block(around(u, half), [low, high - 0.12], v, back);
  wall.block(
    around(u, half + over),
    [high - 0.12, high],
    v + over,
    back - over
  );

  if (top === "flat") return;

  const wide = half + over * 0.6;

  const line: Span[] =
    top === "gable"
      ? [
          [u - wide, high],
          [u, high + rise],
          [u + wide, high],
        ]
      : Array.from({ length: 9 }, (_, i): Span => {
          const angle = Math.PI * (1 - i / 8);

          return [
            u + Math.cos(angle) * wide * 0.86,
            high + Math.sin(angle) * rise,
          ];
        });

  wall.shape(line, v, back);
  wall.b.use(tone);

  if (top === "arch")
    wall.band(
      line.map(([p, y]): Span => [
        u + (p - u) * 0.86,
        high + (y - high) * 0.86,
      ]),
      rise * 0.16,
      v + over * 0.8,
      v
    );
}

interface Lights {
  /** The posts between them, and the wall behind that shows by day. */
  paint: number;
  /** How many side by side on each face, and heights of the rails across. */
  across: number | readonly number[];
  rails?: readonly number[];
  /** Small panes across and up each one. */
  panes?: Span;
  half?: number;
  lit?: number;
  glow?: number;
  seed?: number;
}

/**
 * Windows round a bay that's drawn on plan, left to right as it's seen from
 * outside: posts at its corners and between its lights, and rails across.
 */
export function bayed(
  b: ModelBuilder,
  glass: PaneBuilder,
  line: readonly Place[],
  [low, high]: Span,
  {
    paint,
    across,
    rails = [],
    panes,
    half = 0.05,
    lit = 0.6,
    glow = 0x70,
    seed = 1,
  }: Lights
) {
  for (let i = 1; i < line.length; i++) {
    const e = new Elevation(b, line[i - 1], line[i]);
    const wide = e.length;
    const n = across instanceof Array ? across[i - 1] : across;

    e.glaze(
      glass,
      { u: [0, wide], y: [low, high] },
      { v: -0.05, across: 1, lit, glow, seed: seed + i * 0.01, look: PANES }
    );

    if (panes) {
      b.use(LEAD);
      const [columns, rows] = panes;

      for (let k = 1; k < columns * n; k++)
        if (k % columns)
          patch(
            e,
            around((wide * k) / (columns * n), 0.008),
            [low, high],
            -0.036
          );

      for (let k = 1; k < rows; k++)
        patch(
          e,
          [0, wide],
          around(low + ((high - low) * k) / rows, 0.008),
          -0.036
        );
    }

    b.use(paint);

    for (let k = 0; k <= n; k++)
      e.block(
        around(
          Math.min(Math.max((wide * k) / n, half * 0.6), wide - half * 0.6),
          half
        ),
        [low, high],
        0.02,
        -0.05,
        "upright"
      );

    for (const y of [low + half, ...rails, high - half])
      e.moulding(
        [0, wide],
        [
          [-0.05, y - half],
          [0.015, y - half],
          [0.015, y + half],
          [-0.05, y + half],
        ],
        false
      );
  }
}

/** A thin bar with three sides, and no ends that would show. */
export function wire(b: ModelBuilder, p: Vec, q: Vec, radius: number) {
  const [dx, dy, dz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const length = Math.hypot(dx, dy, dz);
  const flat = Math.hypot(dx, dz);

  // Square to it: one way level, and the other whichever way is left.
  const level: Vec =
    flat < length * 0.05 ? [1, 0, 0] : [-dz / flat, 0, dx / flat];

  const other: Vec = [
    (dy * level[2] - dz * level[1]) / length,
    (dz * level[0] - dx * level[2]) / length,
    (dx * level[1] - dy * level[0]) / length,
  ];

  b.loft(
    [p, q].map((end) =>
      [0, 1, 2].map((i): Vec => {
        const angle = (i / 3) * Math.PI * 2;
        const [c, s] = [Math.cos(angle) * radius, Math.sin(angle) * radius];

        return [
          end[0] + level[0] * c + other[0] * s,
          end[1] + level[1] * c + other[1] * s,
          end[2] + level[2] * c + other[2] * s,
        ];
      })
    ),
    { caps: false }
  );
}

/**
 * A window for a front that has dozens: glass, flat strips for its frame, and
 * the light from the street catching only the faces of the band over its arch.
 */
export function plainly(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    v,
    paint,
    meet,
    across = 1,
    lit = 0.5,
    glow = 0x80,
    band,
  }: {
    v: number;
    paint: number;
    meet: number;
    across?: number;
    lit?: number;
    glow?: number;
    band?: { from: number; wide: number; out: number; tone: number };
  }
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const near = v + 0.03;
  wall.glaze(glass, hole, { v, across: 1, lit, glow, look: PANES });
  b.use(paint);
  patch(wall, [l, r], [low, low + 0.1], near);
  patch(wall, [l, l + 0.07], [low, high], near);
  patch(wall, [r - 0.07, r], [low, high], near);

  if (!hole.rise) patch(wall, [l, r], [high - 0.08, high], near);

  if (meet) patch(wall, [l, r], around(low + (high - low) * meet, 0.04), near);

  for (let i = 1; i < across; i++)
    patch(wall, around(l + ((r - l) * i) / across, 0.025), [low, high], near);

  if (!band) return;

  const line = head(hole);
  const middle = (l + r) / 2;
  const half = (r - l) / 2;
  const { from, wide, out, tone } = band;
  const round = (hole.rise ?? 0) > half * 0.6;
  const spring = line[0][1];

  const over = line.map(([u, y]): Span => {
    const k = (half + wide) / half;

    return [
      middle + (u - middle) * k,
      round ? spring + (y - spring) * k : y + wide,
    ];
  });

  const inner: Span[] = [[l, from], ...line, [r, from]];
  const outer: Span[] = [[l - wide, from], ...over, [r + wide, from]];
  b.use(tone);

  for (let i = 1; i < inner.length; i++)
    if (
      Math.hypot(outer[i][0] - outer[i - 1][0], outer[i][1] - outer[i - 1][1]) >
      0.01
    )
      sheet(wall, [inner[i - 1], inner[i], outer[i], outer[i - 1]], out);
}
