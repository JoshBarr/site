// Convert tracked survey intermediates to the static files the browser reads.
//
//   node scripts/buildings/bake.mjs
//   node scripts/buildings/bake.mjs --plain
//
// Wellington City's finest tiles get the windows, doors, garages and verandahs
// read off photos of their walls (fronts/). `--plain` leaves those out, for
// reading more walls (fronts/walls.mjs), and writes to .cache/fronts/plain.
import { compressTile } from "../assets/transport.mjs";
import { drawFronts, tally } from "./fronts/draw.mjs";
import { frontFiles, readFronts } from "./fronts/place.mjs";
import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url);

const { blocked, clearStreetObstructions } = load(
  "../cities/wellington/roadClearance.ts"
);

const {
  prepareBuildingTile,
  streetVariant,
  compactShell,
  compactWindows,
  splitSkyline,
} = load("./prepare.ts");

const { bakeLandmarks } = load("./landmarks.ts");
const { landmarks } = load("../cities/wellington/landmarks.ts");

const src = "public/buildings";
const plain = process.argv.includes("--plain");
const out = plain ? ".cache/fronts/plain" : "public/buildings-baked";
const manifest = JSON.parse(await readFile(src + "/manifest.json", "utf8"));

const modified = (path) =>
  stat(path).then(
    (s) => s.mtimeMs,
    () => 0
  );

const inputs = [
  import.meta.filename,
  "scripts/assets/transport.mjs",
  "scripts/cities/wellington/roadClearance.ts",
  "public/roads/wellington/obstacles.json",
  "scripts/buildings/prepare.ts",
  "scripts/buildings/landmarks.ts",
  "scripts/cities/wellington/landmarks.ts",
  "scripts/cities/wellington/heroes.ts",
  "scripts/cities/wellington/character.ts",
  "scripts/cities/wellington/facade.ts",
  "src/components/scene/buildings/seed.ts",
  "src/components/scene/buildings/landmarkEncoding.ts",
  "src/components/scene/buildings/decode.ts",
  "src/components/scene/buildings/windowLayout.ts",
  "src/components/scene/shaderHash.ts",
  "src/components/scene/terrain/scale.ts",
  "scripts/buildings/window_study.mjs",
  "scripts/buildings/window_tiles.mjs",
  "scripts/buildings/fronts/draw.mjs",
  "scripts/buildings/fronts/place.mjs",
  "scripts/buildings/fronts/blocks.json",
  ...(await frontFiles()),
  src + "/manifest.json",
];

const coarsest = Math.min(...manifest.levels.map((l) => l.level));
const finest = Math.max(...manifest.levels.map((l) => l.level));

const jobs = manifest.levels.flatMap(({ level, tiles }) =>
  tiles.map((row) => ({ row, level, key: level + "/" + row[0] + "/" + row[1] }))
);

const grouped = new Set(
  jobs
    .filter(({ level, row }) => level === coarsest && !row[14])
    .map(({ key }) => key + ".bin")
);

async function current() {
  const done = await modified(out + "/manifest.json");

  if (
    !done ||
    (await Promise.all(inputs.map(modified))).some((t) => !t || t > done)
  )
    return false;

  const { pages } = JSON.parse(await readFile(out + "/manifest.json", "utf8"));

  if (!pages) return false;

  for (const page of pages)
    if (!(await modified(out + "/" + page.file))) return false;

  const files = jobs.flatMap(({ row, key }) =>
    row[14] ? [key + ".bin", key + ".win"] : [key + ".bin"]
  );

  return (
    await Promise.all(
      files.map(async (file) => {
        const time = await modified(src + "/" + file);

        return (
          time &&
          time <= done &&
          (grouped.has(file) || (await modified(out + "/" + file)) >= time)
        );
      })
    )
  ).every(Boolean);
}

if (process.argv.includes("--if-needed") && (await current())) process.exit(0);

const fingerprint = (bytes) =>
  createHash("sha1").update(bytes).digest().readUInt32BE();

const skyline = new Map();
const fronts = plain ? new Map() : await readFronts();

