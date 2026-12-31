// @vitest-environment happy-dom
import { StrictMode } from "react";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import {
  Mesh,
  MeshBasicMaterial,
  NodeFrame,
  OrthographicCamera,
  PassNode,
  PerspectiveCamera,
  RenderPipeline,
  Scene,
  Vector2,
  Vector3,
  WebGPUCoordinateSystem,
  WebGPURenderer,
} from "three/webgpu";
import { rtt, vec4 } from "three/tsl";
import { afterEach, expect, it, vi } from "vitest";
import {
  HEAD,
  localLightsFor,
} from "../../src/components/scene/air/localLights";
import * as ao from "../../src/components/scene/ao";
import { setSceneTime } from "../../src/components/scene/clock";
import {
  skyMarchedFor,
  skyRest,
} from "../../src/components/scene/clouds/clearSky";
import { CLOUDS_MOBILE } from "../../src/components/scene/clouds/cloudNode";
import {
  layersFor,
  cloudNoise,
} from "../../src/components/scene/clouds/density";
import { createRainUniforms } from "../../src/components/scene/clouds/rain";
import * as wetLens from "../../src/components/scene/clouds/wetLens";
import { REFLECTION_LAYER } from "../../src/components/scene/environment";
import { FrameRenderer } from "../../src/components/scene/frame/FrameRenderer";
import { createFrameGraph } from "../../src/components/scene/frame/graph";
import { createMotionBlur } from "../../src/components/scene/frame/motionBlur";
import { createFrameRunner } from "../../src/components/scene/frame/runFrame";
import {
  createViewHistory,
  markCameraCut,
} from "../../src/components/scene/frame/viewHistory";
import * as governor from "../../src/components/scene/governor";
import { bindingsFor } from "../../src/components/scene/lighting/bindings";
import * as depth from "../../src/components/scene/lastDepth";
import { overlaysFor } from "../../src/components/scene/overClouds";
import { precompile } from "../../src/components/scene/pipelines";
import { BuiltShaders } from "../../src/components/scene/shaders";
import { getSceneDepth } from "../../src/components/scene/sceneDepth";
import { scheduleFor } from "../../src/components/scene/stagger";
import { createRenderer } from "./render";

afterEach(() => {
  vi.unstubAllGlobals();
});

const delta = 1 / 60;

function view(
  renderer = createRenderer({ canvas: document.createElement("canvas") })
) {
  vi.spyOn(renderer, "hasFeature").mockReturnValue(false);

  return {
    renderer,
    camera: new PerspectiveCamera(),
    scene: new Scene(),
    quality: CLOUDS_MOBILE,
    rain: createRainUniforms(),
    noiseReady: false,
    dark: false,
    raining: false,
    overlaid: false,
  };
}

it.each(["transmission", "light", "depth", "error", "overlap"])(
  "owns the fog card only in the forward diagnostic for ?air=%s",
  (mode) => {
    vi.stubGlobal("location", new URL(`https://example.test/?air=${mode}`));
    const options = { ...view(), noiseReady: true, raining: true };
    const graph = createFrameGraph(options);
    const [card] = options.scene.children;

    if (!(card instanceof Mesh)) throw Error("Missing diagnostic surface");

    const geometry = vi.spyOn(card.geometry, "dispose");
    const material = vi.spyOn(card.material, "dispose");

    try {
      expect(card.material.fog).toBe(true);
      expect(card.material.depthWrite).toBe(true);
      expect(card.castShadow).toBe(false);
      expect(card.layers.isEnabled(REFLECTION_LAYER)).toBe(false);
      expect(graph.volume).toBeNull();
      expect(graph.history).toBeNull();
      expect(graph.drops).toBeNull();
    } finally {
      graph.dispose();
    }

    expect(options.scene.children).toHaveLength(0);
    expect(geometry).toHaveBeenCalledOnce();
    expect(material).toHaveBeenCalledOnce();
  }
);

