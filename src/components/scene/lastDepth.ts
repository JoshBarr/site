import {
  Camera,
  DepthTexture,
  FloatType,
  Matrix4,
  MeshBasicNodeMaterial,
  NearestFilter,
  PerspectiveCamera,
  QuadMesh,
  RedFormat,
  RenderTarget,
  Texture,
  Vector2,
  WebGPURenderer,
} from "three/webgpu";
import { ivec2, screenCoordinate, textureLoad, uniform, vec4 } from "three/tsl";
import { perRenderer } from "./rendererResources";
import { compilingDraw, precompiling } from "./pipelines";
import { switchedOff } from "./stats";

// The scene's depth as the last frame left it, for what's drawn in this one
// to read: a frame's own depth can't be read while it's being drawn to,
// short of ending its pass, copying it and starting the pass again, which is
// what the sea's own copy costs (0.9 ms of a city view's frame on an M1).
// Copied once the frame's done it's 0.3 ms, and whoever reads it looks
// through the camera it was drawn by (`into`).
//
// The scene's pass has four samples to a pixel, and so has its depth: a
// copy of that is four times the bytes, and measured (2026-12-02, M1, a
// hillside with no sea in view, the copy made and skipped by turns in one
// page) it was 0.79 ms of the GPU a frame, against 0.09 with one sample.
// The sea only ever read each pixel's first sample, so that's all that's
// kept now: a full-screen draw reads it into a float texture of one sample,
// the same values at the same pixels, for 0.46 ms less a frame than the
// copy (six loads of each) and 35 MB less of textures at 2160x1350 (the
// copy's 47 MB gone, this one's 12 MB in its place).
// ?off=depthdraw copies all four as before.
//
// The sea reads it (./ocean/Ocean.tsx); ?off=lastdepth has it copy the
// frame's own depth instead, as it did.

/** On unless the page switched it off. */
export const LAST_DEPTH =
  typeof location !== "undefined" && !switchedOff("lastdepth");

/**
 * Whether the first samples are drawn into a texture of their own, not the
 * whole depth copied. Not where WebGL stands in: its copy is as it was.
 */
export const LAST_DEPTH_DRAWN =
  LAST_DEPTH &&
  !switchedOff("depthdraw") &&
  "gpu" in navigator &&
  !new URLSearchParams(location.search).has("webgl");

export const lastDepthFor = perRenderer(
  (renderer) => {
    const copy = new DepthTexture(1, 1);

    copy.minFilter = copy.magFilter = NearestFilter;

    /** The first samples, drawn: depth as the scene's pass has it, in red. */
    const drawn = new RenderTarget(1, 1, {
      type: FloatType,
      format: RedFormat,
      depthBuffer: false,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      generateMipmaps: false,
    });

    /**
     * The copy, read by textureLoad: a pixel's first sample in red, or (with
     * ?off=depthdraw) a depth texture of as many samples as the scene's has.
     */
    const map: Texture = LAST_DEPTH_DRAWN ? drawn.texture : copy;

    const lastDepth = {
      /** A complete copy for this view. A stale allocation is never a fallback. */
      valid: uniform(0),
      /** The copy (see `map`). */
      map,
      /** The world into the clip space of the camera it was drawn by. */
      into: uniform(new Matrix4()),
      /** That camera's near and far planes, m. */
      near: uniform(1),
      far: uniform(1),
      /** Its size, pixels. */
      size: uniform(new Vector2(1, 1)),
    };

    let wanted = 0;
    let producer: Camera | null = null;

    function forget() {
      lastDepth.valid.value = 0;
      producer = null;
    }

    function prepare(camera: Camera, discontinuous: boolean) {
      if (discontinuous || camera !== producer) forget();
    }

    /** Has the copy made each frame. Returns a function that stops asking. */
    function want() {
      wanted++;

      return () => {
        wanted--;

        if (!wanted) forget();
      };
    }

    /** The draw that reads `source`'s first samples, and what it reads. */
    let reader: {
      quad: QuadMesh;
      material: MeshBasicNodeMaterial;
      source: DepthTexture;
    } | null = null;

    /** Draws each pixel's first sample of `source` into the float texture. */
    function draw(target: RenderTarget, source: DepthTexture) {
      if (drawn.width !== target.width || drawn.height !== target.height)
        drawn.setSize(target.width, target.height);

      if (reader?.source !== source) {
        reader?.material.dispose();

        const material = new MeshBasicNodeMaterial();

        // Pixel for pixel: the two are the same size.
        material.fragmentNode = vec4(
          textureLoad(source, ivec2(screenCoordinate.xy)).r,
          0,
          0,
          1
        );

        reader = { quad: new QuadMesh(material), material, source };
      }

      const drawingTo = renderer.getRenderTarget();

      renderer.setRenderTarget(drawn);

      try {
        reader.quad.render(renderer);
      } finally {
        renderer.setRenderTarget(drawingTo);
      }
    }

    /**
     * Copies the depth of `target`, the scene's pass, as `camera` has just drawn
     * it. Called once the frame's drawn.
     */
    function keep(target: RenderTarget, camera: Camera) {
      const source = target.depthTexture;

      // A real scene can finish while async compilation is pending. Only
      // Three's suppressed draw has no depth to resolve for the lens.
      if (compilingDraw(renderer)) return;
      forget();

      if (!wanted || !source || !renderer.hasInitialized()) return;

      if (LAST_DEPTH_DRAWN) {
        draw(target, source);
      } else {
        copyWhole(target, source);
      }

      lastDepth.into.value.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse
      );

      lastDepth.size.value.set(target.width, target.height);

      if (camera instanceof PerspectiveCamera) {
        lastDepth.near.value = camera.near;
        lastDepth.far.value = camera.far;
      }

      producer = camera;
      lastDepth.valid.value = 1;
    }

    /** Copies all of `source`, every sample, as `target` has it. */
    function copyWhole(target: RenderTarget, source: DepthTexture) {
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

      try {
        renderer.copyTextureToTexture(source, copy);
      } finally {
        renderer.setRenderTarget(drawingTo);
      }
    }

    return {
      ...lastDepth,
      prepare,
      want,
      keep,
      dispose() {
        forget();
        reader?.material.dispose();
        reader = null;
        drawn.dispose();
        copy.dispose();
      },
    };
  },
  (depth) => depth.dispose()
);

export function keepLastDepth(
  renderer: WebGPURenderer,
  target: RenderTarget,
  camera: Camera
) {
  if (!precompiling(renderer)) lastDepthFor(renderer).keep(target, camera);
}
