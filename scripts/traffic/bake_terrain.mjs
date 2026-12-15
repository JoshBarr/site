// Publish separately so the next street build still samples the survey.
// The browser only reads the finished tiles, including at underpasses.
import {
  copyFile,
  mkdir,
  readFile,
  writeFile,
  readdir,
  stat,
} from "node:fs/promises";
import { createJiti } from "jiti";
import sharp from "sharp";
import { probeTerrain, readBeds } from "./probes.mjs";

const load = createJiti(import.meta.url);

const { TileIndex, clearUnderpasses } = load(
  "../../src/components/scene/terrain/manifest.ts"
);

const { cutRoadbed, overlaps, preserveSurvey } = load(
  "../../src/components/scene/terrain/roadbed.ts"
);

const src = "public/terrain";
const out = "public/terrain-baked";
const manifest = JSON.parse(await readFile(src + "/manifest.json", "utf8"));
const index = new TileIndex(manifest);
const { encoding } = manifest;
const { samples } = index;
const streets = "public/roads/streets";

if (process.argv.includes("--if-needed") && (await current())) process.exit(0);

const { beds } = await readBeds(streets);

// Keep normal dev starts quick. Production always rebuilds and probes.
async function current() {
  const done = await stat(out + "/manifest.json").catch(() => null);

  if (!done) return false;

  for (const path of [
    src,
    streets,
    import.meta.filename,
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
      path === src || path === streets
        ? (await readdir(path, { recursive: true })).map(
            (file) => path + "/" + file
          )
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

  if (!nearby.length && resolution > 4) return copyFile(src + file, out + file);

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

  // Preserve the relief, building mask and kerb field byte for byte.
  let edited = false;

  for (let i = 0, j = 0; i < heights.length; i += 2, j += info.channels) {
    if (heights[i] === data[j] && heights[i + 1] === data[j + 1]) continue;

    if (preserveSurvey(index, tile, i / 2)) continue;

    const h =
      (heights[i] * 256 + heights[i + 1]) / encoding.scale - encoding.offset;

    entry[2] = Math.min(entry[2], h);
    data[j] = heights[i];
    data[j + 1] = heights[i + 1];
    edited = true;
  }

  if (!edited) return copyFile(src + file, out + file);

  const encoded = await sharp(data, { raw: info })
    .webp({ lossless: true, quality: 100, effort: 2 })
    .toBuffer();

  if (!(await sharp(encoded).raw().toBuffer()).equals(data))
    throw Error("Lossy terrain " + file);
  await writeFile(out + file, encoded);
  changed++;
  delta += encoded.length - input.length;
}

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
