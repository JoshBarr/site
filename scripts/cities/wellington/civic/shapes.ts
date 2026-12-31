import type { Place } from "./plan";
import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";

// What the public buildings modelled by hand are put together from: walls
// that follow a line round the building, panes of glass cut to a curve, and
// letters for their signs.

/** A table of [x, y], x rising, to read between. */
export type Table = readonly (readonly [number, number])[];

/**
 * A smooth curve through a table's points that never overshoots them, and is
 * level past its ends (Fritsch and Carlson's).
 */
export function curve(table: Table) {
  const n = table.length;

  const slopes = table
    .slice(1)
    .map(([x, y], i) => (y - table[i][1]) / (x - table[i][0]));

  const tangents = table.map((_, i) => {
    const before = slopes[i - 1];
    const after = slopes[i];

    if (before === undefined || after === undefined) return before ?? after;

    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });

  return (x: number) => {
    if (x <= table[0][0]) return table[0][1];

    if (x >= table[n - 1][0]) return table[n - 1][1];
    let i = 0;

    while (x > table[i + 1][0]) i++;
    const [x0, y0] = table[i];
    const [x1, y1] = table[i + 1];
    const w = x1 - x0;
    const t = (x - x0) / w;

    return (
      y0 * (1 + 2 * t) * (1 - t) ** 2 +
      tangents[i] * w * t * (1 - t) ** 2 +
      y1 * t * t * (3 - 2 * t) +
      tangents[i + 1] * w * t * t * (t - 1)
    );
  };
}

/** A place on a wall's line, x and z, and the way out from it there. */
export interface Station {
  at: Place;
  out: Place;
}

/** `off` m out from a station (in, below zero) at height `y`. */
export const from = ({ at, out }: Station, off: number, y: number): Vec => [
  at[0] + out[0] * off,
  y,
  at[1] + out[1] * off,
];

/** Between two stations, `t` of the way along. */
export function between(a: Station, b: Station, t: number): Station {
  const mixed = (p: Place, q: Place): Place => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
  ];

  return { at: mixed(a.at, b.at), out: mixed(a.out, b.out) };
}

/**
 * A straight wall's stations, `panes` lengths of it from `a` to `b` as it's
 * seen from outside, left to right.
 */
export function straight(
  a: readonly [number, number],
  b: readonly [number, number],
  panes: number
): Station[] {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dx, dz);
  const out: [number, number] = [-dz / length, dx / length];

  return Array.from({ length: panes + 1 }, (_, i) => ({
    at: [a[0] + (dx * i) / panes, a[1] + (dz * i) / panes],
    out,
  }));
}

/**
 * How a pane looks: see panes() in
 * src/components/scene/buildings/modelMaterials.ts.
 */
export interface Look {
  /** Its own grey: what's printed on it or laminated in it. */
  tone: number;
  /** How much of what's behind it that hides, by day and by night. */
  day: number;
  night: number;
  /** 0 for plain glass to 1 for metal mesh, each pane catching the light its own way. */
  mesh: number;
}

type Corner = [along: number, up: number];

/** The parts of a convex outline over and under the line from `l` to `r`. */
function split(outline: Corner[], l: number, r: number) {
  const over: Corner[] = [];
  const under: Corner[] = [];
  const side = ([t, y]: Corner) => y - (l + (r - l) * t);

  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];
    const [a, b] = [side(p), side(q)];

    if (a >= 0) over.push(p);

    if (a <= 0) under.push(p);

    if (a * b < 0) {
      const k = a / (a - b);
      const cut: Corner = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      over.push(cut);
      under.push(cut);
    }
  });

  return { over, under };
}

/** Panes of glass: their frames are drawn by the shader, from `pane`. */
export class PaneBuilder {
  private position: number[] = [];
  private normal: number[] = [];
  private pane: number[] = [];
  private look: number[] = [];

  /**
   * One bay of a wall between two stations, `off` m out, from `foot` to
   * `head`: heights at each side. Frames stand at the stations, which are
   * numbered from `bay`, and lie every `rise` m up from `sill` (0: none).
   * `cuts` are lines across the bay, as heights at each side: `lookAt` is
   * asked for each part between them, by its middle.
   */
  bay(
    a: Station,
    b: Station,
    {
      bay,
      off,
      foot,
      head,
      sill = 0,
      rise = 0,
      cuts = [],
      lookAt,
    }: {
      bay: number;
      off: number;
      foot: [number, number];
      head: [number, number];
      sill?: number;
      rise?: number;
      cuts?: [number, number][];
      lookAt: Look | ((along: number, up: number) => Look | null);
    }
  ) {
    const [left, right] = [head[0] - foot[0], head[1] - foot[1]];

    // Where the head comes down to the foot there's no more glass.
    if (left <= 0 && right <= 0) return;

    const met = left / (left - right);
    const point: Corner = [met, foot[0] + (foot[1] - foot[0]) * met];

    const outline: Corner[] = [
      [0, foot[0]],
      [1, foot[1]],
      [1, head[1]],
      [0, head[0]],
    ];

    let parts =
      left <= 0
        ? [[point, outline[1], outline[2]]]
        : right <= 0
          ? [[outline[0], point, outline[3]]]
          : [outline];

    for (const [l, r] of cuts)
      parts = parts.flatMap((part) => {
        const { over, under } = split(part, l, r);

        return [over, under].filter((p) => p.length > 2);
      });

    const p = from(a, off, 0);
    const q = from(b, off, 0);
    const width = Math.hypot(q[0] - p[0], q[2] - p[2]);

    if (width < 1e-3) return;

    const facing = [-(q[2] - p[2]) / width, 0, (q[0] - p[0]) / width];

    // The stations can go round a building either way.
    const inward =
      facing[0] * (a.out[0] + b.out[0]) + facing[2] * (a.out[1] + b.out[1]) < 0;

    if (inward) {
      facing[0] *= -1;
      facing[2] *= -1;
    }

    for (const outline of parts) {
      const part = inward ? outline.toReversed() : outline;

      const middle = part.reduce(
        ([t, y], [u, v]) => [t + u / part.length, y + v / part.length],
        [0, 0]
      );

      const look =
        lookAt instanceof Function ? lookAt(middle[0], middle[1]) : lookAt;

      if (!look) continue;

      for (let i = 1; i < part.length - 1; i++)
        for (const [t, y] of [part[0], part[i], part[i + 1]]) {
          this.position.push(
            p[0] + (q[0] - p[0]) * t,
            y,
            p[2] + (q[2] - p[2]) * t
          );
          this.normal.push(...facing);
          this.pane.push(bay + t, rise ? (y - sill) / rise : 0.5, width, rise);
          this.look.push(look.tone, look.day, look.night, look.mesh);
        }
    }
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

/** An upright board from `a` to `b` on plan, `thick` m through. */
export function board(
  b: ModelBuilder,
  p: readonly [number, number],
  q: readonly [number, number],
  [low, high]: readonly [number, number],
  thick: number
) {
  const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
  const k = thick / 2 / Math.hypot(dx, dz);

  b.slab(
    [
      [p[0] - dz * k, low, p[1] + dx * k],
      [q[0] - dz * k, low, q[1] + dx * k],
      [q[0] - dz * k, high, q[1] + dx * k],
      [p[0] - dz * k, high, p[1] + dx * k],
    ],
    [2 * dz * k, 0, -2 * dx * k]
  );
}
