import { shaderHash } from "../shaderHash";

/** The seed's bits (scripts/buildings/build_tiles.mjs seedOf). */
export const SEED_RANDOM = 1024;
export const WINDOWLESS_SEED = 32768;

/** The same buildings stay dark at every hour and level of detail. */
export const DARK_BUILDINGS = 0.25;
export const OCCUPANCY_OFFSET = 104729;

/**
 * Match splitSeed and windowShare in the material. Roof tone occupies the
 * middle bits. Windowless buildings use lamps independent of occupancy.
 */
export function emitsLight(seed: number, wall: number) {
  return (
    wall > 0 &&
    (seed >= WINDOWLESS_SEED ||
      shaderHash((seed % SEED_RANDOM) + OCCUPANCY_OFFSET) >= DARK_BUILDINGS)
  );
}
