import {
  Frustum,
  InstancedBufferGeometry,
  Material,
  Mesh,
  Vector3,
} from "three/webgpu";
import { expect, it, vi } from "vitest";
import { NearSpecies } from "../../src/components/scene/trees/nearSpecies";
import { shaderHash } from "../../src/components/scene/trees/crown";
import type { TreesManifest } from "../../src/components/scene/trees/manifest";

it("keeps the gather margin on the CPU until the camera approaches", () => {
  const manifest: TreesManifest = {
    attribution: "",
    origin: [0, 0],
    rootSize: 65535,
    level: 0,
    bands: [1],
    tiles: [],
    encoding: { ground: { offset: 0, scale: 1 }, heightStep: 1, radiusStep: 1 },
  };

  const models = new NearSpecies(new Material(), manifest);

  const tile = {
    key: "0",
    x: 0,
    y: 0,
    minX: 0,
    minZ: 0,
    size: 65535,
    count: 40,
    minGround: 0,
    maxGround: 0,
    maxHeight: 10,
  };

  const records = new Uint16Array(tile.count * 4);

  for (let i = 0; i < tile.count; i++)
    records.set([108, 0, 0, 10 * 256 + 4], i * 4);
  const data = vi.fn(() => records);
  const view = new Frustum();
  const intersects = vi.spyOn(view, "intersectsSphere").mockReturnValue(true);

  const update = (x: number, distance = 100) =>
    models.update([tile], data, () => 0, new Vector3(x, 0, 0), distance, view);

  const visible = () => models.group.children.filter((o) => o.visible);
  update(0);
  expect(visible()).toHaveLength(0);

  update(10);
  expect(data).toHaveBeenCalledTimes(1);
  const [mesh] = visible();

  if (
    !(mesh instanceof Mesh && mesh.geometry instanceof InstancedBufferGeometry)
  ) {
    throw new Error("Expected an instanced near tree mesh");
  }

  expect(mesh.geometry.instanceCount).toBe(40);
  const random = mesh.geometry.getAttribute("treeRandom");
  const f = Math.fround;
  const key = f(shaderHash(f(108 + f(shaderHash(0) * 1e6))) * 1e6);
  const angle = f(shaderHash(f(key + 3)) * f(Math.PI * 2));
  const tileData = mesh.geometry.getAttribute("treeTile");
  expect(tileData.getW(0)).toBe(f(Math.sin(angle)));
  expect(random.getX(0)).toBe(f(Math.cos(angle)));
  expect(Array.from(random.array.slice(1, 4))).toEqual(
    [4, 5, 6].map((n) => shaderHash(f(key + n)))
  );
  intersects.mockClear();
  update(10);
  expect(intersects).not.toHaveBeenCalled();
  view.planes[0].constant++;
  update(10);
  expect(intersects).toHaveBeenCalledTimes(40);
  update(0);
  expect(visible()).toHaveLength(0);

  update(0, 150);
  expect(visible()).toHaveLength(1);
  models.dispose();
});
