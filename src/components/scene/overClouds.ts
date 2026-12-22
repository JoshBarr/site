import { useSyncExternalStore } from "react";
import {
  type Camera,
  DepthTexture,
  type Object3D,
  Scene,
  type Renderer,
} from "three/webgpu";
import { pass, texture, uniform, vec4 } from "three/tsl";
import { perRenderer, rendererNode } from "./rendererResources";
import type { Keep } from "./owned";

// What's drawn over the clouds, in a pass of its own after them: things that
// leave no depth, which the clouds, laid over the scene by its depth, would
// otherwise cover wherever there's sky behind them (a fountain's spray). They
// hold themselves back behind what's in front by the scene's depth, here.

export const overlaysFor = perRenderer(
  () => {
    const overClouds = new Scene();
    const exhaust = new Scene();
    const empty = new DepthTexture(1, 1);
    const sceneDepthNode = texture(empty);
    const listeners = new Set<() => void>();

    const subscribe = (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    };

    return { overClouds, exhaust, empty, sceneDepthNode, listeners, subscribe };
  },
  ({ empty }) => empty.dispose()
);

export function sceneDepthAt(uv) {
  return rendererNode(
    (renderer) => overlaysFor(renderer).sceneDepthNode.sample(uv).r
  );
}

/**
 * The pass that draws them, to lay over the picture (premultiplied). It's
 * rendered only while one of them is shown: off screen or too small, its
 * members hide themselves, and then the pass is skipped and lays nothing.
 * `keep` lists its render target to be freed with the pipeline.
 */
export function overCloudsPass(renderer: Renderer, camera: Camera, keep: Keep) {
  return overlayPass(overlaysFor(renderer).overClouds, camera, keep)();
}

/** Whether anything in one of these scenes is to be seen. */
export const anyShown = (scene: Scene) =>
  scene.children.some((child) => child.visible);

/** Sample a transparent layer only while it has something visible to draw. */
export function overlayPass(
  scene: Scene,
  camera: Camera,
  keep: Keep,
  scale = 1
) {
  // No depth of its own: what's in it tests against the scene's, by hand.
  const drawn = keep(pass(scene, camera, { samples: 0, depthBuffer: false }));

  drawn.setResolutionScale(scale);
  const shown = uniform(0);
  const render = drawn.updateBefore.bind(drawn);

  // Run before the picture's own uniforms are sent, so `shown` is this
  // frame's.
  drawn.updateBefore = (frame) => {
    const any = anyShown(scene);
    shown.value = any ? 1 : 0;

    return any ? render(frame) : undefined;
  };

  // A skipped pass can still hold a full-size image from an earlier frame.
  // Keep that texture read inside the same uniform branch.
  const output = drawn.getTextureNode("output");

  return (at?: any) =>
    shown.greaterThan(0).select(at ? output.sample(at) : output, vec4(0));
}

/** Draws `object` over the clouds. Returns a function that takes it off. */
export function addOverClouds(renderer: Renderer, object: Object3D) {
  const { overClouds, listeners } = overlaysFor(renderer);
  overClouds.add(object);
  listeners.forEach((listener) => listener());

  return () => {
    overClouds.remove(object);
    listeners.forEach((listener) => listener());
  };
}

/** Whether anything's to be drawn over the clouds: no pass, if not. */
export function useOverClouds(renderer: Renderer) {
  const { overClouds, subscribe } = overlaysFor(renderer);

  return useSyncExternalStore(
    subscribe,
    () => overClouds.children.length > 0,
    () => false
  );
}
