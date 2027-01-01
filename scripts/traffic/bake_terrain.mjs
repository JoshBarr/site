// Publish separately so the next street build still samples the survey.
// The browser only reads the finished tiles, including at underpasses.
import {
  copyFile,
  mkdir,
  readFile,
  writeFile,
  readdir,
  rm,
  stat,
} from "node:fs/promises";

import { createHash } from "node:crypto";
import { createJiti } from "jiti";
import sharp from "sharp";
import { probeTerrain, readBeds } from "./probes.mjs";

const load = createJiti(import.meta.url);

const { TileIndex, clearUnderpasses, CASTER_LEVEL } = load(
  "../../src/components/scene/terrain/manifest.ts"
);

const { cutRoadbed, overlaps, preserveSurvey } = load(
  "../../src/components/scene/terrain/roadbed.ts"
);

const { prepareGround, touchesBackdrop } = load(
  "../cities/wellington/terrain.ts"
);

const { levelGround, touchesLevel } = load(
  "../cities/wellington/levelGround.ts"
);

const src = "public/terrain";
const moves = "scripts/terrain/level.json";

// Survey grading and parked cars sample the regional surface before council cuts.
const regional = process.argv.includes("--regional");

const out = regional
  ? ".cache/traffic/wellington/base/terrain-baked"
  : ".cache/terrain/surface/terrain-baked";

const published = "public/terrain-baked";

/** The tiles that are evened, as they were before it (../terrain/level_ground.py). */
const uneven = out + "/uneven";

const council = regional ? null : await import("./wellington/terrain.mjs");
const manifest = JSON.parse(await readFile(src + "/manifest.json", "utf8"));
const index = new TileIndex(manifest);
const { encoding } = manifest;
const { samples } = index;
const streets = "public/roads/streets";

if (process.argv.includes("--if-needed") && (await current())) process.exit(0);

const { beds } = await readBeds(streets);

if (council) beds.push(...council.landings());

// Keep normal dev starts quick. Production always rebuilds and probes.
async function current() {
  const done = await stat(
    (regional ? out : published) + "/manifest.json"
  ).catch(() => null);

  if (!regional && !(await stat(out + "/manifest.json").catch(() => null)))
    return false;

  if (!done) return false;

  for (const path of [
    src,
    streets,
    ...(regional
      ? []
      : [
          "public/roads/wellington/cuts",
          "public/roads/wellington/cuts.json",
          "public/roads/wellington/landings.json",
        ]),
    "scripts/traffic/wellington/terrain.mjs",
    "scripts/terrain/planes.ts",
    "src/components/scene/terrain/planes.ts",
    import.meta.filename,
    "scripts/cities/wellington/terrain.ts",
    "scripts/cities/wellington/levelGround.ts",
    moves,
    "public/lakes/lakes.json",
    "src/city/wellington/world.json",
    "src/components/scene/port/wharfPlan.ts",
    "scripts/traffic/probes.mjs",
    "scripts/traffic/merges.mjs",
    "public/roads/roads.json",
    "src/components/scene/traffic/merges.ts",
    "src/components/scene/traffic/roads.ts",
    "src/components/scene/traffic/pavement.ts",
    "src/components/scene/terrain/manifest.ts",
    "src/components/scene/terrain/roadbed.ts",
  ]) {
    const files =
      path === src || path.endsWith("/cuts")
        ? (await readdir(path, { recursive: true })).map(
            (file) => path + "/" + file
          )
        : path === streets
          ? (await readdir(path))
              .filter((file) => file.endsWith(".json"))
              .map((file) => path + "/" + file)
          : [path];

    const times = await Promise.all(files.map((file) => stat(file)));

    if (times.some((t) => t.mtimeMs > done.mtimeMs)) return false;
  }

  return true;
}

let changed = 0,
  delta = 0;

