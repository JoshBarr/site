import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Look } from "./shapes";
import { roll } from "./weathered";

// What the big city buildings by the quays and Stout Street share: whole
// fronts laid over the council's block, corner to corner, with their windows
// sunk in them. A window's one flat pane that the scene's own glass draws the
// bars of, so a front with a hundred of them stays small.

export const around = (u: number, half: number): Span => [u - half, u + half];

const GLASS: Look = { tone: 0.05, day: 0.7, night: 0.28, mesh: 0 };

/** Panes of glass, as shapes.ts builds them, but a whole window at a time. */
export class Panes {
  private position: number[] = [];
  private normal: number[] = [];
  private pane: number[] = [];
  private look: number[] = [];
  private count = 0;

  /**
   * A flat sheet of glass from its lower left corner round by the right one,
   * `across` panes wide and `up` high, seen from the side `facing` points to.
   */
  sheet(
    corners: readonly [Vec, Vec, Vec, Vec],
    facing: Vec,
    across: number,
    up: number,
    look = GLASS
  ) {
    const [p, q, , s] = corners;

    const [wide, high] = [q, s].map((o) =>
      Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2])
    );

    // Each window starts from its own number, which the light on it goes by.
    this.count += 1;
    const from = this.count * 11;

    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [t, k] = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ][i];

      this.position.push(...corners[i]);
      this.normal.push(...facing);
      this.pane.push(
        from + across * t,
        up * k,
        wide / across,
        up > 1 ? high / up : 0
      );
      this.look.push(look.tone, look.day, look.night, look.mesh);
    }
  }

  /** A window `v` m out from a wall. */
  add(
    e: Elevation,
    { u: [l, r], y: [low, high] }: Opening,
    v: number,
    across: number,
    up: number,
    look = GLASS
  ) {
    const [p, q] = [e.at([0, 0, 0]), e.at([0, 0, 1])];

    this.sheet(
      [
        e.at([l, low, v]),
        e.at([r, low, v]),
        e.at([r, high, v]),
        e.at([l, high, v]),
      ],
      [q[0] - p[0], 0, q[2] - p[2]],
      across,
      up,
      look
    );
  }

  build() {
    const geometry = new BufferGeometry();

    for (const [name, values, size] of [
      ["position", this.position, 3],
      ["normal", this.normal, 3],
      ["pane", this.pane, 4],
      ["look", this.look, 4],
    ] as const)
      geometry.setAttribute(
        name,
        new BufferAttribute(new Float32Array(values), size)
      );

    return geometry;
  }
}

