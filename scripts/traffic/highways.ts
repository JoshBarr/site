import { encodeRoadAttribute } from "./roadPack";
import { readFileSync } from "node:fs";
import { encodePack } from "../models/pack";
import { Roads } from "../../src/components/scene/traffic/roads";
import { RampMerges } from "../../src/components/scene/traffic/merges";
import {
  type Beside,
  createRoadChunks,
  rampSurface,
} from "../../src/components/scene/traffic/geometry";
import { Asphalt } from "../../src/components/scene/traffic/surface";
import type {
  HighwayData,
  StreetManifest,
} from "../../src/components/scene/traffic/streets";
import type { TileIndex } from "../../src/components/scene/terrain/manifest";

export function prepareHighways(index: TileIndex) {
  const read = (path: string) =>
    JSON.parse(readFileSync("public/roads/" + path + ".json", "utf8"));

  const manifest: StreetManifest = read("streets/manifest");
  const roads = new Roads(read("roads"), index);
  const merges = new RampMerges(roads, manifest.merges ?? []);
  const ramp = rampSurface(merges);
  const files = new Map<string, Buffer>();

  // Where the streets' seal comes up to them (wellington/highways.py).
  const beside: Beside = JSON.parse(
    readFileSync("scripts/traffic/wellington/highways.json", "utf8")
  );

  const chunks = createRoadChunks(roads, merges, beside).map(
    ({ key, box, build }): HighwayData["chunks"][number] => {
      const { ground, decks } = build();

      files.set(
        "roads/streets/highways/" + key + ".bin",
        encodePack(
          {
            ...(ground && { ground }),
            ...(decks && { decks }),
          },
          null,
          encodeRoadAttribute
        )
      );

      return {
        key,
        bounds: [box.min.toArray(), box.max.toArray()],
        ground: !!ground,
        decks: !!decks,
      };
    }
  );

  files.set(
    "roads/streets/highways.bin",
    encodePack<HighwayData>({ ramp }, { chunks, ramp: Asphalt.index(ramp) })
  );

  return files;
}
