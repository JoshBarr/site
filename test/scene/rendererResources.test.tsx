// @vitest-environment happy-dom
import { StrictMode } from "react";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import {
  Mesh,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { afterEach, expect, it, vi } from "vitest";
import { localLightsFor } from "../../src/components/scene/air/localLights";
import { fogBanksFor } from "../../src/components/scene/air/fogBanks";
import { aoFor } from "../../src/components/scene/ao";
import { CLOUDS_MOBILE } from "../../src/components/scene/clouds/cloudNode";
import { layersFor } from "../../src/components/scene/clouds/density";
import { rainFieldFor } from "../../src/components/scene/clouds/rainField";
import { lightsFor } from "../../src/components/scene/environment";
import { SceneFrame } from "../../src/components/scene/frame/FrameRenderer";
import { castersFor } from "../../src/components/scene/landmarks/liveShadow";
import { lastDepthFor } from "../../src/components/scene/lastDepth";
import { bindingsFor } from "../../src/components/scene/lighting/bindings";
import { overlaysFor } from "../../src/components/scene/overClouds";
import { precompile } from "../../src/components/scene/pipelines";
import { BuiltShaders } from "../../src/components/scene/shaders";
import { retainRenderer } from "../../src/components/scene/rendererResources";
import { getSceneDepth } from "../../src/components/scene/sceneDepth";
import { skyForRenderer } from "../../src/components/scene/sky/skyModel";
import { createRenderer } from "./render";

afterEach(() => vi.unstubAllGlobals());

async function mount(cover: number) {
  const renderer = createRenderer({ canvas: document.createElement("canvas") });
  vi.spyOn(renderer, "hasFeature").mockReturnValue(false);
  vi.spyOn(renderer, "hasInitialized").mockReturnValue(true);
  vi.spyOn(renderer, "copyTextureToTexture").mockImplementation(() => {});
  const depth = lastDepthFor(renderer);
  const done = depth.want();

  const weather = {
    time: "2026-11-10T00:00:00Z",
    cloudCover: cover,
    cloudBase: 900,
    visibility: 30000,
    humidity: 0.7,
    precipitation: 0,
    wind: { speed: 1, direction: 340 },
    windAloft: { speed: 10, direction: 340 },
  };

  const frame = (night: number) => (
    <StrictMode>
      <SceneFrame
        quality={CLOUDS_MOBILE}
        night={night}
        conditions={weather}
        gauges={cover ? [{ x: 0, z: 0, rate: 3 }] : null}
      />
    </StrictMode>
  );

  const root = await ReactThreeTestRenderer.create(frame(0), {
    gl: () => renderer,
  });

  return {
    renderer,
    depth,
    frame,
    root,
    async close() {
      done();
      await root.unmount();
    },
  };
}

it("alternates two mounted canvases through a shader sweep, graph rebuild and unmount", async () => {
  // Opt in to the old bloom graph so dusk still exercises replacement.
  vi.stubGlobal("location", new URL("http://localhost/scene?bloom"));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const a = await mount(1);
  const b = await mount(0);
  const step = 1 / 60;
  const sceneB = getSceneDepth(b.renderer);
  const aoA = aoFor(a.renderer);
  const aoB = aoFor(b.renderer);
  const near = localLightsFor(a.renderer);
  const fog = fogBanksFor(a.renderer);
  const releaseMap = vi.spyOn(near.map, "dispose");
  const releaseFog = vi.spyOn(fog.noise, "dispose");
  const releaseA = vi.spyOn(aoA.raw, "dispose");
  const releaseB = vi.spyOn(aoB.raw, "dispose");

  try {
    expect(getSceneDepth(a.renderer)).not.toBe(sceneB);
    expect(a.depth.map).not.toBe(b.depth.map);
    expect(near.map).not.toBe(localLightsFor(b.renderer).map);
    expect(fog.drift).not.toBe(fogBanksFor(b.renderer).drift);
    expect(aoA.blurred).not.toBe(aoB.blurred);
    expect(overlaysFor(a.renderer).overClouds).not.toBe(
      overlaysFor(b.renderer).overClouds
    );
    expect(bindingsFor(a.renderer).overcast.value).toBe(1);
    expect(bindingsFor(b.renderer).overcast.value).toBe(0);
    expect(rainFieldFor(a.renderer).deck.value).toBe(1);
    expect(rainFieldFor(b.renderer).deck.value).toBe(0);
    expect(layersFor(a.renderer).low.offset).not.toBe(
      layersFor(b.renderer).low.offset
    );
    await a.root.advanceFrames(1, step);
    expect(a.depth.valid.value).toBe(1);
    expect(b.depth.valid.value).toBe(0);
    const sweep = Promise.withResolvers<void>();

    const compiling = precompile(
      a.renderer,
      { camera: new PerspectiveCamera(), compileAsync: () => sweep.promise },
      new Scene().add(new Mesh()),
      new BuiltShaders()
    );

    try {
      await b.root.advanceFrames(1, step);
      expect(b.depth.valid.value).toBe(1);
      expect(a.depth.valid.value).toBe(1);
    } finally {
      sweep.resolve();
      await compiling;
    }

    const sceneA = getSceneDepth(a.renderer);
    await a.root.update(a.frame(1));
    expect(getSceneDepth(a.renderer)).not.toBe(sceneA);
    expect(lastDepthFor(a.renderer)).toBe(a.depth);
    expect(localLightsFor(a.renderer)).toBe(near);
    expect(fogBanksFor(a.renderer)).toBe(fog);
    expect(releaseA).not.toHaveBeenCalled();
    expect(getSceneDepth(b.renderer)).toBe(sceneB);
  } finally {
    await a.close();

    try {
      expect(releaseA).toHaveBeenCalledOnce();
      expect(releaseMap).toHaveBeenCalledOnce();
      expect(releaseFog).toHaveBeenCalledOnce();
      expect(releaseB).not.toHaveBeenCalled();
      expect(b.depth.valid.value).toBe(1);
      expect(getSceneDepth(b.renderer)).toBe(sceneB);
      expect(overlaysFor(b.renderer).sceneDepthNode.value).toBe(sceneB);
      await b.root.advanceFrames(1, step);
      expect(b.depth.valid.value).toBe(1);
    } finally {
      await b.close();
    }
  }

  expect(releaseB).toHaveBeenCalledOnce();
});

it("isolates light objects, fits, live membership and shadow map disposal", async () => {
  const a = new WebGPURenderer(),
    b = new WebGPURenderer();

  const release = retainRenderer(a);
  const stay = retainRenderer(b);

  const first = castersFor(a),
    second = castersFor(b);

  const lights = lightsFor(a);
  const disposed = vi.spyOn(lights.cloudShadowMap, "dispose");
  const table = vi.spyOn(skyForRenderer(a).table, "dispose");
  expect(lights.sunLight).not.toBe(lightsFor(b).sunLight);
  expect(lights.skyDome).not.toBe(lightsFor(b).skyDome);
  expect(first.nearShadowLight.shadow.camera).not.toBe(
    second.nearShadowLight.shadow.camera
  );
  expect(first.midShadowLight.shadow).not.toBe(second.midShadowLight.shadow);
  expect(first.nearShadowClip.value).not.toBe(second.nearShadowClip.value);
  first.liveRegion.begin(true, new Vector3(), 80);
  first.beginLiveFrame(0.1);
  expect(first.castsLive("car", new Vector3(), 4, true)).toBe(true);
  expect(second.castsLive("car", new Vector3(), 4, true)).toBe(false);
  expect(second.liveBounds.value.z).toBe(0);
  expect(second.liveShadowLight.shadow.needsUpdate).toBe(false);
  release();
  const reattach = retainRenderer(a);
  await Promise.resolve();
  expect(lightsFor(a)).toBe(lights);
  expect(disposed).not.toHaveBeenCalled();
  reattach();
  await Promise.resolve();
  expect(disposed).toHaveBeenCalledOnce();
  expect(table).toHaveBeenCalledOnce();
  expect(castersFor(b)).toBe(second);
  stay();
});