it("sizes and submits once, then retains the producing camera's depth before AO", async () => {
  const options = view();
  const { camera, renderer, scene } = options;
  const graph = createFrameGraph(options);
  const { scenePass, pipeline } = graph;
  const run = createFrameRunner(graph);
  const weather = { hidden: false, precipitation: 0, drift: vi.fn() };
  const budget = { frame: vi.fn(() => 0.7), extras: () => false };
  const submit = vi.spyOn(pipeline, "render");
  const retain = vi.spyOn(depth, "keepLastDepth");
  const shade = vi.spyOn(ao, "updateAO");

  try {
    run(weather, budget, delta, false);
    expect(weather.drift).toHaveBeenCalledBefore(budget.frame);
    expect(budget.frame).toHaveBeenCalledExactlyOnceWith(delta, false);
    expect(scenePass.getResolutionScale()).toBe(0.7);
    expect(budget.frame).toHaveBeenCalledBefore(submit);
    expect(submit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledBefore(retain);
    expect(retain).toHaveBeenCalledExactlyOnceWith(
      renderer,
      scenePass.renderTarget,
      camera
    );
    expect(retain).toHaveBeenCalledBefore(shade);
    expect(shade).toHaveBeenCalledExactlyOnceWith(
      renderer,
      camera,
      delta,
      false
    );

    // PassNode.compileAsync leaves its own target bound while pending.
    scene.add(new Mesh());

    const compiling = precompile(
      renderer,
      {
        camera,
        async compileAsync() {
          renderer.setRenderTarget(scenePass.renderTarget);
        },
      },
      scene,
      new BuiltShaders()
    );

    submit.mockImplementationOnce(() => {
      expect(renderer.getRenderTarget()).toBeNull();
    });
    run(weather, budget, delta, false);
    expect(submit).toHaveBeenCalledTimes(2);
    expect(retain).toHaveBeenCalledOnce();
    expect(shade).toHaveBeenCalledOnce();
    await compiling;

    run(weather, budget, delta, false);
    expect(retain).toHaveBeenCalledTimes(2);
    expect(shade).toHaveBeenCalledTimes(2);
  } finally {
    graph.dispose();
  }
});

it("keeps the orbit pivot sharp and projects near and far motion in opposite directions", () => {
  const options = view();
  const { camera } = options;
  const graph = createFrameGraph(options);
  const { motion } = graph;

  try {
    if (!motion) throw Error("Missing camera motion");
    camera.coordinateSystem = WebGPUCoordinateSystem;
    camera.updateProjectionMatrix();
    camera.position.z = 100;
    camera.updateMatrixWorld();
    motion.update(delta, true);
    expect(motion.rate.value).toBe(0);

    camera.position.x = 2;
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    motion.update(delta, true);
    expect(motion.rate.value).toBe(60);

    const shift = (z: number) => {
      const point = new Vector3(0, 0, z).project(camera);

      return point.clone().applyMatrix4(motion.reproject.value).x - point.x;
    };

    expect(shift(0)).toBeCloseTo(0, 8);
    expect(shift(50)).toBeGreaterThan(0);
    expect(shift(-100)).toBeLessThan(0);
  } finally {
    graph.dispose();
  }
});

it("draws the streaks only for a frame that has some", () => {
  const camera = new PerspectiveCamera();
  const motion = createMotionBlur(camera);
  const pass = rtt(vec4(0));
  motion.draws(pass);

  const pan = (metres: number, enabled = true) => {
    camera.translateX(metres);
    camera.updateMatrixWorld();
    motion.update(delta, enabled);

    return pass.autoUpdate;
  };

  try {
    // Its first draw's still to come, and builds its pipeline.
    expect(pass.textureNeedsUpdate).toBe(true);
    expect(pan(0)).toBe(false);
    expect(pan(5)).toBe(true);
    expect(pan(0)).toBe(false);
    expect(pan(5, false)).toBe(false);
  } finally {
    pass.dispose();
  }
});

it("drops motion blur on cuts, pauses, reduced motion and tight frame budgets", () => {
  const preference = { matches: false };
  vi.stubGlobal("matchMedia", () => preference);
  const graph = createFrameGraph(view());
  const { camera, motion } = graph;
  const run = createFrameRunner(graph);
  const weather = { hidden: false, precipitation: 0, drift() {} };
  const budget = { frame: () => 1, extras: vi.fn(() => true) };

  const pan = (metres: number, seconds = delta) => {
    camera.translateX(metres);
    camera.updateMatrixWorld();
    run(weather, budget, seconds, false);

    return motion?.rate.value;
  };

  try {
    expect(pan(0)).toBe(0);
    expect(pan(5)).toBe(60);
    expect(pan(0)).toBe(0);
    markCameraCut(camera);
    expect(pan(500)).toBe(0);
    expect(pan(0)).toBe(0);
    expect(pan(5, 0.25)).toBe(0);
    preference.matches = true;
    expect(pan(5)).toBe(0);
    preference.matches = false;
    budget.extras.mockReturnValue(false);
    expect(pan(5)).toBe(0);
    budget.extras.mockReturnValue(true);
    expect(pan(0)).toBe(0);
    expect(pan(5, 1 / 30)).toBe(30);
  } finally {
    graph.dispose();
  }
});

it("holds settled building AO, retaining depth and yielding one moving frame to a refresh", () => {
  const enabled = vi.spyOn(ao, "AO", "get").mockReturnValue(true);
  const graph = createFrameGraph(view());
  const { camera, renderer } = graph;
  const weather = { hidden: false, precipitation: 0, drift() {} };
  const budget = { frame: () => 1, extras: vi.fn(() => true) };
  const run = createFrameRunner(graph);
  const frame = () => run(weather, budget, delta, false);
  const visibility = ao.aoFor(renderer).aoShown;

  const retain = vi.spyOn(depth, "keepLastDepth").mockImplementation(() => {
    depth.lastDepthFor(renderer).valid.value = 1;
  });

  const shade = vi.spyOn(ao, "updateAO").mockImplementation(() => {});

  try {
    visibility.value = 1;

    for (let i = 0; i < 5; i++) frame();
    expect(retain).toHaveBeenCalledTimes(5);
    expect(shade).toHaveBeenCalledTimes(2);

    camera.translateX(1);
    camera.updateMatrixWorld();
    frame();
    markCameraCut(camera);
    frame();
    expect(shade).toHaveBeenCalledTimes(4);

    budget.extras.mockReturnValue(false);
    frame();
    budget.extras.mockReturnValue(true);
    visibility.value = 0.5;
    frame();
    expect(shade).toHaveBeenCalledTimes(6);

    // A scheduled shadow refresh can use the previous map after a
    // small move. Even with another request, the next frame must draw.
    visibility.value = 1;
    const schedule = scheduleFor(camera);
    const release = schedule.drive();

    try {
      schedule.ask("near", "fit");
      schedule.begin();
      camera.translateX(1);
      camera.updateMatrixWorld();
      frame();
      expect(retain).toHaveBeenCalledTimes(10);
      expect(shade).toHaveBeenCalledTimes(6);
      schedule.ask("picture", "moved");
      schedule.begin();
      camera.translateX(1);
      camera.updateMatrixWorld();
      frame();
      expect(shade).toHaveBeenCalledTimes(7);
    } finally {
      release();
    }

    // A high view can also reproject a single longer step. The same
    // translation close to the buildings must refresh immediately.
    ao.aoFor(renderer).nearest = 2000;
    camera.translateX(25);
    camera.updateMatrixWorld();
    frame();
    expect(shade).toHaveBeenCalledTimes(7);
    camera.translateX(25);
    camera.updateMatrixWorld();
    frame();
    expect(shade).toHaveBeenCalledTimes(8);
    ao.aoFor(renderer).nearest = 80;
    camera.translateX(25);
    camera.updateMatrixWorld();
    frame();
    expect(shade).toHaveBeenCalledTimes(9);
  } finally {
    enabled.mockRestore();
    retain.mockRestore();
    shade.mockRestore();
    graph.dispose();
  }
});

it("reuses settled night weather on alternating turns but refreshes on cuts and nearby traffic", () => {
  const graph = createFrameGraph({ ...view(), noiseReady: true });
  const { camera, renderer, volume, history, sunMap } = graph;

  if (!volume || !history || !sunMap) throw new Error("missing weather graph");

  const schedule = scheduleFor(camera);
  const release = schedule.drive();
  const run = createFrameRunner(graph);
  const weather = { hidden: false, precipitation: 3, drift() {} };
  const local = localLightsFor(renderer);
  const night = bindingsFor(renderer).windowLights;
  const budget = { frame: () => 1, extras: () => true };
  const update = vi.spyOn(sunMap, "update").mockImplementation(() => {});
  vi.spyOn(history, "canHold").mockReturnValue(true);
  vi.spyOn(volume, "update").mockReturnValue(true);

  const frame = () => {
    schedule.begin();
    run(weather, budget, delta, false);
    expect(skyMarchedFor(renderer).value).toBe(1);

    return history.held;
  };

  try {
    night.value = 1;
    expect([frame(), frame(), frame(), frame()]).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect(update).toHaveBeenCalledTimes(3);
    markCameraCut(camera);
    expect(frame()).toBe(false);
    frame();
    local.grid.begin(camera.position, true);
    local.grid.add(HEAD, 0, 0, 0, 0, 1, 0, 1);
    local.publish();
    expect(frame()).toBe(false);
    local.grid.begin(camera.position, true);
    local.publish();
    frame();
    local.publish();
    night.value = 0;
    expect(frame()).toBe(false);
    expect(update).toHaveBeenCalledTimes(8);
  } finally {
    release();
    graph.dispose();
  }
});

it("updates the air for moving headlights and clears the last beam on a still view", () => {
  const graph = createFrameGraph({ ...view(), noiseReady: true });
  const { camera, volume, renderer } = graph;

  if (!volume) throw new Error("missing haze pass");

  const run = createFrameRunner(graph);
  const weather = { hidden: false, precipitation: 0, drift() {} };
  const local = localLightsFor(renderer);
  const update = vi.spyOn(volume, "update").mockReturnValue(true);
  const budget = { frame: () => 1, extras: () => true };

  try {
    for (let frame = 0; frame < 10; frame++) {
      local.grid.begin(camera.position, true);

      if (frame < 9)
        local.grid.add(
          HEAD,
          camera.position.x,
          camera.position.y,
          camera.position.z,
          0,
          1,
          0,
          1
        );
      local.publish();
      expect(volume.dynamic).toBe(true);
      run(weather, budget, delta, false);
    }

    expect(update).toHaveBeenCalledTimes(10);
    local.publish();
    expect(volume.dynamic).toBe(false);
  } finally {
    graph.dispose();
  }
});

it("rejects incompatible history before drawing while scene scale alone preserves the cloud grid", () => {
  const graph = createFrameGraph({ ...view(), noiseReady: true });
  const { camera, history, volume, scenePass, pipeline, renderer } = graph;

  if (!history || !volume) throw new Error("missing weather passes");

  const run = createFrameRunner(graph);
  const weather = { hidden: false, precipitation: 0, drift() {} };
  const size = new Vector2(800, 400);
  vi.spyOn(renderer, "getDrawingBufferSize").mockImplementation((out) =>
    out.copy(size)
  );
  const invalidate = vi.spyOn(history, "invalidate");
  const clearAir = vi.spyOn(volume, "invalidate");
  const haze = vi.spyOn(volume, "update").mockReturnValue(true);
  const budget = { frame: vi.fn(() => 1), extras: () => true };
  const render = () => run(weather, budget, delta, false);

  try {
    render();
    invalidate.mockClear();
    clearAir.mockClear();
    scenePass.renderTarget.setSize(800, 400);
    camera.translateX(7);
    render();
    expect(haze).toHaveBeenLastCalledWith(
      renderer,
      scenePass.getTexture("depth"),
      800,
      400
    );
    budget.frame.mockReturnValue(0.7);
    render();
    expect(haze).toHaveBeenLastCalledWith(
      renderer,
      scenePass.getTexture("depth"),
      0,
      0
    );
    expect(invalidate).not.toHaveBeenCalled();

    markCameraCut(camera);
    const draw = vi.spyOn(pipeline, "render");
    render();
    expect(invalidate).toHaveBeenCalledExactlyOnceWith("cut");
    expect(invalidate).toHaveBeenCalledBefore(draw);
    setSceneTime(1234);
    render();
    expect(invalidate).toHaveBeenLastCalledWith("seek");
    size.set(1600, 800);
    render();
    expect(invalidate).toHaveBeenLastCalledWith("resize");
    render();
    expect(invalidate).toHaveBeenCalledTimes(3);
    expect(clearAir).toHaveBeenCalledTimes(4);
  } finally {
    setSceneTime(null);
    graph.dispose();
  }
});

it("keeps borrowed depth across twilight but waits for the new scene pass before limiting haze", () => {
  const options = { ...view(), noiseReady: true };
  const { camera, renderer } = options;
  const continuity = createViewHistory(camera);
  const budget = governor.createGovernor();
  const weather = { hidden: false, precipitation: 0, drift() {} };
  const release = depth.lastDepthFor(renderer).want();
  vi.spyOn(renderer, "hasInitialized").mockReturnValue(true);
  vi.spyOn(renderer, "copyTextureToTexture").mockImplementation(() => {});
  const day = createFrameGraph(options);

  try {
    createFrameRunner(day, continuity)(weather, budget, delta, false);
    expect(depth.lastDepthFor(renderer).valid.value).toBe(1);
    day.dispose();
    const night = createFrameGraph({ ...options, dark: true });

    if (!night.volume) throw new Error("missing haze pass");
    const update = vi.spyOn(night.volume, "update");
    vi.spyOn(night.pipeline, "render").mockImplementation(() => {
      expect(depth.lastDepthFor(renderer).valid.value).toBe(1);
    });
    createFrameRunner(night, continuity)(weather, budget, delta, false);
    expect(update).toHaveBeenCalledWith(
      renderer,
      night.scenePass.getTexture("depth"),
      0,
      0
    );
    night.dispose();
  } finally {
    release();
  }
});

it("uses the fallback march on WebGL, retaining depth without perspective AO", () => {
  const renderer = new WebGPURenderer({ forceWebGL: true });
  vi.spyOn(renderer, "clearColor").mockImplementation(() => {});
  vi.spyOn(renderer, "render").mockImplementation(() => {});

  const graph = createFrameGraph({
    ...view(renderer),
    camera: new OrthographicCamera(),
    noiseReady: true,
    overlaid: true,
  });

  const submit = vi.spyOn(graph.pipeline, "render");

  const retain = vi.spyOn(depth, "keepLastDepth");
  const shade = vi.spyOn(ao, "updateAO");
  const dry = vi.spyOn(wetLens, "dryLens");

  try {
    expect(graph.history).not.toBeNull();
    expect(graph.sunMap).toBeNull();
    expect(graph.volume).toBeNull();
    expect(graph.scenePass.renderTarget.storeMultisampledColorBuffer).toBe(
      true
    );

    createFrameRunner(graph)(
      { hidden: true, precipitation: 0, drift() {} },
      governor.createGovernor(),
      delta,
      false
    );
    expect(dry).toHaveBeenCalledBefore(submit);
    expect(submit).toHaveBeenCalledBefore(retain);
    expect(shade).not.toHaveBeenCalled();
  } finally {
    graph.dispose();
  }
});

it("rests the cloud history and sun map while the scene keeps drawing, then wakes them together", () => {
  const graph = createFrameGraph({ ...view(), noiseReady: true });
  const { history, sunMap } = graph;

  if (!history || !sunMap) throw new Error("missing weather passes");

  const run = createFrameRunner(graph);
  const submit = vi.spyOn(graph.pipeline, "render");
  const update = vi.spyOn(sunMap, "update");
  const invalidate = vi.spyOn(sunMap, "invalidate");
  const budget = governor.createGovernor();
  const weather = { hidden: false, precipitation: 0, drift() {} };
  const cirrus = layersFor(graph.renderer).cirrus.shape.value;
  const coverage = cirrus.y;
  const { settle } = skyRest;
  skyRest.settle = 1;
  cirrus.y = 0;

  try {
    run(weather, budget, delta, false);
    expect(history.resting).toBe(false);
    run(weather, budget, delta, false);
    expect(history.resting).toBe(true);
    expect(skyMarchedFor(graph.renderer).value).toBe(0);
    expect(invalidate).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
    cirrus.y = 0.1;
    run(weather, budget, delta, false);
    expect(history.resting).toBe(false);
    expect(skyMarchedFor(graph.renderer).value).toBe(1);
    expect(update).toHaveBeenCalledTimes(2);
    expect(submit).toHaveBeenCalledTimes(3);
  } finally {
    cirrus.y = coverage;
    skyRest.settle = settle;
    graph.dispose();
  }
});

it("releases a rainy night graph once without retiring borrowed resources or the next overlay", async () => {
  const options = view();
  const { sceneDepthNode } = overlaysFor(options.renderer);
  const emptyDepth = sceneDepthNode.value;
  const mesh = new Mesh(undefined, new MeshBasicMaterial());
  options.scene.add(mesh);
  const material = vi.spyOn(mesh.material, "dispose");
  const texture = vi.spyOn(cloudNoise.weather, "dispose");

  const graph = createFrameGraph({
    ...options,
    noiseReady: true,
    raining: true,
    dark: true,
    overlaid: true,
  });

  const { pipeline, scenePass, tv, drops, volume, sunMap, history } = graph;

  if (!drops || !volume || !sunMap || !history)
    throw new Error("missing weather passes");

  const disposed = [
    pipeline,
    scenePass.renderTarget,
    tv,
    drops.geometry,
    drops.material,
    volume,
    sunMap,
    history,
  ].map((part) => vi.spyOn(part, "dispose"));

  const next = createFrameGraph(options);
  graph.dispose();
  graph.dispose();
  // The haze volume waits a turn, for the graph after to take it over.
  await Promise.resolve();

  for (const dispose of disposed) expect(dispose).toHaveBeenCalledOnce();
  expect(material).not.toHaveBeenCalled();
  expect(texture).not.toHaveBeenCalled();
  expect(sceneDepthNode.value).toBe(next.scenePass.getTexture("depth"));
  next.dispose();
  expect(sceneDepthNode.value).toBe(emptyDepth);
});

it("keeps one governor through noise arrival, showers, twilight and the map", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const created = vi.spyOn(governor, "createGovernor");
  const retired = vi.spyOn(RenderPipeline.prototype, "dispose");
  const draw = vi.spyOn(RenderPipeline.prototype, "render");
  const rain = createRainUniforms();
  vi.spyOn(WebGPURenderer.prototype, "hasFeature").mockReturnValue(false);

  function frame(
    noiseReady: boolean,
    night: number,
    precipitation: number,
    hidden = false
  ) {
    return (
      <StrictMode>
        <FrameRenderer
          rain={rain}
          quality={CLOUDS_MOBILE}
          drift={() => {}}
          noiseReady={noiseReady}
          night={night}
          precipitation={precipitation}
          hidden={hidden}
        />
      </StrictMode>
    );
  }

  const renderer = view().renderer;
  const { sceneDepthNode } = overlaysFor(renderer);

  const root = await ReactThreeTestRenderer.create(frame(false, 0, 0), {
    gl: () => renderer,
  });

  const lifetime = created.mock.calls.length;
  const remounts = retired.mock.calls.length;

  try {
    expect(lifetime).toBeGreaterThan(0);
    // A graph's first frame draws both of its pictures (frame/present.ts).
    await root.advanceFrames(1, delta);
    expect(draw).toHaveBeenCalledTimes(2);
    await root.advanceFrames(1, delta);
    expect(draw).toHaveBeenCalledTimes(3);
    const initial = getSceneDepth(renderer);
    expect(initial).not.toBeNull();
    await root.update(frame(true, 0, 0));
    const day = getSceneDepth(renderer);
    expect(day).not.toBe(initial);
    await root.update(frame(true, 0.1, 0));
    const dusk = getSceneDepth(renderer);
    // No night-only bloom graph by default.
    expect(dusk).toBe(day);
    await root.update(frame(true, 0.2, 1));
    const shower = getSceneDepth(renderer);
    expect(shower).not.toBe(dusk);
    await root.update(frame(true, 0.8, 3));
    expect(getSceneDepth(renderer)).toBe(shower);
    await root.update(frame(true, 0.8, 3, true));
    expect(getSceneDepth(renderer)).not.toBe(shower);
    expect(sceneDepthNode.value).toBe(getSceneDepth(renderer));
    await root.advanceFrames(1, delta);
    expect(draw).toHaveBeenCalledTimes(5);
    expect(created).toHaveBeenCalledTimes(lifetime);
  } finally {
    await root.unmount();
  }

  expect(getSceneDepth(renderer)).toBeNull();
  // Four graphs, two pictures each.
  expect(retired).toHaveBeenCalledTimes(remounts + 8);
});

