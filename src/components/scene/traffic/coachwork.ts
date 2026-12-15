import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three/webgpu";

export type Point = [number, number, number];

export const PAINT = -1,
  GLASS = 0.045,
  TINT = 0.033,
  BLACK_ROOF = 0.014,
  ALUMINIUM = 0.492,
  RUBBER = 0.012,
  TRIM = 0.027,
  STEEL = 0.31;

// Roughness, metalness and reflected light. The channel used for the
// driver's paint remains independent of the surface finish.
const clearcoat = [0.245, 0.105, 0.52];
const windowGlass = [0.18, 0, 0.79];
const pianoBlack = [0.126, 0.04, 0.232];
const metal = [0.302, 0.55, 0.81];
const tyre = [0.89, 0, 0.012];
const plastic = [0.64, 0, 0.066];

function finishFor(tone: number) {
  if (tone < 0) return clearcoat;

  if (tone === BLACK_ROOF) return pianoBlack;

  if (tone === GLASS || tone === TINT) return windowGlass;

  if (tone === STEEL || tone === ALUMINIUM) return metal;

  if (tone === RUBBER) return tyre;

  return plastic;
}

// Cross sections run anticlockwise looking at the nose (+z). Negative
// tones mark panels whose reflectance comes from the individual driver.
export class Coachwork {
  // Offset from the axle, zero for every stationary vertex.
  radial: number[] = [];
  finishData: number[] = [];
  hub?: [number, number];
  constructor(readonly detail: boolean) {}
  // Only shared points in a continuous panel are candidates for smoothing.
  // Caps, sharp folds, trim and separate panels retain their hard edges.
  // Keep joins within a finish. A gasket meets the edge of a pane,
  // but its bevel should never distort the glass reflection.
  private joins = new Map<number[], Map<Point, number[]>>();
  private glassSlope = new Map<Point, number>();
  private curved = false;
  positions: number[] = [];
  mask: number[] = [];

  // Approximate the vertical curvature of the side glass at its two
  // edges. The interpolated normals give a radius of about 2.5 metres
  // without extra rows of triangles in every window.
  sideGlass(low: Point, high: Point) {
    const slope = (high[1] - low[1]) / 5;
    this.glassSlope.set(low, -slope);
    this.glassSlope.set(high, slope);
  }

  triangle(tone: number, a: Point, b: Point, c: Point) {
    // The wheel wells meet the sill at coincident vertices.
    if (
      (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]) ||
      (b[0] === c[0] && b[1] === c[1] && b[2] === c[2]) ||
      (a[0] === c[0] && a[1] === c[1] && a[2] === c[2])
    )
      return;

    const finish = finishFor(tone);

    if (this.curved) {
      let surface = this.joins.get(finish);

      if (!surface) {
        surface = new Map();
        this.joins.set(finish, surface);
      }

      let index = this.positions.length / 3;

      for (const p of [a, b, c]) {
        const group = surface.get(p);

        if (group) group.push(index);
        else surface.set(p, [index]);
        index++;
      }
    }

    this.positions.push(...a, ...b, ...c);

    for (let i = 0; i < 3; i++) {
      const grey = Math.max(0, tone);
      this.mask.push(Math.max(0, -tone));

      this.finishData.push(...finish, grey);

      if (this.detail) {
        const point = i === 0 ? a : i === 1 ? b : c;

        if (this.hub)
          this.radial.push(point[1] - this.hub[0], point[2] - this.hub[1]);
        else this.radial.push(0, 0);
      }
    }
  }

  quad(tone: number, a: Point, b: Point, c: Point, d: Point, reverse = false) {
    if (reverse) {
      this.triangle(tone, a, d, c);
      this.triangle(tone, a, c, b);
    } else {
      this.triangle(tone, a, b, c);
      this.triangle(tone, a, c, d);
    }
  }

  // A faceted surface of revolution along the length of the vehicle.
  ring(
    x: number,
    y: number,
    z: number,
    r: number,
    n: number,
    vertical = r
  ): Point[] {
    return Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n;

      return [x + r * Math.cos(a), y + vertical * Math.sin(a), z];
    });
  }

  skin(a: Point[], b: Point[], tone: number | number[], closed = true) {
    this.curved = true;
    this.strip(a, b, tone, closed);
    this.curved = false;
  }

  strip(a: Point[], b: Point[], tone: number | number[], closed = true) {
    const count = closed ? a.length : a.length - 1;

    for (let i = 0; i < count; i++) {
      const j = (i + 1) % a.length;
      const t = Array.isArray(tone) ? tone[i] : tone;
      this.triangle(t, a[i], a[j], b[j]);
      this.triangle(t, a[i], b[j], b[i]);
    }
  }

  cap(ring: Point[], tone: number, back = false) {
    for (let i = 2; i < ring.length; i++)
      this.triangle(
        tone,
        ring[0],
        ring[back ? i : i - 1],
        ring[back ? i - 1 : i]
      );
  }

  solid(a: Point[], b: Point[], tone: number) {
    this.strip(a, b, tone);
    this.cap(a, tone, true);
    this.cap(b, tone);
  }

  box(
    tone: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number
  ) {
    const end = (s: number): Point[] => [
      [x - w / 2, y - h / 2, s],
      [x + w / 2, y - h / 2, s],
      [x + w / 2, y + h / 2, s],
      [x - w / 2, y + h / 2, s],
    ];

    this.solid(end(z - l / 2), end(z + l / 2), tone);
  }

  finish() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    // Mask for per-instance paint.
    g.setAttribute("glow", new Float32BufferAttribute(this.mask, 1));

    // Roughness, metalness, reflection strength and fixed greyscale tone.
    g.setAttribute("finish", new Float32BufferAttribute(this.finishData, 4));

    if (this.detail)
      g.setAttribute("radial", new Float32BufferAttribute(this.radial, 2));

    g.computeVertexNormals();
    const normals = g.attributes.normal;
    const faces = Array.from({ length: 16 }, () => new Vector3());
    const avg = new Vector3();

    for (const [finish, surface] of this.joins)
      for (const [point, indices] of surface) {
        // The distant tank has eight sides. Blend across its 45° bends
        // so the moving highlight stays continuous around the barrel.
        const crease = !this.detail && finish === metal ? 0.65 : 0.85;

        const slope =
          finish === windowGlass ? this.glassSlope.get(point) : undefined;

        for (let i = 0; i < indices.length; i++)
          (faces[i] ??= new Vector3()).fromBufferAttribute(normals, indices[i]);

        for (let i = 0; i < indices.length; i++) {
          avg.setScalar(0);

          for (let j = 0; j < indices.length; j++)
            if (faces[i].dot(faces[j]) > crease) avg.add(faces[j]);
          avg.normalize();

          if (slope) avg.setY(avg.y + slope).normalize();
          normals.setXYZ(indices[i], avg.x, avg.y, avg.z);
        }
      }

    g.computeBoundingSphere();

    return g;
  }
}
