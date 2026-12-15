import { Mesh, MeshBasicNodeMaterial } from "three/webgpu";
import { expect, it } from "vitest";
import { SHRUB_RANGES } from "../../src/components/scene/trees/geometry";
import { PooledShrubs } from "../../src/components/scene/trees/shrubBatch";
import {
  joinBands,
  TreeRecords,
} from "../../src/components/scene/trees/treeRecords";

it("keeps CPU tree views on the current instance buffer through appends, moves and growth", () => {
  const pool = new TreeRecords();
  const initial = pool.resize(5);
  const band = (n: number) => ({ data: new Uint16Array(4).fill(n) });
  const a = band(1);
  const b = band(2);
  const c = band(3);
  pool.place(a, 1);
  expect(a.data.buffer).toBe(initial.buffer);
  pool.remove(a);
  expect(pool.place(b, 1, a.data)).toBe(4);
  expect([...b.data]).toEqual([1, 1, 1, 1, 2, 2, 2, 2]);

  // Relocation into a range that overlaps the released prefix.
  pool.remove(b);
  const expected = joinBands(b.data, c.data);
  expect(pool.place(c, 2, b.data)).toBe(0);
  const larger = pool.resize(10);
  expect(c.data).toEqual(expected);
  expect(c.data.buffer).toBe(larger.buffer);
  expect(c.data.byteOffset).toBe(16);
  expect(b.data.buffer).toBe(initial.buffer);
});

it("packs visible shrub prefixes by shape with just the casters at the start of each", () => {
  const pool = new PooledShrubs(new MeshBasicNodeMaterial());
  const [view, shadow] = pool.object.children;

  if (!(view instanceof Mesh && shadow instanceof Mesh))
    throw new Error("missing passes");

  const a = {},
    b = {},
    c = {},
    d = {};

  pool.add(a, new Float32Array(8).fill(1));
  pool.add(b, new Float32Array(4).fill(2));
  pool.add(c, new Float32Array(12).fill(3));
  pool.add(d, new Float32Array(8).fill(4));

  const frame = () => {
    pool.begin();
    pool.draw(a, 1, false, false);
    pool.draw(c, 2, true, false);
    pool.draw(b, 1, false, true);
    pool.draw(d, 2, true, true);
    pool.end();
  };

  frame();
  const [near, far] = SHRUB_RANGES;
  expect([...view.geometry.indirect.array]).toEqual([
    near.count,
    2,
    near.start,
    0,
    0,
    far.count,
    4,
    far.start,
    0,
    2,
  ]);
  expect([...shadow.geometry.indirect.array]).toEqual([
    near.count,
    1,
    near.start,
    0,
    0,
    far.count,
    2,
    far.start,
    0,
    2,
  ]);
  const records = view.geometry.getAttribute("shrub");
  expect(records.data).toBe(shadow.geometry.getAttribute("shrub").data);
  expect([0, 1, 2, 3, 4, 5].map((i) => records.getX(i))).toEqual([
    2, 1, 4, 4, 3, 3,
  ]);
  expect(view.geometry.getAttribute("shrubRank").getX(1)).toBe(0.25);
  const version = records.data.version;
  frame();
  expect(records.data.version).toBe(version);

  pool.remove(a);
  pool.add(a, new Float32Array(8).fill(7));
  frame();
  expect(records.getX(1)).toBe(7);

  pool.begin();
  pool.end();
  expect(view.visible || shadow.visible).toBe(false);
  pool.dispose();
});
