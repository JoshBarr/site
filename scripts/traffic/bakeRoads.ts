import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import type { BufferGeometry } from "three/webgpu";
import { MeshoptEncoder } from "meshoptimizer";
import { encodeRoadAttribute } from "./roadPack";
import { encodePack } from "../models/pack";
import { castShapes, decodeStreet, withCaps } from "./surveyGeometry";
import {
  buildStreets,
  type StreetData,
  type StreetFile,
  type StreetManifest,
} from "../../src/components/scene/traffic/streets";
import { controlGeometry } from "../../src/components/scene/traffic/controls";
import { rampSurface } from "../../src/components/scene/traffic/geometry";
import { RampMerges } from "../../src/components/scene/traffic/merges";
import { Roads } from "../../src/components/scene/traffic/roads";
import { Asphalt } from "../../src/components/scene/traffic/surface";
import { TileIndex } from "../../src/components/scene/terrain/manifest";

const root = "public/roads/streets/";
const alternate = "public/roads/wellington/";
const out = root + "prepared/";
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const manifest: StreetManifest = read(root + "manifest.json");
const survey: StreetManifest = read(alternate + "manifest.json");

// What pack.py has put at the regional streets' junctions instead of theirs.
const placed: Record<string, number[][]> = read(alternate + "controls.json");
const selected = new Set(survey.survey!.streets);

const roads = new Roads(
  read("public/roads/roads.json"),
  new TileIndex(read("public/terrain/manifest.json"))
);

const merges = new RampMerges(roads, manifest.merges ?? []);
const check = process.argv.includes("--check");

type Shapes = Record<string, BufferGeometry>;

function publish(file: string, bytes: Buffer) {
  if (check) {
    if (!bytes.equals(readFileSync(file))) throw Error("Stale road " + file);
  } else writeFileSync(file, bytes);
}

function streets(keys: string[]) {
  const surface = new Asphalt();
  surface.add(rampSurface(merges));

  // Register the entire neighbouring surface before positioning paint and
  // signals. Their footprints can straddle a tile boundary.
  const tiles = keys.map((key) => {
    const useSurvey = selected.has(key);

    const packet = useSurvey
      ? decodeStreet(
          new Uint8Array(
            gunzipSync(readFileSync(alternate + "streets/" + key + ".bin"))
          ).buffer,
          key
        )
      : null;

    const data: StreetFile = packet?.data ?? read(root + key + ".json");

    if (!packet && placed[key]) data.controls = placed[key];
    data.roads = merges.trim(data.roads);
    const { geometry, drivers, nearCount, farStart } = buildStreets(data, true);
    const road = Asphalt.index(geometry);
    surface.add(geometry, road);
    const shapes: Shapes = {};
    shapes.road = geometry;

    const metadata: StreetData = {
      road,
      drivers,
      nearCount,
      farStart,
      shadow: false,
      controls: !!data.controls?.length,
    };

    if (packet) {
      const { geo } = packet;
      const { pilot } = packet.data;
      shapes.seal = pilot ? withCaps(geo, pilot) : geo;
      // No one drives over the islands.
      metadata.sealFaces = geo.index!.count / 3;
      metadata.seal = Asphalt.index(geo);
      surface.add(geo, metadata.seal);
    }

    const decks = data.roads
      .filter((r) => r.deck)
      .map((r) => ({ ...r, surveyDeck: false }));

    const pilot = packet?.data.pilot;

    if (decks.length || pilot?.cast) {
      const { geometry: cast } = buildStreets({
        roads: decks,
        tracks: [],
        corners: [],
      });

      shapes.shadow = pilot ? castShapes(cast, pilot) : cast;
      metadata.shadow = true;
    }

    return { key, shapes, metadata, controls: data.controls };
  });

  for (const { key, shapes, metadata, controls } of tiles) {
    if (controls?.length) shapes.controls = controlGeometry(controls, surface);
    publish(
      out + key + ".bin",
      encodePack(shapes, metadata, encodeRoadAttribute)
    );
  }
}

function bake() {
  if (JSON.stringify(manifest.merges) !== JSON.stringify(survey.merges))
    throw Error("The council and regional inputs disagree on highway merges");
  const keys = manifest.tiles.map(([x, z]) => x + "_" + z);
  const hash = createHash("sha256");

  for (const path of [
    "scripts/traffic/bakeRoads.ts",
    "scripts/traffic/roadPack.ts",
    "scripts/traffic/surveyGeometry.ts",
    "scripts/models/pack.ts",
    "scripts/assets/transport.mjs",
    "public/terrain/manifest.json",
    "public/roads/roads.json",
    root + "manifest.json",
    alternate + "manifest.json",
    alternate + "controls.json",
    "src/components/scene/terrain/scale.ts",
    ...[
      "roads",
      "geometry",
      "surface",
      "merges",
      "controls",
      "streets",
      "pavement",
    ].map((file) => "src/components/scene/traffic/" + file + ".ts"),
    ...keys.map((k) => root + k + ".json"),
    ...[...selected].map((k) => alternate + "streets/" + k + ".bin"),
  ])
    hash.update(readFileSync(path));
  const version = hash.digest("hex");

  if (
    !check &&
    existsSync(out + "version") &&
    readFileSync(out + "version", "utf8") === version &&
    keys.every((k) => existsSync(out + k + ".bin"))
  )
    return;

  if (!check) {
    mkdirSync(out, { recursive: true });
  }

  streets(keys);

  if (!check) writeFileSync(out + "version", version);
  console.log(keys.length, "street tiles and", selected.size, "survey streets");
}

void MeshoptEncoder.ready.then(bake);
