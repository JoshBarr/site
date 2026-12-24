import { rendererKey } from "./rendererKey";
import {
  Frustum,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Material,
  Mesh,
  Vector3,
} from "three/webgpu";
import { expect, it, vi } from "vitest";
import { castersFor } from "../../src/components/scene/landmarks/liveShadow";
import { NearSpecies } from "../../src/components/scene/trees/nearSpecies";
import { shaderHash } from "../../src/components/scene/shaderHash";
import type { TreesManifest } from "../../src/components/scene/trees/manifest";

function treeScene() {
  const manifest: TreesManifest = {
    attribution: "",
    origin: [0, 0],
    rootSize: 65535,
    level: 0,
    bands: [1],
    tiles: [],
    encoding: { ground: { offset: 0, scale: 1 }, heightStep: 1, radiusStep: 1 },
  };

  const models = new NearSpecies(
    new Material(),
    manifest,
    castersFor(rendererKey())
  );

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

  return { models, data, update, visible, view, intersects, records, tile };
}

it("keeps an unchanged tail and uploads only changed rows after a gather", () => {
  const { models, update, visible, view, intersects, records, tile } =
    treeScene();

  update(10);
  const [mesh] = visible();

  if (
    !(mesh instanceof Mesh && mesh.geometry instanceof InstancedBufferGeometry)
  )
    throw new Error("Expected an instanced near tree mesh");

  const geometry = mesh.geometry;

  const attributes = ["tree", "treeTile", "treeRandom"].map((name) => {
    const attribute = geometry.getAttribute(name);

    if (!(attribute instanceof InstancedBufferAttribute))
      throw new Error("Expected instanced " + name);

    return attribute;
  });

  for (const attribute of attributes) attribute.clearUpdateRanges();
  const versions = () => attributes.map((attribute) => attribute.version);
  const initial = versions();
  let checked = 0;
  intersects.mockImplementation(() => ++checked <= 20);
  view.planes[0].constant++;
  update(10);
  expect(geometry.instanceCount).toBe(20);
  expect(versions()).toEqual(initial);

  intersects.mockReturnValue(true);
  models.invalidate();
  update(10);
  expect(geometry.instanceCount).toBe(40);
  expect(versions()).toEqual(initial);

  // Two adjacent edits arrive before the renderer consumes the first.
  for (const i of [25, 26]) {
    records[4 * i + 3] += 256;
    models.invalidate();
    update(10);

    for (const attribute of attributes)
      expect(attribute.updateRanges).toEqual([
        { start: 100, count: 4 * (i - 24) },
      ]);
  }

  for (const attribute of attributes) attribute.clearUpdateRanges();
  tile.minX++;
  models.invalidate();
  update(11);
  expect(attributes[1].getX(0)).toBe(1);
  expect(attributes[1].updateRanges).toEqual([{ start: 0, count: 160 }]);
  models.dispose();
});

it("keeps the gather margin on the CPU until the camera approaches", () => {
  const { models, data, update, visible, view, intersects } = treeScene();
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

it("crosses each model overlap in both directions between gathers", () => {
  const { models, data, update, visible } = treeScene();

  const levels = (distance: number, near = 200) => {
    update(108 - distance, near);

    return visible().map((mesh) => mesh.userData.detail);
  };

  // The tree moves through the entire first overlap within one gather.
  expect(levels(47)).toEqual([0]);
  expect(levels(54)).toEqual([0, 1]);
  expect(levels(60)).toEqual([1]);
  expect(levels(55)).toEqual([0, 1]);
  expect(levels(48)).toEqual([0]);
  expect(data).toHaveBeenCalledTimes(1);

  expect(levels(119)).toEqual([1, 2]);
  expect(levels(120)).toEqual([2]);
  expect(levels(108)).toEqual([1]);
  expect(data).toHaveBeenCalledTimes(2);
  // A forced gather at the same position must preserve both models.
  expect(levels(114)).toEqual([1, 2]);
  models.invalidate();
  expect(levels(114)).toEqual([1, 2]);

  // Both mobile and desktop keep the last model until the card takes over.
  expect(levels(190)).toEqual([2]);
  expect(levels(202)).toEqual([]);
  expect(levels(95, 100)).toEqual([1]);
  expect(levels(102, 100)).toEqual([]);
  models.dispose();
});

it("regathers only for tiles inside the previous near margin", () => {
  const { models, data, update } = treeScene();
  update(0);
  models.invalidate("distant");
  update(0);
  expect(data).toHaveBeenCalledTimes(1);
  models.invalidate("0");
  update(0);
  expect(data).toHaveBeenCalledTimes(2);
  models.dispose();
});
