import { describe, expect, it } from "vitest";
import {
  BufferAttribute,
  Frustum,
  Matrix4,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicNodeMaterial,
  SpriteNodeMaterial,
} from "three/webgpu";
import {
  MID_SHADOW_LAYER,
  NEAR_SHADOW_LAYER,
  REFLECTION_LAYER,
} from "../../src/components/scene/environment";
import {
  PackedBuildingData,
  EXTRA_SIZE,
} from "../../src/components/scene/buildings/decode";
import { PooledLights } from "../../src/components/scene/buildings/lights";
import {
  blockBounds,
  BLOCK_INDICES,
  peaksOf,
} from "../../src/components/scene/buildings/peaks";
import { PooledBuildings } from "../../src/components/scene/buildings/pool";
import { TileStorage } from "../../src/components/scene/world/memory";

// Every building tile in shared buffers, drawn as one object a pass: each
// tile's vertices and indices in their own ranges, and a draw a tile shown.

/** A tile of `vertices` vertices, each its number in x, and triangles over them. */
function tile(vertices: number, mark = 0): PackedBuildingData {
  const position = new Uint16Array(vertices * 4);
  const extra = new Uint16Array(vertices * EXTRA_SIZE);

  for (let v = 0; v < vertices; v++) {
    position[v * 4] = v;
    position[v * 4 + 1] = mark;
    extra[v * EXTRA_SIZE + 1] = mark;
  }

  const index = new Uint16Array((vertices - 2) * 3);

  for (let t = 0; t < vertices - 2; t++) index.set([0, t + 1, t + 2], t * 3);

  return { position, extra, index, frame: [0, 0, 65535, 65535] };
}

/** All it draws with, without what's there for its shaders. */
const meshes = (pool: PooledBuildings) =>
  pool.object.children.filter(
    (child): child is Mesh<InstancedBufferGeometry> =>
      child instanceof Mesh && child.name !== "stand-in"
  );

/** A pass's mesh, on its layer, for the `chunk`th set of buffers. */
const on = (pool: PooledBuildings, layer: number, chunk = 0) =>
  meshes(pool).filter((mesh) => mesh.layers.mask === 1 << layer)[chunk];

/** What three does once it's drawn with a geometry. */
function sent({ attributes, index }: InstancedBufferGeometry) {
  for (const attribute of [...Object.values(attributes), index]) {
    if (attribute instanceof BufferAttribute) attribute.clearUpdateRanges();
  }
}

/** A mesh's draws this frame: [first index, index count] each. */
function draws(mesh: Mesh<InstancedBufferGeometry>) {
  const { indirect, indirectOffset } = mesh.geometry;
  const args = indirect?.array ?? [];
  const offsets = Array.isArray(indirectOffset) ? indirectOffset : [];

  return offsets.map((offset) => [args[offset / 4 + 2], args[offset / 4]]);
}

const attribute = (mesh: Mesh, name: string) => {
  const found = mesh.geometry.getAttribute(name);

  if (!(found instanceof BufferAttribute)) throw new Error(name);

  return found.array;
};

