import { shrubAtlas, undergrowthAtlas, wetlandAtlas } from "../assets/atlas";
import type { Species } from "./planting";
import { shrubs } from "./shrubs";
import undergrowthBake from "./undergrowthBake.json";
import { CLUMP_FRAME, undergrowth } from "./undergrowth";
import { wetlandGrass } from "./wetlandGrass";

/** The baker and preview must agree on the file and the order of its layers. */
export interface PlantSheet {
  id: string;
  path: string;
  species: readonly Species[];
  /** Texels a view, if not the usual PLANT_FRAME_SIZE. */
  frame?: number;
  /** The bake of a sheet that's published as KTX2, for its size. It has its
   * plants' depths too. */
  compressed?: { file: string };
}

export const undergrowthSheet: PlantSheet = {
  id: "undergrowth",
  path: undergrowthAtlas,
  species: undergrowth,
  frame: CLUMP_FRAME,
  compressed: undergrowthBake,
};

export const plantFrames = [16, 32, 64, 128];

export const plantSheets: PlantSheet[] = [
  { id: "shrubs", path: shrubAtlas, species: shrubs },
  { id: "wetland", path: wetlandAtlas, species: [wetlandGrass] },
  undergrowthSheet,
];
