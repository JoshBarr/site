// Bakes the trees' impostor atlas ahead, compressed: the scene loads it
// instead of drawing it in a worker (src/components/scene/trees/impostor.ts).
//
//   npx jiti scripts/trees/bake_atlas.ts
//
// Needs basisu (brew install basis_universal). Writes
// public/trees/impostors.ktx2 and src/components/scene/trees/impostorBake.json
// (the hash of what was baked, which test/scene/impostorBake.test.ts holds the
// models to: change a tree and this has to be run again).
//
// The atlas goes in as it's drawn, its own mip levels and all, through an
// uncompressed DDS, and comes out as UASTC 4x4: a quarter of the bytes once
// the browser's transcoded it to BC7 or ASTC. Its channels are data (albedo,
// normal, cover), so the encoder's told they're linear. What it loses is
// printed: the error in each channel, and in the normals as the material
// reads them, divided by cover.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import {
  ATLAS_HEIGHT,
  ATLAS_WIDTH,
  bakeAtlas,
  frameHulls,
  LEVELS,
} from "../../src/components/scene/trees/impostor";

const CACHE = join(".cache", "trees", "atlas");
const DDS = join(CACHE, "atlas.dds");
const OUT = join("public", "trees", "impostors.ktx2");
const STAMP = join("src", "components", "scene", "trees", "impostorBake.json");

/** An uncompressed RGBA DDS holding every level, for basisu. */
function dds(levels: Uint8Array[]) {
  const header = new DataView(new ArrayBuffer(128));
  const u32 = (at: number, value: number) => header.setUint32(at, value, true);

  u32(0, 0x20534444); // "DDS "
  u32(4, 124);
  // CAPS | HEIGHT | WIDTH | PITCH | PIXELFORMAT | MIPMAPCOUNT
  u32(8, 0x1 | 0x2 | 0x4 | 0x8 | 0x1000 | 0x20000);
  u32(12, ATLAS_HEIGHT);
  u32(16, ATLAS_WIDTH);
  u32(20, ATLAS_WIDTH * 4);
  u32(28, levels.length);
  // The pixel format: 32-bit RGBA, R in the low byte.
  u32(76, 32);
  u32(80, 0x40 | 0x1); // RGB | ALPHAPIXELS
  u32(88, 32);
  u32(92, 0x000000ff);
  u32(96, 0x0000ff00);
  u32(100, 0x00ff0000);
  u32(104, 0xff000000);
  // COMPLEX | TEXTURE | MIPMAP
  u32(108, 0x8 | 0x1000 | 0x400000);

  return Buffer.concat([new Uint8Array(header.buffer), ...levels]);
}

/** Error in each channel, and in the normals as read (over cover). */
function errors(source: Uint8Array, decoded: Uint8Array) {
  const squared = [0, 0, 0, 0];
  let normal = 0;
  let worst = 0;
  let covered = 0;

  for (let i = 0; i < source.length; i += 4) {
    for (let c = 0; c < 4; c++) {
      squared[c] += (source[i + c] - decoded[i + c]) ** 2;
    }

    // Where the tree's solid enough to be drawn (the material's cut-off is
    // about half), the normal it'd shade with.
    if (source[i + 3] < 96) continue;

    const read = (bytes: Uint8Array) => {
      const solid = Math.max(bytes[i + 3], 5);

      return [(bytes[i + 1] / solid) * 2 - 1, (bytes[i + 2] / solid) * 2 - 1];
    };

    const [ax, az] = read(source);
    const [bx, bz] = read(decoded);
    const off = Math.hypot(ax - bx, az - bz);
    normal += off;
    worst = Math.max(worst, off);
    covered++;
  }

  const count = source.length / 4;

  const psnr = squared.map(
    (sum) => 10 * Math.log10((255 * 255) / Math.max(sum / count, 1e-9))
  );

  return { psnr, normal: normal / Math.max(covered, 1), worst };
}

mkdirSync(CACHE, { recursive: true });

console.log("drawing the atlas");

const levels = bakeAtlas();

if (levels.length !== LEVELS) throw new Error("unexpected level count");

const hash = createHash("sha256");

for (const level of levels) hash.update(level);

const source = hash.digest("hex");

writeFileSync(DDS, dds(levels));

console.log("encoding (UASTC 4x4, about 15 s)");

execFileSync(
  "basisu",
  [
    "-file",
    DDS,
    "-uastc",
    "-uastc_level",
    // 4 took 8 times as long for nothing (2026-12-01): the smallest levels'
    // error is a block a frame, the format's own.
    "3",
    "-linear",
    "-ktx2",
    "-output_file",
    OUT,
  ],
  { stdio: ["ignore", "ignore", "inherit"] }
);

// What the browser gets: transcoded to BC7 (desktops), ASTC (Apple's and
// most phones) and ETC2 (the rest), each unpacked.
const unpacked = join(CACHE, "unpacked");

mkdirSync(unpacked, { recursive: true });

execFileSync("basisu", ["-unpack", OUT, "-no_ktx", "-output_path", unpacked], {
  stdio: "ignore",
});

const files = readdirSync(unpacked);

for (const format of ["BC7", "ASTC_LDR_4X4", "ETC2"]) {
  for (let level = 0; level < LEVELS; level++) {
    const name = files.find((file) =>
      file.includes(`_rgba_${format}_RGBA_level_${level}_`)
    );

    if (!name) throw new Error(`no ${format} level ${level} unpacked`);

    const decoded = await sharp(join(unpacked, name))
      .ensureAlpha()
      .raw()
      .toBuffer();

    const { psnr, normal, worst } = errors(levels[level], decoded);

    console.log(
      `${format} level ${level}: PSNR R ${psnr[0].toFixed(1)} G ${psnr[1].toFixed(1)} ` +
        `B ${psnr[2].toFixed(1)} A ${psnr[3].toFixed(1)} dB; normal off by ` +
        `${normal.toFixed(3)} on average, ${worst.toFixed(2)} at worst`
    );
  }
}

const file = readFileSync(OUT);
const bytes = file.length;
const sha = createHash("sha256").update(file).digest("hex");

writeFileSync(
  STAMP,
  `${JSON.stringify(
    {
      source,
      file: sha,
      width: ATLAS_WIDTH,
      height: ATLAS_HEIGHT,
      levels: LEVELS,
      bytes,
      // What's drawn in each frame, for the cards to be cut to.
      hulls: Buffer.from(frameHulls(levels[0])).toString("base64"),
    },
    null,
    2
  )}\n`
);

console.log(`${OUT}: ${(bytes / 1e6).toFixed(2)} MB; ${STAMP}: ${source}`);
