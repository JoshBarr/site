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

const DX = Float64Array.from({ length: SAMPLES }, (_, i) =>
  Math.cos(i / PER_RADIAN)
);

const DZ = Float64Array.from({ length: SAMPLES }, (_, i) =>
  Math.sin(i / PER_RADIAN)
);

const MARGINS = RADII.map((r) => Math.max(9, Math.min(30, r / 16), r / 28));

type Terrain = Pick<TileCache, "heightAt"> &
  Partial<Pick<TileCache, "version">>;

export class TerrainHorizon {
  // Settled views can reuse their draw lists until the height field changes.
  version = 0;
  private terrain: Terrain | null = null;
  private terrainVersion?: number;
  private x = Infinity;
  private z = Infinity;
  private refresh = 0;
  // NaN is unqueried. Cache missing tiles as -Infinity so a whole suburb
  // sharing one bearing only looks up that missing sample once.
  private readonly heights = new Float32Array(SAMPLES * RADII.length);

  constructor(private readonly minLevel: number) {}

  update(eye: Vector3, terrain: Terrain, time: number, enabled = true) {
    if (!enabled) {
      if (this.terrain) this.version++;
      this.terrain = null;

      return;
    }

    if (
      this.terrain === terrain &&
      time < this.refresh &&
      (eye.x - this.x) ** 2 + (eye.z - this.z) ** 2 < MOVE * MOVE
    )
      return;
    this.refresh = time + 0.5;

    if (this.terrain === terrain && this.x === eye.x && this.z === eye.z) {
      // A stationary camera may get finer tiles. Only a sample already
      // consulted by a visibility test can invalidate a cached draw list.
      if (
        terrain.version !== undefined &&
        terrain.version === this.terrainVersion
      )
        return;
      this.terrainVersion = terrain.version;

      if (!this.changed(terrain)) return;
    }

    this.terrain = terrain;
    this.terrainVersion = terrain.version;
    this.x = eye.x;
    this.z = eye.z;
    this.heights.fill(NaN);
    this.version++;
  }

  private changed(terrain: Terrain) {
    for (let j = 0; j < RADII.length; j++) {
      for (let i = 0; i < SAMPLES; i++) {
        const old = this.heights[j * SAMPLES + i];

        if (!Number.isNaN(old) && old !== this.sample(terrain, j, i))
          return true;
      }
    }

    return false;
  }

  private sample(terrain: Terrain, j: number, i: number) {
    const h = terrain.heightAt(
      this.x + RADII[j] * DX[i],
      this.z + RADII[j] * DZ[i],
      this.minLevel
    );

    return h === undefined ? -Infinity : Math.fround(h * VERTICAL_SCALE);
  }

  private height(terrain: Terrain, j: number, bearing: number) {
    const i = bearing & (SAMPLES - 1);
    const index = j * SAMPLES + i;
    const h = this.heights[index];

    if (!Number.isNaN(h)) return h;

    return (this.heights[index] = this.sample(terrain, j, i));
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
    const terrain = this.terrain;

    if (!terrain) return false;
    const distance = Math.sqrt(dx * dx + dz * dz);

    if (distance - radius < 1000) return false;

    // Every bearing across the padded bounds, plus the camera's possible
    // movement and one extra sample on either side, must clear the same
    // ridge by several sample spacings.
    const centre = Math.atan2(dz, dx) * PER_RADIAN;
    const bearing = Math.round(centre);
    const slope = Math.max(0, (top - eyeY) / (distance - radius));

    for (let j = 0; j < RADII.length; j++) {
      if (RADII[j] + MOVE >= distance - radius) break;
      const limit = eyeY + MARGINS[j] + slope * (RADII[j] + MOVE);

      if (this.height(terrain, j, bearing) <= limit) continue;

      const span =
        (Math.asin(radius / distance) + MOVE / RADII[j]) * PER_RADIAN + 1;

      let k = Math.floor(centre - span);
      const end = Math.ceil(centre + span);

      while (k <= end && this.height(terrain, j, k) > limit) k++;

      if (k > end) return true;
    }

    return false;
  }
}
