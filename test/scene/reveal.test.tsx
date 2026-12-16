// @vitest-environment happy-dom
import ReactThreeTestRenderer from "@react-three/test-renderer";
import { PerspectiveCamera, Texture } from "three/webgpu";
import { afterEach, expect, it, vi } from "vitest";
import { SceneReveal } from "../../src/components/scene/SceneReveal";
import { addLoadingSource } from "../../src/components/scene/loading";
import { setSceneDepth } from "../../src/components/scene/sceneDepth";
import { createRenderer } from "./render";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("keeps the loading text until colour starts, even after a long wait on the wireframe", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "Path2D",
    class {
      moveTo() {}
      lineTo() {}
      closePath() {}
    }
  );
  const canvas = document.createElement("canvas");
  const ctx = { canvas, fillRect() {}, fill() {}, stroke() {} };
  Object.assign(canvas, { getContext: () => ctx });
  const device = createRenderer({ canvas });
  setSceneDepth(device, new Texture());

  const onPaint = vi.fn();
  const finish = vi.fn();
  const overlay = { current: canvas };

  const renderer = await ReactThreeTestRenderer.create(
    <SceneReveal
      reveal={{ overlay, ready: true, onPaint, finish }}
      cache={{ version: 1 }}
      heightAt={{ current: () => 0 }}
      farLand={null}
    />,
    { gl: () => device, camera: new PerspectiveCamera() }
  );

  const forest = addLoadingSource(() => 1, undefined, "paint");

  try {
    await renderer.advanceFrames(120, 0.08);
    // The GPU has taken over and traced the buildings.
    expect(canvas.style.opacity).toBe("0");
    expect(onPaint).not.toHaveBeenCalled();
    expect(finish).not.toHaveBeenCalled();

    forest();
    await renderer.advanceFrames(1, 0.08);
    expect(onPaint).toHaveBeenCalledOnce();
    expect(finish).not.toHaveBeenCalled();
    await renderer.advanceFrames(10, 0.08);
    expect(onPaint).toHaveBeenCalledOnce();
  } finally {
    forest();
    setSceneDepth(device, null);
    await renderer.unmount();
  }
});
