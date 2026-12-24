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

/** Storey height in metres. Shared by the worker, window shader and lights. */
export const STOREY = 3.4;

export const CLADDING = { boards: 0, brick: 1, plaster: 2, panels: 3 } as const;

// The packed word describes openings and finishes directly. Its low
// byte gives the row count or a reserved code for mapped geometry.
export const LATER_ROWS = 192;
export const TOWER_ROWS = 240;

export const OPENINGS = {
  plain: 0,
  sash: 1,
  bay: 2,
  bungalow: 3,
  state: 4,
  split: 5,
  stucco: 6,
  terrace: 7,
} as const;