it.each([true, false])(
  "keeps geometry MSAA independent of canvas AA on core WebGPU (%s)",
  (core) => {
    const options = view();
    vi.spyOn(options.renderer, "hasInitialized").mockReturnValue(true);
    vi.mocked(options.renderer.hasFeature).mockImplementation(
      (feature) => core && feature === "core-features-and-limits"
    );
    const graph = createFrameGraph(options);

    try {
      expect(graph.scenePass.options.samples).toBe(core ? 4 : 0);
    } finally {
      graph.dispose();
    }
  }
);

it("resolves depth once between the MSAA scene and its postprocessing", async () => {
  const options = view();
  const { renderer, camera } = options;
  vi.spyOn(renderer, "hasInitialized").mockReturnValue(true);
  vi.mocked(renderer.hasFeature).mockReturnValue(true);
  vi.spyOn(depth, "LAST_DEPTH_DRAWN", "get").mockReturnValue(true);

  const draw = vi
    .spyOn(PassNode.prototype, "updateBefore")
    .mockImplementation(() => {});

  vi.spyOn(renderer, "copyTextureToTexture").mockImplementation(() => {});
  const shared = depth.lastDepthFor(renderer);
  const resolve = vi.spyOn(shared, "keep");

  const graph = createFrameGraph(options);
  const { pipeline, scenePass } = graph;
  const post = vi.fn();
  vi.spyOn(pipeline, "render").mockImplementation(() => {
    scenePass.updateBefore(new NodeFrame());
    post();
  });

  try {
    createFrameRunner(graph)(
      { hidden: false, precipitation: 0, drift() {} },
      { frame: () => 1, extras: () => false },
      delta,
      false
    );
    expect(draw).toHaveBeenCalledBefore(resolve);
    expect(resolve).toHaveBeenCalledExactlyOnceWith(
      scenePass.renderTarget,
      camera
    );
    expect(resolve).toHaveBeenCalledBefore(post);
    expect(shared.valid.value).toBe(1);

    // A suppressed draw cannot produce depth. A real scene render while
    // the async shader sweep is pending still needs current depth.
    shared.prepare(camera, true);

    const compiling = precompile(
      renderer,
      { camera, async compileAsync() {} },
      new Scene().add(new Mesh()),
      new BuiltShaders()
    );

    Object.assign(renderer, { _precompilationState: {} });
    scenePass.updateBefore(new NodeFrame());
    expect(shared.valid.value).toBe(0);
    Object.assign(renderer, { _precompilationState: null });
    scenePass.updateBefore(new NodeFrame());
    expect(shared.valid.value).toBe(1);
    await compiling;
  } finally {
    graph.dispose();
  }

  expect(shared.valid.value).toBe(0);
});

