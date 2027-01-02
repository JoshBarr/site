// Convert tracked survey intermediates to the static files the browser reads.
//
//   node scripts/buildings/bake.mjs
//   node scripts/buildings/bake.mjs --plain
//
// Wellington City's finest tiles get the windows, doors, garages and verandahs
// read off photos of their walls (fronts/), and large buildings anywhere that
// nobody's read have blank ones (fronts/large.mjs). What the scene has models
// of by hand is left out (modelled.mjs). `--plain` does
// none of it, for reading more walls (fronts/walls.mjs), and writes to
// .cache/fronts/plain.
import { compressTile } from "../assets/transport.mjs";
import { drawFronts, tally } from "./fronts/draw.mjs";
import { dress, readWalls } from "./fronts/dress.mjs";
import { blankFar } from "./fronts/large.mjs";
import { frontFiles, readFronts } from "./fronts/place.mjs";
import { repack, unpack } from "./fronts/tile.mjs";
import {
  coversIn,
  cutsIn,
  leaveMistaken,
  leaveOut,
  leavePartsOut,
  modelled,
} from "./modelled.mjs";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url);

const { blocked, clearStreetObstructions, clearRoadStructures, structuresIn } =
  load("../cities/wellington/roadClearance.ts");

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

/** The models that parts of the city make way for. */
const civic = "scripts/cities/wellington/civic/";
const monuments = "scripts/cities/wellington/monuments/";
const umbrellas = "scripts/cities/wellington/umbrellas/";
const suburbs = "scripts/cities/wellington/suburbs/";

const inputs = [
  import.meta.filename,
  "scripts/assets/transport.mjs",
  "scripts/cities/wellington/roadClearance.ts",
  "public/roads/wellington/obstacles.json",
  "scripts/buildings/road_structures.json",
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
  "scripts/buildings/fronts/bays.mjs",
  "scripts/buildings/fronts/draw.mjs",
  "scripts/buildings/fronts/dress.mjs",
  "scripts/buildings/fronts/large.mjs",
  "scripts/buildings/fronts/place.mjs",
  "scripts/buildings/fronts/tile.mjs",
  "scripts/buildings/fronts/blocks.json",
  "scripts/buildings/fronts/public.json",
  "scripts/buildings/fronts/public-walls.txt",
  "scripts/buildings/modelled.mjs",
  ...(await readdir(civic)).map((file) => civic + file),
  ...(await readdir(monuments)).map((file) => monuments + file),
  ...(await readdir(umbrellas)).map((file) => umbrellas + file),
  ...(await readdir(suburbs, { recursive: true }))
    .filter((file) => file.endsWith("models.ts") || file === "cleared.json")
    .map((file) => suburbs + file),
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

  const { pages, levels } = JSON.parse(
    await readFile(out + "/manifest.json", "utf8")
  );

  if (!pages) return false;

  // Reading a wall can give a tile its first windows, or take its last.
  const windowed = new Set(
    levels.flatMap(({ level, tiles }) =>
      tiles
        .filter((row) => row[14])
        .map(([x, y]) => level + "/" + x + "/" + y + ".win")
    )
  );

  for (const page of pages)
    if (!(await modified(out + "/" + page.file))) return false;

  const survey = jobs.flatMap(({ row, key }) =>
    row[14] ? [key + ".bin", key + ".win"] : [key + ".bin"]
  );

  const times = await Promise.all(
    survey.map((file) => modified(src + "/" + file))
  );

  if (times.some((time) => !time || time > done)) return false;

  const published = [
    ...jobs.map(({ key }) => key + ".bin").filter((file) => !grouped.has(file)),
    ...windowed,
  ];

  return (
    await Promise.all(
      published.map(
        async (file) =>
          (await modified(out + "/" + file)) >=
          Math.max(await modified(src + "/" + file), 1)
      )
    )
  ).every(Boolean);
}

if (process.argv.includes("--if-needed") && (await current())) process.exit(0);

