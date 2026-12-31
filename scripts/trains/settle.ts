// Lays the sidings that run along or across a street flush with it, as they
// are on the wharves, and flags them as street track in
// public/rail/network.json. A running line crosses a street the other way
// about: on ballast, with a deck up to it (build_crossings.mjs).
//
//   npx jiti scripts/trains/settle.ts [--check]
//
// Run it after build_rail.mjs, which knows only the bare earth, and after
// `npm run bake:terrain` or anything that changes the height of a street with rails in it. It reads the
// roads and ground as the scene draws them, and nothing's fetched. With
// --check it writes nothing, and fails if it would have.
import { readFileSync, writeFileSync } from "node:fs";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import {
  type NetworkFile,
  STREET_BED,
} from "../../src/components/scene/trains/network";
import { levelsAt } from "../buses/levels";
import { createGroundSampler } from "../lib/geo.mjs";
import { terrainRoot } from "../trees/ground";
import { type Place, settle } from "./streetTrack";

const OUT = "public/rail/network.json";
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

const file: NetworkFile = json(OUT);
const { crossings } = json("public/rail/crossings.json");
const { manifest, groundHeight } = await createGroundSampler(terrainRoot);
const [east, north] = manifest.origin;

/** A road this far from the bare earth, m, goes over or under the track. */
const CLEAR = 0.5;

/** What's drawn at a place, and whether that's a street. */
async function surface(places: Place[]) {
  const roads = await levelsAt(places.map(([e, n]) => [e - east, north - n]));

  return Promise.all(
    places.map(async ([e, n], i) => {
      const ground = ((await groundHeight(e, n)) ?? 0) * VERTICAL_SCALE;
      const road = roads[i].find((y) => Math.abs(y - ground) < CLEAR);

      return { y: road ?? ground, street: road !== undefined };
    })
  );
}

const settled = await settle(
  file,
  surface,
  crossings.map(({ at }: { at: number[] }) => at),
  { bed: STREET_BED, scale: VERTICAL_SCALE }
);

if (JSON.stringify(settled) === JSON.stringify(file)) {
  console.log("no change");
} else if (process.argv.includes("--check")) {
  throw Error("Rebuild " + OUT + " with npx jiti scripts/trains/settle.ts");
} else {
  writeFileSync(OUT, JSON.stringify(settled));
  const { street } = settled.flags;
  const laid = settled.ways.filter(([flags]) => flags & street!);
  console.log(laid.length, "sidings laid in streets");
}
