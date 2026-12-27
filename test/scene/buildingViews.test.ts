import {
  Box3,
  OrthographicCamera,
  Vector3,
  WebGPUCoordinateSystem,
} from "three/webgpu";
import { expect, it, vi } from "vitest";
import {
  BuildingIndex,
  type BuildingTile,
} from "../../src/components/scene/buildings/manifest";
import {
  createBuildingViews,
  reachesView,
} from "../../src/components/scene/buildings/views";
import { viewFrustum } from "../../src/components/scene/world/coverage";
import { Demand } from "../../src/components/scene/world/residency";

function setup(maxTriangles = 100) {
  const index = new BuildingIndex({
    attribution: "",
    origin: [0, 0],
    rootSize: 8192,
    encoding: { rel: { min: 0, range: 1 }, ground: { min: 0, range: 1 } },
    levels: [
      { level: 5, error: 1, tiles: [[0, 0, -24, -105, 24, -95, 0, 0, 10, 5]] },
      {
        level: 6,
        error: 0,
        tiles: [
          [0, 0, -24, -105, -16, -95, 0, 0, 10, 10],
          [1, 0, 16, -105, 24, -95, 0, 0, 10, 20],
        ],
      },
    ],
  });

  const [parent] = index.roots;
  const [left, right] = parent.children;
  const loaded = new Set([parent, left]);

  const reader = {
    loadLights: false,
    ready: (tile: BuildingTile) => loaded.has(tile),
    request:
      vi.fn<(tile: BuildingTile, priority: number, demand?: Demand) => void>(),
  };

  const plan = createBuildingViews(index, {
    maxTriangles,
    preloadLevel: 5,
    lodFactor: 1,
  });

  const camera = new OrthographicCamera(-8, 8, 10, -10, 1, 200);
  camera.position.x = -20;
  const mirror = camera.clone();
  mirror.coordinateSystem = WebGPUCoordinateSystem;
  mirror.position.x = 20;
  mirror.updateProjectionMatrix();
  mirror.updateMatrixWorld();
  const shadow = new OrthographicCamera(-30, 30, 10, -10, 1, 200);
  const near = viewFrustum()(shadow);
  const views = { camera, mirror, near, mid: near };

  return { plan, views, parent, left, right, reader, loaded };
}

it("keeps independent camera, mirror and shadow cuts while coalescing their requests", () => {
  const { plan, views, parent, left, right, reader, loaded } = setup();
  const initial = plan(reader, views);
  expect([...initial.main]).toEqual([left]);
  expect([...initial.mirror]).toEqual([parent]);
  expect([...initial.near]).toEqual([parent]);
  expect([...initial.mid]).toEqual([parent]);
  expect(initial.triangles).toBe(35);
  expect(initial.fallback).toBe(3);
  expect(initial.missing).toBe(0);
  expect(
    reader.request.mock.calls.map(([tile, , demand]) => [tile.key, demand])
  ).toEqual([
    [left.key, Demand.Coverage],
    [right.key, Demand.Secondary],
    [parent.key, Demand.Secondary],
  ]);
  expect(plan(reader, views).nearChanged).toBe(false);
  loaded.add(right);
  const next = plan(reader, views);
  expect([...next.main]).toEqual([left]);
  expect([...next.mirror]).toEqual([right]);
  expect([...next.near]).toEqual([left, right]);
  expect([...next.mid]).toEqual([left, right]);
  expect(next.all.has(parent)).toBe(false);
  expect(next.midChanged && next.nearChanged).toBe(true);
  expect(plan(reader, views).midChanged).toBe(false);
});

it("preserves close camera and near shadow detail beyond the mid-shadow refinement limit", () => {
  const { plan, views, reader, loaded, left, right, parent } = setup();
  loaded.add(right);
  views.camera.position.z = 65;
  const cut = plan(reader, views);
  expect([...cut.main]).toEqual([left]);
  expect([...cut.near]).toEqual([left, right]);
  expect([...cut.mid]).toEqual([parent]);
  expect([...cut.mirror]).toEqual([right]);
});

it("keeps offscreen mid casters only when their shadows can reach a receiver", () => {
  const { plan, views, left, right, reader, loaded } = setup();
  loaded.add(right);
  // With rays straight down -z, the right tile misses the camera, but
  // still matters to the reflected view and to the near shadow fit.
  const both = plan(reader, views);
  expect([...both.mid]).toEqual([left, right]);
  const cameraOnly = plan(reader, { ...views, mirror: null });
  expect([...cameraOnly.mid]).toEqual([left]);
  expect([...cameraOnly.near]).toEqual([left, right]);
  expect(cameraOnly.midChanged).toBe(true);
  // Low-angle light now sweeps the right tile across the camera.
  const mid = views.mid.clone();
  mid.planes[4].normal.set(1, 0.02, 0).normalize();
  const grazing = plan(reader, { ...views, mirror: null, mid });
  expect([...grazing.mid]).toEqual([left, right]);
  expect(grazing.midChanged).toBe(true);
});

it("stays coarse when the complete extra sibling group would exceed the budget", () => {
  const { plan, views, reader, loaded, left, right, parent } = setup(34);
  loaded.add(right);
  const result = plan(reader, views);
  expect([...result.main]).toEqual([left]);
  expect([...result.near]).toEqual([parent]);
  expect([...result.mirror]).toEqual([parent]);
  expect(result.triangles).toBe(15);
  expect(result.limited).toBe(3);
  expect(result.demand.has(right)).toBe(false);
});

