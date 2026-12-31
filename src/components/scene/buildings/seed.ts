import { shaderHash } from "../shaderHash";

/**
 * The seed's bits (scripts/buildings/build_tiles.mjs seedOf): a building's own
 * chance, then its walls' tone and its roof's, read off photos. Its chance and
 * its walls' tone together are what everything made up about it goes by.
 */
export const SEED_RANDOM = 1024;
export const WALL_TONES = 32;
export const ROOF_TONES = 31;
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

/**
 * A roof's normal stands in for its corners' heights (roofPlanes.ts): x over
 * the first word, z over the last `steps` of the third, which are higher
 * than anything in the city. Triangles whose cosine to their plane is under
 * `flat` aren't of one.
 */
export const ROOF_NORMAL = { from: 49152, steps: 16383, flat: 0.985 } as const;

export const CLADDING = { boards: 0, brick: 1, plaster: 2, panels: 3 } as const;

// The packed word describes openings and finishes directly. Its low
// byte gives the row count or a reserved code for mapped geometry.
export const LATER_ROWS = 192;

/** From here on a façade's windows go by where its corners say. */
export const MAPPED_ROWS = LATER_ROWS + 16;
export const TOWER_ROWS = 240;

/** Fascias, soffits, ceilings and posts: painted timber, with no cladding. */
export const TRIM_ROWS = 250;

/** The capping along a ridge, which is trim that faces up (./trimLast.ts). */
export const CAP_ROWS = 251;

/**
 * What marks one in the tiles, above the ground's height under it, and its
 * corners at a fascia's top or a soffit's back.
 */
export const TRIM_BIT = 0x8000;
export const TRIM_END_BIT = 0x4000;

/** And that corner's third word as decoded, from 0 at the board's others. */
export const TRIM_END_WORD = 32768;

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
