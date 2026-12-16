import { createContext, useContext } from "react";
import type { Box3, Vector3 } from "three/webgpu";
import type { TileCache } from "./TileCache";
import { VERTICAL_SCALE } from "./scale";

export const TerrainHorizonContext = createContext<TerrainHorizon | null>(null);

export function useTerrainHorizon() {
  return useContext(TerrainHorizonContext);
}

// A low camera can face an entire suburb behind a ridge. Cache
// circles of terrain around it. Never infer cover from buildings, missing
// tiles or a coarse parent tile that might have smoothed over a cutting.
const SAMPLES = 256;
const PER_RADIAN = SAMPLES / (2 * Math.PI);

// The longer rings reach across the harbour approaches to the next ridge.
// Their samples are farther apart, so require proportionally more cover.
const RADII = [120, 240, 480, 960, 1600, 2400, 3200];
const MOVE = 6;

export class TerrainHorizon {
  // Settled views can reuse their draw lists until the height field changes.
  version = 0;
  private highest = -Infinity;
  private enabled = false;
  private x = Infinity;
  private z = Infinity;
  private refresh = 0;
  private readonly heights = RADII.map(() =>
    new Float32Array(SAMPLES).fill(-Infinity)
  );

  constructor(private readonly minLevel: number) {}

  update(
    eye: Vector3,
    terrain: Pick<TileCache, "heightAt">,
    time: number,
    enabled = true
  ) {
    if (this.enabled !== enabled) {
      this.enabled = enabled;
      this.version++;
      this.refresh = 0;
    }

    if (!enabled) return;

    if (
      time < this.refresh &&
      (eye.x - this.x) ** 2 + (eye.z - this.z) ** 2 < MOVE * MOVE
    )
      return;
    this.x = eye.x;
    this.z = eye.z;
    this.refresh = time + 0.5;
    this.highest = -Infinity;
    let changed = false;

    for (let i = 0; i < SAMPLES; i++) {
      const dx = Math.cos(i / PER_RADIAN),
        dz = Math.sin(i / PER_RADIAN);

      for (let j = 0; j < RADII.length; j++) {
        const x = this.x + RADII[j] * dx,
          z = this.z + RADII[j] * dz;

        const h = terrain.heightAt(x, z, this.minLevel);

        const height =
          h === undefined ? -Infinity : Math.fround(h * VERTICAL_SCALE);

        if (height !== this.heights[j][i]) changed = true;
        this.heights[j][i] = height;
        this.highest = Math.max(this.highest, height);
      }
    }

    if (changed) this.version++;
  }

  hidesBox({ min, max }: Box3, eye: Vector3) {
    // A cut after the rings were sampled can put this pass at a different
    // eye. Only the six metres of motion allowed by update() are padded.
    if ((eye.x - this.x) ** 2 + (eye.z - this.z) ** 2 >= MOVE * MOVE)
      return false;

    const width = max.x - min.x,
      depth = max.z - min.z;

    return this.hides(
      (min.x + max.x) / 2 - eye.x,
      (min.z + max.z) / 2 - eye.z,
      eye.y,
      max.y,
      Math.sqrt(width * width + depth * depth) / 2
    );
  }

  hides(dx: number, dz: number, eyeY: number, top: number, radius: number) {
    if (!this.enabled || eyeY >= this.highest) return false;
    const distance = Math.sqrt(dx * dx + dz * dz);

    if (distance - radius < 1000) return false;

    // Every bearing across the padded bounds, plus the camera's possible
    // movement and one extra sample on either side, must clear the same
    // ridge by several sample spacings.
    const centre = Math.atan2(dz, dx) * PER_RADIAN;
    const slope = Math.max(0, (top - eyeY) / (distance - radius));

    for (let j = 0; j < RADII.length; j++) {
      if (RADII[j] + MOVE >= distance - radius) break;
      const margin = Math.max(9, Math.min(30, RADII[j] / 16), RADII[j] / 28);
      const limit = eyeY + margin + slope * (RADII[j] + MOVE);
      const heights = this.heights[j];

      if (heights[Math.round(centre) & (SAMPLES - 1)] <= limit) continue;

      const span =
        (Math.asin(radius / distance) + MOVE / RADII[j]) * PER_RADIAN + 1;

      let k = Math.floor(centre - span);
      const end = Math.ceil(centre + span);

      while (k <= end && heights[k & (SAMPLES - 1)] > limit) k++;

      if (k > end) return true;
    }

    return false;
  }
}
