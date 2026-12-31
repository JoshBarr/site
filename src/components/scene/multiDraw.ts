import { useLayoutEffect } from "react";
import {
  BufferAttribute,
  type BufferGeometry,
  IndirectStorageBufferAttribute,
  InstancedBufferGeometry,
  type Renderer,
  Sphere,
} from "three/webgpu";
import { isWebGPU, useRenderer } from "./renderer";
import { switchedOff } from "./stats";
import { send } from "./upload";

// Many small instanced draws of one material as one object: each piece's
// instances kept in its own range of one shared buffer (`RangePool`), and a
// list of draws made new each frame (`DrawList`), one per piece in view, each
// starting at its piece's first instance. three takes them for indirect ones,
// and they're made plain on their way to the GPU (`drawDirectly`).
//
// three spends about 7–9 µs of the main thread on each object it draws (its
// render object, bindings, pipeline), on an M1. Measured 2026-12-01 at the
// city view: 167 tree tiles and 158 shrub chunks were 2.5 ms of it a frame.

/**
 * Whether the renderer can start an indirect draw part way into a buffer of
 * instances: WebGPU, with `indirect-first-instance` (three asks for every
 * feature the adapter has). The WebGL fallback draws piece by piece.
 * `?off=multidraw` draws piece by piece anyway.
 */
export function canMultiDraw(renderer: Renderer) {
  return (
    isWebGPU(renderer) &&
    // Not yet (or never, as in the tests, with no GPU): piece by piece.
    renderer.hasInitialized() &&
    renderer.hasFeature("indirect-first-instance") &&
    !switchedOff("multidraw")
  );
}

/**
 * Where a solid layer drawn from a list of indirect draws (buildings, road,
 * turbines) goes among the opaque objects: first. three sorts opaque
 * objects nearest first, so what they hide isn't shaded; as a mesh a piece,
 * a layer's nearest pieces were drawn ahead of the terrain, and as one
 * object it's sorted by its buffers' bounds and was drawn after it and the
 * trees, shading all that it then covered. Measured 2026-12-01 at the city
 * view on an M1 (scripts/perf/cost.mjs): the buildings as one object, drawn
 * last, cost 0.8 ms of GPU a frame more than a mesh a tile; first, 0.05.
 * Not the trees and shrubs: drawn first, the trees cost more (their cards
 * cut out). As one object each, drawn where three sorts them, they cost the
 * GPU what a mesh a piece does, within noise, switched one at a time
 * (?off=treepool, ?off=shrubpool; two rounds each, 2026-12-01); both at once
 * read about 0.25 ms dearer as one object, within what loads differ by.
 */
export const POOLED_ORDER = -1;

/**
 * And where trees go: after everything else that's solid. A tile-based GPU
 * shades only what's in front once a tile's solid surfaces are all in, but
 * a card's pixel has to be shaded to say whether it's there at all, along
 * with whatever's behind it so far. Drawn among the rest where three sorts
 * them, they had ground and plants shaded that were hidden by the end: 0.4
 * ms of a night frame in the bush at Zealandia on an M1, and nothing either
 * way over Brooklyn and Mt Victoria (meter.mjs, 2026-12-27).
 */
export const TREES_ORDER = 0.5;

/**
 * An opaque pool is culled by piece and sorted as a unit at the world
 * origin. Three otherwise scans every position twice on the first draw of
 * each pass, including hundreds of thousands of unused slots. The result
 * would be stale as soon as another piece arrived.
 */
