import { STYLE, FORM, INFERRED } from "./character";
import { shaderHash } from "../../../src/components/scene/shaderHash";
import {
  CLADDING,
  WINDOWLESS_SEED,
  SEED_RANDOM,
  LATER_ROWS,
  STOREY,
} from "../../../src/components/scene/buildings/seed";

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

/**
 * Last GPU attribute word, computed once per building during preparation.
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
