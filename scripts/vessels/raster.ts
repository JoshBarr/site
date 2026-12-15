import sharp from "sharp";
import { createHash } from "node:crypto";
import {
  FERRY_PAINT,
  lightInk,
  darkInk,
  panelWidth,
  panelHeight,
  panels,
} from "../../src/components/scene/vessels/ferryPaint";
import type { BufferGeometry } from "three/webgpu";
import type { Point } from "../../src/components/scene/vessels/models";
import {
  layerBytes,
  viewAxes,
  type FrameSize,
} from "../../src/components/scene/vessels/shipBake";

export function loadPaint() {
  return sharp("public" + FERRY_PAINT)
    .extractChannel(0)
    .raw()
    .toBuffer();
}

export function shipSource(geometry: BufferGeometry, paint: Uint8Array) {
  const { position, color, glow, uv } = geometry.attributes;

  const hash = createHash("sha256")
    .update(position.array)
    .update(color.array)
    .update(glow.array);

  if (uv) hash.update(uv.array).update(paint);

  return hash.digest("hex");
}

// Orthographic, two samples along each axis. Vertices in ModelBuilder are
// unindexed and flat shaded, with a paint mask on the ferries.
export function bakeView(
  geometry: BufferGeometry,
  direction: Point,
  size: FrameSize,
  paint: Uint8Array
) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere!;
  const span = 2.06 * radius;
  const basis = viewAxes(direction).elements;
  const { position, normal, color, glow, uv } = geometry.attributes;
  const side = size * 2;
  const depths = new Float32Array(side * side).fill(-Infinity);
  const hits = new Int32Array(side * side).fill(-1);
  const p = new Float32Array(9);
  const tones = uv ? new Float32Array(side * side) : null;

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

    const base = color.getY(i);
    const painted = uv && (uv.getX(i) || uv.getX(i + 1) || uv.getX(i + 2));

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

        if (!tones) continue;
        let tone = base;

        if (painted) {
          const a = 1 - b - c;
          const u = a * uv.getX(i) + b * uv.getX(i + 1) + c * uv.getX(i + 2);
          const v = a * uv.getY(i) + b * uv.getY(i + 1) + c * uv.getY(i + 2);

          const row = Math.min(
            panelHeight * panels - 1,
            Math.floor((1 - v) * panelHeight * panels)
          );

          const mask =
            paint[
              row * panelWidth +
                Math.min(panelWidth - 1, Math.floor(u * panelWidth))
            ] / 255;

          tone += ((base < 0.5 ? lightInk : darkInk) - base) * mask;
        }

        tones[at] = tone;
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
        grey += tones ? tones[at] : color.getY(i);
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
