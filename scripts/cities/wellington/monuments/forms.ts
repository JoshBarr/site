import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CatmullRomCurve3, Vector3, type BufferGeometry } from "three/webgpu";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sign } from "../civic/letters";

// What the memorials and sculptures are put together from: plinths, turned
// and carved shapes, limbs, and soft edges for what's cast or polished.

/** Half as wide as it's across, at a height: [y, half width, half depth, x, z]. */
export type Level = readonly [
  y: number,
  wide: number,
  deep?: number,
  x?: number,
  z?: number,
];

/** A place along a limb, and how thick it is there: [x, y, z, half width, half depth]. */
export type Joint = readonly [
  x: number,
  y: number,
  z: number,
  wide: number,
  deep?: number,
];

const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const long = (a: Vec, length = 1): Vec => {
  const k = length / (Math.hypot(...a) || 1);

  return [a[0] * k, a[1] * k, a[2] * k];
};

const middle = (points: Vec[]): Vec => {
  const share = (k: 0 | 1 | 2) =>
    points.reduce((sum, p) => sum + p[k] / points.length, 0);

  return [share(0), share(1), share(2)];
};

/** An easy curve through some points, as `count` steps along it. */
export function curve(points: readonly Vec[], count: number): Vec[] {
  const line = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));

  return line.getPoints(count).map((p): Vec => [p.x, p.y, p.z]);
}

/**
 * Somewhere to build round: `at` in the model's metres and facing a bearing,
 * in degrees from north. There, x is to the right of whoever stands in front
 * of it, y is up and z comes toward them.
 */
export class Spot {
  private readonly origin: Vec;
  private readonly size: number;
  private readonly right: readonly [number, number];
  private readonly front: readonly [number, number];

  constructor(
    readonly b: ModelBuilder,
    {
      at = [0, 0, 0],
      facing = 180,
      size = 1,
    }: { at?: Vec; facing?: number; size?: number } = {}
  ) {
    const bearing = (facing * Math.PI) / 180;
    this.origin = at;
    this.size = size;
    this.front = [Math.sin(bearing), -Math.cos(bearing)];
    this.right = [-Math.cos(bearing), -Math.sin(bearing)];
  }

  at([x, y, z]: readonly [number, number, number]): Vec {
    const { origin, right, front, size } = this;

    return [
      origin[0] + (right[0] * x + front[0] * z) * size,
      origin[1] + y * size,
      origin[2] + (right[1] * x + front[1] * z) * size,
    ];
  }

  use(hex: number, glow = 0) {
    this.b.use(hex, glow);

    return this;
  }

  /**
   * Sections in this place's metres, joined one to the next, with flat ends.
   * An outline that isn't convex has its ends filled from its middle.
   */
  loft(sections: Vec[][], { caps = true, hollow = false } = {}) {
    const placed = sections.map((section) => section.map((p) => this.at(p)));

    if (hollow) {
      this.b.loft(placed, { caps });

      return;
    }

    this.b.loft(placed, { caps: false });

    if (!caps) return;
    const last = placed.length - 1;
    this.b.polygon(middle(placed[1]), placed[0]);
    this.b.polygon(middle(placed[last - 1]), placed[last]);
  }