/** The way out from each length of a line that goes left to right round a wall. */
const outward = (points: readonly Place[], closed: boolean) =>
  Array.from(
    { length: closed ? points.length : points.length - 1 },
    (_, i): Place => {
      const [p, q] = [points[i], points[(i + 1) % points.length]];
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

      return [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
    }
  );

/** Where a line's corner goes when all of it moves out by `v`. */
function mitre(points: readonly Place[], closed: boolean) {
  const out = outward(points, closed);

  return (i: number, v: number): Place => {
    const n = points.length;
    const before = closed ? out[(i + n - 1) % n] : out[Math.max(i - 1, 0)];
    const after = closed ? out[i % n] : out[Math.min(i, n - 2)];
    const sum: Place = [before[0] + after[0], before[1] + after[1]];
    const k = (2 * v) / (sum[0] ** 2 + sum[1] ** 2);
    const [x, z] = points[i % n];

    return [x + sum[0] * k, z + sum[1] * k];
  };
}

/** A line round some walls, seen from outside left to right, moved out. */
export function outside(
  points: readonly Place[],
  v: number,
  closed = false
): Place[] {
  const corner = mitre(points, closed);

  return points.map((_, i) => corner(i, v));
}

/** A wall for each length of a line. */
export const wallsOf = (
  b: ModelBuilder,
  points: readonly Place[],
  closed = false
) =>
  Array.from(
    { length: closed ? points.length : points.length - 1 },
    (_, i) => new Elevation(b, points[i], points[(i + 1) % points.length])
  );

/** An outline of [out, up], from its foot round to its top, run round corners. */
export function sweep(
  b: ModelBuilder,
  points: readonly Place[],
  outline: readonly Span[],
  closed = false
) {
  const corner = mitre(points, closed);
  const out = outward(points, closed);

  const at = (i: number, [v, y]: Span): Vec => {
    const [x, z] = corner(i, v);

    return [x, y, z];
  };

  out.forEach((way, i) => {
    for (let k = 1; k < outline.length; k++) {
      const [low, high] = [outline[k - 1], outline[k]];

      const face = [
        at(i, low),
        at(i + 1, low),
        at(i + 1, high),
        at(i, high),
      ] as const;

      const [x, y, z] = [0, 1, 2].map(
        (c) => face.reduce((sum, p) => sum + p[c], 0) / 4
      );

      const rise = high[1] - low[1];

      b.quad(
        [x - way[0] * rise, y - (low[0] - high[0]), z - way[1] * rise],
        ...face
      );
    }
  });

  if (closed) return;

  const last = points.length - 1;

  for (const [i, other] of [
    [0, 1],
    [last, last - 1],
  ]) {
    const [x, z] = points[other];

    b.polygon(
      [x, outline[0][1], z],
      outline.map((p) => at(i, p))
    );
  }
}

/** A flat top between a line and the same line `v` m behind it. */
export function ledge(
  b: ModelBuilder,
  points: readonly Place[],
  v: number,
  y: number,
  closed = false
) {
  sweep(
    b,
    points,
    [
      [0, y],
      [v, y],
    ],
    closed
  );
}

export interface Glazed {
  /** How far back the glass is, m. */
  deep?: number;
  /** Panes across, and how many high. */
  across?: number;
  up?: number;
  /** The share that are lit at night, and how brightly. */
  lit?: number;
  glow?: number;
  /** The share with a blind partway down. */
  blinds?: number;
  seed: number;
  behind?: number;
}

/** The glass of some windows, over a dark wall that's lit at night. */
export function glaze(
  e: Elevation,
  panes: Panes,
  holes: readonly Opening[],
  {
    deep = 0.2,
    across = 2,
    up = 1,
    lit = 0.45,
    glow = 0x80,
    blinds = 0,
    seed,
    behind = 0x34,
  }: Glazed
) {
  holes.forEach((hole, i) => {
    const [low, high] = hole.y;
    const chance = roll(seed * 131 + i * 17);

    const tone =
      chance < lit
        ? Math.round(glow * (0.55 + 0.45 * roll(seed * 37 + i * 29)))
        : 0x0a;

    e.b.use(behind * 0x010101, tone * 0x010101);
    strip(e, hole.u, hole.y, -deep);

    if (roll(seed * 53 + i * 41) < blinds) {
      const drop = 0.25 + 0.5 * roll(seed * 19 + i * 7);
      e.b.use(0x7c7c7c, Math.round(tone * 0.7) * 0x010101);
      strip(e, hole.u, [high - (high - low) * drop, high], -deep + 0.02);
    }

    panes.add(e, hole, -deep + 0.05, across, up);
  });
}

/** Every opening of a regular front: each column at each height. */
export const grid = (columns: readonly Span[], rows: readonly Span[]) =>
  rows.flatMap((y) => columns.map((u): Opening => ({ u, y })));

/** A stretch of wall with its windows sunk in it, its face at `v`. */
export function front(
  e: Elevation,
  panes: Panes,
  [l, r]: Span,
  [low, high]: Span,
  holes: Opening[],
  paint: number,
  { v = 0, ...glass }: Glazed & { v?: number }
) {
  const deep = glass.deep ?? 0.2;
  e.b.use(paint);
  e.skin([l, r], [low, high], v, holes, v - deep);
  glaze(e, panes, holes, { ...glass, deep: deep - v });
}
