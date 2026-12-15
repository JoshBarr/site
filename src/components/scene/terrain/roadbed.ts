import type { Box3 } from "three/webgpu";
import type { TileIndex, TileInfo } from "./manifest";

// Give the terrain B-spline room to turn up beyond the kerb. The
// coarsest terrain under any street in this extract has 16 m cells.
const filterRadius = 1.25;

export interface Roadbed {
  box: Box3;
  roads: { rows: number[] }[];
}

// Include apron samples on both sides of every tile seam. Farther out
// the terrain alone represents roads and needs no grading.
export function overlaps(index: TileIndex, tile: TileInfo, bed: Roadbed) {
  const size = index.tileSize(tile.level);
  const step = size / index.manifest.tileCells;

  if (step > 16) return false;
  const pad = step * (index.manifest.apron + filterRadius);
  const [x, z] = index.tileOrigin(tile.level, tile.x, tile.y);
  const { min, max } = bed.box;

  return (
    min.x <= x + size + pad &&
    max.x >= x - pad &&
    min.z <= z + size + pad &&
    max.z >= z - pad
  );
}

// A 16 m sample's filter footprint can cut a 40 m notch in a coastal
// cliff. Keep the survey on distant 8 and 16 m grids where a finer tile
// takes over before the 2 km street mesh arrives. A 4 m tile can still
// carry a visible mesh on mobile. Outside finer coverage keep the full
// grade, including the two samples needed by the cubic filter at its edge.
// Global sample coordinates give identical results on both tile aprons.
export function preserveSurvey(
  index: TileIndex,
  tile: TileInfo,
  sample: number
) {
  const { tileCells, apron } = index.manifest;
  const { level } = tile;

  if (index.tileSize(level) / tileCells <= 4) return false;
  const x = tile.x * tileCells + (sample % index.samples) - apron;
  const y = tile.y * tileCells + Math.floor(sample / index.samples) - apron;
  const span = tileCells / 2;
  const left = Math.floor((x - 2) / span);
  const top = Math.floor((y - 2) / span);
  const right = Math.floor((x + 2) / span);
  const bottom = Math.floor((y + 2) / span);

  for (let j = top; j <= bottom; j++)
    for (let i = left; i <= right; i++)
      if (!index.get(level + 1, i, j)) return false;

  return true;
}

// Cut only. Never bring the valley floor up to a bridge. Taking the
// minimum lets us process overlapping strips in any order.
export function cutRoadbed(
  index: TileIndex,
  tile: TileInfo,
  data: Uint8Array,
  bed: Roadbed
) {
  const { tileCells, apron, encoding } = index.manifest;
  const step = index.tileSize(tile.level) / tileCells;
  const [west, north] = index.tileOrigin(tile.level, tile.x, tile.y);

  const x0 = west - apron * step,
    z0 = north - apron * step;

  const last = index.samples - 1;
  const margin = step * filterRadius;
  const x1 = x0 + last * step + margin;
  const z1 = z0 + last * step + margin;

  for (const { rows: r } of bed.roads) {
    for (let i = 9; i < r.length; i += 9) {
      const x = r[i - 9] / 10,
        z = r[i - 8] / 10;

      const dx = r[i] / 10 - x,
        dz = r[i + 1] / 10 - z;

      // Most strips of a 1 km street tile miss a given height layer,
      // especially at the shared edges. The sum of the absolute kerb
      // offsets bounds the width at each end without a square root.
      const reach =
        Math.max(
          Math.abs(r[i - 7]) + Math.abs(r[i - 6]),
          Math.abs(r[i + 2]) + Math.abs(r[i + 3])
        ) /
          10 +
        1e-6;

      if (
        x + Math.max(0, dx) + reach < x0 - margin ||
        x + Math.min(0, dx) - reach > x1 ||
        z + Math.max(0, dz) + reach < z0 - margin ||
        z + Math.min(0, dz) - reach > z1
      )
        continue;

      const w0 = Math.hypot(r[i - 7], r[i - 6]) / 10,
        w1 = Math.hypot(r[i + 2], r[i + 3]) / 10;

      const radius = Math.max(w0, w1) + margin;

      const l = Math.max(
        0,
        Math.ceil((x + Math.min(0, dx) - radius - x0) / step)
      );

      const h = Math.min(
        last,
        Math.floor((x + Math.max(0, dx) + radius - x0) / step)
      );

      if (l > h) continue;

      const top = Math.max(
        0,
        Math.ceil((z + Math.min(0, dz) - radius - z0) / step)
      );

      const bottom = Math.min(
        last,
        Math.floor((z + Math.max(0, dz) + radius - z0) / step)
      );

      if (top > bottom) continue;

      const length = Math.hypot(dx, dz);

      if (!length) continue;

      // On a hairpin the bisected kerb can project beyond the end
      // of both centreline segments. Include its full footprint.
      const before =
        margin + Math.abs(dx * r[i - 7] + dz * r[i - 6]) / (10 * length);

      const after =
        margin + Math.abs(dx * r[i + 2] + dz * r[i + 3]) / (10 * length);

      for (let j = top; j <= bottom; j++)
        for (let k = l; k <= h; k++) {
          const u = x0 + k * step - x,
            v = z0 + j * step - z;

          const along = (u * dx + v * dz) / length;

          if (along < -before || along > length + after) continue;
          const t = Math.max(0, Math.min(1, along / length));
          const side = (u * dz - v * dx) / length;
          const width = w0 + t * (w1 - w0);

          if (Math.abs(side) > width + margin) continue;
          // Continue the grade into the filter footprint, without a
          // sequence of flat steps at the end of every segment.
          const centre = r[i - 4] + ((r[i + 5] - r[i - 4]) * along) / length;

          const bank =
            (1 - t) * (r[i - 3] - r[i - 4]) + t * (r[i + 6] - r[i + 5]);

          const y =
            (centre + bank * Math.max(-1, Math.min(1, side / width))) / 100;

          const value = Math.max(
            0,
            Math.round((y + encoding.offset) * encoding.scale)
          );

          const at = (j * index.samples + k) * 2;

          const previous = (data[at] << 8) | data[at + 1];

          if (value < previous) {
            data[at] = value >> 8;
            data[at + 1] = value & 255;
          }
        }
    }
  }
}
