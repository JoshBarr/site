// Stands the trees find_missing.py sees in the 2025 photos, and the ones
// OpenStreetMap has that the scene hasn't, on the ground as it's drawn, each
// with the room there is for it between the roofs and off the roads.
//
//   npx jiti scripts/trees/found.ts list    what's drawn now, for it to read
//   npx jiti scripts/trees/found.ts         a minute or two
//
// Writes trees.json and gone.json for each suburb
// (scripts/cities/wellington/suburbs), which pack.ts puts in and takes out.
// What's been added to those by hand is lost if this is run again: it only has
// to be if the photos or the survey are new.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  TREE_BYTES,
  TreeIndex,
  bandEnd,
  groundOf,
  type TreesManifest,
} from "../../src/components/scene/trees/manifest";
import { SPECIES } from "../../src/components/scene/trees/species";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { suburbAt } from "../cities/wellington/suburbs/where";
import { createGroundSampler } from "../lib/geo.mjs";
import {
  CELL,
  NONE,
  Plan,
  SQUARE,
  models,
  nearest,
  railway,
  roads,
  roofs,
  tilesOver,
} from "../placement/drawn";
import {
  LEVEL,
  crowdedOut,
  deckBeside,
  fit,
  moveTrees,
  readFits,
} from "./fits";
import { centreTrees, tracedTrees } from "./traced";

const CACHE = ".cache/trees/found/";
const SUBURBS = "scripts/cities/wellington/suburbs/";

/** The city, NZTM: west, south, east, north. */
const CITY = [1740000, 5419000, 1758600, 5445000];

/** A crown can reach this far out of its square, m. */
const MARGIN = 16;

/** Ground lower than this is the beach, or the sea, m. */
const LOWEST = 0.4;

/** Crowns nearer than this share of the two together are one tree. */
const APART = 0.55;
const APART_LEAST = 1.8;

type Found = [
  east: number,
  north: number,
  height: number,
  radius: number,
  kind: string,
];

const manifest: TreesManifest & { roadExclusions: Record<string, number[]> } =
  JSON.parse(readFileSync("public/roads/wellington/trees.json", "utf8"));

const [EAST, NORTH] = manifest.origin;

/** Each tree that's drawn: where, its ground, height, radius and kind, and if
 * it's the survey's. */
function list() {
  const { encoding, bands } = manifest;
  const { fits } = readFits();
  const out: number[] = [];

  for (const tile of new TreeIndex(manifest).tiles) {
    const [west, north] = [tile.minX + EAST, NORTH - tile.minZ];

    if (
      west > CITY[2] ||
      west + tile.size < CITY[0] ||
      north < CITY[1] ||
      north - tile.size > CITY[3]
    )
      continue;

    const moves = fits.tiles[tile.key];

    const left = new Set([
      ...(manifest.roadExclusions[tile.key] ?? []),
      ...crowdedOut(moves),
    ]);

    let start = 0;

    for (const [band, fraction] of bands.entries()) {
      const end = bandEnd(tile.count, fraction);

      if (end === start) continue;
      const bytes = readFileSync(`public/trees/${band}/${tile.key}.bin`);
      const own = new Uint16Array(new Uint8Array(bytes).buffer);
      const data = moveTrees(own, start, tile.size, moves);

      for (let i = 0; i < data.length; i += TREE_BYTES / 2) {
        if (left.has(start + i / (TREE_BYTES / 2))) continue;
        out.push(
          west + (data[i] * tile.size) / 65535,
          north - (data[i + 1] * tile.size) / 65535,
          groundOf(data[i + 2], encoding),
          (data[i + 3] >> 8) * encoding.heightStep,
          (data[i + 3] & 0xff) * encoding.radiusStep,
          data[i + 2] >> (16 - (encoding.kindBits ?? 0)),
          1
        );
      }

      start = end;
    }
  }

  for (const t of tracedTrees(manifest.origin, centreTrees()))
    out.push(t.x + EAST, NORTH - t.z, t.ground, t.height, t.radius, t.kind, 0);

  mkdirSync(CACHE, { recursive: true });
  writeFileSync(CACHE + "drawn.f64", new Float64Array(out));
  console.log(out.length / 7, "trees drawn");
}

/** A place in the city's own trees, by 10 m square. */
class Standing {
  private readonly near = new Map<string, [number, number, number][]>();

  private key = (e: number, n: number) =>
    Math.floor(e / 10) + "_" + Math.floor(n / 10);

  put(e: number, n: number, radius: number) {
    const key = this.key(e, n);
    this.near.set(key, [...(this.near.get(key) ?? []), [e, n, radius]]);
  }