describe("pooled buildings", () => {
  it("skips only offscreen runs, leaving the mirror and shadow lists whole", () => {
    const material = new MeshBasicNodeMaterial();
    const pool = new PooledBuildings(material, true);
    const prefix = pool.add(tile(4));
    const data = tile(7);
    const n = BLOCK_INDICES;
    data.index = new Uint16Array(4 * n + 3);

    // First and fourth blocks outside, two contiguous visible blocks,
    // then a partial block crossing the right plane.
    for (const [i, v] of [4, 0, 0, 4, 2].entries()) {
      for (let j = i * n; j < Math.min((i + 1) * n, data.index.length); j += 3)
        data.index.set([v, v + 1, v + 2], j);
    }

    const world = Float32Array.from({ length: 21 }, (_, i) =>
      i % 3 === 0 ? i / 3 : 0
    );

    world[6] = 0.5;
    data.blocks = blockBounds(data.index.length);
    peaksOf(
      world,
      data.extra,
      data.index,
      { minX: 0, minZ: -1, maxX: 8, maxZ: 1 },
      data.blocks
    );
    const range = pool.add(data);
    const camera = new Frustum().setFromProjectionMatrix(new Matrix4());
    const all = { seen: true, mirrored: true, near: true, mid: true };
    pool.begin();
    pool.draw(range, all, camera);
    pool.end();
    expect(draws(on(pool, 0))).toEqual([
      [6 + n, 2 * n],
      [6 + 4 * n, 3],
    ]);
    expect(pool.selected(range, 0)).toBe(true);
    expect(pool.selected(prefix, 0)).toBe(false);

    for (const layer of [NEAR_SHADOW_LAYER, MID_SHADOW_LAYER, REFLECTION_LAYER])
      expect(draws(on(pool, layer))).toEqual([[6, 4 * n + 3]]);
    camera.setFromProjectionMatrix(new Matrix4().makeTranslation(20, 0, 0));
    pool.begin();
    pool.draw(range, all, camera);
    pool.end();
    expect(pool.selected(range, 0)).toBe(false);
    expect(pool.selected(range, MID_SHADOW_LAYER)).toBe(true);
    pool.dispose();
    material.dispose();
  });

  it("switches camera materials without moving the tile or changing shadow and mirror draws", () => {
    const full = new MeshBasicNodeMaterial();
    const plain = new MeshBasicNodeMaterial();
    const distant = new MeshBasicNodeMaterial();
    const pool = new PooledBuildings(full, true, { plain, distant });
    const peaks = new Float32Array(1);
    const a = pool.add({ ...tile(4), peaks });
    const b = pool.add(tile(5));
    const all = { seen: true, near: true, mid: true, mirrored: true };

    const [near, middle, far] = meshes(pool).filter(
      (mesh) => mesh.layers.mask === 1
    );

    expect(a.peaks).toBe(peaks);
    expect(near.material).toBe(full);
    expect(middle.material).toBe(plain);
    expect(far.material).toBe(distant);
    expect(near.geometry.index).toBe(far.geometry.index);
    expect(near.geometry.attributes.extra).toBe(far.geometry.attributes.extra);
    pool.begin();
    pool.draw(a, all);
    pool.draw(b, { ...all, shade: "distant" });
    pool.end();
    expect(draws(near)).toEqual([[0, 6]]);
    expect(draws(far)).toEqual([[6, 9]]);
    expect(pool.selected(b, 0)).toBe(true);

    for (const layer of [
      NEAR_SHADOW_LAYER,
      MID_SHADOW_LAYER,
      REFLECTION_LAYER,
    ]) {
      expect(draws(on(pool, layer))).toEqual([
        [0, 6],
        [6, 9],
      ]);
    }

    pool.begin();
    pool.draw(b, all);
    pool.draw(a, { ...all, shade: "plain" });
    pool.end();
    expect(draws(near)).toEqual([[6, 9]]);
    expect(draws(middle)).toEqual([[0, 6]]);
    expect(far.visible).toBe(false);
    pool.dispose();
    full.dispose();
    plain.dispose();
    distant.dispose();
  });

  it("puts each tile in its own ranges, its indices from its first vertex", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), true);
    const a = pool.add(tile(4, 1));
    const b = pool.add(tile(5, 2));

    expect(a).toEqual({
      chunk: 0,
      instance: 0,
      vertex: 0,
      vertices: 4,
      index: 0,
      indices: 6,
    });
    expect(b).toEqual({
      chunk: 0,
      instance: 1,
      vertex: 4,
      vertices: 5,
      index: 6,
      indices: 9,
    });

    const main = on(pool, 0);
    const index = main.geometry.index!.array;
    expect(index).toBeInstanceOf(Uint16Array);
    expect(Array.from(index.slice(6, 15))).toEqual([0, 1, 2, 0, 2, 3, 0, 3, 4]);
    // b's second vertex: x 1, its mark in y and the seed.
    expect(Array.from(attribute(main, "position").slice(20, 23))).toEqual([
      1, 2, 0,
    ]);
    expect(attribute(main, "extra")[5 * EXTRA_SIZE + 1]).toBe(2);
  });

  it("uploads only what's in a chunk as it's first drawn, and then what's new", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), true);
    const first = pool.add(tile(4));
    const { geometry } = on(pool, 0);
    const position = geometry.getAttribute("position");

    if (!(position instanceof BufferAttribute)) throw new Error("position");

    for (const mesh of meshes(pool)) {
      expect(mesh.geometry.boundingSphere).not.toBeNull();
    }

    // All there is of it so far, and not the rest of the buffer.
    expect(position.updateRanges).toEqual([{ start: 0, count: 16 }]);
    expect(geometry.index!.updateRanges).toEqual([{ start: 0, count: 6 }]);

    pool.begin();
    pool.draw(first, { seen: true, mirrored: false, near: false, mid: false });
    pool.end();
    sent(geometry);
    pool.add(tile(5));
    expect(position.updateRanges).toEqual([{ start: 16, count: 20 }]);
    expect(geometry.index!.updateRanges).toEqual([{ start: 6, count: 9 }]);
    pool.dispose();
  });

  it("combines adjacent uploads but leaves untouched gaps alone", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), false);
    const first = pool.add(tile(4));
    const second = pool.add(tile(4));
    pool.add(tile(4));
    pool.begin();
    pool.draw(first, { seen: true, mirrored: false, near: false, mid: false });
    pool.end();
    const { geometry } = on(pool, 0);
    sent(geometry);
    pool.add(tile(4));
    pool.add(tile(5));
    pool.remove(second);
    pool.add(tile(4));
    expect(geometry.index!.updateRanges).toEqual([
      { start: 18, count: 15 },
      { start: 6, count: 6 },
    ]);
    pool.dispose();
  });

  it("uses a full base vertex in every pass even for a tile past vertex 65535", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), true);
    pool.add(tile(40000));
    pool.add(tile(30001));
    const data = tile(4);
    const range = pool.add(data);
    expect(range.vertex).toBe(70001);
    expect(PooledBuildings.bytes(data)).toBe(4 * 16 + 6 * 2);

    pool.begin();
    pool.draw(range, { seen: true, mirrored: true, near: true, mid: true });
    pool.end();

    for (const mesh of meshes(pool)) {
      const { index, indirect } = mesh.geometry;
      expect(index!.array.slice(range.index, range.index + 6)).toEqual(
        data.index
      );
      expect(indirect!.array.slice(0, 5)).toEqual(
        new Uint32Array([6, 1, range.index, 70001, 2])
      );
    }
  });

  it("keeps a tile with 32-bit indices in its own compatible chunk", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), false);
    const large = tile(70000);
    large.index = new Uint32Array([0, 1, 69999]);
    const range = pool.add(large);
    const small = pool.add(tile(3));
    expect(range.chunk).not.toBe(small.chunk);
    const index = on(pool, 0, range.chunk).geometry.index!.array;
    expect(index.slice(range.index, range.index + 3)).toEqual(large.index);
    expect(PooledBuildings.bytes(large)).toBe(70000 * 16 + 3 * 4);

    const before = new TileStorage();
    pool.measureStorage(before);
    expect(before.report().pools.indices.payload).toBe(3 * 4 + 3 * 2);
    expect(before.report().pools.vertices.payload).toBe(70003 * 16);
    pool.remove(range);
    const after = new TileStorage();
    pool.measureStorage(after);
    expect(after.report().payload).toBe(3 * 16 + 3 * 2);
    expect(after.report().retained).toBe(before.report().retained);
  });

  it("draws a tile in the view, the mirror and each shadow map it's in", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), true);
    const a = pool.add(tile(4));
    const b = pool.add(tile(5));
    const both = { near: true, mid: true };

    pool.begin();
    pool.draw(a, { seen: true, mirrored: true, ...both });
    // Past the view's sides: in the mirror, and the mid map alone.
    pool.draw(b, { seen: false, mirrored: true, near: false, mid: true });
    pool.end();

    expect(pool.selected(b, 0)).toBe(false);
    expect(pool.selected(b, REFLECTION_LAYER)).toBe(true);
    expect(pool.selected(a, NEAR_SHADOW_LAYER)).toBe(true);
    expect(draws(on(pool, 0))).toEqual([[0, 6]]);
    expect(draws(on(pool, NEAR_SHADOW_LAYER))).toEqual([[0, 6]]);
    expect(draws(on(pool, MID_SHADOW_LAYER))).toEqual([
      [0, 6],
      [6, 9],
    ]);
    expect(draws(on(pool, REFLECTION_LAYER))).toEqual([
      [0, 6],
      [6, 9],
    ]);

    // Out of the near map's square: in the view, not its shadow.
    pool.begin();
    pool.draw(a, { seen: true, mirrored: true, near: false, mid: true });
    pool.end();
    expect(pool.selected(b, REFLECTION_LAYER)).toBe(false);
    expect(pool.selected(a, NEAR_SHADOW_LAYER)).toBe(false);
    expect(on(pool, NEAR_SHADOW_LAYER).visible).toBe(false);

    // Not mirrored (at night), and nothing past the sides: no mirror draw,
    // and its mesh hidden, or three would draw it once regardless.
    pool.begin();
    pool.draw(a, { seen: true, mirrored: false, ...both });
    pool.end();
    expect(on(pool, REFLECTION_LAYER).visible).toBe(false);
    expect(on(pool, 0).visible).toBe(true);
  });

  it("has no mirror where reflections are off", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), false);

    expect(meshes(pool).map((mesh) => mesh.layers.mask)).toEqual([
      1,
      1 << NEAR_SHADOW_LAYER,
      1 << MID_SHADOW_LAYER,
    ]);
  });

  it("takes back a tile's ranges for the next", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), false);
    const a = pool.add(tile(4));
    pool.add(tile(4));
    pool.remove(a);

    expect(pool.add(tile(3))).toEqual({
      chunk: 0,
      instance: 0,
      vertex: 0,
      vertices: 3,
      index: 0,
      indices: 3,
    });
  });

  it("starts new buffers when a tile fits in none, leaving the rest be", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), false);
    const first = pool.add(tile(4, 7));
    const before = on(pool, 0).geometry.getAttribute("position");
    // Most of the quarter million vertices a set of buffers holds, twice.
    const a = pool.add(tile(200_000, 8));
    const b = pool.add(tile(200_000, 9));

    expect([first.chunk, a.chunk, b.chunk]).toEqual([0, 0, 1]);
    expect(b.vertex).toBe(0);

    // The first buffers are the ones they were: nothing's sent again.
    const main = on(pool, 0);
    expect(main.geometry.getAttribute("position")).toBe(before);
    expect(attribute(main, "position")[5]).toBe(7);

    // The new ones have a mesh a pass too, sharing them.
    const next = on(pool, 0, 1);
    expect(attribute(next, "position")[1]).toBe(9);
    expect(next.geometry.index!.array[b.index + 1]).toBe(1);
    expect(
      on(pool, NEAR_SHADOW_LAYER, 1).geometry.getAttribute("position")
    ).toBe(next.geometry.getAttribute("position"));

    // Each tile's drawn from its own buffers' mesh.
    pool.begin();
    pool.draw(a, { seen: true, mirrored: false, near: false, mid: false });
    pool.draw(b, { seen: true, mirrored: false, near: true, mid: false });
    pool.end();

    expect(draws(main)).toEqual([[a.index, a.indices]]);
    expect(draws(next)).toEqual([[b.index, b.indices]]);
    expect(on(pool, NEAR_SHADOW_LAYER).visible).toBe(false);
    expect(on(pool, NEAR_SHADOW_LAYER, 1).visible).toBe(true);

    // And room freed in the first is used before more buffers are made.
    pool.remove(a);
    expect(pool.add(tile(1000)).chunk).toBe(0);
  });

  it("fits a tile bigger than a set of buffers", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), false);
    const big = pool.add(tile(300_000, 9));

    expect(big).toMatchObject({ chunk: 1, vertex: 0, vertices: 300_000 });
    expect(attribute(on(pool, 0, 1), "position")).toHaveLength(300_000 * 4);
  });
});