  block([x0, y0, z0]: Vec, [x1, y1, z1]: Vec) {
    this.stack([
      [y0, (x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2],
      [y1, (x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2],
    ]);
  }

  /** Square in plan at each level, its corners cut off by `cut`. */
  stack(levels: readonly Level[], cut = 0) {
    this.loft(
      levels.map(([y, w, d = w, x = 0, z = 0]) =>
        (cut
          ? [
              [w - cut, d],
              [w, d - cut],
              [w, cut - d],
              [w - cut, -d],
              [cut - w, -d],
              [-w, cut - d],
              [-w, d - cut],
              [cut - w, d],
            ]
          : [
              [w, d],
              [w, -d],
              [-w, -d],
              [-w, d],
            ]
        ).map(([dx, dz]): Vec => [x + dx, y, z + dz])
      )
    );
  }

  /**
   * Round in plan at each level. `folds` pleats it, as cloth hangs: how many
   * there are, and how deep as a share of its size.
   */
  turned(
    levels: readonly Level[],
    sides = 12,
    { folds = 0, deep = 0, caps = true } = {}
  ) {
    this.loft(
      levels.map(([y, w, d = w, x = 0, z = 0]) =>
        Array.from({ length: sides }, (_, i): Vec => {
          const angle = (i / sides) * Math.PI * 2;
          const k = 1 + deep * Math.cos(angle * folds);

          return [x + Math.sin(angle) * w * k, y, z + Math.cos(angle) * d * k];
        })
      ),
      { caps, hollow: folds > 0 }
    );
  }

  ball(
    [x, y, z]: Vec,
    [w, h, d]: readonly [number, number, number],
    sides = 10,
    rows = 6
  ) {
    this.turned(
      Array.from({ length: rows + 1 }, (_, i): Level => {
        // Nearly to a point: a ring of no size has no way to face.
        const angle = Math.PI * Math.min(Math.max(i / rows, 0.04), 0.96);
        const r = Math.sin(angle);

        return [y - Math.cos(angle) * h, r * w, r * d, x, z];
      }),
      sides
    );
  }

  /**
   * An arm, a leg, a body: ovals strung along a line, each square to it.
   * `side` is the way its width goes, or whichever's most across it, and
   * `round` closes its ends with a curve.
   */
  limb(
    joints: readonly Joint[],
    {
      sides = 10,
      side,
      round = true,
      caps = true,
    }: { sides?: number; side?: Vec; round?: boolean; caps?: boolean } = {}
  ) {
    const place = ([x, y, z]: Joint): Vec => [x, y, z];
    const last = joints.length - 1;
    const whole = long(minus(place(joints[last]), place(joints[0])));

    const flat: Vec = Math.abs(whole[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0];
    const across = side ?? flat;

    const rings: Vec[][] = [];

    joints.forEach((joint, i) => {
      const [x, y, z, wide, deep = wide] = joint;

      const way = long(
        minus(
          place(joints[Math.min(i + 1, last)]),
          place(joints[Math.max(i - 1, 0)])
        )
      );

      const off = dot(across, way);

      const u = long([
        across[0] - way[0] * off,
        across[1] - way[1] * off,
        across[2] - way[2] * off,
      ]);

      const v = cross(way, u);

      const ring = (along: number, k: number) =>
        Array.from({ length: sides }, (_, j): Vec => {
          const angle = (j / sides) * Math.PI * 2;

          const [p, q] = [
            Math.cos(angle) * wide * k,
            Math.sin(angle) * deep * k,
          ];

          return [
            x + way[0] * along + u[0] * p + v[0] * q,
            y + way[1] * along + u[1] * p + v[1] * q,
            z + way[2] * along + u[2] * p + v[2] * q,
          ];
        });

      const end = Math.min(wide, deep);

      // A small one's end is rounded off in one step, a big one's in two.
      const steps =
        sides > 8
          ? [
              [0.6, 0.8],
              [0.92, 0.4],
            ]
          : [[0.75, 0.6]];

      if (round && i === 0)
        for (const [along, k] of steps.toReversed())
          rings.push(ring(-end * along, k));
      rings.push(ring(0, 1));

      if (round && i === last)
        for (const [along, k] of steps) rings.push(ring(end * along, k));
    });

    this.loft(rings, { caps });
  }

  /** A pipe or a cable along some points, with open ends. */
  wire(points: readonly Vec[], radius: number, sides = 4) {
    this.limb(
      points.map((p): Joint => [...p, radius]),
      { sides, round: false, caps: false }
    );
  }

  /** A straight bar, square if `sides` is 4. */
  bar(from: Vec, to: Vec, radius: number, sides = 6, tip = radius) {
    this.limb(
      [
        [...from, radius],
        [...to, tip],
      ],
      { sides, round: false }
    );
  }

  /** A flat panel, `outline` in order round it, and as thick as `through`. */
  slab(outline: Vec[], through: Vec) {
    this.loft([
      outline,
      outline.map((p): Vec => [
        p[0] + through[0],
        p[1] + through[1],
        p[2] + through[2],
      ]),
    ]);
  }

  /** A sign's letters, facing whoever stands in front. */
  letters(
    text: string,
    start: Vec,
    options: { size: number; weight?: number; depth?: number }
  ) {
    sign(this.b, text, this.at(start), this.right, options);
  }
}

/** Letters as their faces alone, for ones cut in stone or too small for sides. */
export class FlatLetters extends ModelBuilder {
  constructor(private readonly onto: ModelBuilder) {
    super();
  }

  override slab([p, q, r, s]: Vec[], [x, y, z]: Vec) {
    const out = ([a, b, c]: Vec): Vec => [a + x, b + y, c + z];

    this.onto.quad(p, out(p), out(q), out(r), out(s));
  }
}

/**
 * The model, with its edges softened where they turn by less than `crease`
 * degrees, so that what's turned isn't faceted. What's in `cast`, such as a
 * bronze, is softened nearly all over.
 */
export function finished(b: ModelBuilder, cast?: ModelBuilder, crease = 42) {
  const solid = b.build();
  soften(solid, crease);

  if (!cast) return { solid };
  const figures = cast.build();
  soften(figures, 78);

  return { solid: mergeGeometries([solid, figures]) };
}

function soften(shape: BufferGeometry, crease: number) {
  const limit = Math.cos((crease * Math.PI) / 180);
  const position = shape.getAttribute("position");
  const normal = shape.getAttribute("normal");
  const meeting = new Map<string, number[]>();
  const areas: number[] = [];
  const faces: Vec[] = [];

  const corner = (i: number): Vec => [
    position.getX(i),
    position.getY(i),
    position.getZ(i),
  ];

  for (let i = 0; i < position.count; i++) {
    const key = corner(i)
      .map((n) => Math.round(n * 2000))
      .join();

    const found = meeting.get(key);

    if (found) found.push(i);
    else meeting.set(key, [i]);

    if (i % 3) continue;
    const [p, q, r] = [corner(i), corner(i + 1), corner(i + 2)];
    areas.push(Math.hypot(...cross(minus(q, p), minus(r, p))));
    faces.push([normal.getX(i), normal.getY(i), normal.getZ(i)]);
  }

  for (const corners of meeting.values())
    for (const i of corners) {
      const own = faces[Math.floor(i / 3)];
      const sum: Vec = [0, 0, 0];

      for (const j of corners) {
        const face = Math.floor(j / 3);

        if (dot(own, faces[face]) < limit) continue;

        for (const k of [0, 1, 2])
          sum[k] += faces[face][k] * (areas[face] + 1e-9);
      }

      normal.setXYZ(i, ...long(sum));
    }
}
