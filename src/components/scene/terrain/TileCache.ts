import {
  DataArrayTexture,
  LinearFilter,
  NearestFilter,
  RedFormat,
  RGFormat,
  UnsignedByteType,
} from "three/webgpu";
import { arrivals } from "../arrivals";
import { countLoaded } from "../loading";
import {
  type ReadAdmission,
  TERRAIN_WORKERS,
  unpaced,
} from "../world/admission";
import type { TileStorage } from "../world/memory";
import type { DecodeTimes } from "../world/readTrace";
import { byDemand, type Claim, Demand, Layer } from "../world/residency";
import { TileIndex, TileInfo, tileKey } from "./manifest";
import { sampleHeight } from "./sampleHeight";

interface Pending extends Claim {
  tile: TileInfo;
  frame: number;
}

/**
 * TSL: a height (metres, unscaled) from a texel of TileCache's `texture`,
 * whose R and G hold the tile's encoded height, high byte then low.
 */
export function decodeHeight(
  texel: any,
  { offset, scale }: { offset: number; scale: number }
) {
  return texel.r
    .mul((255 * 256) / scale)
    .add(texel.g.mul(255 / scale))
    .sub(offset);
}

/** Tiles at or below this level are never evicted, so there is always a fallback. */
const PINNED_LEVEL = 1;

/**
 * Streams height tiles into a fixed pool of layers in one array texture.
 * Callers say which tiles they want each frame; the cache loads the most
 * important ones and evicts least-recently-used layers.
 */
export class TileCache {
  /**
   * Each sample's encoded height, as the tiles carry it: high byte (R) then
   * low (G), two bytes a sample against a float's four, and exact. Read it
   * with decodeHeight().
   */
  readonly texture: DataArrayTexture;
  /**
   * In the same layers: relief (R; ridges and gullies, 0.5 level) and
   * building cover (G).
   */
  readonly ground: DataArrayTexture;
  /** In the same layers: distance from the nearest street's kerb, encoded. */
  readonly roads: DataArrayTexture;
  readonly slots: number;
  /** Bumped whenever a tile finishes loading. */
  version = 0;

  /** What `texture` and `ground` hold, slot after slot. */
  private heights: Uint8Array;
  private grounds: Uint8Array;
  private roadFields: Uint8Array;

  private index: TileIndex;
  private slotByKey = new Map<number, number>();
  private keyBySlot: (number | null)[];
  private tileBySlot: (TileInfo | null)[];
  private lastUsed: Int32Array;
  private frame = 0;

  private wanted = new Map<number, Pending>();
  /** Asked for last frame, but not started. */
  private waiting = 0;
  private inFlight = new Map<number, Pending>();
  private failed = new Set<number>();
  private maxInFlight: number;
  private disposed = false;

  // One transferable buffer per in-flight tile at most. Keep it with
  // the arrival until all three layers have been copied into the cache.
  private spare: ArrayBuffer[] = [];
  private recycling = 0;
  private workers: Worker[] = [];
  private nextWorker = 0;
  private nextId = 0;
  private callbacks = new Map<
    number,
    (result: {
      heights?: Uint8Array<ArrayBuffer>;
      ground?: Uint8Array;
      roads?: Uint8Array;
      times?: DecodeTimes;
      error?: string;
    }) => void
  >();

  constructor(index: TileIndex, slots: number, workers = TERRAIN_WORKERS) {
    this.index = index;
    this.slots = slots;
    this.keyBySlot = Array.from({ length: slots }, () => null);
    this.tileBySlot = Array.from({ length: slots }, () => null);
    this.lastUsed = new Int32Array(slots).fill(-1);
    this.maxInFlight = workers * 2;

    const size = index.samples;
    this.heights = new Uint8Array(size * size * 2 * slots);

    this.texture = new DataArrayTexture(this.heights, size, size, slots);
    this.texture.format = RGFormat;
    this.texture.type = UnsignedByteType;
    this.texture.magFilter = NearestFilter;
    this.texture.minFilter = NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.needsUpdate = true;

    this.grounds = new Uint8Array(size * size * 2 * slots);

    this.ground = new DataArrayTexture(this.grounds, size, size, slots);
    this.ground.format = RGFormat;
    this.ground.type = UnsignedByteType;
    // Filtered by the GPU: one bilinear sample instead of four loads.
    this.ground.magFilter = LinearFilter;
    this.ground.minFilter = LinearFilter;
    this.ground.generateMipmaps = false;
    this.ground.needsUpdate = true;

    this.roadFields = new Uint8Array(size * size * slots);

    this.roads = new DataArrayTexture(this.roadFields, size, size, slots);
    this.roads.format = RedFormat;
    this.roads.type = UnsignedByteType;
    this.roads.magFilter = LinearFilter;
    this.roads.minFilter = LinearFilter;
    this.roads.generateMipmaps = false;
    this.roads.needsUpdate = true;

    for (let i = 0; i < workers; i++) {
      const worker = new Worker(new URL("./tileWorker.ts", import.meta.url));
      worker.onmessage = (event) => {
        const { id, ...result } = event.data;
        this.callbacks.get(id)?.(result);
        this.callbacks.delete(id);
      };

      this.workers.push(worker);
    }
  }

