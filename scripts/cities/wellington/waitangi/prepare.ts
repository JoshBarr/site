import { sampleHeight } from "../../../../src/components/scene/terrain/sampleHeight";
import { VERTICAL_SCALE } from "../../../../src/components/scene/terrain/scale";

export interface ParkInput {
  // The two adjacent fine tiles, with origins relative to the park.
  tiles: { x: number; z: number; heights: Uint8Array }[];
  size: number;
  cells: number;
  apron: number;
  encoding: { scale: number; offset: number };
}

/** Same spline and apron as TileCache.heightAt, even at the tile boundary. */
export function parkGround({ tiles, cells, size, apron, encoding }: ParkInput) {
  const samples = cells + 1 + 2 * apron;

  return (x: number, z: number) => {
    const tile = x < tiles[1].x ? tiles[0] : tiles[1];
    const u = ((x - tile.x) / size) * cells + apron;
    const v = ((z - tile.z) / size) * cells + apron;
    const h = sampleHeight(tile.heights, samples, u, v);

    return (h / encoding.scale - encoding.offset) * VERTICAL_SCALE;
  };
}
