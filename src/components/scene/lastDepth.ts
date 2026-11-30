import {
  Camera,
  DepthTexture,
  Matrix4,
  NearestFilter,
  PerspectiveCamera,
  RenderTarget,
  Vector2,
  WebGPURenderer,
} from "three/webgpu";
import { uniform } from "three/tsl";
import { switchedOff } from "./stats";

// The scene's depth as the last frame left it, for what's drawn in this one
// to read: a frame's own depth can't be read while it's being drawn to,
// short of ending its pass, copying it and starting the pass again, which is
// what the sea's own copy costs (0.9 ms of a city view's frame on an M1).
// Copied once the frame's done it's 0.3 ms, and whoever reads it looks
// through the camera it was drawn by (`into`).
//
// The sea reads it (./ocean/Ocean.tsx); ?off=lastdepth has it copy the
// frame's own depth instead, as it did.

/** On unless the page switched it off. */
export const LAST_DEPTH =
  typeof location !== "undefined" && !switchedOff("lastdepth");

const copy = new DepthTexture(1, 1);

copy.minFilter = copy.magFilter = NearestFilter;

export const lastDepth = {
  /** The copy: as many samples to a pixel as the scene's has, so read by textureLoad. */
  map: copy,
  /** The world into the clip space of the camera it was drawn by. */
  into: uniform(new Matrix4()),
  /** That camera's near and far planes, m. */
  near: uniform(1),
  far: uniform(1),
  /** Its size, pixels. */
  size: uniform(new Vector2(1, 1)),
};

let wanted = 0;

/** Has the copy made each frame. Returns a function that stops asking. */
export function wantLastDepth() {
  wanted++;

  return () => {
    wanted--;
  };
}

/**
 * Copies the depth of `target`, the scene's pass, as `camera` has just drawn
 * it. Called once the frame's drawn.
 */
export function keepLastDepth(
  renderer: WebGPURenderer,
  target: RenderTarget,
  camera: Camera
) {
  const source = target.depthTexture;

  // Not before there's a GPU to copy on (the tests' renderer never has one).
  if (!wanted || !source || !renderer.hasInitialized()) return;

  if (
    copy.image.width !== target.width ||
    copy.image.height !== target.height ||
    copy.type !== source.type ||
    copy.format !== source.format
  ) {
    copy.image.width = target.width;
    copy.image.height = target.height;
    copy.type = source.type;
    copy.format = source.format;
    copy.needsUpdate = true;
  }

  // three makes a depth texture with as many samples as whatever's being
  // drawn to has, and a copy needs the same of both: so with the scene's
  // pass as the target while it's made.
  const drawingTo = renderer.getRenderTarget();

  renderer.setRenderTarget(target);
  renderer.copyTextureToTexture(source, copy);
  renderer.setRenderTarget(drawingTo);

  lastDepth.into.value.multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse
  );

  lastDepth.size.value.set(target.width, target.height);

  if (camera instanceof PerspectiveCamera) {
    lastDepth.near.value = camera.near;
    lastDepth.far.value = camera.far;
  }
}
