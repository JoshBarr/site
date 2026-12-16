import {
  type Scene,
  type Texture,
  type BufferAttribute,
  Box3,
  Matrix4,
  Vector3,
  type WebGPURenderer,
} from "three/webgpu";
import type { PooledBuildings, PoolRange, TileDraw } from "../buildings/pool";
import { exposeForCost } from "../cost";
import { lastDepthFor } from "../lastDepth";
import { lightsFor } from "../environment";
import { createCasters } from "./casters";
import { createGpu } from "./gpu";
import { treeNearDistance } from "../trees/material";
import { changedCards } from "./trees";
import { forest } from "./worldCards";
import { BLOCK, FULL, WORLD, SPLIT, layout, MAX_TILES } from "./pages";
import { RangePool } from "../multiDraw";
import { atlasFor, FEEDBACK_INTERVAL } from "./receiver";

// Three's WebGPU backend exposes the buffers behind the pooled camera draws.
// Borrow them only after the scene pass has uploaded this frame's changes.
interface Backend {
  device: GPUDevice;
  get(resource: Texture | BufferAttribute): {
    texture?: GPUTexture;
    buffer?: GPUBuffer;
  };
}

// CPU ownership stops at streamed tiles. No per-cluster or per-page
// scheduling is needed here. The first records describe new tiles so
// the projection kernel can skip the unchanged part of the list.
interface Tile {
  range: PoolRange;
  block: number;
  shape: ReturnType<typeof layout>;
  wide: boolean;
  box: Box3;
  rect: number[];
}

function project(tile: Tile, basis: Matrix4) {
  const { min, max } = tile.box.clone().applyMatrix4(basis);
  tile.rect = [min.x, min.y, max.x, max.y];
}