async function bake(level, resolution, entry) {
  const [x, y] = entry;
  const tile = index.get(level, x, y);
  const nearby = beds.filter((bed) => overlaps(index, tile, bed));
  const file = `/${level}/${x}/${y}.webp`;
  await mkdir(`${out}/${level}/${x}`, { recursive: true });

  const patched = council?.hasCut(level, x, y);
  const evened = !regional && touchesLevel(index, tile);

  if (
    !patched &&
    !nearby.length &&
    resolution > 4 &&
    !evened &&
    !touchesBackdrop(index, tile)
  )
    return copyFile(src + file, out + file);

  const input = await readFile(src + file);

  const { data, info } = await sharp(input)
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (info.width !== samples || info.height < samples || info.channels < 3)
    throw Error("Invalid terrain tile " + file);
  const heights = new Uint8Array(samples * samples * 2);

  for (let i = 0, j = 0; i < heights.length; i += 2, j += info.channels) {
    heights[i] = data[j];
    heights[i + 1] = data[j + 1];
  }

  clearUnderpasses(index, tile, heights);

  for (const bed of nearby) cutRoadbed(index, tile, heights, bed);

  // Restrict only the road cuts to their resolution bands. Backdrop
  // boundaries must agree even on a parent that covers finer terrain.
  if (resolution > 4 && nearby.length) {
    for (let i = 0, j = 0; i < heights.length; i += 2, j += info.channels) {
      if (
        (heights[i] !== data[j] || heights[i + 1] !== data[j + 1]) &&
        preserveSurvey(index, tile, i / 2)
      ) {
        heights[i] = data[j];
        heights[i + 1] = data[j + 1];
      }
    }
  }

  prepareGround(index, tile, heights, regional);

  // Preserve the relief, building mask and kerb field byte for byte.
  let edited = false;

  for (let i = 0, j = 0; i < heights.length; i += 2, j += info.channels) {
    if (heights[i] === data[j] && heights[i + 1] === data[j + 1]) continue;

    const h =
      (heights[i] * 256 + heights[i + 1]) / encoding.scale - encoding.offset;

    entry[2] = Math.min(entry[2], h);
    data[j] = heights[i];
    data[j + 1] = heights[i + 1];
    edited = true;
  }

  if (patched) {
    await council.applyCut(level, x, y, data, info);

    for (let i = 0; i < heights.length / 2; i++)
      entry[2] = Math.min(
        entry[2],
        data.readUInt16BE(i * 3) / encoding.scale - encoding.offset
      );
  }

  // Last, as it's worked out from the ground with the streets cut into it, which
  // is kept for that.
  if (evened) {
    await mkdir(`${uneven}/${level}/${x}`, { recursive: true });
    await writeFile(
      uneven + file,
      await sharp(data, { raw: info })
        .webp({ lossless: true, quality: 100, effort: 0 })
        .toBuffer()
    );

    for (let i = 0, j = 0; i < heights.length; i += 2, j += info.channels) {
      heights[i] = data[j];
      heights[i + 1] = data[j + 1];
    }

    levelGround(
      index,
      tile,
      heights,
      (sample) => (data[sample * info.channels + 2] & 1) === 1
    );

    for (let i = 0, j = 0; i < heights.length; i += 2, j += info.channels) {
      if (heights[i] === data[j] && heights[i + 1] === data[j + 1]) continue;

      const h =
        (heights[i] * 256 + heights[i + 1]) / encoding.scale - encoding.offset;

      entry[2] = Math.min(entry[2], h);
      entry[3] = Math.max(entry[3], h);
      data[j] = heights[i];
      data[j + 1] = heights[i + 1];
      edited = true;
    }
  }

  if (!patched && !edited) return copyFile(src + file, out + file);

  // Only read back by the bakes, so quick to write matters and small doesn't:
  // a seventh of the time, for twice the size. publishTerrain packs it well.
  const encoded = await sharp(data, { raw: info })
    .webp({ lossless: true, quality: 100, effort: 0 })
    .toBuffer();

  if (!(await sharp(encoded).raw().toBuffer()).equals(data))
    throw Error("Lossy terrain " + file);
  await writeFile(out + file, encoded);
  changed++;
  delta += encoded.length - input.length;
}

if (!regional) await rm(uneven, { recursive: true, force: true });

const jobs = manifest.levels.flatMap(({ level, resolution, tiles }) =>
  tiles.map((entry) => () => bake(level, resolution, entry))
);

let next = 0;

await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (next < jobs.length) await jobs[next++]();
  })
);

for (const file of ["water.png", "landcover.png", "shore.png"])
  await copyFile(src + "/" + file, out + "/" + file);

manifest.roadbedsBaked = true;

delete manifest.roadCuts;

const issues = [];
const stats = await probeTerrain(manifest, beds, issues, out);

console.log({ changed, delta, ...stats });

if (issues.length)
  throw Error("Road covered by baked terrain: " + JSON.stringify(issues[0]));

await writeFile(out + "/manifest.json", JSON.stringify(manifest));

// Keep the full working raster private. Authoring tools need its RGB layout.
if (!regional) {
  const { publishTerrain } = load("../terrain/planes.ts");
  const versions = {};

  const files = manifest.levels.flatMap(({ level, tiles }) =>
    tiles.map(([x, y]) => [level, x, y].join("/"))
  );

  let cursor = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (cursor < files.length) {
        const key = files[cursor++];
        const name = "/" + key + ".webp";
        await mkdir(published + name.slice(0, name.lastIndexOf("/")), {
          recursive: true,
        });
        versions[key] = await publishTerrain(
          out + name,
          published + name,
          samples,
          index.tileSize(Number(key.split("/")[0])) / manifest.tileCells
        );
      }
    })
  );

  for (const file of ["water.png", "landcover.png", "shore.png"])
    await copyFile(out + "/" + file, published + "/" + file);
  manifest.versions = Object.fromEntries(
    files.map((key) => [key, versions[key]])
  );
  const verified = await probeTerrain(manifest, beds, issues, published);

  if (issues.length)
    throw Error("Road covered after packing: " + JSON.stringify(issues[0]));
  console.log("Published terrain", verified);

  // All shadow casters are streamed on every visit. Bundle consecutive
  // tiles in small groups while keeping the worker's WebP decode unchanged.
  manifest.casterPages = [];
  const casters = files.filter((key) => key.startsWith(CASTER_LEVEL + "/"));

  for (let i = 0; i < casters.length; i += 10) {
    const keys = casters.slice(i, i + 10);

    const parts = await Promise.all(
      keys.map((key) => readFile(published + "/" + key + ".webp"))
    );

    const ranges = {};
    let cursor = 0;

    for (const [j, key] of keys.entries()) {
      const end = cursor + parts[j].length;
      ranges[key] = [cursor, end];
      cursor = end;
    }

    const bytes = Buffer.concat(parts);

    const version = createHash("sha256")
      .update(bytes)
      .digest("hex")
      .slice(0, 12);

    await writeFile(
      published + "/caster-" + manifest.casterPages.length + ".bin",
      bytes
    );
    manifest.casterPages.push({ version, ranges });
  }

  await writeFile(published + "/manifest.json", JSON.stringify(manifest));
  console.log(files.length, "terrain tiles verified");
}