  /**
   * Terrain height (unscaled) at a world x/z from the finest loaded tile at or above minLevel, or
   * undefined if nothing covering it is loaded. For CPU queries like keeping
   * the camera above ground, so it's the same cubic B-spline the terrain is
   * drawn with: that rides up to a few metres above the samples in gullies.
   */
  heightAt(x: number, z: number, minLevel = 0): number | undefined {
    const { manifest, samples } = this.index;
    const { rootSize, tileCells, apron, encoding } = manifest;
    const data = this.heights;

    for (let level = this.index.maxLevel; level >= minLevel; level--) {
      const size = this.index.tileSize(level);
      const tx = Math.floor((x + rootSize / 2) / size);
      const ty = Math.floor((z + rootSize / 2) / size);
      const slot = this.slotByKey.get(tileKey(level, tx, ty));

      if (slot === undefined) continue;

      // As index.tileOrigin, without an array a query.
      const ox = -rootSize / 2 + tx * size;
      const oz = -rootSize / 2 + ty * size;
      const u = ((x - ox) / size) * tileCells + apron;
      const v = ((z - oz) / size) * tileCells + apron;
      const height = sampleHeight(data, samples, u, v, slot);

      // The weights come to 1, so the encoding's undone once, on the sum.
      return height / encoding.scale - encoding.offset;
    }

    return undefined;
  }

  /**
   * The finest loaded level at a world x/z, -1 if none: callers that build
   * from heightAt() and surfaceAt() can tell when finer data has arrived.
   */
  levelAt(x: number, z: number): number {
    const { rootSize } = this.index.manifest;

    for (let level = this.index.maxLevel; level >= 0; level--) {
      const size = this.index.tileSize(level);
      const tx = Math.floor((x + rootSize / 2) / size);
      const ty = Math.floor((z + rootSize / 2) / size);

      if (this.slotByKey.has(tileKey(level, tx, ty))) return level;
    }

    return -1;
  }

  /**
   * Building cover (0..1), the kerb code (0..1, as the terrain shader reads
   * it) and the relief (0..1, 0.5 level) at a world x/z, from the finest loaded tile, bilinear as the
   * GPU filters them. False if nothing covering it is loaded.
   */
  surfaceAt(
    x: number,
    z: number,
    out: { building: number; kerb: number; relief?: number }
  ) {
    const { manifest, samples } = this.index;
    const { rootSize, tileCells, apron } = manifest;
    const last = samples - 1;

    for (let level = this.index.maxLevel; level >= 0; level--) {
      const size = this.index.tileSize(level);
      const tx = Math.floor((x + rootSize / 2) / size);
      const ty = Math.floor((z + rootSize / 2) / size);
      const slot = this.slotByKey.get(tileKey(level, tx, ty));

      if (slot === undefined) continue;

      // As index.tileOrigin, without an array a query.
      const ox = -rootSize / 2 + tx * size;
      const oz = -rootSize / 2 + ty * size;

      const u = Math.min(
        Math.max(((x - ox) / size) * tileCells + apron, 0),
        last
      );

      const v = Math.min(
        Math.max(((z - oz) / size) * tileCells + apron, 0),
        last
      );

      const i = Math.min(Math.floor(u), last - 1);
      const j = Math.min(Math.floor(v), last - 1);
      const fu = u - i;
      const fv = v - j;
      const base = slot * samples * samples;

      const bilinear = (read: (sample: number) => number) => {
        const s = base + j * samples + i;
        const top = read(s) * (1 - fu) + read(s + 1) * fu;

        const bottom =
          read(s + samples) * (1 - fu) + read(s + samples + 1) * fu;

        return (top * (1 - fv) + bottom * fv) / 255;
      };

      out.relief = bilinear((s) => this.grounds[s * 2]);
      out.building = bilinear((s) => this.grounds[s * 2 + 1]);
      out.kerb = bilinear((s) => this.roadFields[s]);

      return true;
    }

    return false;
  }

