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
//
//   npx jiti scripts/trees/found.ts seeds   what was surveyed, for measure.py
//   npx jiti scripts/trees/found.ts again   and its answer, in trees.json
//
// Those keep what's been added by hand, at the size it's measured to be.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  TREE_BYTES,
  TreeIndex,
  bandEnd,
  groundOf,
  type TreesManifest,
  type TreeTile,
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
import { LEVEL, deckBeside, fit, readFits } from "./fits";
import { leftOut, readMeasured, stood } from "./measured";
import {
  byHand,
  centreTrees,
  clearCourts,
  goneFrom,
  goneTrees,
  isClear,
  replacedBy,
  tracedTrees,
  treesInSuburbs,
} from "./traced";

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

/** And when it's been measured where one ends and the next starts. */
const MEASURED_APART = 0.3;
const MEASURED_LEAST = 1;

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

/** Each of the survey's tiles over the city, with its trees as they were
 * surveyed. */
function* surveyed() {
  const { bands } = manifest;

  for (const tile of new TreeIndex(manifest).tiles) {
    const [west, north] = [tile.minX + EAST, NORTH - tile.minZ];

    if (
      west > CITY[2] ||
      west + tile.size < CITY[0] ||
      north < CITY[1] ||
      north - tile.size > CITY[3]
    )
      continue;

    const parts = bands.flatMap((fraction, band) => {
      const start = band ? bandEnd(tile.count, bands[band - 1]) : 0;

      return bandEnd(tile.count, fraction) > start
        ? [readFileSync(`public/trees/${band}/${tile.key}.bin`)]
        : [];
    });

    const bytes = Buffer.concat(parts);

    yield {
      tile,
      bytes,
      raw: new Uint16Array(new Uint8Array(bytes).buffer),
      onRoads: manifest.roadExclusions[tile.key] ?? [],
    };
  }
}

/** A tree's place, ground, height, radius and kind. */
function told(data: Uint16Array, i: number, tile: TreeTile) {
  const { encoding } = manifest;
  const at = (i * TREE_BYTES) / 2;

  return [
    tile.minX + EAST + (data[at] * tile.size) / 65535,
    NORTH - tile.minZ - (data[at + 1] * tile.size) / 65535,
    groundOf(data[at + 2], encoding),
    (data[at + 3] >> 8) * encoding.heightStep,
    (data[at + 3] & 0xff) * encoding.radiusStep,
    data[at + 2] >> (16 - (encoding.kindBits ?? 0)),
  ];
}

/** Each tree that's drawn: where, its ground, height, radius and kind, and if
 * it's the survey's. With `cleared`, not the ones the suburbs' files take out. */
function drawn(cleared = false) {
  const out: number[] = [];
  const gone = cleared ? goneTrees(manifest.origin) : [];
  const changes = { ...readMeasured(manifest.version), ...readFits() };

  for (const { tile, bytes, raw, onRoads } of surveyed()) {
    const now = stood(bytes, 0, tile, changes, manifest.encoding.kindBits);

    const not = new Set([
      ...onRoads,
      ...leftOut(tile.key, changes),
      ...goneFrom(over(tile, gone), [raw, now], tile),
    ]);

    for (let i = 0; i < tile.count; i++)
      if (!not.has(i)) out.push(...told(now, i, tile), 1);
  }

  for (const t of tracedTrees(manifest.origin, centreTrees()))
    out.push(t.x + EAST, NORTH - t.z, t.ground, t.height, t.radius, t.kind, 0);

  return out;
}

function list() {
  const out = drawn();
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(CACHE + "drawn.f64", new Float64Array(out));
  console.log(out.length / 7, "trees drawn");
}

/** The places that reach into a tile. */
const over = <T extends { x: number; z: number; radius: number }>(
  tile: TreeTile,
  places: T[]
) =>
  places.filter(
    ({ x, z, radius }) =>
      Math.abs(x - tile.minX - tile.size / 2) < tile.size / 2 + radius &&
      Math.abs(z - tile.minZ - tile.size / 2) < tile.size / 2 + radius
  );

/** Every tree for measure.py, which has the order of these: the survey's as it
 * found them, with each one's tile and place in it, and then the others. */
