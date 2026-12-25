import type { WebGPURenderer } from "three/webgpu";
import type { TileCache } from "../terrain/TileCache";
import { loadPlantSheet } from "../vegetation/loadSheet";
import {
  type FieldQuality,
  PlantField,
  PlantPages,
  plantTiles,
  useCover,
} from "../vegetation/PlantField";
import { shrubSheet, undergrowthSheet } from "../vegetation/plantSheets";
import { clearBushFloor, setBushFloor } from "./floor";
import { TREES_URL } from "./manifest";
import { plantChunk } from "./plantTile";
import { shrubBatches } from "./shrubBatch";

export interface ShrubsQuality extends FieldQuality {
  /** Every shrub is drawn this close, m; further out, fewer. */
  fullDistance: number;
  /** The same for the clumps on the bush floor, in the open and in shade. */
  bushDistance: { open: number; shaded: number };
}

export const SHRUBS_DESKTOP: ShrubsQuality = {
  fullDistance: 250,
  bushDistance: { open: 340, shaded: 180 },
  maxDistance: 900,
  shadowDistance: 400,
  budget: { chunks: 6, ms: 3 },
};

export const SHRUBS_MOBILE: ShrubsQuality = {
  fullDistance: 100,
  bushDistance: { open: 160, shaded: 100 },
  maxDistance: 350,
  shadowDistance: 0,
  budget: { chunks: 3, ms: 2 },
};

const root = TREES_URL + "/understorey/placed/";

async function loadCover(renderer: WebGPURenderer) {
  const [tiles, shrubs, clumps] = await Promise.all([
    plantTiles(root),
    loadPlantSheet(renderer, shrubSheet),
    loadPlantSheet(renderer, undergrowthSheet),
  ]);

  // A view spans at most three by three tiles, of 16 chunks a side.
  const pages = new PlantPages(root, tiles, 16, (r) => r.arrayBuffer(), 16);

  return {
    pages,
    batches: shrubBatches(shrubs, clumps),
    dispose() {
      pages.dispose();
      shrubs.dispose();
      clumps.dispose();
    },
  };
}

/** The surveyed shrubs, and the bush floor's undergrowth. */
export function Shrubs({
  cache,
  quality,
}: {
  cache: TileCache;
  quality: ShrubsQuality;
}) {
  const cover = useCover(loadCover, "shrubs");

  return (
    cover && (
      <PlantField
        name="shrubs"
        asset="Shrubs"
        pages={cover.pages}
        batches={cover.batches}
        cache={cache}
        quality={quality}
        plant={(tile, cx, cz, cache) =>
          plantChunk(tile, cx, cz, quality, cache)
        }
        onFrame={(eye) =>
          setBushFloor(eye, quality.bushDistance.open, quality.maxDistance)
        }
        onGone={clearBushFloor}
      />
    )
  );
}
