import { useLayoutEffect } from "react";
import { retainRenderer } from "./rendererResources";
import { useThree } from "@react-three/fiber";
import { WebGPURenderer } from "three/webgpu";

/**
 * The scene's renderer. The Canvas makes a WebGPURenderer (falling back to
 * WebGL inside it), though R3F types it as a WebGLRenderer.
 */
export function useRenderer() {
  const gl = useThree((state) => state.gl);

  if (!(gl instanceof WebGPURenderer)) {
    throw new Error("the scene needs three's WebGPURenderer");
  }

  return gl;
}

/** Three's WebGPURenderer can be running its WebGL fallback. */
export function isWebGPU({ backend }: { backend: object }) {
  return "isWebGPUBackend" in backend && backend.isWebGPUBackend === true;
}

export function useRendererLifetime(renderer: WebGPURenderer) {
  useLayoutEffect(() => retainRenderer(renderer), [renderer]);
}

/** Canvases with Three's default loop also use shared scene materials. */
export function PreviewResources() {
  useRendererLifetime(useRenderer());

  return null;
}
