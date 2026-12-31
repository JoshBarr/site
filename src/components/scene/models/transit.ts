import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { Box3, BufferAttribute, Vector3 } from "three/webgpu";
import { modelLOD } from "../assets/modelLOD";
import { ModelBuilder, type Vec } from "./builder";

// Measure each car, not the entire consist. Live vehicles and /models use
// the same projected length in CSS pixels.
export const transitLOD = modelLOD({
  close: 240,
  medium: 80,
  low: 26,
  far: "mesh",
});

export type TransitLevel = ReturnType<typeof transitLOD.selectPixels>;

export const RUBBER = 0x181818;
export const GLASS = 0x393939;
export const STEEL = 0x989898;
export const TRIM = 0x303030;

// Each transfer occupies a row of the close model's paint sheet.
export const transfers = [
  "metlink",
  "FP5160",
  "FT5246",
  "access",
  "cycle",
  "metlink.org.nz   0800 801 700",
  "Wellington",
  "NQY775",
  "SW3394",
  "KiwiRail",
  "7295",
  "DFT7295",
  "cabNumber",
] as const;

type Transfer = (typeof transfers)[number];

type Point = [number, number];

function arc(
  u: number,
  v: number,
  radius: number,
  quadrant: number,
  steps: number
) {
  return Array.from({ length: steps + 1 }, (_, i): Point => {
    const a = ((quadrant + i / steps) * Math.PI) / 2;

    return [u + radius * Math.cos(a), v + radius * Math.sin(a)];
  });
}

/** Half section up the right side, then back down the left. */
export function section(half: Point[]): Point[] {
  return [
    ...half,
    ...half
      .slice()
      .reverse()
      .map(([x, y]): Point => [-x, y]),
  ];
}

export function shoulder(w: number, h: number, r: number, steps: number) {
  return arc(w - r, h - r, r, 0, steps);
}

export function roundedRect(
  l: number,
  bottom: number,
  r: number,
  top: number,
  k: number,
  steps: number
): Point[] {
  return [
    ...arc(r - k, bottom + k, k, -1, steps),
    ...arc(r - k, top - k, k, 0, steps),
    ...arc(l + k, top - k, k, 1, steps),
    ...arc(l + k, bottom + k, k, 2, steps),
  ];
}

/** A drawing plane on the skin. Coordinates are in metres and the last
 * argument of the projection is relief above the skin. */
export class Panel {
  constructor(
    private b: TransitBuilder,
    readonly at: (u: number, v: number, d: number) => Vec,
    private inside: Vec
  ) {}

  shape(color: number, points: Point[], d = 0, glow = 0) {
    const start = this.b.size;
    this.b.use(color, glow).polygon(
      this.inside,
      points.map(([u, v]) => this.at(u, v, d))
    );

    if (glow) this.b.panes.push([start, this.b.size]);
  }

  rect(
    color: number,
    l: number,
    bottom: number,
    r: number,
    top: number,
    d = 0,
    radius = 0,
    glow = 0
  ) {
    const k = Math.min(
      radius,
      Math.abs(r - l) * 0.49,
      Math.abs(top - bottom) * 0.49
    );

    const steps = this.b.level === "Close" ? (k > 0.06 ? 4 : 2) : 1;
    this.shape(
      color,
      k
        ? roundedRect(l, bottom, r, top, k, steps)
        : [
            [l, bottom],
            [r, bottom],
            [r, top],
            [l, top],
          ],
      d,
      glow
    );
  }

  disc(
    color: number,
    u: number,
    v: number,
    r: number,
    d: number,
    n = 12,
    glow = 0
  ) {
    this.shape(
      color,
      Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n;

        return [u + r * Math.cos(a), v + r * Math.sin(a)];
      }),
      d,
      glow
    );
  }

  label(
    text: Transfer,
    color: number,
    l: number,
    y: number,
    r: number,
    h: number,
    d: number,
    seam?: { at: number; color: number }
  ) {
    const origin = this.at(l, y, d);
    const right = this.at(r, y, d);

    // A transfer can span a change in body paint. Both halves use the
    // same UV range across the full width of the lettering.
    const strip = (a: number, b: number, paint: number) => {
      const start = this.b.size;
      this.rect(paint, a, y, b, y + h, d);
      this.b.labels.push({ start, text, origin, right, h });
    };

    strip(l, seam?.at ?? r, color);

    if (seam) strip(seam.at, r, seam.color);
  }
}

export class TransitBuilder extends ModelBuilder {
  constructor(readonly level: TransitLevel = "Low") {
    super();
  }

