import {
  DataTexture,
  NearestFilter,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";
import { max, texture, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";
import type { LandmarkMap, BuildingTile } from "./manifest";
import { FLOOD_MAX, REACH_MAX, CROWN_MAX } from "./landmarkEncoding";

export function createFloodlights({
  x0,
  z0,
  width,
  height,
  texel,
  tiles,
  runs,
}: LandmarkMap) {
  const data = new Uint8Array(width * height * 4);
  const pixels = new Uint32Array(data.buffer);

  for (let i = 0; i < runs.length; i += 3)
    pixels.fill(runs[i + 2], runs[i], runs[i + 1]);

  const map = new DataTexture(
    data,
    width,
    height,
    RGBAFormat,
    UnsignedByteType
  );

  map.magFilter = NearestFilter;
  map.minFilter = NearestFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;

  const lookup = (position: Node<"vec3">) => {
    const lit = texture(
      map,
      vec2(
        position.x.sub(x0).div(width * texel),
        position.z.sub(z0).div(height * texel)
      )
    ).toVar();

    return {
      flood: lit.r.mul(FLOOD_MAX),
      reach: max(lit.g.mul(REACH_MAX), 1),
      windows: lit.b,
      crown: lit.a.mul(CROWN_MAX),
    };
  };

  const within = (tile: BuildingTile) => !!tiles[tile.key];

  // How many of the map's texels have a light on them, above and to the left
  // of each corner: so how many are in any rectangle of it in four reads.
  const across = width + 1;
  const sums = new Uint32Array(across * (height + 1));

  for (let z = 0; z < height; z++) {
    let row = 0;

    for (let x = 0; x < width; x++) {
      if (pixels[z * width + x]) row++;
      sums[(z + 1) * across + x + 1] = sums[z * across + x + 1] + row;
    }
  }

  /** The nearest line of the map to `at`, `side` a texel's width beyond it. */
  const line = (at: number, side: -1 | 1, lines: number) => {
    const texels = side < 0 ? Math.floor(at / texel) : Math.ceil(at / texel);

    return Math.min(Math.max(texels + side, 0), lines);
  };

  /**
   * Which of a tile's blocks (./peaks.ts) a landmark's lights could be on.
   * The rest of the tile looks the same without them.
   */
  const touching = (blocks: Float32Array) => {
    const lit = new Uint8Array(blocks.length / 6);

    for (let i = 0; i < lit.length; i++) {
      const west = line(blocks[6 * i] - x0, -1, width);
      const north = line(blocks[6 * i + 2] - z0, -1, height) * across;
      const east = line(blocks[6 * i + 3] - x0, 1, width);
      const south = line(blocks[6 * i + 5] - z0, 1, height) * across;

      const on =
        sums[south + east] -
        sums[north + east] -
        sums[south + west] +
        sums[north + west];

      lit[i] = on > 0 ? 1 : 0;
    }

    return lit;
  };

  return { lookup, within, touching, map };
}
