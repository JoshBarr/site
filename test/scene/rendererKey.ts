import type { Renderer } from "three/webgpu";

/** For CPU-only tests that need a renderer identity without a canvas. */
export function rendererKey() {
  // SAFETY: these tests use only the weak map key and never invoke a draw.
  return {} as Renderer;
}
