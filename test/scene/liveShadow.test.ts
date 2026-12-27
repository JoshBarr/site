import { rendererKey } from "./rendererKey";
import {
  BufferGeometry,
  DepthTexture,
  FloatType,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  OrthographicCamera,
  UnsignedShortType,
  Vector2,
  Vector3,
} from "three/webgpu";
import { shadow, vec3 } from "three/tsl";
import { describe, expect, it, vi } from "vitest";
import {
  lightsFor,
  LIVE_SHADOW_LAYER,
  NEAR_SHADOW_LAYER,
  SHADOW_MAP_SIZE,
  slimMap,
} from "../../src/components/scene/environment";
import {
  LiveRegion,
  castersFor,
} from "../../src/components/scene/landmarks/liveShadow";
import { MovingModels } from "../../src/components/scene/models/moving";
import {
  BLADE,
  createTurbineGeometry,
} from "../../src/components/scene/landmarks/turbineGeometry";
import { SWT_2_3_82 } from "../../src/components/scene/landmarks/turbineModels";

const {
  beginLiveFrame,
  requestLiveShadow,
  liveShadowLight,
  liveBounds,
  nearShadowLight,
} = castersFor(rendererKey());

// What lets the shaders leave out the divide (slimMap, environment.ts).
it("finds a place in every sun's map with no w to divide by", () => {
  const lights = lightsFor(rendererKey());

  for (const light of [
    lights.sunLight,
    lights.nearShadowLight,
    lights.midShadowLight,
    lights.liveShadowLight,
  ]) {
    light.position.set(300, 900, -200);
    light.target.position.set(20, 5, 60);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    light.shadow.updateMatrices(light);
    const e = light.shadow.matrix.elements;
    expect([e[3], e[7], e[11], e[15]]).toEqual([0, 0, 0, 1]);
  }
});

it("keeps the big maps' depths in 16 bits, and a small one's in 32", () => {
  const camera = new OrthographicCamera();

  const depthOf = (size: number) => {
    const depthTexture = new DepthTexture(size, size, FloatType);

    const node = slimMap(
      { setupRenderTarget: () => ({ depthTexture }) },
      { camera, mapSize: new Vector2(size, size) }
    );

    return node.setupRenderTarget().depthTexture.type;
  };

  expect(depthOf(SHADOW_MAP_SIZE)).toBe(UnsignedShortType);
  expect(depthOf(SHADOW_MAP_SIZE / 4)).toBe(FloatType);
  // What it's put over: three's own, by its own name.
  expect(shadow(lightsFor(rendererKey()).sunLight)).toHaveProperty(
    "setupRenderTarget"
  );
});

it("reads a map without asking if it's inside, only where it always is", () => {
  const camera = new OrthographicCamera();
  const mapSize = new Vector2(1, 1);
  const three = vi.fn<(..._: unknown[]) => string>(() => "three's own");
  const read = { filterFn: () => "the map", shadowCoord: vec3(0.5) };

  const answer = (inside: boolean) =>
    slimMap(
      { setupShadowFilter: three },
      { camera, mapSize },
      inside
    ).setupShadowFilter(null, read);

  expect(answer(true)).toBe("the map");
  expect(three).not.toHaveBeenCalled();
  expect(answer(false)).toBe("three's own");
  expect(shadow(lightsFor(rendererKey()).sunLight)).toHaveProperty(
    "setupShadowFilter"
  );
});

