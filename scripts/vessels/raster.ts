import type { BufferGeometry } from "three/webgpu";
import type { Point } from "../../src/components/scene/vessels/models";
import {
  layerBytes,
  viewAxes,
  type FrameSize,
} from "../../src/components/scene/vessels/shipBake";

// Orthographic, two samples along each axis. Vertices in ModelBuilder are
// unindexed and flat shaded, so only depth varies across each triangle.
export function bakeView(
  geometry: BufferGeometry,
  direction: Point,
  size: FrameSize
) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere!;
  const span = 2.06 * radius;
  const basis = viewAxes(direction).elements;
  const { position, normal, color, glow } = geometry.attributes;
  const side = size * 2;
  const depths = new Float32Array(side * side).fill(-Infinity);
  const hits = new Int32Array(side * side).fill(-1);
  const p = new Float32Array(9);

  for (let i = 0; i < position.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const x = (position.getX(i + k) - center.x) / span;
      const y = (position.getY(i + k) - center.y) / span;
      const z = (position.getZ(i + k) - center.z) / span;
      p[k * 3] = side * (0.5 + x * basis[0] + y * basis[1] + z * basis[2]);
      p[k * 3 + 1] = side * (0.5 + x * basis[4] + y * basis[5] + z * basis[6]);
      p[k * 3 + 2] = 0.5 + x * basis[8] + y * basis[9] + z * basis[10];
    }

    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

    if (area <= 1e-8) continue;

    const maxX = Math.max(ax, bx, cx),
      maxY = Math.max(ay, by, cy);

    for (let y = Math.floor(Math.min(ay, by, cy)); y < maxY; y++) {
      for (let x = Math.floor(Math.min(ax, bx, cx)); x < maxX; x++) {
        const u = x + 0.5 - ax,
          v = y + 0.5 - ay;

        const b = (u * (cy - ay) - v * (cx - ax)) / area;
        const c = (v * (bx - ax) - u * (by - ay)) / area;

        if (b < 0 || c < 0 || b + c > 1) continue;
        const depth = az + b * (bz - az) + c * (cz - az);
        const at = y * side + x;

        if (depth <= depths[at]) continue;
        depths[at] = depth;
        hits[at] = i;
      }
    }
  }

  // Premultiply by coverage for filtering. Two adjacent images per layer:
  // linear grey and facing, then depth, cabin glow and coverage.
  const pixels = new Uint8Array(layerBytes(size));

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let grey = 0,
        nx = 0,
        ny = 0,
        nz = 0,
        depth = 0,
        lit = 0,
        count = 0;

      for (let j = 0; j < 4; j++) {
        const at = (2 * y + (j >> 1)) * side + 2 * x + (j & 1);
        const i = hits[at];

        if (i < 0) continue;
        grey += color.getY(i);
        lit += glow.getX(i);
        nx += normal.getX(i);
        ny += normal.getY(i);
        nz += normal.getZ(i);
        depth += depths[at];
        count++;
      }

      if (!count) continue;
      const at = (y * size + x) * 4;
      const data = at + size * size * 4;
      const unit = 255 / 4;
      pixels[at] = Math.round(grey * unit);

      for (let k = 0; k < 3; k++) {
        const n =
          nx * basis[4 * k] + ny * basis[4 * k + 1] + nz * basis[4 * k + 2];

        pixels[at + k + 1] = Math.round((n + count) * unit * 0.5);
      }

      pixels[data] = Math.round(depth * unit);
      pixels[data + 1] = Math.round(lit * unit);
      pixels[data + 2] = Math.round(count * unit);
    }
  }

  return { span, centre: center.toArray(), pixels };
}
