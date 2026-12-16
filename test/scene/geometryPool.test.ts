import { describe, expect, it } from "vitest";
import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshBasicNodeMaterial,
} from "three/webgpu";
import { NEAR_SHADOW_LAYER } from "../../src/components/scene/environment";
import { GeometryPool } from "../../src/components/scene/geometryPool";
import { POOLED_ORDER } from "../../src/components/scene/multiDraw";

// Pieces of one material's geometry in shared buffers, drawn in batches per
// view, or, without indirect draws, a mesh a piece.

const VIEWS = [
  { layer: 0, receiveShadow: true },
  { layer: NEAR_SHADOW_LAYER, castShadow: true },
];

/** A piece of `triangles` triangles, its vertices `x` along, `mark` in y. */
function piece(triangles: number, x = 0, mark = 0) {
  const vertices = triangles * 3;
  const position = new Float32Array(vertices * 3);
  const tone = new Float32Array(vertices).fill(mark);

  for (let v = 0; v < vertices; v++) {
    position.set([x + v, mark, 0], v * 3);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("tone", new BufferAttribute(tone, 1));

  return geometry;
}

const meshes = (pool: GeometryPool) =>
  pool.object.children.filter((child): child is Mesh => child instanceof Mesh);

/** A view's draws this frame: [first vertex, vertex count] each. */
function draws(mesh: Mesh) {
  const { indirect, indirectOffset } = mesh.geometry;
  const args = indirect?.array ?? [];
  const offsets = Array.isArray(indirectOffset) ? indirectOffset : [];

  return offsets.map((offset) => [args[offset / 4 + 2], args[offset / 4]]);
}

const material = () => new MeshBasicNodeMaterial();

describe("geometry pool", () => {
  it("copies each piece into its own range, and knows its bounds", () => {
    const pool = new GeometryPool(
      material(),
      { position: 3, tone: 1 },
      VIEWS,
      true,
      "test"
    );

    const a = pool.add(piece(2, 0, 1));
    const b = pool.add(piece(1, 100, 2));
    expect([a.first, a.count, b.first, b.count]).toEqual([0, 6, 6, 3]);
    expect(b.box.min.x).toBe(100);
    expect(b.box.max.x).toBe(102);

    const [main] = meshes(pool);
    const tone = main.geometry.getAttribute("tone");
    expect([tone.getX(5), tone.getX(6)]).toEqual([1, 2]);
    expect(main.geometry.getAttribute("position").getX(7)).toBe(101);
  });

  it("can fit a fixed set of pieces exactly without scanning the pool for sorting", () => {
    const pool = new GeometryPool(
      material(),
      { position: 3, tone: 1 },
      VIEWS,
      true,
      "portals",
      9
    );

    pool.add(piece(1));
    pool.add(piece(2));

    for (const mesh of meshes(pool)) {
      expect(mesh.geometry.getAttribute("position").count).toBe(9);
      expect(mesh.geometry.boundingSphere).not.toBeNull();
      expect(mesh.frustumCulled).toBe(false);
    }

    pool.dispose();
  });

  it("draws in each view only what the layer asks, first of the opaque objects", () => {
    const pool = new GeometryPool(
      material(),
      { position: 3, tone: 1 },
      VIEWS,
      true,
      "test"
    );

    const a = pool.add(piece(2));
    const b = pool.add(piece(1));
    pool.begin();
    pool.draw(a, 0);
    pool.draw(b, 0);
    pool.draw(b, 1);
    pool.end();

    const [main, shadow] = meshes(pool);
    expect(draws(main)).toEqual([
      [0, 6],
      [6, 3],
    ]);
    expect(draws(shadow)).toEqual([[6, 3]]);
    expect(shadow.layers.mask).toBe(1 << NEAR_SHADOW_LAYER);
    expect(shadow.castShadow).toBe(true);
    expect(main.renderOrder).toBe(POOLED_ORDER);

    // Nothing in a view: hidden, or three would draw it once regardless.
    pool.begin();
    pool.draw(a, 0);
    pool.end();
    expect(main.visible).toBe(true);
    expect(shadow.visible).toBe(false);
  });

  it("keeps the old buffers on growth and reuses released ranges across views", () => {
    const pool = new GeometryPool(
      material(),
      { position: 3, tone: 1 },
      VIEWS,
      true,
      "test",
      9
    );

    const a = pool.add(piece(2, 0, 7));
    const b = pool.add(piece(1, 0, 8));
    const [main, shadow] = meshes(pool);
    const original = main.geometry.getAttribute("tone");
    const c = pool.add(piece(2, 0, 9));
    const [, , next, nextShadow] = meshes(pool);

    expect(main.geometry.getAttribute("tone")).toBe(original);
    expect(original.getX(0)).toBe(7);
    expect(original.getX(6)).toBe(8);
    expect(next.geometry.getAttribute("tone").getX(0)).toBe(9);
    expect(nextShadow.geometry.getAttribute("tone")).toBe(
      next.geometry.getAttribute("tone")
    );

    pool.begin();
    pool.draw(b, 0);
    pool.draw(c, 0);
    pool.draw(c, 1);
    pool.end();
    expect(draws(main)).toEqual([[6, 3]]);
    expect(shadow.visible).toBe(false);
    expect(draws(next)).toEqual([[0, 6]]);
    expect(draws(nextShadow)).toEqual([[0, 6]]);

    pool.remove(a);
    pool.remove(c);
    const d = pool.add(piece(2, 0, 10));
    expect(d.first).toBe(0);
    expect(original.getX(0)).toBe(10);
    expect(meshes(pool)).toHaveLength(4);
    pool.begin();
    pool.draw(d, 1);
    pool.end();
    expect(draws(shadow)).toEqual([[0, 6]]);
    expect(next.visible).toBe(false);
    expect(nextShadow.visible).toBe(false);
  });

  it("fits a piece larger than the normal chunk without moving existing pieces", () => {
    const pool = new GeometryPool(
      material(),
      { position: 3, tone: 1 },
      VIEWS,
      true,
      "test",
      6
    );

    const big = pool.add(piece(4, 0, 9));
    const [main, , next] = meshes(pool);
    expect(big.first).toBe(0);
    expect(main.geometry.getAttribute("tone").count).toBe(6);
    expect(next.geometry.getAttribute("tone").count).toBe(12);
    expect(next.geometry.getAttribute("tone").getX(11)).toBe(9);
  });

  it("without indirect draws, shows a mesh a piece in each view it's drawn in", () => {
    const pool = new GeometryPool(
      material(),
      { position: 3, tone: 1 },
      VIEWS,
      false,
      "test"
    );

    const a = pool.add(piece(2));
    const b = pool.add(piece(1));
    pool.begin();
    pool.draw(a, 0);
    pool.draw(b, 1);
    pool.end();

    expect(
      meshes(pool).map((mesh) => [mesh.layers.mask, mesh.visible])
    ).toEqual([
      [1, true],
      [1 << NEAR_SHADOW_LAYER, true],
    ]);

    pool.begin();
    pool.draw(b, 1);
    pool.end();
    expect(meshes(pool).map((mesh) => mesh.visible)).toEqual([false, true]);

    pool.remove(b);
    expect(meshes(pool)).toHaveLength(1);
  });
});