export function pooledBounds() {
  return new Sphere(undefined, Infinity);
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

/** The lists of draws whose numbers are this page's own. */
const lists = new WeakSet<object>();

/** As much of three's render object as says what it draws. */
interface Drawn {
  getIndirect(): { array: ArrayLike<number> } | null;
}

/** As much of a WebGPU render pass as draws. */
interface Pass {
  draw(count: number, instances: number, first: number, start: number): void;
  drawIndexed(
    count: number,
    instances: number,
    first: number,
    base: number,
    start: number
  ): void;
  drawIndirect(buffer: PassedOn, offset: number): void;
  drawIndexedIndirect(buffer: PassedOn, offset: number): void;
}

/** What else three hands its draw, passed on as it came. */
interface PassedOn {
  readonly constructor?: unknown;
}

/**
 * Has three make a DrawList's draws as plain ones, from the numbers the page
 * has written in it. three can only be handed several draws of a geometry as
 * indirect ones, which leave the GPU to fetch each one's numbers, once the
 * browser's had a pass of its own check them. Of a night's frame over Te Aro
 * on an M1, some 900 draws, that was 2.5 ms, and more the more ways the city
 * was split up to be shaded (meter.mjs, 2026-12-30).
 *
 * It goes through the pass three hands its own draw: private to three, so if
 * that's gone they're drawn indirectly, as they are by `?off=directdraws`.
 * Returns a function that puts three's own way back.
 */
export function drawDirectly(renderer: { backend: object }) {
  if (!isWebGPU(renderer) || switchedOff("directdraws")) return () => {};

  // SAFETY: the backend's internals are untyped (see WebGPUBackend's _draw).
  const backend = renderer.backend as {
    _draw?: (
      drawn: Drawn,
      info: PassedOn,
      context: PassedOn,
      pipeline: PassedOn,
      bindings: PassedOn,
      buffers: PassedOn,
      params: PassedOn,
      pass: Pass,
      sets: PassedOn,
      camera?: number
    ) => void;
  };

  const { _draw } = backend;

  if (!_draw) return () => {};

  let args: ArrayLike<number> | null = null;
  const own = new WeakSet<Pass>();

  backend._draw = function (
    drawn,
    info,
    context,
    pipeline,
    bindings,
    buffers,
    params,
    pass,
    sets,
    camera
  ) {
    const list = drawn.getIndirect();
    args = list && lists.has(list) ? list.array : null;

    if (args && !own.has(pass)) {
      own.add(pass);
      const { drawIndirect, drawIndexedIndirect } = pass;

      pass.drawIndirect = function (buffer, offset) {
        if (!args) return drawIndirect.call(this, buffer, offset);
        const at = offset / 4;
        this.draw(args[at], args[at + 1], args[at + 2], args[at + 3]);
      };

      pass.drawIndexedIndirect = function (buffer, offset) {
        if (!args) return drawIndexedIndirect.call(this, buffer, offset);
        const at = offset / 4;

        this.drawIndexed(
          args[at],
          args[at + 1],
          args[at + 2],
          // Signed, though it's kept with the rest of them.
          args[at + 3] | 0,
          args[at + 4]
        );
      };
    }

    _draw.call(
      this,
      drawn,
      info,
      context,
      pipeline,
      bindings,
      buffers,
      params,
      pass,
      sets,
      camera
    );
  };

  return () => {
    backend._draw = _draw;
  };
}

/** See drawDirectly: for as long as it's mounted in the Canvas. */
export function DrawDirectly() {
  const renderer = useRenderer();

  useLayoutEffect(() => drawDirectly(renderer), [renderer]);

  return null;
}

/**
 * A frame's draws of one geometry, made indirect: `begin`, a `push` for each
 * piece in view, then `end`, which sends only the draws written and points
 * the geometry at them. Returns how many there are; with none, the owner
 * hides the mesh (three would draw it once). Indexed draws are five u32s;
 * with `indexed` false, of a geometry with no index, four (vertex count,
 * instances, first vertex, first instance).
 */
export class DrawList {
  readonly attribute: IndirectStorageBufferAttribute;
  readonly capacity: number;
  private readonly args: Uint32Array;
  private readonly offsets: number[] = [];
  private readonly distances: number[] = [];
  private readonly size: number;
  private count = 0;
  /** Length known to be queued or on the GPU. A skipped shadow pass
   * may still have an earlier update range pending (see send). */
  private retained = 0;

  constructor(capacity: number, indexed = true) {
    this.capacity = capacity;
    this.size = indexed ? 5 : 4;
    this.args = new Uint32Array(capacity * this.size);
    this.attribute = new IndirectStorageBufferAttribute(this.args, this.size);
    lists.add(this.attribute);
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
    this.distances.length = 0;
  }

  /** For visibility diagnostics. Ignore stale commands past the list end. */
  hasFirst(first: number, length = 1) {
    for (let i = 0; i < this.count; i++) {
      const start = this.args[i * this.size + 2];

      if (start >= first && start < first + length) return true;
    }

    return false;
  }

  /** Runs can span neighbouring tiles. Count only this tile's overlap. */
  instancesIn(firstInstance: number, length: number) {
    let instances = 0;

    for (let i = 0; i < this.count; i++) {
      const at = i * this.size;

      const first = this.args[at + this.size - 1];

      const start = Math.max(first, firstInstance);
      const end = Math.min(first + this.args[at + 1], firstInstance + length);

      if (end > start) instances += end - start;
    }

    return instances;
  }

  /**
   * One draw: `count` indices (or vertices) from `first`, `instanceCount`
   * instances from `firstInstance`. False when the list is full.
   * Supply distances to draw nearest first. Equal distances keep insertion
   * order, and draws without a distance count as zero. For indexed draws,
   * baseVertex lets each piece keep indices relative to its own vertices.
   */
  push(
    first: number,
    count: number,
    firstInstance: number,
    instanceCount: number,
    distance?: number,
    baseVertex = 0
  ) {
    if (instanceCount <= 0) return true;

    if (this.count === this.capacity) return false;

    const { args, size } = this;
    const at = this.count * size;

    if (
      this.count >= this.retained ||
      args[at] !== count ||
      args[at + 1] !== instanceCount ||
      args[at + 2] !== first ||
      (size === 5 && args[at + 3] !== baseVertex >>> 0) ||
      args[at + size - 1] !== firstInstance
    ) {
      this.retained = Math.min(this.retained, this.count);
      args[at] = count;
      args[at + 1] = instanceCount;
      args[at + 2] = first;

      if (size === 5) args[at + 3] = baseVertex;
      args[at + size - 1] = firstInstance;
    }

    this.offsets.push(at * 4);

    if (distance !== undefined) this.distances[this.count] = distance;
    this.count++;

    return true;
  }

  end() {
    // Three issues indirect draws in offset order. Leave the argument
    // buffer and the instance ranges themselves in their original order.
    if (this.distances.length && this.count > 1) {
      const stride = this.size * Uint32Array.BYTES_PER_ELEMENT;
      const distances = this.distances;

      this.offsets.sort(
        (a, b) => (distances[a / stride] ?? 0) - (distances[b / stride] ?? 0)
      );
    }

    send(this.attribute, this.count, this.retained);
    this.retained = this.count;

    return this.count;
  }
}

/**
 * Adjacent instance ranges of the same model can be one indexed draw.
 * Keep the run open until a gap or model change so DrawList compares
 * the final commands against the previous frame. No sorting or reordering.
 */
export class InstanceRuns extends DrawList {
  private first = 0;
  private indices = 0;
  private start = 0;
  private instances = 0;
  private distance?: number;

  begin() {
    super.begin();
    this.instances = 0;
  }

  append(
    first: number,
    indices: number,
    start: number,
    instances: number,
    distance?: number
  ) {
    if (!instances) return;

    if (
      this.instances &&
      this.first === first &&
      this.indices === indices &&
      this.distance === distance &&
      this.start + this.instances === start
    ) {
      this.instances += instances;

      return;
    }

    this.flush();
    this.first = first;
    this.indices = indices;
    this.start = start;
    this.instances = instances;
    this.distance = distance;
  }

  private flush() {
    if (!this.instances) return;
    // Each caller reserves one command per input range.
    this.push(
      this.first,
      this.indices,
      this.start,
      this.instances,
      this.distance
    );
    this.instances = 0;
  }

  end() {
    this.flush();

    return super.end();
  }
}

/**
 * Each model's geometry, one after another in one buffer, a group each: for
 * instances of several models drawn as one object, a draw a model. They
 * need the same attributes, and an index each.
 */
export function joinGeometries(geometries: BufferGeometry[]) {
  const joined = new InstancedBufferGeometry();
  const vertices = geometries.map((g) => g.getAttribute("position").count);
  const total = vertices.reduce((sum, n) => sum + n, 0);
  const indices = geometries.reduce((sum, g) => sum + g.index!.count, 0);
  const index = new Uint32Array(indices);
  let v = 0;
  let i = 0;

  geometries.forEach((g, k) => {
    joined.addGroup(i, g.index!.count);

    for (const at of g.index!.array) index[i++] = at + v;
    v += vertices[k];
  });

  for (const name of Object.keys(geometries[0].attributes)) {
    const { itemSize } = geometries[0].getAttribute(name);
    const array = new Float32Array(total * itemSize);
    let at = 0;

    for (const g of geometries) {
      const values = g.getAttribute(name).array;
      array.set(values, at);
      at += values.length;
    }

    joined.setAttribute(name, new BufferAttribute(array, itemSize));
  }

  joined.setIndex(new BufferAttribute(index, 1));

  return joined;
}
