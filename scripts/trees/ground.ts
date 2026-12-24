import sharp from "sharp";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
import { sampleHeight } from "../../src/components/scene/terrain/sampleHeight";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";

export const terrainRoot = ".cache/terrain/surface/terrain-baked";

export function terrainFiles(index: TileIndex, px: number, pz: number) {
  const { rootSize } = index.manifest;
  const size = index.tileSize(index.maxLevel);
  const files = new Map<number, string>();

  // One tile beyond the page for slope samples across its edges.
  for (
    let y = Math.floor((pz * 4096) / size) - 1;
    y <= Math.floor(((pz + 1) * 4096) / size);
    y++
  ) {
    for (
      let x = Math.floor((px * 4096) / size) - 1;
      x <= Math.floor(((px + 1) * 4096) / size);
      x++
    ) {
      if (x < 0 || y < 0 || x * size >= rootSize || y * size >= rootSize)
        continue;

      for (let level = index.maxLevel; level >= 0; level--) {
        const tx = x >> (index.maxLevel - level),
          ty = y >> (index.maxLevel - level);

        if (!index.get(level, tx, ty)) continue;

        const path = level + "/" + tx + "/" + ty + ".webp";

        files.set(y * 65536 + x, path);
        break;
      }
    }
  }

  return files;
}

async function decode(index: TileIndex, path: string) {
  const { data, info } = await sharp(terrainRoot + "/" + path)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const [level, tx, ty] = path
    .replace(".webp", "")
    .split("/")
    .slice(-3)
    .map(Number);

  const n = index.samples;

  if (info.width !== n || info.channels !== 3 || info.height < n)
    throw Error("Bad terrain " + path);

  const h = new Uint8Array(n * n * 2),
    b = new Uint8Array(n * n),
    r = new Uint8Array(n * n);

  for (let i = 0; i < n * n; i++) {
    h[2 * i] = data[3 * i];
    h[2 * i + 1] = data[3 * i + 1];
    b[i] = data[3 * i + 2] & 1;
    r[i] = info.height >= 2 * n ? data[3 * (i + n * n)] : 255;
  }

  const [x, z] = index.tileOrigin(level, tx, ty);

  return {
    h,
    b,
    r,
    x,
    z,
    step: index.manifest.tileCells / index.tileSize(level),
  };
}

export async function groundSampler(
  index: TileIndex,
  files: Map<number, string>
) {
  const { encoding, apron, rootSize } = index.manifest;
  const layers = new Map<string, Awaited<ReturnType<typeof decode>>>();
  await Promise.all(
    [...new Set(files.values())].map(async (path) =>
      layers.set(path, await decode(index, path))
    )
  );

  const tiles = new Map(
    [...files].map(([key, path]) => [key, layers.get(path)!])
  );

  const n = index.samples,
    size = index.tileSize(index.maxLevel);

  const at = (x: number, z: number) =>
    tiles.get(
      Math.floor((z + rootSize / 2) / size) * 65536 +
        Math.floor((x + rootSize / 2) / size)
    );

  function height(x: number, z: number) {
    const t = at(x, z);

    if (!t) return NaN;

    return (
      (sampleHeight(
        t.h,
        n,
        (x - t.x) * t.step + apron,
        (z - t.z) * t.step + apron
      ) /
        encoding.scale -
        encoding.offset) *
      VERTICAL_SCALE
    );
  }

  function clear(x: number, z: number, margin: number) {
    const t = at(x, z);

    if (!t) return false;

    const u = (x - t.x) * t.step + apron,
      v = (z - t.z) * t.step + apron;

    const i = Math.floor(u),
      j = Math.floor(v),
      k = j * n + i,
      fu = u - i,
      fv = v - j;

    function bilinear(a: Uint8Array) {
      return (
        (a[k] * (1 - fu) + a[k + 1] * fu) * (1 - fv) +
        (a[k + n] * (1 - fu) + a[k + n + 1] * fu) * fv
      );
    }

    return bilinear(t.b) <= 0.02 && (bilinear(t.r) - 128) / 8 >= 1.2 + margin;
  }

  return { height, clear };
}