  /**
   * Every tile loaded and the layer it's in, for drawing heights from the
   * cache elsewhere. Changes when `version` does.
   */
  loaded(): { tile: TileInfo; slot: number }[] {
    return this.tileBySlot.flatMap((tile, slot) =>
      tile ? [{ tile, slot }] : []
    );
  }

  /** The tile a layer holds (tileKey), or null. */
  keyAt(slot: number) {
    return this.keyBySlot[slot];
  }

  /** Snapshot a layer for a worker without transferring the live cache. */
  copyHeights(slot: number) {
    const bytes = this.index.samples ** 2 * 2;

    return this.heights.slice(slot * bytes, (slot + 1) * bytes);
  }

  /** Layer holding this tile, or undefined. Marks the tile as in use. */
  use(tile: TileInfo): number | undefined {
    const slot = this.slotByKey.get(tileKey(tile.level, tile.x, tile.y));

    if (slot !== undefined) {
      this.touch(slot);
    }

    return slot;
  }

  /**
   * Marks a layer as in use, as `use` does: for a selection kept from an
   * earlier frame, whose tiles must stay as long as it's drawn.
   */
  touch(slot: number) {
    if (this.lastUsed[slot] < this.frame) this.lastUsed[slot] = this.frame;
  }

  /**
   * Nothing loading, and nothing asked for last frame left waiting: a
   * selection made again now would ask for nothing new.
   */
  get idle() {
    return this.inFlight.size === 0 && this.waiting === 0;
  }

  /** Ask for a tile this frame. Lower priority values load first. */
  request(tile: TileInfo, priority: number, demand: Demand = Demand.Coverage) {
    const key = tileKey(tile.level, tile.x, tile.y);

    if (this.slotByKey.has(key) || this.failed.has(key)) return;

    const existing = this.inFlight.get(key) ?? this.wanted.get(key);

    if (!existing) {
      this.wanted.set(key, { tile, priority, demand, frame: this.frame });
    } else if (
      existing.frame !== this.frame ||
      demand < existing.demand ||
      (demand === existing.demand && priority < existing.priority)
    ) {
      existing.frame = this.frame;
      existing.demand = demand;
      existing.priority = priority;
    }
  }

  /** Call once per frame after all `use`/`request` calls. */
  update(reads = unpaced) {
    reads.occupy(Layer.Terrain, this.inFlight.size);

    for (const flight of this.inFlight.values()) {
      if (flight.frame !== this.frame) flight.demand = Demand.Preload;
    }

    if (!this.wanted.size) {
      this.waiting = 0;
      this.frame++;

      return;
    }

    if (reads.trace) {
      for (const [key, claim] of this.wanted)
        reads.trace.want(Layer.Terrain, key, claim);
    }

    const queue = [...this.wanted.values()].sort(byDemand);

    this.wanted.clear();

    // Only start loads there's room for. When every layer is in use, a new
    // tile would be dropped on arrival and requested again: a reload loop.
    const room =
      Math.min(this.maxInFlight, this.evictableSlots()) - this.inFlight.size;

    this.waiting = queue.length;

    for (let i = 0; i < Math.min(queue.length, room); i++) {
      const claim = queue[i];
      reads.offer({
        layer: Layer.Terrain,
        claim,
        start: () => {
          this.waiting--;
          this.load(claim, reads);
        },
      });
    }

    this.frame++;
  }

  private evictableSlots() {
    let count = 0;

    for (let slot = 0; slot < this.slots; slot++) {
      if (
        this.keyBySlot[slot] === null ||
        this.lastUsed[slot] < this.frame - 1
      ) {
        count++;
      }
    }

    return count;
  }

  get loading() {
    return this.inFlight.size;
  }

  /** Tiles wanted but not yet started. */
  get queued() {
    return this.waiting;
  }

  // The array texture layer is reused in place. Dropping the slot's key
  // cannot release any bytes, so terrain has no pressure eviction callback.
  get retainedBytes() {
    const layers =
      this.heights.byteLength +
      this.grounds.byteLength +
      this.roadFields.byteLength;

    return layers + this.recycling + this.spare.length * (layers / this.slots);
  }