export function createCache(renderer: WebGPURenderer, pool: PooledBuildings) {
  const { nearShadowLight } = lightsFor(renderer);
  const lastDepth = lastDepthFor(renderer);
  const { depth, tags, basis, eye } = atlasFor(renderer);
  // SAFETY: Only the WebGPU pooled path constructs this cache. Three uses
  // backend.get(attribute).buffer and backend.get(texture).texture for draws.
  const backend = renderer.backend as typeof renderer.backend & Backend;
  const device = backend.device;
  const gpu = createGpu(device);
  const casters = FULL ? createCasters(renderer) : null;
  const arena = new RangePool(8192);
  const active = new Set<PoolRange>();
  const tiles = new Map<PoolRange, Tile>();
  const direction = new Vector3();
  const lastView = new Matrix4();
  const transform = new Float32Array(44);
  const counts = new Uint32Array(transform.buffer, 144);
  const records = new Uint32Array(MAX_TILES * 8);
  const floats = new Float32Array(records.buffer);
  const invalid = new Float32Array(MAX_TILES * 8);

  const stats = {
    updates: 0,
    staticUpdates: 0,
    tiles: 0,
    geometryBytes: 0,
    async inspect() {
      const cards = forest.current;
      const result = await gpu.inspect(cards && backend.get(cards.args).buffer);

      return { ...result, treeCandidates: cards?.candidates };
    },
  };

  exposeForCost({ vsm: stats });
  let cooldown = 0;
  let lastSource: GPUTexture | undefined;

  return {
    update(
      order: (TileDraw & { range: PoolRange })[],
      sun: Vector3,
      camera: Vector3,
      scene: Scene
    ) {
      if (
        !lastDepth.valid.value ||
        (casters && !nearShadowLight.shadow.needsUpdate)
      )
        return;
      const source = backend.get(lastDepth.map).texture;
      const target = backend.get(depth).buffer;
      const table = backend.get(tags).buffer;

      if (!source || !target || !table || lastDepth.size.value.x <= 1) return;
      let reset = !direction.equals(sun);

      if (WORLD) {
        camera.toArray(transform, 32);
        transform[35] = forest.current ? treeNearDistance.value : 0;
      }

      if (SPLIT && !reset) gpu.restoreStatic(transform);

      // The mirror is independent of the camera buffers. Batch all tile
      // churn between feedback frames, including evictions and refits.
      if (cooldown > 0) cooldown--;

      if (!casters && !reset && source === lastSource && cooldown) return;

      if (reset) {
        direction.copy(sun);
        basis.value
          .lookAt(sun, new Vector3(), new Vector3(0, 1, 0))
          .transpose();
      }

      active.clear();

      for (const { range, seen, mirrored } of order) {
        if (seen || mirrored) active.add(range);
      }

      if (active.size > MAX_TILES)
        throw new Error("VSM building tile limit exceeded");
      let changes = 0;

      for (const [range, tile] of tiles) {
        if (active.has(range)) continue;
        arena.release(tile.block, tile.shape.blocks);
        tiles.delete(range);
        invalid.set(tile.rect, changes++ * 4);
      }

      const oldX = transform[40],
        oldY = transform[41];

      casters?.fit(transform);
      const refit = transform[43] !== 0;

      const scroll =
        WORLD && (oldX !== transform[40] || oldY !== transform[41]);

      if (
        (!casters || (SPLIT && !refit && !scroll && !changedCards.size)) &&
        !reset &&
        !changes &&
        active.size === tiles.size &&
        source === lastSource &&
        lastView.equals(lastDepth.into.value)
      ) {
        if (casters) {
          stats.updates++;

          if (WORLD) forest.current?.select(renderer, table, transform);
          casters.render(scene);
        }

        return;
      }

      const encoder = device.createCommandEncoder({ label: "Building VSM" });
      const admitted: Tile[] = [];

      for (const range of active) {
        if (tiles.has(range)) continue;
        const chunk = pool.shadowBuffers(range);
        const position = backend.get(chunk.position).buffer;
        const index = backend.get(chunk.index).buffer;

        if (!position || !index) continue;

        const wide = chunk.indexArray instanceof Uint32Array;
        const shape = layout(range.vertices, range.index, range.indices, wide);
        let block = arena.allocate(shape.blocks);

        if (block === null) {
          const limit = Math.floor(
            device.limits.maxStorageBufferBindingSize / (4 * BLOCK)
          );

          arena.grow(
            Math.min(
              limit,
              Math.max(arena.capacity * 2, arena.capacity + shape.blocks)
            )
          );
          block = arena.allocate(shape.blocks);

          if (block === null)
            throw new Error("VSM geometry exceeds a storage binding");
        }

        const box = new Box3().setFromArray(
          chunk.positions.subarray(
            3 * range.vertex,
            3 * (range.vertex + range.vertices)
          )
        );

        const tile: Tile = { range, block, shape, wide, box, rect: [] };
        project(tile, basis.value);
        invalid.set(tile.rect, changes++ * 4);
        tiles.set(range, tile);
        admitted.push(tile);
      }

      const tilesChanged = changes > 0;

      if (SPLIT) {
        // A refit already replaces the entire local grid. Otherwise
        // invalidate only changed card tiles and the area where moving
        // the eye can exchange 3D trees for static silhouettes.
        if (!refit && !reset) {
          const invalidate = (
            x: number,
            y: number,
            right: number,
            top: number
          ) => {
            if (changes >= invalid.length / 4) reset = true;
            else invalid.set([x, y, right, top], changes++ * 4);
          };

          for (const box of changedCards.values()) {
            const { min, max } = box.clone().applyMatrix4(basis.value);
            invalidate(min.x, min.y, max.x, max.y);
          }

          if (!WORLD && !eye.value.equals(camera)) {
            const a = eye.value.clone().applyMatrix4(basis.value);
            const b = camera.clone().applyMatrix4(basis.value);
            const r = treeNearDistance.value + 40;
            invalidate(
              Math.min(a.x, b.x) - r,
              Math.min(a.y, b.y) - r,
              Math.max(a.x, b.x) + r,
              Math.max(a.y, b.y) + r
            );
          }
        }

        changedCards.clear();
      }

      const geometry = gpu.reserve(encoder, arena.capacity);

      for (const { range, block, shape } of admitted) {
        const chunk = pool.shadowBuffers(range);
        const at = block * BLOCK;
        encoder.copyBufferToBuffer(
          backend.get(chunk.position).buffer!,
          range.vertex * 12,
          geometry,
          at * 4,
          shape.indexStart * 4
        );
        encoder.copyBufferToBuffer(
          backend.get(chunk.index).buffer!,
          shape.sourceWord * 4,
          geometry,
          (at + shape.indexStart) * 4,
          shape.indexWords * 4
        );
      }

      let maxClusters = 0;
      const added = reset ? tiles.size : admitted.length;
      const rewrite = reset || tilesChanged;

      if (rewrite) {
        // Map insertion order puts all newly admitted tiles at the end.
        let i = 0;

        for (const tile of tiles.values()) {
          if (reset) project(tile, basis.value);
          const { block, shape, wide, range } = tile;
          const row = (i++ + admitted.length) % tiles.size;

          if (row < added) maxClusters = Math.max(maxClusters, shape.clusters);
          const vertex = block * BLOCK;
          const index = vertex * (wide ? 1 : 2) + shape.index;
          records.set(
            [vertex, wide ? index + 0x80000000 : index, range.indices, block],
            row * 8
          );
          floats.set(tile.rect, row * 8 + 4);
        }
      }

      if (reset) changes = 0;
      lastView.copy(lastDepth.into.value);
      lastSource = source;
      lastView.clone().invert().toArray(transform);
      basis.value.toArray(transform, 16);
      eye.value.copy(camera).toArray(transform, 32);
      cooldown = FEEDBACK_INTERVAL;
      stats.tiles = tiles.size;
      stats.geometryBytes = geometry.size + arena.capacity * 16;
      counts.set([tiles.size, changes, ++stats.updates]);
      stats.staticUpdates++;
      gpu.update(encoder, {
        source,
        pool: target,
        table,
        transform,
        records: records.subarray(0, rewrite ? tiles.size * 8 : 0),
        invalid: invalid.subarray(0, changes * 4),
        reset,
        added,
        maxClusters,
      });

      if (SPLIT && casters) {
        if (!WORLD) casters.render(scene, true);
        gpu.saveStatic();

        if (WORLD) forest.current?.select(renderer, table, transform);
      }

      casters?.render(scene);
    },
    dispose() {
      casters?.dispose();
      gpu.dispose();
      tags.array.fill(0);
      tags.needsUpdate = true;
    },
  };
}
