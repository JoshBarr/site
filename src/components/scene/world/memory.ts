import { Layer } from "./residency";
import type { ResidentStore, ResidencyBudget } from "./budget";

type Family = (typeof Layer)[keyof typeof Layer];

/** A snapshot of the backing stores owned by one tile cache. Pool occupancy
 * describes space inside the allocation. Views never own a second copy. */
export class TileStorage {
  tiles = 0;
  pages = 0;
  spare = 0;
  auxiliary = 0;
  private buffers = new Set<ArrayBufferLike>();
  private standalone = 0;
  private attributes = 0;
  private pools: Record<
    string,
    {
      capacity: number;
      reserved: number;
      payload: number;
    }
  > = {};

  pool(name: string, capacity: number, reserved: number, payload = reserved) {
    const pool = (this.pools[name] ??= {
      capacity: 0,
      reserved: 0,
      payload: 0,
    });

    pool.capacity += capacity;
    pool.reserved += reserved;
    pool.payload += payload;
  }

  /** Standalone geometry may expose several non-overlapping views of one
   * array. A filtered prefix can also retain a larger backing store. */
  retain(view: ArrayBufferView, rendered = true) {
    if (!this.buffers.has(view.buffer)) {
      this.buffers.add(view.buffer);
      this.standalone += view.buffer.byteLength;
    }

    if (rendered) this.attributes += view.byteLength;
  }

  report() {
    let capacity = 0,
      reserved = 0,
      payload = 0;

    for (const pool of Object.values(this.pools)) {
      capacity += pool.capacity;
      reserved += pool.reserved;
      payload += pool.payload;
    }

    const { tiles, pages, spare, auxiliary, standalone, attributes } = this;

    return {
      pools: this.pools,
      tiles,
      capacity,
      reserved,
      payload,
      auxiliary,
      standalone,
      pages,
      spare,
      retained: capacity + auxiliary + standalone + pages + spare,
      // Logical size if uploaded. Drivers may allocate lazily or add padding.
      gpu: capacity + auxiliary + attributes,
    };
  }
}

function pending() {
  return { decoded: 0, peakDecoded: 0, largestScratch: 0 };
}

type Source = (storage: TileStorage) => void;

/** Walk pools only on inspection. Normal frames use the owners' running
 * totals and the bytes held by arrivals between decode and installation. */
export class WorldMemory {
  private sources = new Map<Family, Source>();
  private queues = [pending(), pending(), pending()];
  private total = pending();

  constructor(
    readonly budget?: ResidencyBudget,
    readonly diagnostics = true
  ) {}

  watch(layer: Family, source: Source, store?: ResidentStore) {
    this.sources.set(layer, source);
    const stop = store && this.budget?.watch(layer, store);

    return () => {
      stop?.();

      if (this.sources.get(layer) === source) this.sources.delete(layer);
    };
  }

  begin(streaming: boolean, mobile: boolean) {
    this.budget?.begin(streaming, mobile, this.total.decoded);
  }

  /** One completed read. Scratch is a per-job measurement, never a sum
   * of potentially non-overlapping worker lifetimes. */
  hold(layer: Family, bytes: number, scratch = 0) {
    if (!this.diagnostics) {
      this.total.decoded += bytes;

      return () => {
        this.total.decoded -= bytes;
      };
    }

    const queue = this.queues[layer];

    for (const row of [queue, this.total]) {
      row.decoded += bytes;
      row.peakDecoded = Math.max(row.peakDecoded, row.decoded);
      row.largestScratch = Math.max(row.largestScratch, scratch);
    }

    return () => {
      queue.decoded -= bytes;
      this.total.decoded -= bytes;
    };
  }

  resetPeaks() {
    for (const row of [...this.queues, this.total]) {
      row.peakDecoded = row.decoded;
      row.largestScratch = 0;
    }
  }

  snapshot() {
    const inspect = (layer: Family) => {
      const storage = new TileStorage();
      this.sources.get(layer)?.(storage);

      return { ...storage.report(), ...this.queues[layer] };
    };

    const terrain = inspect(Layer.Terrain);
    const buildings = inspect(Layer.Buildings);
    const trees = inspect(Layer.Trees);

    return {
      terrain,
      buildings,
      trees,
      budget: this.budget?.inspect(this.total.decoded),
      total: {
        retained: terrain.retained + buildings.retained + trees.retained,
        gpu: terrain.gpu + buildings.gpu + trees.gpu,
        ...this.total,
      },
    };
  }
}