const fingerprint = (bytes) =>
  createHash("sha1").update(bytes).digest().readUInt32BE();

const skyline = new Map();
const fronts = plain ? new Map() : await readFronts();
const missing = plain ? undefined : await modelled(manifest.origin);
const walls = plain ? [] : await readWalls(manifest.origin);

/** Large buildings nobody's read, by name: where each is that goes by it. */
const blank = new Map();

/** Where glass walls have left holes, for the scene's own panes (fronts/glass.json). */
const glass = [];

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
    } else metadata.length = 14;

    const header = new Uint32Array(tile, 0, 9);
    metadata[9] = header[2] / 3;
    metadata[10] = shell.byteLength;
    metadata[11] = header[6];
    metadata[13] = hash;
  }

  const structures = structuresIn(frame);
  const cuts = plain ? undefined : cutsIn(missing.parts, frame);

  if (blocked[key] || structures.length) {
    const variant = await streetVariant(prepared, frame, (data) => {
      clearStreetObstructions(key, data);

      return clearRoadStructures(data, structures, level !== finest);
    });

    if (variant) prepared = variant;
  }

  if (!plain) {
    const tile = unpack(prepared);
    const left = leaveOut(tile, missing.rings, frame);
    const some = leavePartsOut(tile, missing.parts, frame);
    const unbuilt = leaveMistaken(tile, missing.mistaken, frame);
    const dressed = dress(tile, walls, frame);
    const blanked = level !== finest && blankFar(tile, blank, frame);
    const cut = level !== finest && cuts?.from(tile);

    if (left || some || unbuilt || dressed || blanked || cut)
      prepared = repack(tile);
  }

  let compact;

  if (!plain && level === finest) {
    const read = fronts.get(x + "/" + y);

    // Walls are drawn on to the corners as they'll be published.
    if (read) prepared = await compactShell(prepared);

    const covers = coversIn(frame, manifest.origin);

    const drawn = await drawFronts(
      prepared,
      windows,
      read ?? [],
      frame,
      cuts
        ? (...wall) => cuts.hides(...wall) || Boolean(covers?.(...wall))
        : covers
    );

    if (drawn) {
      // Last, or a wall that's been cut wouldn't be the one that was read.
      if (cuts) {
        const tile = unpack(drawn.shell);

        if (cuts.from(tile)) drawn.shell = repack(tile);
        drawn.glass = cuts.left(drawn.glass);
      }

      compact = await compactShell(drawn.shell, Boolean(read));
      ({ windows } = drawn);

      if (drawn.glass.length) glass.push([key, drawn.glass]);

      for (const [name, own] of drawn.blank)
        blank.set(name, [...(blank.get(name) ?? []), own]);
    } else if (read) compact = prepared;
  }

  compact ??= await compactShell(prepared);

  if (grouped.has(key + ".bin")) {
    const header = new Uint32Array(compact, 0, 9);
    row[9] = header[2] / 3;
    row[10] = compact.byteLength;
    row[11] = header[6];
    row[13] = fingerprint(new Uint8Array(compact));
    skyline.set(key, splitSkyline(compact));
  } else await publish(compact, row);
}

// The finest first: what's blank there is on the coarser levels too.
for (const own of [
  jobs.filter(({ level }) => level === finest),
  jobs.filter(({ level }) => level !== finest),
]) {
  let next = 0;

  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < own.length) await bake(own[next++]);
    })
  );
}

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

if (!plain) {
  console.log("Real fronts:", tally);
  const file = "scripts/buildings/fronts/glass.json";

  const now =
    JSON.stringify(
      Object.fromEntries(glass.sort(([p], [q]) => (p < q ? -1 : 1)))
    ) + "\n";

  // The models bake reads it (../cities/wellington/civic/glass.ts).
  if ((await readFile(file, "utf8").catch(() => "")) !== now) {
    await writeFile(file, now);
    console.log("Glass has moved: run npm run bake:models");
  }
}
