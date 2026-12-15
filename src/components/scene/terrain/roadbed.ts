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

// Cut only. Never bring the valley floor up to a bridge. Taking the
// minimum makes overlapping strips independent of their arrival order.
export function cutRoadbed(
  index: TileIndex,
  tile: TileInfo,
  data: Uint8Array,
  bed: Roadbed,
  changes?: number[]
) {
  const { tileCells, apron, encoding } = index.manifest;
  const step = index.tileSize(tile.level) / tileCells;
  const [west, north] = index.tileOrigin(tile.level, tile.x, tile.y);

  const x0 = west - apron * step,
    z0 = north - apron * step;

  const last = index.samples - 1;

  for (const { rows: r } of bed.roads) {
    for (let i = 9; i < r.length; i += 9) {
      const x = r[i - 9] / 10,
        z = r[i - 8] / 10;

      const dx = r[i] / 10 - x,
        dz = r[i + 1] / 10 - z;

      const length = Math.hypot(dx, dz);

      if (!length) continue;

      const w0 = Math.hypot(r[i - 7], r[i - 6]) / 10,
        w1 = Math.hypot(r[i + 2], r[i + 3]) / 10;

      const margin = step * filterRadius;
      const radius = Math.max(w0, w1) + margin;

      // On a hairpin the bisected kerb can project beyond the end
      // of both centreline segments. Include its full footprint.
      const before =
        margin + Math.abs(dx * r[i - 7] + dz * r[i - 6]) / (10 * length);

      const after =
        margin + Math.abs(dx * r[i + 2] + dz * r[i + 3]) / (10 * length);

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
            // The byte offset can exceed 16 bits. Pack the old and new
            // heights together in a separate word for streaming eviction.
            changes?.push(at, (previous << 16) | value);
            data[at] = value >> 8;
            data[at + 1] = value & 255;
          }
        }
    }
  }
}

// Each street tile records its cuts against the bare terrain. A sample
// can be lowered more than once by the same road, so undo in reverse.
function restore(data: Uint8Array, cuts: Uint32Array) {
  for (let i = cuts.length - 2; i >= 0; i -= 2) {
    const at = cuts[i];
    data[at] = cuts[i + 1] >>> 24;
    data[at + 1] = cuts[i + 1] >>> 16;
  }
}

function applyCuts(data: Uint8Array, cuts: Uint32Array) {
  for (let i = 0; i < cuts.length; i += 2) {
    const at = cuts[i];
    const value = cuts[i + 1] & 65535;

    if (value < ((data[at] << 8) | data[at + 1])) {
      data[at] = value >> 8;
      data[at + 1] = value;
    }
  }
}

/** Sparse changes for one terrain layer. Removing a street tile only
 * replays the recorded samples, without rasterising neighbouring roads. */
export class RoadCuts {
  private readonly layers = new Map<Roadbed, Uint32Array>();

  add(index: TileIndex, tile: TileInfo, data: Uint8Array, bed: Roadbed) {
    for (const cuts of this.layers.values()) restore(data, cuts);
    const changes: number[] = [];
    cutRoadbed(index, tile, data, bed, changes);

    for (const cuts of this.layers.values()) applyCuts(data, cuts);

    if (!changes.length) return false;
    this.layers.set(bed, new Uint32Array(changes));

    return true;
  }

  remove(data: Uint8Array, bed: Roadbed) {
    const removed = this.layers.get(bed);

    if (!removed) return false;
    this.layers.delete(bed);
    restore(data, removed);

    for (const cuts of this.layers.values()) applyCuts(data, cuts);

    return true;
  }
}
