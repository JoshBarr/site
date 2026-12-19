import { STYLE, FORM, INFERRED } from "./character";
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

// The survey describes architecture, not the current cladding or roof.
// Use a stable guess for each building, independent of its measured grey.
function estimateCladding(
  style: number,
  seed: number,
  top: number,
  inferred: boolean
) {
  if (seed >= WINDOWLESS_SEED) return CLADDING.panels;
  const roll = shaderHash((seed % SEED_RANDOM) + 3181);

  if (inferred) {
    if (style === FORM.stucco) return CLADDING.plaster;

    if (style === FORM.terrace)
      return roll < 0.56 ? CLADDING.boards : CLADDING.panels;

    return roll < (style === FORM.state ? 0.83 : 0.71)
      ? CLADDING.boards
      : CLADDING.brick;
  }

  if (style === STYLE.villa || style === STYLE.bay) return CLADDING.boards;

  if (style === STYLE.neoGeorgian) return CLADDING.brick;

  if (style === STYLE.bungalow)
    return roll < 0.85 ? CLADDING.boards : CLADDING.plaster;

  if (top < 11) {
    if (roll < 0.8) return CLADDING.boards;

    return roll < 0.93 ? CLADDING.brick : CLADDING.plaster;
  }

  if (roll < 0.5) return CLADDING.brick;

  return roll < 0.77 ? CLADDING.plaster : CLADDING.panels;
}

// Above the 163 possible storeys. Preserve the original profile layout
// for old tiles and use spare row codes to distinguish later houses.
export const LATER_ROWS = 192;
export const TOWER_ROWS = 240;

/**
 * Last GPU attribute word, computed once per building in the worker.
 * Low byte counts whole window rows. Next two bits select the wall
 * normal, one selects iron, two select window shape and three give
 * the surveyed house’s estimated floor rise in quarter metres.
 */
export function facade(seed: number, top: number, survey: number) {
  const style = survey & 7;
  const inferred = (survey & INFERRED) !== 0;
  const storeys = (survey >> 3) & 15;
  const rows = Math.max(0, Math.floor(top / STOREY + 0.1 + 1e-6));
  const wall = estimateCladding(style, seed, top, inferred);

  const iron =
    top < 20 &&
    !(inferred && style === FORM.stucco) &&
    (style === STYLE.villa ||
      style === STYLE.bay ||
      shaderHash((seed % SEED_RANDOM) + 8171) >= 0.24);

  const windows = inferred
    ? style & 3
    : style === STYLE.neoGeorgian
      ? STYLE.villa
      : style;

  // On a slope the centre of the lot can sit well below the front door.
  // Leave 1.9 m for the roof before lifting the whole run of windows.
  const rise =
    storeys && !inferred
      ? Math.max(0, Math.min(7, Math.round((top - storeys * STOREY - 1.9) * 4)))
      : 0;

  return (
    (inferred ? LATER_ROWS + storeys : Math.min(rows, storeys || 255)) |
    (wall << 8) |
    (Number(iron) << 10) |
    (windows << 11) |
    (rise << 13)
  );
}
