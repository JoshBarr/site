import { shrubAtlas, wetlandAtlas } from "../assets/atlas";
import type { Species } from "./planting";
import { shrubs } from "./shrubs";
import { wetlandGrass } from "./wetlandGrass";

/** The baker and preview must agree on the file and the order of its layers. */
export interface PlantSheet {
  id: string;
  path: string;
  species: readonly Species[];
}

export const plantFrames = [16, 32, 64, 128];

export const plantSheets: PlantSheet[] = [
  { id: "shrubs", path: shrubAtlas, species: shrubs },
  { id: "wetland", path: wetlandAtlas, species: [wetlandGrass] },
];