function seeds() {
  const placed = byHand(manifest.origin);
  const seen = tracedTrees(manifest.origin, treesInSuburbs().found);

  const gone = [...goneTrees(manifest.origin), ...clearCourts(manifest.origin)];
  const out: number[] = [];

  for (const { tile, raw, onRoads } of surveyed()) {
    const not = new Set([
      ...onRoads,
      ...replacedBy(over(tile, placed), [raw], tile),
      ...goneFrom(over(tile, gone), [raw], tile),
    ]);

    for (let i = 0; i < tile.count; i++)
      if (!not.has(i)) out.push(...told(raw, i, tile), 0, tile.x, tile.y, i);
  }

  for (const [i, t] of [...placed, ...seen].entries()) {
    out.push(t.x + EAST, NORTH - t.z, t.ground, t.height, t.radius, t.kind);
    out.push(i < placed.length ? 2 : 1, 0, 0, i);
  }

  mkdirSync(CACHE, { recursive: true });
  writeFileSync(CACHE + "seeds.f64", new Float64Array(out));
  writeFileSync(
    CACHE + "kinds.json",
    JSON.stringify(SPECIES.map(({ name }) => name))
  );
  console.log(out.length / 10, "trees to measure");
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

  /** Whether a crown here would be one that's there already: nearer it than a
   * share of the two together, and `least` m. */
  taken(
    e: number,
    n: number,
    radius: number,
    share = APART,
    least = APART_LEAST
  ) {
    for (let i = -20; i <= 20; i += 10)
      for (let j = -20; j <= 20; j += 10)
        for (const [x, y, r] of this.near.get(this.key(e + i, n + j)) ?? [])
          if (Math.hypot(x - e, y - n) < Math.max((r + radius) * share, least))
            return true;

    return false;
  }
}

const KINDS = new Set(SPECIES.map(({ name }) => name));

const tenth = (v: number) => Math.round(v * 10) / 10;

/** What find_missing.py chose, and the city's trees without those that've gone. */
function chosen() {
  const found: { trees: Found[]; gone: [number, number, number][] } =
    JSON.parse(readFileSync(CACHE + "chosen.json", "utf8"));

  const standing = new Standing();
  const gone = new Set(found.gone.map(([e, n]) => tenth(e) + "_" + tenth(n)));

  const trees = new Float64Array(
    new Uint8Array(readFileSync(CACHE + "drawn.f64")).buffer
  );

  for (let i = 0; i < trees.length; i += 7)
    if (!gone.has(tenth(trees[i]) + "_" + tenth(trees[i + 1])))
      standing.put(trees[i], trees[i + 1], trees[i + 4]);

  return { ...found, standing, near: [APART, APART_LEAST] as const };
}

/** And what measure.py made of the ones that are in trees.json already. */
function again() {
  const onCourt = isClear(clearCourts(manifest.origin));

  const measured: Found[] = JSON.parse(
    readFileSync(CACHE + "again.json", "utf8")
  );

  const trees = measured
    .filter(([e, n]) => !onCourt(e - EAST, NORTH - n))
    // The biggest first: where two are one, that's it.
    .sort((a, b) => b[3] - a[3]);

  const standing = new Standing();
  const all = drawn(true);

  for (let i = 0; i < all.length; i += 7)
    standing.put(all[i], all[i + 1], all[i + 4]);

  return {
    trees,
    gone: null,
    standing,
    near: [MEASURED_APART, MEASURED_LEAST] as const,
  };
}

async function place({
  trees: all,
  gone,
  standing,
  near,
}: ReturnType<typeof chosen> | ReturnType<typeof again>) {
  const squares = new Map<string, Found[]>();

  for (const tree of all) {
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

      if (standing.taken(east, north, wide, ...near)) {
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

  if (gone)
    console.log(
      gone.length,
      "taken out",
      write(
        "gone.json",
        gone.map((row) => row.map(tenth))
      )
    );
}

const [, , mode] = process.argv;

if (mode === "list") list();
else if (mode === "seeds") seeds();
else void place(mode === "again" ? again() : chosen());
