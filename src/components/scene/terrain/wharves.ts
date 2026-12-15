import {
  DIVING_INLET,
  type Plan,
  TE_PAPA_OPENING,
  WATERFRONT_ORIGIN,
} from "../port/wharfPlan";
import type { TileIndex, TileInfo } from "./manifest";

// The survey fills the tidal openings to about mean sea level and
// interpolates a bank up the museum wall in the ornamental lagoon.
// Cut through cached and newly baked terrain alike, before the CPU and GPU
// share it. Extend the bed under the deck to hide the interpolated slope.
const openings = [
  { ring: TE_PAPA_OPENING, margin: 3 },
  { ring: DIVING_INLET, margin: 1.6 },
  // Only the outer pool needs cutting. The inner shore follows the
  // garden, and the pond sits above the tide at 1.92 m.
  {
    ring: [
      [239, -436],
      [288, -430.5],
      [292.8, -436],
      [286, -443],
      [249, -470],
      [238, -459],
    ] satisfies Plan[],
    margin: 0.3,
    floor: 1,
  },
].map(({ ring, margin, floor = -3 }) => ({
  ring,
  margin,
  floor,
  west: Math.min(...ring.map(([x]) => x)) - margin,
  east: Math.max(...ring.map(([x]) => x)) + margin,
  north: Math.min(...ring.map(([, n]) => -n)) - margin,
  south: Math.max(...ring.map(([, n]) => -n)) + margin,
}));

export function clearWharves(
  index: TileIndex,
  tile: TileInfo,
  heights: Uint8Array
) {
  const { samples, manifest } = index;
  const { origin, encoding, apron, tileCells } = manifest;
  const step = index.tileSize(tile.level) / tileCells;

  if (step > 4) return;

  const [west, north] = index.tileOrigin(tile.level, tile.x, tile.y);
  const x = west + origin[0] - WATERFRONT_ORIGIN[0] - apron * step;
  const z = north + WATERFRONT_ORIGIN[1] - origin[1] - apron * step;

  for (const opening of openings) {
    const left = Math.max(0, Math.ceil((opening.west - x) / step));
    const right = Math.min(samples - 1, Math.floor((opening.east - x) / step));

    if (left > right) continue;
    const top = Math.max(0, Math.ceil((opening.north - z) / step));

    const bottom = Math.min(
      samples - 1,
      Math.floor((opening.south - z) / step)
    );

    const { ring, margin, floor } = opening;
    const bed = Math.round((encoding.offset + floor) * encoding.scale);

    for (let j = top; j <= bottom; j++) {
      for (let i = left; i <= right; i++) {
        const inside = ring.every(([a, b], k) => {
          const [c, d] = ring[(k + 1) % ring.length];

          return (
            (d - b) * (x + i * step - a) + (c - a) * (z + j * step + b) >=
            -margin * Math.hypot(c - a, d - b)
          );
        });

        if (!inside) continue;
        const at = 2 * (j * samples + i);

        if (heights[at] * 256 + heights[at + 1] <= bed) continue;
        heights[at] = bed >> 8;
        heights[at + 1] = bed & 255;
      }
    }
  }
}