  measureStorage(storage: TileStorage) {
    storage.tiles = this.slotByKey.size;

    // Reserve the full compressed caster level held by the workers.
    for (const { ranges } of this.index.manifest.casterPages ?? []) {
      storage.auxiliary += Math.max(
        0,
        ...Object.values(ranges).map(([, end]) => end)
      );
    }

    for (const [name, data] of [
      ["heights", this.heights],
      ["ground", this.grounds],
      ["roads", this.roadFields],
    ] as const) {
      storage.pool(
        name,
        data.byteLength,
        (data.byteLength / this.slots) * storage.tiles
      );
    }

    storage.spare = this.spare.reduce(
      (sum, buffer) => sum + buffer.byteLength,
      this.recycling
    );
  }

  dispose() {
    this.disposed = true;

    for (const worker of this.workers) worker.terminate();
    this.spare.length = 0;
    this.callbacks.clear();
    this.texture.dispose();
    this.ground.dispose();
    this.roads.dispose();
  }

  private load(claim: Pending, { trace, memory }: ReadAdmission) {
    const { tile } = claim;
    const key = tileKey(tile.level, tile.x, tile.y);
    const sample = trace?.start(Layer.Terrain, key, claim);
    const id = this.nextId++;

    const source = this.index.source(tile.level, tile.x, tile.y);
    const { range } = source;
    const url = new URL(source.url, location.href).href;

    const landed = () => {
      this.inFlight.delete(key);
      countLoaded();
    };

    const buffer = this.spare.pop();
    // Transfer detaches the buffer here, but it is still held by the worker.
    const reused = buffer?.byteLength ?? 0;
    this.recycling += reused;
    this.inFlight.set(key, claim);
    this.callbacks.set(id, ({ heights, ground, roads, error, times }) => {
      this.recycling -= reused;
      sample?.ready(times);

      if (error || !heights || !ground || !roads) {
        landed();
        console.warn("[terrain]", error);
        this.failed.add(key);

        return;
      }

      // Decoded, and sent to the GPU on a frame with room for it: on its
      // way until then, so the selection waits on it as it did.
      const release = memory?.hold(
        Layer.Terrain,
        heights.buffer.byteLength,
        times?.scratch
      );

      arrivals.arrived({
        rank: Layer.Terrain,
        claim,
        bytes: heights.length + ground.length + roads.length,
        apply: () => {
          release?.();
          landed();

          if (this.disposed) return;
          this.store(key, tile, heights, ground, roads);
          sample?.installed();
          this.spare.push(heights.buffer);
        },
      });
    });

    // Keep each shared blob on one worker so concurrent tiles use one fetch.
    const worker =
      this.workers[range ? range.page % this.workers.length : this.nextWorker];

    if (!range) this.nextWorker = (this.nextWorker + 1) % this.workers.length;
    worker.postMessage(
      { id, url, range, buffer, trace: !!sample || !!memory?.diagnostics },
      buffer ? [buffer] : []
    );
  }

  private store(
    key: number,
    tile: TileInfo,
    heights: Uint8Array,
    ground: Uint8Array,
    roads: Uint8Array
  ) {
    const slot = this.freeSlot();

    if (slot === undefined) return;

    const previous = this.keyBySlot[slot];

    if (previous !== null) this.slotByKey.delete(previous);

    this.keyBySlot[slot] = key;
    this.tileBySlot[slot] = tile;
    this.slotByKey.set(key, slot);
    // Count as used now so it survives until the next selection pass.
    this.lastUsed[slot] = tile.level <= PINNED_LEVEL ? 0x7fffffff : this.frame;

    this.heights.set(heights, slot * heights.length);
    this.texture.addLayerUpdate(slot);
    this.texture.needsUpdate = true;
    this.grounds.set(ground, slot * ground.length);
    this.ground.addLayerUpdate(slot);
    this.ground.needsUpdate = true;
    this.roadFields.set(roads, slot * roads.length);
    this.roads.addLayerUpdate(slot);
    this.roads.needsUpdate = true;
    this.version++;
  }

  private freeSlot(): number | undefined {
    let oldest: number | undefined;

    for (let slot = 0; slot < this.slots; slot++) {
      if (this.keyBySlot[slot] === null) return slot;

      // Loads land after update() has advanced the counter (between frames,
      // or as the next one starts), so protect whatever the last selection
      // pass drew.
      if (this.lastUsed[slot] >= this.frame - 1) continue;

      if (oldest === undefined || this.lastUsed[slot] < this.lastUsed[oldest]) {
        oldest = slot;
      }
    }

    return oldest;
  }
}
