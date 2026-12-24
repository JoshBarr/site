import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import {
  bakePlant,
  PLANT_BYTES,
} from "../../src/components/scene/vegetation/cards";
import {
  InstancedMesh,
  InstancedBufferGeometry,
  Mesh,
  MeshLambertNodeMaterial,
  PerspectiveCamera,
  Vector3,
} from "three/webgpu";
import { normalViewGeometry } from "three/tsl";
import { it, expect } from "vitest";
import {
  createModel,
  VegetationLayer,
} from "../../src/components/scene/vegetation/layer";
import { wetlandGrass } from "../../src/components/scene/vegetation/wetlandGrass";
import { shrubs } from "../../src/components/scene/vegetation/shrubs";
import { scatter } from "../../src/components/scene/vegetation/planting";

const atlas = gunzipSync(readFileSync("public/trees/shrubs/wetland.bin"));

it("lights both sides of each grass blade with the same smooth normals the atlas stores", () => {
  const model = createModel(wetlandGrass, atlas);
  const { position, normal } = model.geometry.attributes;
  const directions = new Map<string, Vector3>();

  try {
    expect(model.material).toBeInstanceOf(MeshLambertNodeMaterial);
    expect(model.cards.material).toBeInstanceOf(MeshLambertNodeMaterial);
    expect(model.material.normalNode).toBe(normalViewGeometry);
    expect(model.cards.material.alphaToCoverage).toBe(true);
    expect(model.cards.material.maskNode).not.toBeNull();

    for (let i = 0; i < position.count; i++) {
      const p = new Vector3().fromBufferAttribute(position, i);
      const n = new Vector3().fromBufferAttribute(normal, i);
      const key = p.toArray().join(",");
      const previous = directions.get(key);

      expect(n.length()).toBeCloseTo(1, 6);
      expect(n.y).toBeGreaterThan(0);
      expect(n.x * p.x + n.z * p.z).toBeGreaterThan(0);

      if (previous) expect(n).toEqual(previous);
      directions.set(key, n);
    }

    expect(directions.size).toBeLessThan(position.count);
  } finally {
    model.dispose();
  }
});

it("ships the wetland grass atlas baked from the current geometry", () => {
  const mesh = wetlandGrass.geometry();
  expect(atlas.equals(bakePlant(mesh, wetlandGrass))).toBe(true);
  mesh.dispose();
});

it("shades folded flax tips with the upward normals in the shipped card", () => {
  const index = shrubs.findIndex((species) => species.name === "Flax");
  expect(index).toBeGreaterThanOrEqual(0);
  const sheet = gunzipSync(readFileSync("public/trees/shrubs/atlas.bin"));
  const bytes = sheet.subarray(index * PLANT_BYTES, (index + 1) * PLANT_BYTES);
  const model = createModel(shrubs[index], bytes);

  try {
    expect(model.material).toBeInstanceOf(MeshLambertNodeMaterial);
    expect(model.material.normalNode).toBe(normalViewGeometry);
    expect(model.cards.material.alphaToCoverage).toBe(true);
    const { normal } = model.geometry.attributes;

    for (let i = 0; i < normal.count; i++)
      expect(normal.getY(i)).toBeGreaterThanOrEqual(0);

    expect(bytes.equals(bakePlant(model.geometry, shrubs[index]))).toBe(true);
  } finally {
    model.dispose();
  }
});

it("selects whole patches at strict cutoffs and retains uploads outside the bed", () => {
  const camera = new PerspectiveCamera(55, 1, 0.1, 1000);
  const layer = new VegetationLayer();

  const release = layer.plant(
    {
      origin: new Vector3(0, 0, -30),
      ground: () => 0,
      species: wetlandGrass,
      sites: [[0, 0, 1.75]],
    },
    atlas
  );

  const bed = layer.group.children[0];
  const [mesh, card] = bed.children;

  if (!(mesh instanceof InstancedMesh && card instanceof Mesh))
    throw Error("Missing plant batches");

  function visit(distance: number, angle = 0.001) {
    camera.position.z = distance - 30;
    camera.updateMatrixWorld();
    layer.update(camera, angle);
  }

  visit(29.99);
  expect(mesh.visible).toBe(true);
  const matrix = mesh.instanceMatrix.array;
  visit(30);
  expect(mesh.visible).toBe(false);
  expect(card.visible).toBe(true);
  const site = card.geometry.getAttribute("site");
  const shape = card.geometry.getAttribute("shape");
  expect(matrix[0]).toBeCloseTo(site.getW(0) * shape.getY(0));
  expect(matrix[2]).toBeCloseTo(site.getW(0) * shape.getZ(0));
  expect(matrix[5]).toBe(shape.getX(0));
  expect(mesh.instanceColor!.getX(0)).toBe(shape.getW(0));
  visit(31.99, 0.0005);
  expect(mesh.visible).toBe(true);
  visit(32, 0.0005);
  expect(card.visible).toBe(true);
  const version = site.version;
  visit(400);
  expect(bed.visible).toBe(false);
  visit(239.99);
  expect(bed.visible).toBe(true);
  expect(site.version).toBe(version);
  visit(240);
  expect(bed.visible).toBe(false);
  release();
});

