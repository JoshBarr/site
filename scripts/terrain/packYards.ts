// Compresses the city's ground for the terrain to read: the centre's to half a
// metre (build_yards.py), with the suburbs' to 5 m beside it in the one picture
// (build_suburb_yards.py), since the terrain's shader has no room for another.
// Writes public/details/yards.ktx2, the same without its finest level for
// phones, and src/components/scene/terrain/yardsBake.json, which says what and
// where they are.
//
//   npx jiti scripts/terrain/packYards.ts           to ship
//   npx jiti scripts/terrain/packYards.ts --draft   to look at, in seconds
//
// Needs basisu (brew install basis_universal).

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { encodeKtx2, sha256 } from "../assets/ktx2";

const CACHE = join(".cache", "yards");

/**
 * The smallest level's pixel is this many of the finest's: half the gap between
 * the two maps, so neither's ever filtered with the other.
 */
const LEVELS = 7;
const GAP = 2 ** LEVELS;

interface Map {
  west: number;
  north: number;
  /** Metres a pixel. */
  cell: number;
  width: number;
  height: number;
}

const placed = (name: string): Map & { palest: number } =>
  JSON.parse(readFileSync(join(CACHE, name + ".json"), "utf8"));

/** An .npy's bytes, past its header. */
function pixels(name: string, size: number) {
  const file = readFileSync(join(CACHE, name + ".npy"));
  const own = file.subarray(10 + file.readUInt16LE(8));

  if (own.length !== size) throw new Error("unexpected size of " + name);

  return own;
}

const centre = placed("yards");
const suburbs = placed("suburbs");
const width = centre.width + GAP + suburbs.width;
const height = Math.max(centre.height, suburbs.height);
const finest = new Uint8Array(width * height * 4);

// Each is carried on past its own edges, for the smaller levels.
function lay(from: Uint8Array, map: Map, left: number, bands: number) {
  const before = left ? GAP / 2 : 0;
  const after = left ? 0 : GAP / 2;

  for (let y = 0; y < height; y++) {
    const row = Math.min(y, map.height - 1) * map.width;

    for (let x = -before; x < map.width + after; x++) {
      const column = Math.min(Math.max(x, 0), map.width - 1);
      const source = (row + column) * bands;
      const at = (y * width + left + x) * 4;

      for (let c = 0; c < 4; c++)
        finest[at + c] = c < bands ? from[source + c] : 255;
    }
  }
}

lay(pixels("yards", centre.width * centre.height * 3), centre, 0, 3);

lay(
  pixels("suburbs", suburbs.width * suburbs.height * 4),
  suburbs,
  centre.width + GAP,
  4
);

/** Half the size. */
function halve(from: Uint8Array, w: number, h: number) {
  const [across, down] = [w >> 1, h >> 1];
  const out = new Uint8Array(across * down * 4);

  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      const corner = (y * 2 * w + x * 2) * 4;
      const four = [0, 4, w * 4, w * 4 + 4].map((step) => corner + step);
      const at = (y * across + x) * 4;

      for (let c = 0; c < 4; c++) {
        out[at + c] = Math.round(
          four.reduce((sum, i) => sum + from[i + c], 0) / 4
        );
      }
    }
  }

  return out;
}

const levels = [finest];

for (let i = 1; i < LEVELS; i++) {
  levels.push(halve(levels[i - 1], width >> (i - 1), height >> (i - 1)));
}

async function publish(name: string, first: number) {
  const size = [width >> first, height >> first] as const;
  const own = levels.slice(first);
  const draft = process.argv.includes("--draft");
  const file = await encodeKtx2(own, ...size, join(CACHE, name), draft);
  writeFileSync(join("public", "details", name), file);
  console.log(`${name}: ${(file.length / 1e6).toFixed(2)} MB`);

  return {
    name,
    file: sha256(file).slice(0, 12),
    width: size[0],
    height: size[1],
    levels: own.length,
  };
}

const [large, small] = await Promise.all([
  publish("yards.ktx2", 0),
  publish("yards-small.ktx2", 1),
]);

const inPicture = ({ west, north, cell, ...size }: Map, left: number) => ({
  west,
  north,
  cell,
  across: size.width * cell,
  down: size.height * cell,
  // Where it is in the picture, as shares of it.
  left: left / width,
  wide: size.width / width,
  high: size.height / height,
});

writeFileSync(
  join("src", "components", "scene", "terrain", "yardsBake.json"),
  `${JSON.stringify(
    {
      palest: centre.palest,
      centre: inPicture(centre, 0),
      suburbs: inPicture(suburbs, centre.width + GAP),
      large,
      small,
    },
    null,
    2
  )}\n`
);
