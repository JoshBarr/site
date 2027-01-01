import type { TileCache } from "../terrain/TileCache";
import type { Turf } from "./turf";
import type { WaterCover } from "./water";

/** Cells per side of a grass chunk. Both levels use the same grid. */
export const CELLS = 8;
export const SAMPLES = CELLS + 1;

/** Tufts grow this far from the kerb, m, and thick from the second. */
const VERGE = [0.3, 1.3] as const;

/** Rise in a metre along the grid, unscaled, that a bank in town left long
 * has at least: 0.44 down the slope (grassLength in terrain/surface.ts, and
 * the height a tuft's drawn from), or 0.31 along each axis. */
const BANK = 0.3;

const surface = { building: 0, kerb: 1, relief: 0.5 };

/**
 * The ground under a chunk, for the GPU to stand its tufts on (./tufts.ts):
 * unscaled height in metres, relief, clearance from obstacles (0..1) and
 * whether it is mown. Four numbers per sample, west to east then north to
 * south from `at` samples into `out`. Null where there's no terrain yet.
 * `bank` is whether any of it's steep enough to be left unmown in town, and
 * `free` whether there's room for a tuft at all.
 */
export function readGround(
  cache: Pick<TileCache, "heightAt" | "surfaceAt">,
  water: Pick<WaterCover, "covers">,
  cx: number,
  cz: number,
  out: Float32Array,
  at: number,
  spacing = 1,
  turf?: Turf
): {
  low: number;
  high: number;
  bank: boolean;
  free: boolean;
  lawn: boolean;
} | null {
  let low = Infinity;
  let high = -Infinity;
  let bank = false;
  let lawn = false;
  let room = false;
  let i = at * 4;

  for (let row = 0; row < SAMPLES; row++) {
    for (let column = 0; column < SAMPLES; column++) {
      const x = (cx * CELLS + column) * spacing;
      const z = (cz * CELLS + row) * spacing;
      const height = cache.heightAt(x, z);

      if (height === undefined || !cache.surfaceAt(x, z, surface)) return null;

      const kerb = (surface.kerb * 255 - 128) / 8;
      const verge = (kerb - VERGE[0]) / (VERGE[1] - VERGE[0]);

      const cut = turf?.corner(x, z) ?? 0;

      const free =
        Math.min(Math.max(verge, 0), 1) *
        Math.max(1 - surface.building * 4, 0) *
        (cut < 0 || water.covers(x, z) ? 0 : 1);

      room ||= free > 0;
      lawn ||= cut > 0 && free > 0;

      // The samples to the west and north are in already.
      if (column && Math.abs(height - out[i - 4]) > BANK * spacing) bank = true;

      if (row && Math.abs(height - out[i - 4 * SAMPLES]) > BANK * spacing)
        bank = true;

      out[i++] = height;
      out[i++] = surface.relief;
      out[i++] = free;
      out[i++] = cut > 0 ? 1 : 0;
      low = Math.min(low, height);
      high = Math.max(high, height);
    }
  }

  return { low, high, bank, free: room, lawn };
}
