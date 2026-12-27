import type { Camera, Renderer, Scene } from "three/webgpu";

// Pictures the scene's own pass reads, drawn before it's started. three draws
// such a picture when it comes to the object that reads it, by which time the
// scene's pass is half recorded, and what's been written to the GPU's buffers
// for it goes off early, with the picture. That cut costs a frame 0.7 to
// 0.9 ms on an M1 at 2880x1408, whatever's drawn: an empty submission there
// is as slow (2026-12-27). Drawn first it costs next to nothing.

type Draw = (renderer: Renderer, scene: Scene) => void;

const waiting = new WeakMap<Camera, Set<Draw>>();

/** Has `draw` run ahead of each pass `camera` draws of the scene, until
 * what's returned is called. */
export function drawAhead(camera: Camera, draw: Draw) {
  const draws = waiting.get(camera) ?? new Set();
  waiting.set(camera, draws.add(draw));

  return () => {
    draws.delete(draw);
  };
}

/** Draws them, for the pass about to be. */
export function runAhead(renderer: Renderer, scene: Scene, camera: Camera) {
  for (const draw of waiting.get(camera) ?? []) draw(renderer, scene);
}