  /** Whether a crown here would be one that's there already. */
  taken(e: number, n: number, radius: number) {
    for (let i = -20; i <= 20; i += 10)
      for (let j = -20; j <= 20; j += 10)
        for (const [x, y, r] of this.near.get(this.key(e + i, n + j)) ?? [])
          if (
            Math.hypot(x - e, y - n) <
            Math.max((r + radius) * APART, APART_LEAST)
          )
            return true;

    return false;
  }
}

const KINDS = new Set(SPECIES.map(({ name }) => name));

const tenth = (v: number) => Math.round(v * 10) / 10;

async function place() {
  const chosen: { trees: Found[]; gone: [number, number, number][] } =
    JSON.parse(readFileSync(CACHE + "chosen.json", "utf8"));

  const standing = new Standing();
  const gone = new Set(chosen.gone.map(([e, n]) => tenth(e) + "_" + tenth(n)));

  const drawn = new Float64Array(
    new Uint8Array(readFileSync(CACHE + "drawn.f64")).buffer
  );

  for (let i = 0; i < drawn.length; i += 7)
    if (!gone.has(tenth(drawn[i]) + "_" + tenth(drawn[i + 1])))
      standing.put(drawn[i], drawn[i + 1], drawn[i + 4]);

  const squares = new Map<string, Found[]>();

  for (const tree of chosen.trees) {
    const key = [
      Math.floor((tree[0] - EAST) / SQUARE),
      Math.floor((NORTH - tree[1]) / SQUARE),
    ].join("_");

    squares.set(key, [...(squares.get(key) ?? []), tree]);
  }

  const ground = await createGroundSampler(
    ".cache/terrain/surface/terrain-baked"
  );

  const rows: (string | number)[][] = [];
  const lost = { "no room": 0, "there already": 0, "off the land": 0 };

  for (const [key, trees] of squares) {
    const [x, z] = key.split("_").map(Number);
    const plan = new Plan(x, z, MARGIN);
    const top = roofs(plan, await tilesOver(plan));
    models(plan, top);
    const seal = await roads(plan);
    railway(plan, seal);

    for (const [e, n, height, radius, kind] of trees) {
      if (!KINDS.has(kind)) throw Error("No kind of tree called " + kind);
      const up = await ground.groundHeight(e, n);

      if (up === null || up === undefined || up < LOWEST) {
        lost["off the land"]++;
        continue;
      }

      const base = up * VERTICAL_SCALE;
      const stand = { x: e - EAST, z: NORTH - n, ground: base, height, radius };

      const room = fit(stand, {
        cell: CELL,
        roof: (px, pz) => {
          const cell = plan.cell(px, pz);

          return cell < 0
            ? NONE
            : Math.max(
                top[cell],
                deckBeside(stand, seal.high[cell]),
                deckBeside(stand, seal.low[cell])
              );
        },
        road: (px, pz) => {
          const cell = plan.cell(px, pz);

          if (cell < 0) return false;
          const road = nearest(seal, cell, base);

          return road !== NONE && Math.abs(road - base) < LEVEL;
        },
      });

      if (room && !room.radius) {
        lost["no room"]++;
        continue;
      }

      const [east, north] = [e + (room?.dx ?? 0), n - (room?.dz ?? 0)];
      const wide = room?.radius ?? radius;

      if (standing.taken(east, north, wide)) {
        lost["there already"]++;
        continue;
      }

      // Moved clear of a road by the sea, it can be over the wall.
      const foot = room ? ((await ground.groundHeight(east, north)) ?? up) : up;

      if (foot < LOWEST) {
        lost["off the land"]++;
        continue;
      }

      standing.put(east, north, wide);

      rows.push([
        tenth(east),
        tenth(north),
        Math.round(foot * 100) / 100,
        tenth(height),
        tenth(wide),
        kind,
      ]);
    }
  }

  const write = (file: string, all: (string | number)[][]) => {
    const suburbs = new Map<string, (string | number)[][]>();

    for (const row of all) {
      const suburb = suburbAt(Number(row[0]), Number(row[1]));

      if (suburb) suburbs.set(suburb, [...(suburbs.get(suburb) ?? []), row]);
    }

    for (const [suburb, own] of suburbs) {
      mkdirSync(SUBURBS + suburb, { recursive: true });
      // North to south, so neighbours are near each other in the file.
      own.sort((a, b) => Number(b[1]) - Number(a[1]));
      writeFileSync(
        SUBURBS + suburb + "/" + file,
        "[\n" +
          own.map((row) => "  " + JSON.stringify(row)).join(",\n") +
          "\n]\n"
      );
    }

    return Object.fromEntries(
      [...suburbs].map(([id, own]) => [id, own.length])
    );
  };

  console.log(rows.length, "trees put in; left out:", lost);
  console.log(write("trees.json", rows));
  console.log(
    chosen.gone.length,
    "taken out",
    write(
      "gone.json",
      chosen.gone.map((row) => row.map(tenth))
    )
  );
}

void (process.argv[2] === "list" ? list() : place());
