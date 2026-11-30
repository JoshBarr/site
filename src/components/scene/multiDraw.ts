import {
  type BufferGeometry,
  IndirectStorageBufferAttribute,
  type Renderer,
} from "three/webgpu";
import { switchedOff } from "./stats";
import { send } from "./upload";

// Many small instanced draws of one material as one object: each piece's
// instances kept in its own range of one shared buffer (`RangePool`), and a
// list of indirect draws made new each frame (`DrawList`), one per piece in
// view, each starting at its piece's first instance. three spends about
// 7–9 µs of the main thread on each object it draws (its render object,
// bindings, pipeline), on an M1; the GPU's own encoder, a microsecond or so a
// draw. Measured 2026-12-01 at the city view: 167 tree tiles and 158 shrub
// chunks were 2.5 ms of it a frame, and the GPU took no longer for them.

/**
 * Whether the renderer can start an indirect draw part way into a buffer of
 * instances: WebGPU, with `indirect-first-instance` (three asks for every
 * feature the adapter has). The WebGL fallback draws piece by piece.
 * `?off=multidraw` draws piece by piece anyway.
 */
export function canMultiDraw(renderer: Renderer) {
  const { backend } = renderer;

  return (
    "isWebGPUBackend" in backend &&
    backend.isWebGPUBackend === true &&
    // Not yet (or never, as in the tests, with no GPU): piece by piece.
    renderer.hasInitialized() &&
    renderer.hasFeature("indirect-first-instance") &&
    !switchedOff("multidraw")
  );
}

/**
 * Ranges of a buffer of `capacity` items, given out first fit and taken
 * back, the free ones kept merged. `allocate` says null when there's no run
 * long enough: the owner grows the buffer and `grow`s the pool to match.
 */
export class RangePool {
  capacity: number;
  /** Free runs, in order along the buffer, none touching. */
  private free: { start: number; size: number }[];

  constructor(capacity: number) {
    this.capacity = capacity;
    this.free = capacity > 0 ? [{ start: 0, size: capacity }] : [];
  }

  /** The start of a free run of `size` items, now taken, or null. */
  allocate(size: number): number | null {
    if (size <= 0) return 0;

    for (let i = 0; i < this.free.length; i++) {
      const run = this.free[i];

      if (run.size < size) continue;
      const start = run.start;
      run.start += size;
      run.size -= size;

      if (run.size === 0) this.free.splice(i, 1);

      return start;
    }

    return null;
  }

  /** Gives back `size` items from `start`. */
  release(start: number, size: number) {
    if (size <= 0) return;
    const { free } = this;
    let i = 0;

    while (i < free.length && free[i].start < start) i++;
    const before = free[i - 1];
    const after = free[i];
    const joinsBefore = before && before.start + before.size === start;
    const joinsAfter = after && start + size === after.start;

    if (joinsBefore && joinsAfter) {
      before.size += size + after.size;
      free.splice(i, 1);
    } else if (joinsBefore) {
      before.size += size;
    } else if (joinsAfter) {
      after.start = start;
      after.size += size;
    } else {
      free.splice(i, 0, { start, size });
    }
  }

  /** Extends the buffer to `capacity` items, the new ones free. */
  grow(capacity: number) {
    if (capacity <= this.capacity) return;
    const added = capacity - this.capacity;
    const start = this.capacity;
    this.capacity = capacity;
    this.release(start, added);
  }

  /** Items given out. */
  get used() {
    return this.capacity - this.free.reduce((sum, run) => sum + run.size, 0);
  }
}

/** Bytes of one indirect indexed draw: five u32s. */
const STRIDE = 20;

/**
 * A frame's indexed draws of one geometry, made indirect: `begin`, a `push`
 * for each piece in view, then `end`, which sends only the draws written
 * and points the geometry at them. Returns how many there are; with none,
 * the owner hides the mesh (three would draw it once).
 */
export class DrawList {
  readonly attribute: IndirectStorageBufferAttribute;
  readonly capacity: number;
  private readonly args: Uint32Array;
  private readonly offsets: number[] = [];
  private count = 0;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.args = new Uint32Array(capacity * 5);
    this.attribute = new IndirectStorageBufferAttribute(this.args, 5);
  }

  /** Has `geometry` draw from this list. */
  attach(geometry: BufferGeometry) {
    geometry.setIndirect(this.attribute, this.offsets);

    // Not read for an indirect draw, but three skips a draw of none.
    if ("instanceCount" in geometry) geometry.instanceCount = 1;
  }

  begin() {
    this.count = 0;
    this.offsets.length = 0;
  }

  /**
   * One draw: `indexCount` indices from `firstIndex`, `instanceCount`
   * instances from `firstInstance`. False when the list is full.
   */
  push(
    firstIndex: number,
    indexCount: number,
    firstInstance: number,
    instanceCount: number
  ) {
    if (instanceCount <= 0) return true;

    if (this.count === this.capacity) return false;

    const at = this.count * 5;
    this.args[at] = indexCount;
    this.args[at + 1] = instanceCount;
    this.args[at + 2] = firstIndex;
    this.args[at + 3] = 0;
    this.args[at + 4] = firstInstance;
    this.offsets.push(this.count * STRIDE);
    this.count++;

    return true;
  }

  end() {
    send(this.attribute, this.count);

    return this.count;
  }
}
