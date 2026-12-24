import { city } from "../../../city";
import { smoothstep, texture } from "three/tsl";
import type { Texture } from "three/webgpu";

// Fade the sea into haze before it reaches land outside the terrain and
// all configured backdrops. scripts/farland/build_farland.py centres the
// mask on the scene origin with north at row 0.

export const COAST_URL = city.coast.url;

/** The map's side, m. */
const COAST_EXTENT = city.coast.extent;

/**
 * How open the sea at world `xz` is: 1 well off any land that nothing
 * draws, 0 by it.
 */
export function openSea(coast: Texture, xz) {
  return smoothstep(0, 1, texture(coast, xz.div(COAST_EXTENT).add(0.5)).r);
}
