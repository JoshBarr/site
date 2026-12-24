// @vitest-environment happy-dom
import {
  DepthTexture,
  Mesh,
  NodeFrame,
  PerspectiveCamera,
  RenderTarget,
  Scene,
  Vector2,
  WebGPURenderer,
} from "three/webgpu";
import { texture, uniform } from "three/tsl";
import { afterEach, expect, it, vi } from "vitest";
import { setSceneTime } from "../../src/components/scene/clock";
import { cloudHistory } from "../../src/components/scene/clouds/temporal";
import {
  createViewHistory,
  markCameraCut,
  watchView,
} from "../../src/components/scene/frame/viewHistory";
import {
  keepLastDepth,
  lastDepthFor,
} from "../../src/components/scene/lastDepth";
import { precompile } from "../../src/components/scene/pipelines";
import { BuiltShaders } from "../../src/components/scene/shaders";
import { FollowRig } from "../../src/components/scene/follow/rig";
import {
  followVehicle,
  publish,
  setCut,
  stop,
} from "../../src/components/scene/follow/store";

afterEach(() => {
  setSceneTime(null);
  stop();
  setCut(false);
});

it("each history observes cuts on its camera and clock seeks until its next complete draw", () => {
  const camera = new PerspectiveCamera();
  const first = watchView(camera);
  const mirror = watchView(camera);
  const other = watchView(new PerspectiveCamera());

  markCameraCut(camera);
  expect(first.change()).toBe("cut");
  first.accept();
  expect(first.change()).toBeNull();
  expect(mirror.change()).toBe("cut");
  expect(other.change()).toBeNull();

  setSceneTime(1234);

  for (const view of [first, mirror, other]) {
    expect(view.change()).toBe("seek");
    view.accept();
    expect(view.change()).toBeNull();
  }

  // Even revisiting a frozen instant is a new setting.
  setSceneTime(1234);
  expect(first.change()).toBe("seek");
});

it("cuts once on actual follow arrival, without resetting on subject motion", () => {
  const camera = new PerspectiveCamera();
  const view = watchView(camera);

  const rig = new FollowRig(
    (x, z) => [x, z],
    () => 0
  );

  setCut(true);
  followVehicle({ category: "bus", id: "1", label: "Station" });
  rig.update(camera, 0.016);
  expect(view.change()).toBeNull();
  publish({ x: 0, y: 5, z: 0 });
  rig.update(camera, 0.016);
  expect(view.change()).toBe("cut");
  view.accept();
  publish({ x: 0, y: 5, z: 0.25 });
  rig.update(camera, 0.016);
  expect(view.change()).toBeNull();
});

it("reprojects orbits and smooth lens changes, distinguishing scene scale from backing resize", () => {
  const camera = new PerspectiveCamera(50, 2, 2, 10000);
  const view = createViewHistory(camera);
  expect(view.gridChange(800, 400, 1)).toBe("first");
  view.accept(800, 400, 1);
  camera.translateX(30);
  camera.rotateY(0.05);
  camera.updateMatrixWorld();
  expect(view.gridChange(800, 400, 1)).toBeNull();
  camera.near = 0.5;
  camera.fov = 49;
  camera.updateProjectionMatrix();
  expect(view.gridChange(800, 400, 1)).toBeNull();
  expect(view.sameProjection()).toBe(false);
  view.accept(800, 400, 1);
  expect(view.sameProjection()).toBe(true);
  expect(view.gridChange(800, 400, 0.7)).toBe("scale");
  expect(view.gridChange(1600, 800, 0.5)).toBe("resize");
  camera.setViewOffset(800, 400, 1, 0, 800, 400);
  expect(view.gridChange(800, 400, 1)).toBe("projection");
  camera.clearViewOffset();
  camera.zoom = 3;
  camera.updateProjectionMatrix();
  expect(view.gridChange(800, 400, 1)).toBe("projection");
});

it("preserves the settled weather for one draw and rejects even small camera changes", () => {
  const renderer = new WebGPURenderer();
  vi.spyOn(renderer, "render").mockImplementation(() => {});
  const frame = new NodeFrame();
  frame.renderer = renderer;
  const camera = new PerspectiveCamera();
  const target = new RenderTarget(8, 4, { count: 2 });
  const offset = uniform(0);
  const sub = uniform(new Vector2());

  const history = cloudHistory(
    texture(target.texture),
    texture(target.textures[1]),
    camera,
    offset,
    sub
  );

  try {
    expect(history.canHold()).toBe(false);

    for (let i = 0; i < 16; i++) history.updateBefore(frame);

    expect(history.canHold()).toBe(true);
    const last = history.getTextureNode().value;
    const phase = sub.value.clone();
    const jitter = offset.value;
    history.held = true;
    history.updateBefore(frame);
    expect(history.canHold()).toBe(false);
    expect(history.getTextureNode().value).toBe(last);
    expect(offset.value).toBe(jitter);
    expect(sub.value).toEqual(phase);
    history.held = false;
    history.updateBefore(frame);
    expect(history.resetCount).toBe(1);
    expect(offset.value).not.toBe(jitter);
    camera.position.x = 0.001;
    camera.updateMatrixWorld();
    expect(history.canHold()).toBe(false);
    camera.position.x = 0;
    camera.updateMatrixWorld();
    expect(history.canHold()).toBe(true);
    camera.zoom = 1.001;
    camera.updateProjectionMatrix();
    expect(history.canHold()).toBe(false);
    history.held = true;
    history.invalidate("seek");
    expect(history.held).toBe(false);
  } finally {
    history.dispose();
    target.dispose();
    renderer.dispose();
  }
});

