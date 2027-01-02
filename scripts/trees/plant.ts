import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { compressTile } from "../assets/transport.mjs";
import { gunzipSync } from "node:zlib";
import sharp from "sharp";
import { resolvePlant } from "../cities/wellington/understorey";
import { clearPage, decodeCleared } from "../cities/wellington/shrubClearance";
import { groundSampler, terrainFiles, terrainRoot } from "./ground";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { RailNetwork } from "../../src/components/scene/trains/network";
import {
  undergrowth,
  surveyed,
} from "../../src/components/scene/trees/understorey";
import type { DetailManifest } from "../../src/components/scene/details/types";
import type { Shelter } from "../../src/components/scene/traffic/busShelters";
import { SITE, POOL } from "../cities/wellington/bucket";
import { ashoreClearings } from "../cities/wellington/hardstand";
import { SQUARE_OUTLINES } from "../cities/wellington/squares/plans";
import { streetClearings } from "../cities/wellington/street";
import { suburbClearings } from "../cities/wellington/suburbs";
import { hardGround } from "../cities/wellington/suburbs/ground";
import { bareGrounds, SUBURBS } from "../cities/wellington/suburbs/plans";
import { WATERFRONT_ORIGIN } from "../../src/components/scene/port/wharfPlan";
import { nztmToWorld } from "../../src/components/scene/terrain/manifest";

const root = "public/trees/";
const out = root + "understorey/placed/";
const survey = "public/roads/wellington/";
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const index = new TileIndex(json(terrainRoot + "/manifest.json"));
const network = new RailNetwork(json("public/rail/network.json"), index);

const surveyCells = decodeCleared(
  new Uint8Array(gunzipSync(readFileSync(survey + "shrubs.bin"))).buffer
);

type Clearing = [number, number, number];

const [bx, bz] = nztmToWorld(index.manifest, ...SITE);

const pool: Clearing = [
  bx + POOL.reduce((s, [e]) => s + e, 0) / POOL.length,
  bz - POOL.reduce((s, [, n]) => s + n, 0) / POOL.length,
  5,
];

const details: DetailManifest = json("public/scenery/details/manifest.json");
const clearings: Clearing[] = [...details.clearings, pool];
const shelters: Shelter[] = json(survey + "manifest.json").survey.shelters;

for (const [, x, , z, , width, depth] of shelters)
  clearings.push([x, z, Math.hypot(width, depth) / 2]);

const [e0, n0] = WATERFRONT_ORIGIN;

for (const [e, n, r] of [
  ...streetClearings,
  ...suburbClearings(),
  ...ashoreClearings(),
]) {
  const [x, z] = nztmToWorld(index.manifest, e0 + e, n0 + n);
  clearings.push([x, z, r]);
}

/** The suburbs' paths, courts and car parks. */
const laid = hardGround(SUBURBS);

/** The city's squares, whose own models have their planting, and the yards that
 * haven't any. */
const squares = [...SQUARE_OUTLINES, ...bareGrounds()].map((outline) =>
  outline.map(([e, n]) => nztmToWorld(index.manifest, e, n))
);

const crosses = (x: number, z: number, [a, b]: number[], [c, d]: number[]) =>
  b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a;

const within = (outline: number[][], x: number, z: number) =>
  outline.filter((p, i) => crosses(x, z, p, outline[(i + 1) % outline.length]))
    .length %
    2 ===
  1;

type Ground = Awaited<ReturnType<typeof groundSampler>>;

// Two byte planes per tile, one for measured shrubs and one for clumps.
// Habitat takes precedence even if its clump fails clearance.
const CELLS = 256 * 256;

