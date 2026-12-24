import type { RefObject } from "react";
import type { Layer } from "../components/scene/WellingtonScene";
import type { OceanConditions } from "../components/scene/ocean/spectrum";
import type { HeightQuery } from "../components/scene/terrain/Terrain";
import type { TileCache } from "../components/scene/terrain/TileCache";
import type { TileIndex } from "../components/scene/terrain/manifest";
import type { VegetationLayer } from "../components/scene/vegetation/layer";
import type { Conditions } from "../lib/weather";

// The city owns optional scene components, including their feed subscriptions.
// Keep this entry separate from the settings shared with workers and the poller.
export interface CityLayerProps {
  shown: (layer: Layer) => boolean;
  index: TileIndex;
  cache: TileCache | null;
  lights: number;
  conditions: Conditions;
  heightAt: RefObject<HeightQuery | null>;
  sea: OceanConditions;
  time: Date;
  vegetation: VegetationLayer | null;
  sunAltitude: number;
}

export { CityLayers } from "./wellington/layers";