describe("pooled window lights", () => {
  it("shares light data but keeps the extra tiles in the mirror alone", () => {
    const pool = new PooledLights(new SpriteNodeMaterial(), true, 2);

    const lights = (count: number, mark: number) => ({
      position: new Float32Array(count * 3).fill(mark),
      info: new Uint16Array(count * 4).fill(mark),
    });

    const side = pool.add(lights(1, 1));
    const front = pool.add(lights(2, 2));
    const [main, mirror] = front.chunk.views;
    const storage = new TileStorage();
    pool.measureStorage(storage);
    expect(storage.report().payload).toBe(3 * 20);
    expect(storage.report().auxiliary).toBe(
      main.list.attribute.array.byteLength +
        mirror.list.attribute.array.byteLength
    );

    pool.begin();
    // Traversal visits the higher range first.
    pool.draw(front, true);
    pool.draw(side, false);
    pool.end();

    expect(main.sprite.layers.mask).toBe(1);
    expect(mirror.sprite.layers.mask).toBe(1 << REFLECTION_LAYER);
    expect(main.sprite.geometry.indirectOffset).toEqual([0]);
    expect(mirror.sprite.geometry.indirectOffset).toEqual([0]);
    expect(main.list.attribute.array.slice(0, 5)).toEqual(
      new Uint32Array([6, 2, 0, 0, 1])
    );
    expect(mirror.list.attribute.array.slice(0, 5)).toEqual(
      new Uint32Array([6, 3, 0, 0, 0])
    );

    pool.begin();
    pool.draw(front, true, false);
    pool.draw(side, false, false);
    pool.end();
    expect(main.sprite.visible).toBe(true);
    expect(mirror.sprite.visible).toBe(false);

    pool.begin();
    pool.end();
    expect(main.sprite.visible).toBe(false);
    expect(mirror.sprite.visible).toBe(false);

    pool.remove(side);
    const replacement = pool.add(lights(1, 3));
    expect(replacement.first).toBe(side.first);
    const { position, info } = front.chunk.buffer;
    expect(info.normalized).toBe(true);
    expect(position.array[0]).toBe(3);
    expect(position.array[3]).toBe(2);
    expect(info.array[0]).toBe(3);
    expect(info.array[4]).toBe(2);
    expect(position.updateRanges).toEqual([{ start: 0, count: 3 }]);
    expect(info.updateRanges).toEqual([{ start: 0, count: 4 }]);

    pool.dispose();
    expect(pool.object.children).toHaveLength(0);
  });
});