async function bake({ key, row, level }) {
  const file = await readFile(src + "/" + key + ".bin");

  let prepared = await prepareBuildingTile(
    new Uint8Array(file).buffer,
    manifest.encoding
  );

  let windows = row[14] && (await readFile(src + "/" + key + ".win"));
  const [x, y, minX, minZ, maxX, maxZ] = row;
  const frame = { minX, minZ, maxX, maxZ, encoding: manifest.encoding };

  if (
    windows &&
    (windows.readUInt32LE(4) !== row[13] ||
      fingerprint(file) !== row[13] ||
      fingerprint(windows) !== row[14])
  )
    throw Error("Stale window layout: " + key);

  async function publish(tile, metadata) {
    // Hash published bytes so a change of encoding also invalidates the CDN URL.
    const shell = compressTile(new Uint8Array(tile));
    const hash = fingerprint(shell);
    await mkdir(out + "/" + key.slice(0, key.lastIndexOf("/")), {
      recursive: true,
    });
    const path = out + "/" + key;
    await writeFile(path + ".bin", shell);

    if (windows) {
      const layout = compressTile(await compactWindows(windows, hash));

      metadata[14] = fingerprint(layout);
      await writeFile(path + ".win", layout);
    }

    const header = new Uint32Array(tile, 0, 9);
    metadata[9] = header[2] / 3;
    metadata[10] = shell.byteLength;
    metadata[11] = header[6];
    metadata[13] = hash;
  }

  if (blocked[key]) {
    const variant = await streetVariant(prepared, frame, (data) =>
      clearStreetObstructions(key, data)
    );

    if (variant) prepared = variant;
  }

  let compact = await compactShell(prepared);
  const read = level === finest && fronts.get(x + "/" + y);

  if (read && windows) {
    const drawn = await drawFronts(compact, windows, read, frame);
    compact = await compactShell(drawn.shell, true);
    ({ windows } = drawn);
  }

  if (grouped.has(key + ".bin")) {
    const header = new Uint32Array(compact, 0, 9);
    row[9] = header[2] / 3;
    row[10] = compact.byteLength;
    row[11] = header[6];
    row[13] = fingerprint(new Uint8Array(compact));
    skyline.set(key, splitSkyline(compact));
  } else await publish(compact, row);
}

let next = 0;

await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (next < jobs.length) await bake(jobs[next++]);
  })
);

// Build in manifest order so concurrency never changes offsets or URLs.
// Only this bounded, coarse level is shared. Detail remains tile-addressable.
manifest.pages = [];

await mkdir(out + "/skyline", { recursive: true });

for (const kind of ["shell", "lights"]) {
  const blocks = new Map();

  for (const { row, key } of jobs) {
    const part = skyline.get(key)?.[kind];

    if (!part) continue;
    const block = Math.floor(row[0] / 4) + "_" + Math.floor(row[1] / 4);
    // Limit overfetch at a view edge. An oversized downtown tile
    // travels alone, without pulling in the surrounding suburbs.
    let partIndex = 0;
    let id = block;
    let page = blocks.get(id);

    while (page && page.bytes + part.byteLength > 64 * 1024) {
      id = block + "_" + ++partIndex;
      page = blocks.get(id);
    }

    if (!page) {
      page = { parts: [], ranges: [], bytes: 0 };
      blocks.set(id, page);
    }

    page.parts.push(Buffer.from(part));
    page.ranges.push([key, page.bytes, part.byteLength]);
    page.bytes += part.byteLength;
  }

  for (const [block, { parts, ranges, bytes }] of blocks) {
    const data = compressTile(Buffer.concat(parts));
    const file = "skyline/" + kind + "-" + block + ".bin";
    await writeFile(out + "/" + file, data);
    manifest.pages.push({ file, kind, bytes, hash: fingerprint(data), ranges });
  }
}

manifest.landmarks = bakeLandmarks(manifest, landmarks);

manifest.format = "BLD4";

manifest.compression = "br";

await writeFile(out + "/manifest.json", JSON.stringify(manifest));

console.log(jobs.length, "building tiles ready");

if (!plain) console.log("Real fronts:", tally);
