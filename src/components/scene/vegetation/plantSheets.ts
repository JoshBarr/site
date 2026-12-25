import {
  gardenAtlas,
  shrubAtlas,
  undergrowthAtlas,
  wetlandAtlas,
} from "../assets/atlas";
import { GARDEN_FRAME, gardenPlants } from "./gardenPlants";
import gardensBake from "./gardensBake.json";
import type { Species } from "./planting";
import { SHRUB_FRAME, shrubs } from "./shrubs";
import shrubsBake from "./shrubsBake.json";
import undergrowthBake from "./undergrowthBake.json";
import { CLUMP_FRAME, undergrowth } from "./undergrowth";
import wetlandBake from "./wetlandBake.json";
import { wetlandGrass } from "./wetlandGrass";

/** The baker and preview must agree on the file and the order of its layers. */
export interface PlantSheet {
  id: string;
  path: string;
  species: readonly Species[];
  /** Texels a view, if not the usual PLANT_FRAME_SIZE. */
  frame?: number;
  /** The record of its bake, for its address. */
  compressed: { file: string };
}

export const shrubSheet: PlantSheet = {
  id: "shrubs",
  path: shrubAtlas,
  species: shrubs,
  frame: SHRUB_FRAME,
  compressed: shrubsBake,
};

export const undergrowthSheet: PlantSheet = {
  id: "undergrowth",
  path: undergrowthAtlas,
  species: undergrowth,
  frame: CLUMP_FRAME,
  compressed: undergrowthBake,
};

export const wetlandSheet: PlantSheet = {
  id: "wetland",
  path: wetlandAtlas,
  species: [wetlandGrass],
  compressed: wetlandBake,
};

export const gardenSheet: PlantSheet = {
  id: "gardens",
  path: gardenAtlas,
  species: gardenPlants,
  frame: GARDEN_FRAME,
  compressed: gardensBake,
};

export const plantFrames = [16, 32, 64, 128];

export const plantSheets: PlantSheet[] = [
  shrubSheet,
  wetlandSheet,
  undergrowthSheet,
  gardenSheet,
];