function chunk(
  g: Ground,
  cx: number,
  cz: number,
  bush: Uint8Array,
  low: Uint8Array,
  areas: Clearing[],
  bytes: Uint8Array
) {
  const x0 = cx * 64,
    z0 = cz * 64;

  const nearby = areas.filter(
    ([x, z, r]) => Math.hypot(x0 + 32 - x, z0 + 32 - z) < r + 51
  );

  const beside = squares.filter((outline) =>
    [0, 1].every((k) => {
      const all = outline.map((p) => p[k]);
      const from = k ? z0 : x0;

      return Math.min(...all) < from + 64 && Math.max(...all) > from;
    })
  );

  const rail = network.candidates(x0 + 32, z0 + 32, null, 64).length > 0;

  for (let i = 0; i < 256; i++) {
    const gx = cx * 16 + (i & 15),
      gz = cz * 16 + (i >> 4);

    const cell = (gz & 1023) * 1024 + (gx & 1023);

    const habitat = bush[cell],
      sample = low[cell];

    if (!habitat && !sample) continue;

    const k = (gz & 255) * 256 + (gx & 255);

    for (let layer = 0; layer < 2; layer++) {
      if (layer ? !habitat : habitat || !sample) continue;

      const code = layer ? resolvePlant(habitat, gx, gz) : sample;
      const p = layer ? undergrowth(code, gx, gz) : surveyed(code, gx, gz);

      if (!p) continue;

      const x = (gx + p.x) * 4,
        z = (gz + p.z) * 4;

      const y = g.height(x, z);

      if (
        !(y >= 0.5 * VERTICAL_SCALE) ||
        !g.clear(x, z, p.radius * (layer ? 0.7 : 0.6))
      )
        continue;

      if (
        nearby.some(
          ([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < (p.radius + r) ** 2
        )
      )
        continue;

      if (laid(x, z) || beside.some((outline) => within(outline, x, z)))
        continue;

      if (
        rail &&
        network
          .candidates(x, z, null, 2 + p.radius)
          .some(({ snap }) => Math.abs(snap.y - y) < 3)
      )
        continue;
      bytes[layer * CELLS + k] = code;
    }
  }
}

function tile(
  g: Ground,
  x: number,
  z: number,
  bush: Uint8Array,
  low: Uint8Array,
  areas: Clearing[]
) {
  const bytes = new Uint8Array(2 * CELLS);

  const nearby = areas.filter(
    ([a, b, r]) => Math.hypot(x * 1024 + 512 - a, z * 1024 + 512 - b) < r + 740
  );

  for (let i = 0; i < 256; i++)
    chunk(g, x * 16 + (i & 15), z * 16 + (i >> 4), bush, low, nearby, bytes);

  return compressTile(bytes);
}

const check = process.argv.includes("--check");

async function publish(path: string, data: Buffer) {
  if (check) {
    if (!(await readFile(out + path)).equals(data))
      throw Error("Stale planting " + path);
  } else await writeFile(out + path, data);
}

async function channel(path: string) {
  if (!existsSync(path)) return Buffer.alloc(1024 * 1024);

  const { data, info } = await sharp(path)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (info.width !== 1024 || info.height !== 1024 || info.channels !== 1)
    throw Error("Invalid plant page " + path);

  return data;
}

interface Page {
  hash: string;
  keys: string[];
}

async function bake() {
  const keys = new Set<string>([
    ...json(root + "shrubs/index.json"),
    ...json(root + "understorey/index.json"),
  ]);

  const previous: Record<string, Page> = existsSync(out + "versions.json")
    ? json(out + "versions.json")
    : {};

  const versions: Record<string, Page> = {};
  const recipe = createHash("sha256");

  for (const path of [
    "scripts/trees/plant.ts",
    "scripts/assets/transport.mjs",
    "scripts/trees/ground.ts",
    "scripts/cities/wellington/understorey.ts",
    "scripts/cities/wellington/shrubClearance.ts",
    "scripts/cities/wellington/bucket.ts",
    "src/components/scene/random.ts",
    "src/components/scene/trees/understorey.ts",
    "src/components/scene/vegetation/shrubs.ts",
    "src/components/scene/vegetation/undergrowth.ts",
    "src/components/scene/terrain/scale.ts",
    "src/components/scene/terrain/sampleHeight.ts",
    "src/components/scene/trains/network.ts",
    terrainRoot + "/manifest.json",
    "public/rail/network.json",
    survey + "shrubs.bin",
  ])
    recipe.update(await readFile(path));
  recipe.update(JSON.stringify([clearings, squares]));

  if (!check) await mkdir(out, { recursive: true });
  let changed = 0;

  for (const key of keys) {
    const [px, pz] = key.split("_").map(Number);

    const base = terrainFiles(index, px, pz);

    const sources = [
      root + "understorey/" + key + ".png",
      root + "shrubs/" + key + ".png",
    ];

    const hash = recipe.copy();

    for (const path of [
      ...sources,
      ...Array.from(new Set(base.values()), (name) => terrainRoot + "/" + name),
    ]) {
      const file = await stat(path).catch(() => null);
      hash.update(path + " " + file?.size + " " + file?.mtimeMs);
    }

    const digest = hash.digest("hex");
    const old = previous[key];

    if (
      !check &&
      old?.hash === digest &&
      old.keys.every((k) => existsSync(out + k + ".bin"))
    ) {
      versions[key] = old;
      continue;
    }

    const page: Page = { hash: digest, keys: [] };
    versions[key] = page;
    const [bush, low] = await Promise.all(sources.map(channel));
    const cleared = clearPage(low, surveyCells, px, pz);
    const g = await groundSampler(index, base);

    const half = index.manifest.rootSize / 2048;

    const x0 = px * 4 - half,
      z0 = pz * 4 - half;

    for (let j = 0; j < 16; j++) {
      const x = x0 + (j & 3),
        z = z0 + (j >> 2),
        name = x + "_" + z;

      const bytes = tile(g, x, z, bush, cleared, clearings);

      if (bytes.equals(empty)) continue;
      await publish(name + ".bin", bytes);
      page.keys.push(name);
    }

    if (++changed % 10 === 0) console.log(changed, "source pages prepared");
  }

  const list = Object.values(versions);

  const tiles = list.flatMap((p) => p.keys);

  await publish("index.json", Buffer.from(JSON.stringify({ tiles })));

  if (!check) await writeFile(out + "versions.json", JSON.stringify(versions));
  console.log(tiles.length, "plant tiles,", changed, "pages processed");
}

const empty = compressTile(Buffer.alloc(2 * CELLS));

void bake();
