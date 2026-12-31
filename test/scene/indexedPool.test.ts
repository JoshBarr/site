import { describe, expect, it } from "vitest";
import {
  BoxGeometry,
  BufferAttribute,
  Mesh,
  MeshBasicNodeMaterial,
  Vector3,
} from "three/webgpu";
import type { PackedMesh } from "../../src/components/scene/assets/packed";
import { IndexedPool } from "../../src/components/scene/indexedPool";

const layout = { position: new BufferAttribute(new Float32Array(0), 3) };
const glass = new MeshBasicNodeMaterial();

const make = (multiDraw = true) =>
  new IndexedPool(
    new MeshBasicNodeMaterial(),
    layout,
    [{ layer: 0 }, { layer: 3, material: glass, order: 0 }],
    "boxes",
    { corners: 64, indices: 128, draws: 8, multiDraw }
  );

function packed(shape: BoxGeometry): PackedMesh {
  const { count, array } = shape.getAttribute("position");

  return {
    attributes: { position: Float32Array.from(array) },
    index: Uint32Array.from(shape.index!.array),
    corners: count,
  };
}

const whole = ({ index, corners }: PackedMesh) => ({
  index: 0,
  indices: index.length,
  corner: 0,
  corners,
});

const box = packed(new BoxGeometry());
const origin = new Vector3();

const meshesOf = (pool: IndexedPool) =>
  pool.object.children.filter((child): child is Mesh => child instanceof Mesh);

describe("indexed pool", () => {
  it("sends a mesh over as many frames as it takes, the same as in one", () => {
    const [once, slowly] = [make(), make()];
    const shape = packed(new BoxGeometry(2, 4, 6));
    const at = new Vector3(100, 0, -50);

    const pieces = [once, slowly].map((pool) => {
      // Something before it, so nothing starts at none.
      pool.fill(pool.reserve(box, whole(box), at));

      return pool.reserve(shape, whole(shape), at);
    });

    expect(once.fill(pieces[0])).toBe(pieces[0].bytes);
    let sent = 0;
    let steps = 0;

    for (let n; (n = slowly.fill(pieces[1], 50)); steps++) sent += n;
    expect(sent).toBe(pieces[1].bytes);
    expect(steps).toBeGreaterThan(5);
    // What it was read from isn't held on to.
    expect(pieces[1].source).toBeUndefined();

    const [a, b] = pieces.map(({ chunk }) => chunk!);
    expect(b.index.array).toEqual(a.index.array);
    expect(b.attributes[0][1].array).toEqual(a.attributes[0][1].array);
  });

  it("makes room of its own for a mesh bigger than a chunk, and reuses what's let go", () => {
    const pool = make();
    const big = packed(new BoxGeometry(1, 1, 1, 8, 8, 8));
    const first = pool.reserve(box, whole(box), origin);
    const own = pool.reserve(big, whole(big), origin);
    expect(own.chunk).not.toBe(first.chunk);
    expect(own.chunk!.index.count).toBe(big.index.length);
    pool.remove(first);

    const again = pool.reserve(box, first.from, origin);
    expect(again).toMatchObject({ index: first.index, corner: first.corner });
  });

  it("takes some of a mesh by itself, numbered from its own first corner", () => {
    const pool = make();
    const two = packed(new BoxGeometry());
    const { index, attributes } = two;
    const half = { index: 18, indices: 18, corner: 12, corners: 12 };
    const piece = pool.reserve(two, half, origin);
    pool.fill(piece);

    const { chunk } = piece;
    expect(chunk!.index.array.slice(0, 18)).toEqual(
      index.slice(18).map((i) => i - 12)
    );
    expect(chunk!.attributes[0][1].array.slice(0, 36)).toEqual(
      attributes.position.slice(36)
    );
  });

  it.each([true, false])(
    "draws parts of a piece in the views it's asked to (multi-draw: %s)",
    (multiDraw) => {
      const pool = make(multiDraw);
      const pieces = [0, 1].map(() => pool.reserve(box, whole(box), origin));
      pieces.forEach((piece) => pool.fill(piece));

      const drawn = () =>
        meshesOf(pool)
          .filter(({ visible }) => visible)
          .map(({ geometry, layers, material }) => ({
            layer: Math.log2(layers.mask),
            glass: [material].flat()[0] === glass,
            parts: geometry.indirect
              ? [geometry.indirectOffset].flat().length
              : geometry.groups.map(({ start, count }) => [start, count]),
          }));

      pool.begin();
      pool.draw(pieces[0], 0, 0, 6, 1);
      pool.draw(pieces[0], 0, 12, 6, 1);
      pool.draw(pieces[1], 1, 0, 36, 1);
      pool.end();
      expect(drawn()).toEqual([
        {
          layer: 0,
          glass: false,
          parts: multiDraw
            ? 2
            : [
                [0, 6],
                [12, 6],
              ],
        },
        { layer: 3, glass: true, parts: multiDraw ? 1 : [[0, 36]] },
      ]);

      pool.begin();
      pool.end();
      expect(drawn()).toEqual([]);
      pieces.forEach((piece) => pool.remove(piece));

      if (!multiDraw) expect(meshesOf(pool)).toHaveLength(0);
      pool.dispose();
    }
  );
});
