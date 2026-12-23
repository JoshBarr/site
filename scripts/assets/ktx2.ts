// Compresses an impostor atlas for the browser. It needs basisu (brew install
// basis_universal).
//
// The atlas goes in as it's drawn, its own mip levels and all, through an
// uncompressed DDS, and comes out as UASTC 4x4: a quarter of the bytes once
// the browser's transcoded it to BC7 or ASTC. Its channels are data (albedo,
// normal, cover), so the encoder's told they're linear. What it loses is
// printed: the error in each channel, and in the normals as the material
// reads them, divided by cover.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

/** An uncompressed RGBA DDS holding every level, for basisu. */
function dds(levels: Uint8Array[], width: number, height: number) {
  const header = new DataView(new ArrayBuffer(128));
  const u32 = (at: number, value: number) => header.setUint32(at, value, true);

  u32(0, 0x20534444); // "DDS "
  u32(4, 124);
  // CAPS | HEIGHT | WIDTH | PITCH | PIXELFORMAT | MIPMAPCOUNT
  u32(8, 0x1 | 0x2 | 0x4 | 0x8 | 0x1000 | 0x20000);
  u32(12, height);
  u32(16, width);
  u32(20, width * 4);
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

    // Where the plant's solid enough to be drawn (the material's cut-off is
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

/** Compress an atlas and its mip levels. Working files go in `cache`. */
export async function encodeKtx2(
  levels: Uint8Array[],
  width: number,
  height: number,
  cache: string
) {
  mkdirSync(cache, { recursive: true });
  const source = join(cache, "atlas.dds");
  const out = join(cache, "atlas.ktx2");
  writeFileSync(source, dds(levels, width, height));

  execFileSync(
    "basisu",
    [
      "-file",
      source,
      "-uastc",
      "-uastc_level",
      // 4 took 8 times as long for nothing (2026-12-01): the smallest levels'
      // error is a block a frame, the format's own.
      "3",
      "-linear",
      "-ktx2",
      "-output_file",
      out,
    ],
    { stdio: ["ignore", "ignore", "inherit"] }
  );

  // What the browser gets: transcoded to BC7 (desktops), ASTC (Apple's and
  // most phones) and ETC2 (the rest), each unpacked.
  const unpacked = join(cache, "unpacked");
  rmSync(unpacked, { recursive: true, force: true });
  mkdirSync(unpacked);

  execFileSync(
    "basisu",
    ["-unpack", out, "-no_ktx", "-output_path", unpacked],
    { stdio: "ignore" }
  );

  const files = readdirSync(unpacked);

  for (const format of ["BC7", "ASTC_LDR_4X4", "ETC2"]) {
    for (const [level, drawn] of levels.entries()) {
      const name = files.find((file) =>
        file.includes(`_rgba_${format}_RGBA_level_${level}_`)
      );

      if (!name) throw new Error(`no ${format} level ${level} unpacked`);

      const decoded = await sharp(join(unpacked, name))
        .ensureAlpha()
        .raw()
        .toBuffer();

      const { psnr, normal, worst } = errors(drawn, decoded);

      console.log(
        `${format} level ${level}: PSNR R ${psnr[0].toFixed(1)} G ${psnr[1].toFixed(1)} ` +
          `B ${psnr[2].toFixed(1)} A ${psnr[3].toFixed(1)} dB; normal off by ` +
          `${normal.toFixed(3)} on average, ${worst.toFixed(2)} at worst`
      );
    }
  }

  return readFileSync(out);
}

export const sha256 = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
