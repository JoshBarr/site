// @vitest-environment happy-dom
import {
  Color,
  NodeFrame,
  PerspectiveCamera,
  RenderTarget,
  Scene,
  WebGPURenderer,
} from "three/webgpu";
import { reflector } from "three/tsl";
import { expect, it, vi } from "vitest";
import { keepMirror } from "../../src/components/scene/ocean/keptMirror";
import { markCameraCut } from "../../src/components/scene/frame/viewHistory";
import { scheduleFor } from "../../src/components/scene/stagger";

function setup() {
  const camera = new PerspectiveCamera(50, 2, 1, 5000);
  camera.position.set(0, 50, 100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const renderer = new WebGPURenderer();
  const mirror = reflector({ resolutionScale: 0.5 });
  const frame = new NodeFrame();
  frame.camera = camera;
  frame.renderer = renderer;
  frame.scene = new Scene();
  const render = vi.spyOn(renderer, "render").mockImplementation(() => {});
  vi.spyOn(mirror.reflector, "updateBefore").mockImplementation(() => {});
  const kept = keepMirror(mirror, camera, 0.5);
  const schedule = scheduleFor(camera);
  const release = schedule.drive();

  function tick() {
    schedule.begin();
    mirror.reflector.updateBefore(frame);
  }

  function dispose() {
    release();
    kept.dispose();
    delete globalThis.__mirrorKept;
  }

  return { camera, renderer, render, frame, schedule, tick, dispose };
}

it("coalesces reflected arrivals and skips shader compilation without spending a camera cut", () => {
  const { camera, renderer, render, schedule, tick, dispose } = setup();

  try {
    tick();
    expect(render).toHaveBeenCalledOnce();
    schedule.invalidate("picture");

    for (let i = 0; i < 3; i++) tick();
    expect(schedule.inspect().jobs.picture.pending).toBeNull();
    expect(schedule.dirty("picture")).toBe(true);
    tick();
    expect(schedule.inspect().jobs.picture.pending).toBe("buildings");
    schedule.invalidate("picture");
    tick();
    expect(render).toHaveBeenCalledTimes(2);
    expect(schedule.dirty("picture")).toBe(false);
    expect(globalThis.__mirrorKept?.why).toEqual({ first: 1, buildings: 1 });
    markCameraCut(camera);
    Object.assign(renderer, { _precompilationState: {} });
    tick();
    expect(render).toHaveBeenCalledTimes(2);
    expect(schedule.inspect().jobs.picture.counts.cut).toBeUndefined();
    Object.assign(renderer, { _precompilationState: null });
    tick();
    expect(render).toHaveBeenCalledTimes(3);
    expect(globalThis.__mirrorKept?.why.cut).toBe(1);
  } finally {
    dispose();
  }
});

it("restores the enclosing draw after an exception and retries an empty picture immediately", () => {
  const { camera, renderer, frame, render, tick, dispose } = setup();
  const target = new RenderTarget(32, 32);
  renderer.setRenderTarget(target);
  renderer.autoClear = false;
  renderer.setClearColor(0x252525, 0.45);
  render.mockImplementationOnce((_scene, eye) => {
    frame.camera = eye;
    throw new Error("mirror draw failed");
  });

  try {
    expect(tick).toThrow("mirror draw failed");
    expect(frame.camera).toBe(camera);
    expect(renderer.getRenderTarget()).toBe(target);
    expect(renderer.autoClear).toBe(false);
    expect(renderer.getClearColor(new Color()).getHex()).toBe(0x252525);
    expect(renderer.getClearAlpha()).toBe(0.45);
    expect(globalThis.__mirrorKept?.drawn).toBe(0);
    tick();
    expect(globalThis.__mirrorKept?.drawn).toBe(1);
    expect(render).toHaveBeenCalledTimes(2);
  } finally {
    dispose();
    target.dispose();
  }
});
