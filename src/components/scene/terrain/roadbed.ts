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

// Each lowered sample has a nonzero original height. Save it only on
// the first cut, then read back the final minimum across all the strips.
// Shared scratch for the synchronous fitting of one street tile at a time.
class CutBuffer {
  private original = new Uint16Array(0);
  private offsets = new Uint32Array(0);
  private count = 0;

  begin(samples: number) {
    if (samples > this.original.length) {
      this.original = new Uint16Array(samples);
      this.offsets = new Uint32Array(samples);
    }

    this.count = 0;
  }

  record(at: number, previous: number) {
    if (this.original[at >> 1]) return;
    this.original[at >> 1] = previous;
    this.offsets[this.count++] = at;
  }

  finish(data: Uint8Array) {
    if (!this.count) return;
    const cuts = new Uint32Array(this.count * 2);

    for (let i = 0; i < this.count; i++) {
      const at = this.offsets[i];
      cuts[i * 2] = at;
      cuts[i * 2 + 1] =
        (this.original[at >> 1] << 16) | (data[at] << 8) | data[at + 1];
      this.original[at >> 1] = 0;
    }

    return cuts;
  }
}

const scratch = new CutBuffer();

// Cut only. Never bring the valley floor up to a bridge. Taking the
// minimum makes overlapping strips independent of their arrival order.
export function cutRoadbed(
  index: TileIndex,
  tile: TileInfo,
  data: Uint8Array,
  bed: Roadbed,
  changes?: CutBuffer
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
            changes?.record(at, previous);
            data[at] = value >> 8;
            data[at + 1] = value & 255;
          }
        }
    }
  }
}

// Each street tile records its cuts against the bare terrain.
function restore(data: Uint8Array, cuts: Uint32Array) {
  for (let i = 0; i < cuts.length; i += 2) {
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
    scratch.begin(data.length / 2);
    cutRoadbed(index, tile, data, bed, scratch);
    const changes = scratch.finish(data);

    for (const cuts of this.layers.values()) applyCuts(data, cuts);

    if (!changes) return false;
    this.layers.set(bed, changes);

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
