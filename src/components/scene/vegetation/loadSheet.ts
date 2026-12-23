import type { WebGPURenderer } from "three/webgpu";
import { loadBakedAtlas } from "../trees/bakedAtlas";
import { DEPTH_SHRINK, FRAMES } from "../trees/impostor";
import { TREES_URL } from "../trees/manifest";
import { PLANT_FRAME_SIZE, plantLevels } from "./cards";
import type { PlantSheet } from "./plantSheets";

/** A compressed sheet as a texture: a row of views to each of its species,
 * then their depths. */
export function loadPlantSheet(
  renderer: WebGPURenderer,
  { path, species, compressed, frame: published }: PlantSheet,
  frame = published ?? PLANT_FRAME_SIZE
) {
  return loadBakedAtlas(renderer, {
    url: `${TREES_URL}${path}?v=${compressed?.file.slice(0, 12)}`,
    width: frame * FRAMES,
    height: frame * FRAMES * (species.length + 1 / DEPTH_SHRINK),
    levels: plantLevels(frame),
  });
}
