import { shipAtlas } from "../../src/components/scene/assets/atlas";
import { plantSheets } from "../../src/components/scene/vegetation/plantSheets";
import {
  createShipModel,
  shipLOD,
} from "../../src/components/scene/vessels/models";
import { designs } from "../../src/components/scene/vessels/shipDesigns";
import type { AtlasRecipe } from "./impostors";

// One entry per independently published set. Keep the surveyed species in
// their original order. Ship resolutions come from the same design as the renderer.
export const plants: AtlasRecipe[] = plantSheets.map(
  ({ id, path, species, frame, compressed }) => ({
    id,
    kind: "octahedral",
    species,
    frame,
    compressed: !!compressed,
    path: "trees" + path,
  })
);

export const ships: AtlasRecipe[] = designs.map((spec) => ({
  id: spec.id,
  kind: "rings",
  frames: spec.frames,
  lod: shipLOD,
  build: () => createShipModel(spec),
  path: (size) => shipAtlas(spec.id, size).slice(1),
}));