describe("live foreground shadows", () => {
  it("hands over only on a near refresh, with a margin on re-entry", () => {
    const region = new LiveRegion();
    const focus = new Vector3();
    const at = new Vector3(40, 0, 0);
    region.begin(true, focus, 64);
    expect(region.owns("bus", at, 10, true)).toBe(true);
    expect(region.owns("parked", at, 10, false)).toBe(false);
    at.x = 50;
    region.begin(true, focus, 64);
    expect(region.owns("bus", at, 10, true)).toBe(true);
    expect(region.owns("other", at, 10, true)).toBe(false);
    region.begin(false, focus, 0);
    expect(region.owns("bus", at, 10, false)).toBe(true);
    expect(region.owns("other", focus, 10, true)).toBe(false);
    region.begin(true, focus, 0);
    expect(region.owns("bus", at, 10, true)).toBe(false);
    expect(region.open).toBe(false);
  });

  it("does not render or read last frame's map once the last caster leaves", () => {
    beginLiveFrame(0.1);
    requestLiveShadow();
    expect(liveBounds.value.z).toBe(0.1);
    expect(liveShadowLight.shadow.needsUpdate).toBe(true);
    beginLiveFrame(0.1);
    expect(liveBounds.value.z).toBe(0);
    expect(liveShadowLight.shadow.needsUpdate).toBe(false);
  });

  it("submits only the selected instance and excludes it from the cached draw", () => {
    const geometry = new BufferGeometry();
    const material = new MeshStandardNodeMaterial();
    const models = new MovingModels(geometry, material, 2, { enabled: true });
    const matrix = new Matrix4();
    models.begin();
    models.add(matrix.makeTranslation(120, 0, 0));
    models.add(matrix.makeTranslation(2, 0, 0), true);
    models.end();
    const child = models.mesh.children[0];

    if (!(child instanceof InstancedMesh))
      throw new Error("Missing shadow draw");
    expect(child.layers.isEnabled(LIVE_SHADOW_LAYER)).toBe(true);
    expect(child.layers.isEnabled(0)).toBe(false);
    expect(child.geometry).toBe(geometry);
    expect(child.count).toBe(1);
    expect(child.instanceMatrix.array[12]).toBe(2);
    expect([...models.mesh.userData.inLiveMap.array]).toEqual([0, 1]);
    models.begin();
    models.add(matrix);
    models.add(matrix);
    models.end();
    expect(child.visible).toBe(false);
    expect([...models.mesh.userData.inLiveMap.array]).toEqual([0, 0]);
    models.dispose();
    material.dispose();
  });

  it("keeps one live caster when a vehicle changes detail between near refreshes", () => {
    const region = new LiveRegion();
    const at = new Vector3(800, 10, 60);
    const material = new MeshStandardNodeMaterial();

    const detail = new MovingModels(new BufferGeometry(), material, 1, {
      enabled: true,
    });

    const simple = new MovingModels(new BufferGeometry(), material, 2, {
      enabled: true,
    });

    const shadow = nearShadowLight.shadow;
    const previous = shadow.needsUpdate;
    const pose = new Matrix4().makeTranslation(at);

    const draw = (refresh: boolean, detailed: boolean, moving: boolean) => {
      shadow.needsUpdate = refresh;
      region.begin(refresh, at, 32);
      const live = region.owns("bus:1", at, 8, moving);
      detail.begin();
      simple.begin();
      const models = detailed ? detail : simple;
      models.add(pose, live);
      detail.end(refresh);
      simple.end(refresh);
    };

    try {
      draw(true, true, true);
      expect(detail.mesh.layers.isEnabled(NEAR_SHADOW_LAYER)).toBe(false);
      draw(false, false, true);
      expect(detail.mesh.children[0].visible).toBe(false);
      expect(simple.mesh.children[0].visible).toBe(true);
      draw(true, false, false);
      expect(simple.mesh.children[0].visible).toBe(false);
      expect(simple.mesh.layers.isEnabled(NEAR_SHADOW_LAYER)).toBe(true);
      expect(simple.mesh.userData.inLiveMap.array[0]).toBe(0);
    } finally {
      shadow.needsUpdate = previous;
      detail.dispose();
      simple.dispose();
      material.dispose();
    }
  });

  it("leaves the turbine tower and nacelle in the cached pass", () => {
    const geometry = createTurbineGeometry(SWT_2_3_82, true);
    const part = geometry.getAttribute("part");

    const codes = new Set(
      Array.from({ length: part.count }, (_, i) => part.getX(i))
    );

    expect(codes).toEqual(new Set([BLADE, BLADE + 1, BLADE + 2]));
    geometry.dispose();
  });
});
