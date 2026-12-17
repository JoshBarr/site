import { createContext, useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import type { BuildingIndex, BuildingTile } from "../buildings/manifest";
import type { PooledBuildings } from "../buildings/pool";
import type { BuildingCache, SelectOptions } from "../buildings/tiles";
import type { BuildingPlan } from "../buildings/views";
import type { TileIndex } from "../terrain/manifest";
import type { StreetTiles } from "../traffic/streets";
import type { TreeIndex } from "../trees/manifest";
import type { TreePlan } from "../trees/views";
import type { VegetationLayer } from "../vegetation/layer";

/** Borrow the completed CPU lists only until the end of the main pass. */
export interface Sources {
  trees?: {
    index: TreeIndex;
    plan: TreePlan;
    count(key: string, shadow: boolean): number;
    independent: boolean;
    patchSide: number;
    draws: { cameraDraws: number; shadowDraws: number };
    state: {
      loadedTrees: number;
      inFlight: ReadonlySet<string>;
      failed: ReadonlySet<string>;
      failedBackground: ReadonlySet<string>;
    };
  };
  buildings?: {
    index: BuildingIndex;
    cache: BuildingCache;
    pool?: PooledBuildings;
    options: SelectOptions;
    mirrored: boolean;
    beside: Set<BuildingTile>;
    selected: BuildingTile[];
    plan?: BuildingPlan;
  };
  traffic?: {
    streets: StreetTiles | null;
    places: ArrayLike<number>;
    first: number;
    end: number;
  };
  sea?: boolean;
  wetland?: "pending" | "ready" | "failed";
}

export const WorldQuery = createContext<Sources | null>(null);

export function useWorldQuery(index: TileIndex, plants: VegetationLayer) {
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);

  const [sources] = useState<Sources | null>(() =>
    typeof location !== "undefined" &&
    new URLSearchParams(location.search).has("worldQuery")
      ? {}
      : null
  );

  useEffect(() => {
    if (!sources) return;
    let disposed = false;
    let stop: (() => void) | undefined;

    import("./waterfront").then(({ observeWaterfront }) => {
      if (!disposed)
        stop = observeWaterfront(scene, camera, index, plants, sources);
    });

    return () => {
      disposed = true;
      stop?.();
    };
  }, [scene, camera, index, plants, sources]);

  return sources;
}