it("restarts the quarter march before a cut and after rest, without advancing through a precompile", async () => {
  const renderer = new WebGPURenderer();
  vi.spyOn(renderer, "render").mockImplementation(() => {});
  const frame = new NodeFrame();
  frame.renderer = renderer;
  const target = new RenderTarget(8, 4, { count: 2 });
  const offset = uniform(0);
  const sub = uniform(new Vector2());

  const history = cloudHistory(
    texture(target.texture),
    texture(target.textures[1]),
    new PerspectiveCamera(),
    offset,
    sub
  );

  const draw = () => history.updateBefore(frame);

  try {
    draw();
    expect(history.resetCount).toBe(1);
    expect(sub.value.toArray()).toEqual([1, 1]);
    draw();
    expect(history.resetCount).toBe(1);
    expect(sub.value.toArray()).toEqual([1, 0]);
    history.invalidate("cut");
    expect(offset.value).toBe(0);
    expect(sub.value.toArray()).toEqual([0, 0]);
    draw();
    expect(history.resetCount).toBe(2);
    expect(history.lastReset).toBe("cut");

    history.resting = true;
    draw();
    draw();
    expect(sub.value.toArray()).toEqual([0, 0]);
    expect(history.resetCount).toBe(2);
    history.resting = false;

    const compiling = precompile(
      renderer,
      { camera: new PerspectiveCamera(), async compileAsync() {} },
      new Scene().add(new Mesh()),
      new BuiltShaders()
    );

    draw();
    await compiling;
    expect(sub.value.toArray()).toEqual([0, 0]);
    expect(history.resetCount).toBe(2);
    draw();
    expect(history.resetCount).toBe(3);
    expect(history.lastReset).toBe("rest");
    target.setSize(12, 6);
    draw();
    expect(history.resetCount).toBe(4);
    expect(history.lastReset).toBe("resize");
    expect(history.getTextureNode().value.image).toMatchObject({
      width: 24,
      height: 12,
    });
  } finally {
    history.dispose();
    target.dispose();
  }
});

it("only publishes depth with a completed producer, its projection, clip planes and size", async () => {
  const camera = new PerspectiveCamera(50, 2, 0.5, 8000);
  const renderer = new WebGPURenderer();
  vi.spyOn(renderer, "hasInitialized").mockReturnValue(true);
  vi.spyOn(renderer, "copyTextureToTexture").mockImplementation(() => {});
  vi.spyOn(renderer, "render").mockImplementation(() => {});

  const target = new RenderTarget(32, 16, {
    depthTexture: new DepthTexture(32, 16),
  });

  const lastDepth = lastDepthFor(renderer);
  const release = lastDepth.want();

  try {
    keepLastDepth(renderer, target, camera);
    expect(lastDepth.valid.value).toBe(1);
    expect(lastDepth.size.value.toArray()).toEqual([32, 16]);
    expect(lastDepth.near.value).toBe(0.5);
    expect(lastDepth.far.value).toBe(8000);
    expect(lastDepth.into.value.equals(camera.projectionMatrix)).toBe(true);
    camera.translateY(10);
    camera.updateMatrixWorld();
    lastDepth.prepare(camera, false);
    expect(lastDepth.valid.value).toBe(1);
    lastDepth.prepare(camera, true);
    expect(lastDepth.valid.value).toBe(0);

    const compiling = precompile(
      renderer,
      { camera, async compileAsync() {} },
      new Scene().add(new Mesh()),
      new BuiltShaders()
    );

    keepLastDepth(renderer, target, camera);
    await compiling;
    expect(lastDepth.valid.value).toBe(0);
    expect(lastDepth.into.value.equals(camera.projectionMatrix)).toBe(true);
    keepLastDepth(renderer, target, camera);
    expect(lastDepth.valid.value).toBe(1);
    expect(lastDepth.into.value.equals(camera.projectionMatrix)).toBe(false);
    lastDepth.prepare(new PerspectiveCamera(), false);
    expect(lastDepth.valid.value).toBe(0);
    keepLastDepth(renderer, target, camera);
  } finally {
    release();
    target.dispose();
  }

  expect(lastDepth.valid.value).toBe(0);
});
