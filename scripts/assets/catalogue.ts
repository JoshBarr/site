import {
  shipAtlas,
  shrubAtlas,
  wetlandAtlas,
} from "../../src/components/scene/assets/atlas";
import { shrubs } from "../../src/components/scene/vegetation/shrubs";
import { wetlandGrass } from "../../src/components/scene/vegetation/wetlandGrass";
import {
  createShipModel,
  shipLOD,
} from "../../src/components/scene/vessels/models";
import { designs } from "../../src/components/scene/vessels/shipDesigns";
import type { AtlasRecipe } from "./impostors";

// One entry per independently published set. Keep the surveyed species in
// their original order. A new ship design gets all resolutions automatically.
export const plants: AtlasRecipe[] = [
  {
    id: "shrubs",
    kind: "octahedral",
    species: shrubs,
    path: "trees" + shrubAtlas,
  },
  {
    id: "wetland",
    kind: "octahedral",
    species: [wetlandGrass],
    path: "trees" + wetlandAtlas,
  },
];

export const ships: AtlasRecipe[] = designs.map((spec) => ({
  id: spec.id,
  kind: "rings",
  lod: shipLOD,
  build: () => createShipModel(spec),
  path: (size) => shipAtlas(spec.id, size).slice(1),
}));
