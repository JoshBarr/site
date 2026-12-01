import { describe, expect, it } from "vitest";
import {
  BufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicNodeMaterial,
} from "three/webgpu";
import {
  MID_SHADOW_LAYER,
  NEAR_SHADOW_LAYER,
  REFLECTION_LAYER,
} from "../../src/components/scene/environment";
import {
  BuildingData,
  EXTRA_SIZE,
} from "../../src/components/scene/buildings/decode";
import { PooledBuildings } from "../../src/components/scene/buildings/pool";

// Every building tile in shared buffers, drawn as one object a pass: each
// tile's vertices and indices in their own ranges, and a draw a tile shown.

/** A tile of `vertices` vertices, each its number in x, and triangles over them. */
function tile(vertices: number, mark = 0): BuildingData {
  const position = new Float32Array(vertices * 3);
  const extra = new Uint16Array(vertices * EXTRA_SIZE);

  for (let v = 0; v < vertices; v++) {
    position[v * 3] = v;
    position[v * 3 + 1] = mark;
    extra[v * EXTRA_SIZE + 1] = mark;
  }

  const index = new Uint16Array((vertices - 2) * 3);

  for (let t = 0; t < vertices - 2; t++) index.set([0, t + 1, t + 2], t * 3);

  return { position, extra, index };
}

const meshes = (pool: PooledBuildings) =>
  pool.object.children.filter(
    (child): child is Mesh<InstancedBufferGeometry> => child instanceof Mesh
  );

/** A pass's mesh, on its layer, for the `chunk`th set of buffers. */
const on = (pool: PooledBuildings, layer: number, chunk = 0) =>
  meshes(pool).filter((mesh) => mesh.layers.mask === 1 << layer)[chunk];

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
  it("puts each tile in its own ranges, its indices from its first vertex", () => {
    const pool = new PooledBuildings(new MeshBasicNodeMaterial(), true);
    const a = pool.add(tile(4, 1));
    const b = pool.add(tile(5, 2));

    expect(a).toEqual({
      chunk: 0,
      vertex: 0,
      vertices: 4,
      index: 0,
      indices: 6,
    });
    expect(b).toEqual({
      chunk: 0,
      vertex: 4,
      vertices: 5,
      index: 6,
      indices: 9,
    });

    const main = on(pool, 0);
    const index = main.geometry.index!.array;
    expect(Array.from(index.slice(6, 15))).toEqual([4, 5, 6, 4, 6, 7, 4, 7, 8]);
    // b's second vertex: x 1, its mark in y and the seed.
    expect(Array.from(attribute(main, "position").slice(15, 18))).toEqual([
      1, 2, 0,
    ]);
    expect(attribute(main, "extra")[5 * EXTRA_SIZE + 1]).toBe(2);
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
    expect(attribute(main, "position")[4]).toBe(7);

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
    expect(attribute(on(pool, 0, 1), "position")).toHaveLength(300_000 * 3);
  });
});
