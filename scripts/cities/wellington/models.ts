import { cableLine } from "./rail";
import { landmarkData } from "./landmarkData";
import { prepareStadium } from "./stadium";
import { prepareMarinas } from "./marinas";
import { prepareAirfield } from "./airfield";
import { reduced } from "../../models/lod";
import type { TileIndex } from "../../../src/components/scene/terrain/manifest";
import { readFile } from "node:fs/promises";
import { createCableCarGeometry } from "../../../src/components/scene/cablecar/model";
import { prepareLine } from "../../../src/components/scene/cablecar/line";
import {
  createFrameGeometry,
  createSimpleGeometry,
  createBucketsGeometry,
} from "../../../src/components/scene/bucket/model";
import { createPoolGeometry } from "../../../src/components/scene/bucket/pool";
import { createPontoonGeometry } from "../../../src/components/scene/fountain/pontoon";
import type { BufferGeometry } from "three/webgpu";
import { createTurbineGeometry } from "../../../src/components/scene/landmarks/turbineGeometry";
import {
  createFaces,
  createFittings,
} from "../../../src/components/scene/landmarks/latticeGeometry";
import { createLighthouseGeometry } from "../../../src/components/scene/landmarks/lighthouseGeometry";
import { encodePack } from "../../models/pack";
import { createTerminal } from "./terminal";

export async function prepareModels(index: TileIndex) {
  const line = prepareLine(
    index,
    JSON.parse(await readFile("public/rail/cablecar.json", "utf8"))
  );

  const { bucket, fountain, regional, beacons } = landmarkData(index);
  const terminal = createTerminal(index, line.ways[0]);

  const towers: Record<string, BufferGeometry> = {},
    lighthouses: Record<string, BufferGeometry> = {};

  for (const { id, spec } of regional.towers) {
    towers[id] = createFaces(spec);
    towers[id + "-fittings"] = createFittings(spec);
  }

  for (const { model } of regional.farms) {
    towers[model.name + "-far"] = createTurbineGeometry(model, false, true);
    towers[model.name] = createTurbineGeometry(model);
    towers[model.name + "-blades"] = createTurbineGeometry(model, true);
  }

  for (const { id, spec } of beacons.lighthouses) {
    lighthouses[id + "-far"] = reduced(createLighthouseGeometry(spec), 0.13);
    lighthouses[id] = createLighthouseGeometry(spec);
  }

  return {
    ...prepareMarinas(index),
    stadium: prepareStadium(index),
    airfield: encodePack({ lights: prepareAirfield(index) }, null),
    cablecar: cableLine(line, {
      car: createCableCarGeometry(),
      distant: createCableCarGeometry(true),
      terminal: terminal.body,
      glass: terminal.windows,
    }),
    bucket: encodePack(
      {
        frame: createFrameGeometry(),
        simple: createSimpleGeometry(),
        buckets: createBucketsGeometry(),
        pool: createPoolGeometry(bucket.edge),
      },
      bucket
    ),
    fountain: encodePack({ pontoon: createPontoonGeometry() }, fountain),
    towers: encodePack(towers, regional),
    lighthouses: encodePack(lighthouses, beacons),
  };
}