it("never hides ready children behind an empty placeholder", () => {
  const { plan, views, parent, left, reader } = setup();
  parent.triangles = 0;
  const result = plan(reader, views);
  expect([...result.near]).toEqual([left]);
  expect(result.missing).toBeGreaterThan(0);
  expect(result.all.has(parent)).toBe(false);
});

it("drops old demand on a cut, promotes a new camera page and ignores a late arrival", () => {
  const { plan, views, left, right, reader, loaded, parent } = setup();
  plan(reader, views);
  views.camera.position.x = 20;
  reader.request.mockClear();

  const mainOnly = {
    camera: views.camera,
    near: null,
    mid: null,
    mirror: null,
  };

  const held = plan(reader, mainOnly);
  expect([...held.main]).toEqual([parent]);
  expect(reader.request).toHaveBeenCalledWith(
    right,
    expect.any(Number),
    Demand.Detail
  );
  reader.request.mockClear();
  loaded.delete(parent);
  const cold = plan(reader, mainOnly);
  expect(cold.cameraMissing).toBe(true);
  expect(cold.main.size).toBe(0);
  expect(cold.demand.has(left)).toBe(false);
  expect(reader.request).toHaveBeenCalledWith(
    right,
    expect.any(Number),
    Demand.Coverage
  );
  views.camera.position.x = -20;
  loaded.add(right);
  const back = plan(reader, mainOnly);
  expect([...back.all]).toEqual([left]);
  expect([...back.demand.keys()]).toEqual([left]);
  expect(back.cameraMissing).toBe(false);
});

it("keeps an offscreen caster out of the camera and ignores light-only shadow pages", () => {
  const { plan, views, left, right, reader, loaded } = setup();
  right.triangles = 0;
  right.lights = 4;
  loaded.add(right);
  const result = plan(reader, { ...views, mirror: null });
  expect([...result.main]).toEqual([left]);
  expect([...result.near]).toEqual([left]);
  expect(result.demand.has(right)).toBe(false);
});

it("reuses a stationary plan but renews all page claims, then sees late arrivals", () => {
  const { plan, views, reader, loaded, right } = setup();
  const cache = { ...reader, version: 1, ready: vi.fn(reader.ready) };
  const initial = plan(cache, views);
  expect(initial.nearChanged).toBe(true);
  const claims = cache.request.mock.calls.slice();
  cache.ready.mockClear();
  cache.request.mockClear();
  const same = plan(cache, views);
  expect(cache.ready).not.toHaveBeenCalled();
  expect(cache.request.mock.calls).toEqual(claims);
  expect(same.nearChanged || same.midChanged).toBe(false);
  loaded.add(right);
  cache.version++;
  const refined = plan(cache, views);
  expect(refined.nearChanged && refined.midChanged).toBe(true);
  expect(refined.mirror.has(right)).toBe(true);
  loaded.delete(right);
  cache.version++;
  expect(plan(cache, views).mirror.has(right)).toBe(false);
});

it("invalidates stationary coverage on any changed frustum or light policy", () => {
  const { plan, views, reader } = setup();
  const cache = { ...reader, version: 0, ready: vi.fn(reader.ready) };
  plan(cache, views);

  const changed = () => {
    cache.ready.mockClear();
    plan(cache, views);
    expect(cache.ready).toHaveBeenCalled();
    cache.ready.mockClear();
    plan(cache, views);
    expect(cache.ready).not.toHaveBeenCalled();
  };

  cache.loadLights = true;
  changed();
  views.mirror.position.x -= 2;
  views.mirror.updateMatrixWorld();
  changed();
  views.near = views.near.clone();
  views.near.planes[0].constant++;
  changed();
  views.mid.planes[1].constant++;
  changed();
  views.camera.zoom = 1.1;
  views.camera.updateProjectionMatrix();
  changed();
  const mainOnly = { ...views, mirror: null, near: null, mid: null };
  expect(plan(cache, mainOnly).near.size).toBe(0);
  expect(plan(cache, views).near.size).toBeGreaterThan(0);
});

it("finds what can throw a shadow into view, by the way the light goes", () => {
  // 16 m across at the origin, looking down -z.
  const view = viewFrustum()(new OrthographicCamera(-8, 8, 10, -10, 1, 200));
  const beside = new Box3(new Vector3(40, -5, -60), new Vector3(50, 5, -50));
  const away = new Vector3(-1, 0, 0);
  // The normal points at the light.
  expect(reachesView(beside, away, view)).toBe(false);
  expect(reachesView(beside, away.negate(), view)).toBe(true);
  // Near enough to come into view with a turn.
  const up = new Vector3(0, 1, 0);
  expect(reachesView(beside, up, view)).toBe(false);
  expect(reachesView(beside, up, view, 40)).toBe(true);
});

it("has the near map draw only what could shade the view, and keeps the rest to hand", () => {
  const { plan, views, left, right, reader, loaded } = setup();
  loaded.add(right);
  const both = plan(reader, { ...views, mirror: null });
  expect([...both.near]).toEqual([left, right]);
  // Off to the left, with the light straight down the view: one is within a
  // turn of being seen, and the other further.
  views.camera.position.x = -130;
  const aside = plan(reader, { ...views, mirror: null });
  expect([...aside.near]).toEqual([left]);
  expect(aside.demand.has(right)).toBe(true);
  // The map as it was has all it needs, and more.
  expect(aside.nearChanged).toBe(false);
  views.camera.position.x = -20;
  const back = plan(reader, { ...views, mirror: null });
  expect([...back.near]).toEqual([left, right]);
  expect(back.nearChanged).toBe(true);
});