  readonly panes: [start: number, end: number][] = [];
  readonly labels: {
    start: number;
    text: Transfer;
    origin: Vec;
    right: Vec;
    h: number;
  }[] = [];
  side(x: number) {
    return new Panel(
      this,
      (z, y, d) => [x + Math.sign(x) * d, y, z],
      [0, 1, 0]
    );
  }
  end(z: number, rake = 0) {
    return new Panel(
      this,
      (x, y, d) => [x, y, z + Math.sign(z) * d - y * rake],
      [0, 1, 0]
    );
  }
  roof(y: number) {
    return new Panel(this, (x, z, d) => [x, y + d, z], [0, 0, 0]);
  }

  /** Rounded fairing around a rooftop air conditioner or battery pack. */
  housing(
    z: number,
    halfLength: number,
    halfWidth: number,
    base: number,
    top: number
  ) {
    const ring = (y: number, inset: number) => {
      const w = halfWidth - inset,
        a = halfLength - inset;

      const outline: Point[] =
        this.level === "Close"
          ? roundedRect(-w, z - a, w, z + a, 0.17 - inset, 3)
          : [
              [-w, z - a],
              [w, z - a],
              [w, z + a],
              [-w, z + a],
            ];

      return outline.map(([x, u]): Vec => [x, y, u]);
    };

    const rings = [ring(base, 0)];

    if (this.level === "Close")
      rings.push(ring(top - 0.079, 0.012), ring(top - 0.025, 0.044));
    rings.push(ring(top, 0.116));
    this.loft(rings, { caps: false });
    this.polygon([0, base, z], rings[rings.length - 1]);
  }

  override build() {
    const geometry = super.build();
    const p = geometry.getAttribute("position");

    if (this.level === "Close" || this.level === "Medium") {
      // Smooth the rolled shoulders, fillets and tyres. Keep hard seams
      // between the faces of the bodywork and the ends of cylinders.
      toCreasedNormals(geometry, Math.PI / 4);
      const normals = geometry.getAttribute("normal");
      const bounds = new Box3();
      const centre = new Vector3();
      const n = new Vector3();

      // A mild crown across each pane bends the reflected horizon. Keep
      // the perimeter flush with its gasket and the windscreen's rake.
      for (const [start, end] of this.panes) {
        bounds
          .setFromArray(p.array.subarray(3 * start, 3 * end))
          .getCenter(centre);
        const front = Math.abs(normals.getZ(start)) > 0.5;
        const axis = front ? 0 : 2;
        const u = centre.getComponent(axis);
        const curve = front ? 0.19 : 0.04;
        const slope = Math.min(0.24, 0.26 / (bounds.max.y - bounds.min.y));

        for (let i = start; i < end; i++) {
          n.fromBufferAttribute(normals, i);
          n.setComponent(axis, (p.getComponent(i, axis) - u) * curve);
          n.y += (p.getY(i) - centre.y) * slope;
          n.normalize();
          normals.setXYZ(i, n.x, n.y, n.z);
        }
      }
    }

    if (!this.labels.length) return geometry;
    const uv = new BufferAttribute(new Float32Array(p.count * 2), 2);

    for (const { start, text, origin, right, h } of this.labels) {
      const axis = origin[0] === right[0] ? 2 : 0;
      const row = transfers.indexOf(text);

      for (let i = start; i < start + 6; i++) {
        const u =
          (p.getComponent(i, axis) - origin[axis]) /
          (right[axis] - origin[axis]);

        const v = (p.getY(i) - origin[1]) / h;
        uv.setXY(i, u, 1 - (row + 1 - v) / transfers.length);
      }
    }

    geometry.setAttribute("uv", uv);

    return geometry;
  }
}

/** Strips wrapping a whole vehicle, including the ends. The last row
 * supplies just the top edge. No hidden internal faces between bands. */
export function distantBody(
  length: number,
  rows: [y: number, half: number, color: number, glow?: number][]
) {
  const b = new TransitBuilder();
  const z = length / 2;

  const ring = (y: number, w: number): Vec[] => [
    [-w, y, -z],
    [w, y, -z],
    [w, y, z],
    [-w, y, z],
  ];

  const inside: Vec = [0, 1, 0];

  for (let i = 0; i < rows.length - 1; i++) {
    const [y, w, c, g] = rows[i];
    const [next, half] = rows[i + 1];
    b.use(c, g).loft([ring(y, w), ring(next, half)], { caps: false });
  }

  for (const [y, w, c] of [rows[0], rows[rows.length - 1]])
    b.use(c).polygon(inside, ring(y, w));

  return b;
}

export function transitLevels<T>(build: (level: TransitLevel) => T) {
  return {
    Close: build("Close"),
    Medium: build("Medium"),
    Low: build("Low"),
    Far: build("Far"),
  };
}
