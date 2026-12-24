import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import sharp from "sharp";
import {
  decodeTerrain,
  terrainGrid,
  heightStep,
} from "../../src/components/scene/terrain/planes";

// Quantise only the correction from the coarser grid. Rounding down keeps
// every road clearance valid and lets smooth slopes interpolate between
// quantisation levels. The low bit of the relief plane holds full-size cover.
export function encodeTerrain(
  rgb: Uint8Array,
  width: number,
  step = 1,
  spacing = 1
) {
  const n = width * width;

  if (
    width < 3 ||
    (width > 3 && (width - 3) % 4) ||
    (rgb.length !== 3 * n && rgb.length !== 6 * n)
  )
    throw Error("Bad terrain raster");
  const planes = Buffer.alloc(width + (rgb.length === 6 * n ? 4 : 3) * n);
  planes.set([step, spacing, 73]);
  terrainGrid(width, step, (i, k, prediction) => {
    const unit = heightStep(step, rgb[(n + i) * 3] ?? 255);
    const h = (rgb[3 * i] << 8) + rgb[3 * i + 1];
    const delta = Math.floor((h - prediction) / unit);
    const signed = (delta << 16) >> 16;
    const z = (signed << 1) ^ (signed >> 15);
    planes[width + k] = z;
    planes[width + n + k] = z >> 8;

    return prediction + unit * delta;
  });
  const mask = width + 2 * n;
  let j = mask;

  for (let y = 1; y < width - 1; y += spacing)
    for (let x = 1; x < width - 1; x += spacing) {
      const b = rgb[3 * (y * width + x) + 2];
      planes[j++] = Math.min(254, ((b & 254) + 4) & ~7);
    }

  for (let i = 0; i < n; i++) {
    planes[mask + i] |= rgb[3 * i + 2] & 1;

    if (rgb.length === 6 * n) planes[mask + n + i] = rgb[3 * (i + n)];
  }

  return planes;
}

export async function publishTerrain(
  input: string,
  output: string,
  width: number,
  resolution: number
) {
  const rgb = await sharp(input).raw().toBuffer();
  const step = Math.max(1, Math.min(32, Math.round(resolution * 4)));
  const spacing = resolution <= 4 ? 4 : 2;
  const planes = encodeTerrain(rgb, width, step, spacing);

  const bytes = await sharp(planes, {
    raw: { width, height: planes.length / width, channels: 1 },
  })
    .webp({ lossless: true, quality: 100, effort: 2 })
    .toBuffer();

  const raw = await sharp(bytes).greyscale().raw().toBuffer();
  const { heights, ground, roads } = decodeTerrain(raw, width, 1);
  const n = width * width;

  for (let i = 0; i < n; i++) {
    const b = rgb[3 * i + 2];

    const drop =
      rgb.readUInt16BE(3 * i) - ((heights[2 * i] << 8) + heights[2 * i + 1]);

    if (
      drop < 0 ||
      drop >= heightStep(step, roads[i]) ||
      ground[2 * i + 1] !== 255 * (b & 1) ||
      roads[i] !== (rgb[(i + n) * 3] ?? 255)
    )
      throw Error("Terrain round trip failed: " + input);
  }

  await writeFile(output, bytes);

  return createHash("sha256").update(bytes).digest("hex").slice(0, 12);
}
