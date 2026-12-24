import { OrthographicCamera, Vector3 } from "three/webgpu";
import { expect, it } from "vitest";
import { TreeIndex } from "../../src/components/scene/trees/manifest";
import { createTreeViews } from "../../src/components/scene/trees/views";
import { viewFrustum } from "../../src/components/scene/world/coverage";
import { Demand } from "../../src/components/scene/world/residency";

function frustum(left: number, right: number) {
  const camera = new OrthographicCamera(left, right, 500, -500, 1, 5000);
  camera.position.z = 2000;
  camera.updateMatrixWorld();

  return viewFrustum()(camera);
}

function trial(version = "survey") {
  const index = new TreeIndex({
    attribution: "",
    origin: [0, 0],
    rootSize: 4096,
    level: 2,
    bands: [1 / 64, 1 / 16, 1 / 4, 1],
    encoding: { ground: { offset: 0, scale: 1 }, heightStep: 1, radiusStep: 1 },
    version,
    // Sunward neighbour first to catch reservations in traversal order.
    tiles: [
      [1, 2, 64, 0, 10, 25],
      [2, 2, 64, 0, 10, 25],
      [3, 2, 64, 0, 10, 25],
    ],
  });

  const cache = {
    resident: new Map<string, { data: Uint16Array; bands: number }>(),
    inFlight: new Set<string>(),
    failed: new Set<string>(),
  };

  const view = {
    eye: new Vector3(500, 20, 900),
    camera: frustum(100, 900),
    near: frustum(-2000, 2100),
    sun: new Vector3(-1, 0.2, 0),
    full: 2500,
    most: 20000,
    cap: 256,
    focal: 1000,
    compare: true,
  };

  return { index, cache, view };
}

it("keeps camera demand unchanged and rejects a tile casting away from the eye", () => {
  const { index, cache, view } = trial();
  const plan = createTreeViews(index);
  const old = plan(cache, { ...view, compare: false });
  const camera = { ...old.camera[0] };
  expect(old.offscreen).toEqual([]);
  const result = plan(cache, view);
  expect(result.camera).toHaveLength(1);
  expect(result.camera[0]).toMatchObject({
    tile: index.tiles[1],
    camera: camera.camera,
    near: camera.near,
    priority: camera.priority,
  });
  expect(result.offscreen).toHaveLength(1);
  expect(result.offscreen[0]).toMatchObject({
    tile: index.tiles[0],
    camera: 0,
    near: 64,
    target: 4,
    request: true,
  });
  expect(result.rejected).toBe(1);
  expect(result.offscreen[0].priority).toBeGreaterThan(camera.priority);
  expect(cache.resident.size + cache.inFlight.size).toBe(0);
  expect(plan(cache, { ...view, near: null }).offscreen).toEqual([]);
  expect(plan(cache, { ...view, most: 400 }).offscreen).toEqual([]);
  view.sun.x = 1;
  expect(plan(cache, view).offscreen[0].tile).toBe(index.tiles[2]);
});

it("renews the same pending band for camera and withdrawn views", () => {
  const { index, cache, view } = trial();
  const plan = createTreeViews(index);
  cache.inFlight.add("1/2");
  const [claim] = plan(cache, view).offscreen;
  expect(claim.demand).toBe(Demand.Preload);
  const camera = frustum(-900, -100);
  plan(cache, { ...view, camera });
  expect(claim.demand).toBe(Demand.Coverage);
  cache.resident.set("1/2", { data: new Uint16Array(16), bands: 2 });
  plan(cache, { ...view, camera });
  expect(claim.demand).toBe(Demand.Detail);
  plan(cache, { ...view, compare: false });
  expect(claim.demand).toBe(Demand.Preload);
});

it("reserves camera bands first, treating a packed prefix as one allocation", () => {
  const { index, cache, view } = trial();
  const plan = createTreeViews(index);
  const limited = plan(cache, { ...view, cap: 67 });
  expect(limited.cameraRecords).toBe(64);
  expect(limited.reserved).toBe(64);
  expect(limited.limited).toBe(1);
  expect(limited.offscreen[0]).toMatchObject({ target: 0, request: false });
  const packed = plan(cache, { ...view, cap: 68 });
  expect(packed.reserved).toBe(68);
  expect(packed.offscreen[0]).toMatchObject({ target: 2, request: true });
  cache.resident.set("1/2", { data: new Uint16Array(16), bands: 2 });
  expect(plan(cache, { ...view, cap: 68 }).offscreen[0].request).toBe(false);
  expect(plan(cache, { ...view, cap: 65 }).offscreen[0].target).toBe(0);
  const tight = plan(cache, { ...view, cap: 10 });
  expect(tight.camera[0].request).toBe(true);
  expect(tight.reserved).toBe(64);
});

it("accounts for skipped road records and separately addressable bands", () => {
  const { index, cache, view } = trial("");
  index.manifest.counts = { "2/2": [1, 2, 14, 62] };
  const plan = createTreeViews(index);
  const result = plan(cache, { ...view, cap: 63 });
  expect(result.cameraRecords).toBe(62);
  expect(result.offscreen[0]).toMatchObject({ target: 1, request: true });
  expect(result.reserved).toBe(63);
});

it("uses existing prefixes through pending or failed loads and replans on a cut", () => {
  const { index, cache, view } = trial();
  const plan = createTreeViews(index);
  cache.resident.set("1/2", { data: new Uint16Array(16), bands: 2 });
  cache.inFlight.add("1/2");
  expect(plan(cache, view).offscreen[0]).toMatchObject({
    loaded: 4,
    request: false,
  });
  cache.inFlight.clear();
  cache.failed.add("1/2");
  expect(plan(cache, view).offscreen[0]).toMatchObject({
    loaded: 4,
    request: false,
  });
  cache.failed.clear();
  view.camera = frustum(-900, -100);
  const after = plan(cache, view);
  expect(after.camera[0]).toMatchObject({
    tile: index.tiles[0],
    loaded: 4,
    request: true,
  });
  expect(after.offscreen).toEqual([]);
  expect(after.reserved).toBe(64);
});
