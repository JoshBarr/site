import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sign } from "./letters";
import { along, type Place, sub, unit } from "./plan";
import type { Look, PaneBuilder, Station } from "./shapes";

// What's added to the walls of public buildings that are the council's blocks
// already: faces, blocks, panes and lines of letters, laid out by how far along
// a wall they are, how high, and how far out from it.

/** A straight wall, from its left end as it's seen from outside. */
export interface Wall {
  from: Place;
  way: Place;
  out: Place;
  length: number;
}

type Span = readonly [number, number];

export function wallFrom(left: Place, right: Place): Wall {
  const way = unit(sub(right, left));

  return {
    from: left,
    way,
    out: [-way[1], way[0]],
    length: Math.hypot(...sub(right, left)),
  };
}

/** `t` m along a wall, `off` m out from it. */
export const on = ({ from, way, out }: Wall, t: number, off: number): Place =>
  along(along(from, way, t), out, off);

export const upright = ([x, z]: Place, y: number): Vec => [x, y, z];

const stationOn = (wall: Wall, t: number): Station => ({
  at: on(wall, t, 0),
  out: wall.out,
});

/** `parts` equal lengths from one place on a wall to another. */
export const share = (from: number, to: number, parts: number) =>
  Array.from({ length: parts + 1 }, (_, i) => from + ((to - from) * i) / parts);

/** An upright face, `off` m out from a wall. */
export function face(
  b: ModelBuilder,
  wall: Wall,
  [left, right]: Span,
  [low, high]: Span,
  off: number
) {
  const [p, q] = [on(wall, left, off), on(wall, right, off)];

  b.quad(
    upright(on(wall, left, off - 3), (low + high) / 2),
    upright(p, low),
    upright(q, low),
    upright(q, high),
    upright(p, high)
  );
}

/** A block standing out from a wall. Its back isn't drawn: it's never seen. */
export function block(
  b: ModelBuilder,
  wall: Wall,
  [left, right]: Span,
  [low, high]: Span,
  [near, far]: Span
) {
  const inside = upright(
    on(wall, (left + right) / 2, (near + far) / 2),
    (low + high) / 2
  );

  const round = [
    on(wall, left, near),
    on(wall, left, far),
    on(wall, right, far),
    on(wall, right, near),
  ];

  for (let i = 1; i < 4; i++) {
    const [p, q] = [round[i - 1], round[i]];

    b.quad(
      inside,
      upright(p, low),
      upright(q, low),
      upright(q, high),
      upright(p, high)
    );
  }

  for (const y of [low, high])
    b.polygon(
      inside,
      round.map((p) => upright(p, y))
    );
}

const DIM: Look = { tone: 0.05, day: 0.7, night: 0.25, mesh: 0 };

/**
 * Panes between `edges` in front of a wall that has no hole for them, over a
 * dark face that glows as a lit room would at night.
 */
export function panesOn(
  b: ModelBuilder,
  glass: PaneBuilder,
  wall: Wall,
  edges: readonly number[],
  [low, high]: Span,
  {
    glow = 0x707070,
    bay = 0,
    off = 0.03,
    look = DIM,
  }: { glow?: number; bay?: number; off?: number; look?: Look } = {}
) {
  b.use(0x2c2c2c, glow);
  face(b, wall, [edges[0], edges[edges.length - 1]], [low, high], off);

  for (let i = 1; i < edges.length; i++)
    glass.bay(stationOn(wall, edges[i - 1]), stationOn(wall, edges[i]), {
      bay: bay + i,
      off: off + 0.04,
      foot: [low, low],
      head: [high, high],
      lookAt: look,
    });
}

/**
 * Letters on a wall. They start at `left` and stand on `y`, or are turned about
 * that corner by `turn` degrees: 90 reads upwards and -90 down. Only their
 * faces are drawn, as nobody would see small ones' edges, unless they're given
 * a `depth`.
 */
export function lettersOn(
  b: ModelBuilder,
  wall: Wall,
  text: string,
  { left, y, off }: { left: number; y: number; off: number },
  {
    size,
    weight = 0.17,
    turn = 0,
    depth = 0,
  }: { size: number; weight?: number; turn?: number; depth?: number }
) {
  const deep = depth || 0.05;
  const laid = new ModelBuilder();
  sign(laid, text, [0, 0, 0], [1, 0], { size, weight, depth: deep });
  const { position, normal } = laid.build().attributes;
  const [cos, sin] = [Math.cos, Math.sin].map((f) => f((turn * Math.PI) / 180));

  const at = (u: number, v: number, w: number): Vec =>
    upright(
      on(wall, left + u * cos - v * sin, off + (depth ? w : 0)),
      y + u * sin + v * cos
    );

  for (let i = 0; i < position.count; i += 3) {
    const corners = [i, i + 1, i + 2];

    if (!depth && corners.some((k) => position.getZ(k) < deep - 0.01)) continue;

    const [p, q, r] = corners.map((k) =>
      at(position.getX(k), position.getY(k), position.getZ(k))
    );

    const behind = at(
      position.getX(i) - normal.getX(i),
      position.getY(i) - normal.getY(i),
      position.getZ(i) - normal.getZ(i) - (depth ? 0 : 5)
    );

    b.triangle(behind, p, q, r);
  }
}

/** A straight beam, `wide` by `deep`, whose top runs from one place to another. */
export function beam(
  b: ModelBuilder,
  from: Vec,
  to: Vec,
  wide: number,
  deep: number
) {
  const [x, z] = unit([to[0] - from[0], to[2] - from[2]]);
  const [sx, sz] = [(-z * wide) / 2, (x * wide) / 2];

  b.loft(
    [from, to].map(([px, y, pz]): Vec[] => [
      [px - sx, y, pz - sz],
      [px + sx, y, pz + sz],
      [px + sx, y - deep, pz + sz],
      [px - sx, y - deep, pz - sz],
    ])
  );
}