it("fills the haze every other frame on the move, and at once on a cut", () => {
  const graph = createFrameGraph({ ...view(), noiseReady: true });
  const { camera, volume } = graph;

  if (!volume) throw new Error("missing haze pass");

  const nearby = vi.spyOn(volume, "dynamic", "get").mockReturnValue(false);
  const update = vi.spyOn(volume, "update").mockReturnValue(true);
  const follow = vi.spyOn(volume, "follow");
  const run = createFrameRunner(graph);

  const frame = () =>
    run(
      { hidden: false, precipitation: 0, drift() {} },
      { frame: () => 1, extras: () => true },
      delta,
      false
    );

  /** Which of so many frames, each this far on from the last, fill it. */
  const filled = (frames: number, metres: number) =>
    Array.from({ length: frames }, () => {
      update.mockClear();
      camera.translateX(metres);
      frame();

      return update.mock.calls.length > 0;
    });

  try {
    frame();
    frame();
    follow.mockClear();
    expect(filled(4, 20)).toEqual([false, true, false, true]);
    // Between fills it's still told how far the eye has come.
    expect(follow).toHaveBeenCalledTimes(4);
    markCameraCut(camera);
    expect(filled(1, 0)).toEqual([true]);
    frame();
    // Further in a frame than it can be read back from.
    expect(filled(3, 50)).toEqual([true, true, true]);
    nearby.mockReturnValue(true);
    expect(filled(3, 1)).toEqual([true, true, true]);
  } finally {
    graph.dispose();
  }
});
