// Compresses the central city's ground (build_yards.py) for the terrain to
// read: public/details/yards.ktx2, the same without its finest level for
// phones, and src/components/scene/terrain/yardsBake.json, which says what
// and where they are.
//
//   npx jiti scripts/terrain/packYards.ts           to ship
//   npx jiti scripts/terrain/packYards.ts --draft   to look at, in seconds
//
// Needs basisu (brew install basis_universal).

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { encodeKtx2, sha256 } from "../assets/ktx2";

const CACHE = join(".cache", "yards");
const LEVELS = 8;

const { width, height, ...place } = JSON.parse(
  readFileSync(join(CACHE, "yards.json"), "utf8")
);

/** An .npy's bytes, past its header. */
function pixels(path: string) {
  const file = readFileSync(path);

  return file.subarray(10 + file.readUInt16LE(8));
}

const rgb = pixels(join(CACHE, "yards.npy"));

if (rgb.length !== width * height * 3) throw new Error("unexpected size");

const finest = new Uint8Array(width * height * 4);

for (let i = 0; i < width * height; i++) {
  finest.set(rgb.subarray(i * 3, i * 3 + 3), i * 4);
  finest[i * 4 + 3] = 255;
}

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

writeFileSync(
  join("src", "components", "scene", "terrain", "yardsBake.json"),
  `${JSON.stringify(
    {
      west: place.west,
      north: place.north,
      across: width * place.cell,
      down: height * place.cell,
      palest: place.palest,
      large,
      small,
    },
    null,
    2
  )}\n`
);
