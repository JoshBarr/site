import { useCallback } from "react";
import type { WebGPURenderer } from "three/webgpu";
import { inflate } from "../assets/gzip";
import type { TileCache } from "../terrain/TileCache";
import { TREES_URL } from "../trees/manifest";
import { GARDEN_FRAME, gardenPlants } from "../vegetation/gardenPlants";
import { loadPlantSheet } from "../vegetation/loadSheet";
import {
  type FieldQuality,
  PlantField,
  PlantPages,
  plantTiles,
  useCover,
} from "../vegetation/PlantField";
import { gardenSheet } from "../vegetation/plantSheets";
import { CHUNK_CELLS, gardenChunk, TILE_CELLS } from "./gardenTile";

export interface GardensQuality extends FieldQuality {
  /** Every plant's drawn this close, m; further out, fewer. */
  fullDistance: number;
}

export const GARDENS_DESKTOP: GardensQuality = {
  fullDistance: 95,
  maxDistance: 520,
  shadowDistance: 120,
  budget: { chunks: 4, ms: 2 },
};

export const GARDENS_MOBILE: GardensQuality = {
  fullDistance: 45,
  maxDistance: 200,
  shadowDistance: 0,
  budget: { chunks: 2, ms: 1.5 },
};

const root = TREES_URL + "/gardens/";

async function loadGardens(renderer: WebGPURenderer) {
  const [tiles, map] = await Promise.all([
    plantTiles(root),
    loadPlantSheet(renderer, gardenSheet),
  ]);

  const side = TILE_CELLS / CHUNK_CELLS;
  const pages = new PlantPages(root, tiles, side, inflate, 16);

  return {
    pages,
    batches: [{ map, species: gardenPlants, frame: GARDEN_FRAME, spacing: 1 }],
    dispose() {
      pages.dispose();
      map.dispose();
    },
  };
}

/** Garden beds, hedges and borders, where the aerial photos show them:
 * scripts/gardens. */
export function Gardens({
  cache,
  quality,
}: {
  cache: TileCache;
  quality: GardensQuality;
}) {
  const cover = useCover(loadGardens, "gardens");
  const { fullDistance } = quality;

  const plant = useCallback(
    (tile: ArrayBuffer, cx: number, cz: number, cache: TileCache) =>
      gardenChunk(tile, cx, cz, fullDistance, cache),
    [fullDistance]
  );

  return (
    cover && (
      <PlantField
        name="gardens"
        asset="Gardens"
        pages={cover.pages}
        batches={cover.batches}
        cache={cache}
        quality={quality}
        plant={plant}
      />
    )
  );
}