it("draws each visible clump once and reuses unchanged batches", () => {
  const origin = new Vector3(1000, 0, 0);
  const camera = new PerspectiveCamera(55, 1, 0.1, 1000);
  const layer = new VegetationLayer();

  const release = layer.plant(
    {
      origin,
      ground: () => 2,
      species: wetlandGrass,
      sites: [
        [350, 560, 1],
        [350, 630, 1.55],
        [350, 400, 1],
      ],
    },
    atlas
  );

  const [blades, cards] = layer.group.children[0].children;

  if (
    !(
      blades instanceof InstancedMesh &&
      cards instanceof Mesh &&
      cards.geometry instanceof InstancedBufferGeometry
    )
  )
    throw Error("Missing plant batches");

  function visit(z: number) {
    camera.position.set(origin.x + 350, 4, z);
    camera.lookAt(origin.x + 350, 4, z + 1);
    camera.updateMatrixWorld();
    layer.update(camera, 0.001);
  }

  visit(548);
  expect(blades.count).toBe(1);
  expect(blades.geometry.attributes.position.count).toBe(36 * 3);
  expect(cards.geometry.instanceCount).toBe(1);
  expect(cards.geometry.index?.count).toBe(6);
  const sites = cards.geometry.attributes.site;
  expect(sites.getZ(0)).toBe(630);
  const version = blades.instanceMatrix.version;
  visit(548);
  expect(blades.instanceMatrix.version).toBe(version);
  visit(505);
  expect(blades.visible).toBe(false);
  expect(cards.geometry.instanceCount).toBe(2);
  expect(sites.getZ(0)).toBe(560);
  expect(sites.getZ(1)).toBe(630);
  visit(100);
  expect(layer.group.children[0].visible).toBe(false);
  release();
  expect(layer.group.children).toHaveLength(0);
});

it("shares one model and impostor material until the last planting is removed", () => {
  const layer = new VegetationLayer();
  const defaults = { ground: () => 3, species: wetlandGrass, lift: 0.08 };

  const first = layer.plant(
    {
      ...defaults,
      origin: new Vector3(0, 0, -10),
      sites: [[0, 0, 1]],
    },
    atlas
  );

  const second = layer.plant(
    {
      ...defaults,
      origin: new Vector3(0, 0, 60),
      sites: [[0, 0, 1]],
    },
    atlas
  );

  const [a, b] = layer.group.children;
  const [near, far] = a.children;
  const [otherNear, otherFar] = b.children;

  if (
    !(
      near instanceof InstancedMesh &&
      far instanceof Mesh &&
      otherNear instanceof Mesh &&
      otherFar instanceof Mesh
    )
  )
    throw Error("Missing plant batches");
  expect(near.geometry).toBe(otherNear.geometry);
  expect(far.material).toBe(otherFar.material);
  const camera = new PerspectiveCamera(60, 1, 0.1, 100);
  layer.update(camera, 0.001);
  expect(a.visible).toBe(true);
  expect(b.visible).toBe(false);
  expect(near.instanceMatrix.array[13]).toBeCloseTo(3.08);
  let disposals = 0;
  near.geometry.addEventListener("dispose", () => {
    disposals++;
  });
  first();
  first();
  expect(disposals).toBe(0);
  camera.lookAt(0, 0, 60);
  camera.updateMatrixWorld();
  layer.update(camera, 0.001);
  expect(b.visible).toBe(true);
  expect(otherFar.visible).toBe(true);
  second();
  expect(disposals).toBe(1);
});

it("keeps jittered plants inside the bed, with gaps between plantings", () => {
  const outline: [number, number][] = [
    [0, 0],
    [2, 0],
    [2, 1],
    [0, 1],
  ];

  const sites = scatter(
    [
      { outline, heightScale: 1.5, spacing: 1 },
      {
        outline: [
          [0, 2],
          [2, 2],
          [0, 4],
        ],
        heightScale: 1,
        spacing: 1,
      },
    ],
    () => 0.25
  );

  expect(sites).toEqual([
    [0.25, 0.25, 1.5],
    [1.25, 0.25, 1.5],
    [0.25, 2.25, 1],
    [0.25, 3.25, 1],
    [1.25, 2.25, 1],
  ]);
  expect(() =>
    scatter([{ outline, heightScale: 1, spacing: 0 }], () => 0.25)
  ).toThrow(RangeError);
});
