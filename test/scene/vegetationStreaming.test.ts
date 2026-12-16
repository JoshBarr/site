import { readFileSync } from "node:fs";
import { InstancedMesh, Mesh, Vector3 } from "three/webgpu";
import { expect, it } from "vitest";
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

it("scales shrub detail by height, caps mesh reach and defers hiding to chunks", () => {
  const pool = new PooledShrubs(
    false,
    readFileSync("public/trees/shrubs/atlas.bin")
  );

  const eye = new Vector3();

  const plant = {
    x: 22.5,
    y: 0,
    z: 0,
    kind: 0,
    width: 3,
    height: 1,
    turn: 0.5,
    tone: 0.8,
  };

  const plants = [
    plant,
    { ...plant, height: 2 },
    { ...plant, height: 3, x: 45 },
    { ...plant, x: 1_200 },
  ];

  pool.draw(plants, plants.length, eye, 0.002, false);
  pool.end();
  const [mesh, card, shadow] = pool.object.children[0].children;

  if (!(mesh instanceof InstancedMesh && card instanceof Mesh))
    throw Error("missing passes");
  expect(mesh.count).toBe(1);
  expect(mesh.instanceMatrix.array[5]).toBe(2);
  expect(mesh.instanceMatrix.count).toBe(25 ** 2);
  expect(mesh.castShadow).toBe(false);
  expect(shadow.visible).toBe(false);
  expect(card.geometry.instanceCount).toBe(3);
  const sites = card.geometry.getAttribute("site");
  expect(sites.getX(0)).toBe(22.5);
  expect(sites.getX(1)).toBe(45);
  expect(sites.getX(2)).toBe(1_200);

  // At mesh reach the fast path doesn't inspect individual distances.
  pool.draw(plants, plants.length, eye, 0.002, false, 45);
  pool.end();
  expect(mesh.count).toBe(0);
  expect(card.geometry.instanceCount).toBe(4);
  pool.dispose();
});

it("switches shrubs to cards at the same site and keeps a shared shadow prefix", () => {
  const pool = new PooledShrubs(
    true,
    readFileSync("public/trees/shrubs/atlas.bin")
  );

  const eye = new Vector3();

  const plant = {
    x: 3,
    y: 0,
    z: 0,
    kind: 0,
    width: 1.4,
    height: 1.1,
    turn: 0.7,
    tone: 0.95,
  };

  const distant = { ...plant, x: 156 };
  const rest = { ...plant, x: 520 };

  const draw = () => {
    pool.draw([rest], 1, eye, 0.001, false, 450);
    pool.draw([plant, distant], 2, eye, 0.001, true);
    pool.end();
  };

  draw();
  const [mesh, view, shadow] = pool.object.children[0].children;

  if (
    !(
      mesh instanceof InstancedMesh &&
      view instanceof Mesh &&
      shadow instanceof Mesh
    )
  )
    throw Error("missing passes");
  expect(mesh.count).toBe(1);
  expect(mesh.instanceMatrix.array[12]).toBe(plant.x);
  expect(view.geometry.instanceCount).toBe(2);
  expect(shadow.geometry.instanceCount).toBe(1);
  const sites = view.geometry.getAttribute("site");
  expect(sites).toBe(shadow.geometry.getAttribute("site"));
  expect(sites.getX(0)).toBe(distant.x);
  expect(sites.getX(1)).toBe(rest.x);
  const version = sites.version;
  draw();
  expect(sites.version).toBe(version);
  eye.z = 80;
  draw();
  expect(mesh.count).toBe(0);
  expect(sites.getX(0)).toBe(plant.x);
  expect(sites.getW(0)).toBeCloseTo(plant.width);
  expect(view.geometry.getAttribute("shape").getZ(0)).toBeCloseTo(
    -Math.sin(plant.turn)
  );
  pool.draw(Array(600).fill(distant), 600, eye, 0.001, true, 80);
  pool.end();
  const resized = pool.object.children[0].children[1];

  if (!(resized instanceof Mesh)) throw Error("missing cards");
  expect(resized.geometry.getAttribute("site").getX(599)).toBe(distant.x);
  pool.end();
  expect(resized.visible).toBe(false);
  pool.dispose();
});
