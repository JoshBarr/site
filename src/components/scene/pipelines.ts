import { useEffect, useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import type {
  InstancedMesh,
  Material,
  Object3D,
  PassNode,
  Renderer,
  SkinnedMesh,
  WebGPURenderer,
} from "three/webgpu";
import { addLoadingSource, countLoaded, hasFirstViewLoaded } from "./loading";
import { isWebGPU, useRenderer } from "./renderer";
import { switchedOff } from "./stats";

/**
 * Pipelines compiling at once, at most one for every two cores. Each takes
 * a GPU process worker thread and macOS's Metal compiler 0.3–1.2 s on a
 * first visit. A hundred at once left nothing for Chrome's own compositing,
 * and the page stopped for 2 s while it waited. On the M1, a first visit
 * showed the scene at 16.7 s one at a time, 10.1 s two, 9.2 s four, and
 * 9.0 s eight at a time, with a 434 ms frame.
 */
const MAX_COMPILING = 4;

function compileSlots() {
  const cores = navigator.hardwareConcurrency || 4;

  return Math.max(1, Math.min(MAX_COMPILING, Math.floor(cores / 2)));
}

/** Renderers whose pipelines compile in the background. */
const inBackground = new WeakSet<object>();

/** Materials whose draws can wait for their pipelines, and whom to tell. */
const patient = new WeakMap<object, () => void>();

/**
 * Has the next pipeline made for `material` compile in the background even in
 * a full-screen pass, for one that something else is drawn over until then.
 * `built` is called when it's there. False if this renderer's are all made as
 * they're drawn, and it needn't wait.
 */
export function letWait(
  renderer: { backend: object },
  material: Material,
  built: () => void
) {
  if (!inBackground.has(renderer)) return false;
  patient.set(material, built);

  return true;
}

/**
 * Has the scene's pipelines compile in the background, a few at a time,
 * and each drawn from the first frame it's ready.
 *
 * three creates render pipelines with WebGPU's synchronous
 * createRenderPipeline when they're first drawn. The GPU process compiles
 * each before it does anything else, so the page's next buffer or texture
 * upload waits on it: on a first visit, with nothing in the shader cache, a
 * hundred of them froze the page for a second or two at a time. Made with
 * createRenderPipelineAsync, as three's compileAsync() makes them, they
 * compile on the GPU process's workers, and three skips a draw until its
 * pipeline's ready (see Renderer._renderObjectDirect). A first visit on the
 * M1 went from 12.6 s of long frames (one of 5.7 s) to 1 s (none over
 * 300 ms). Measure it with the shaders salted, or the Metal shader cache
 * from earlier loads hides it.
 *
 * The full-screen passes, the clouds and the composite, stay synchronous
 * once the first view's in: one skipped would blank the frame, as when
 * they're rebuilt at dusk or when the rain starts. Until then nobody sees
 * the scene. Compute pipelines are synchronous too, since three dispatches
 * them ready or not: precompile them with compileComputeAsync().
 *
 * Pipelines compiling or waiting to count as loading, so the first view
 * isn't shown with things missing from it. Returns a function that puts
 * three's own way back.
 */
export function compileInBackground(renderer: { backend: object }) {
  // SAFETY: the backend's internals are untyped. WebGPUBackend's
  // createRenderPipeline takes a render object and, from compileAsync(), an
  // array for the compiles' promises, made asynchronously when it's given.
  const backend = renderer.backend as any;

  // The WebGL fallback has nothing to gain. ?off=compile measures what it
  // saves.
  if (!isWebGPU(renderer) || switchedOff("compile")) {
    return () => {};
  }

  const device: GPUDevice = backend.device;
  const slots = compileSlots();
  let compiling = 0;
  const waiting: (() => void)[] = [];

  /** Runs `compile` once there's room, and the next waiting when it's done. */
  function limited<T>(compile: () => Promise<T>): Promise<T> {
    const run = () => {
      compiling++;

      return compile().finally(() => {
        compiling--;
        countLoaded();
        waiting.shift()?.();
      });
    };

    if (compiling < slots) return run();

    return new Promise<T>((resolve, reject) => {
      waiting.push(() => run().then(resolve, reject));
    });
  }

  const ownRender = device.createRenderPipelineAsync;
  const ownCompute = device.createComputePipelineAsync;

  // Each from a copy of its descriptor as it is now: three has one of each
  // that it resets as soon as the call returns, its multisample state in
  // place. The rest are new objects for every pipeline.
  device.createRenderPipelineAsync = (descriptor) => {
    const copy = {
      ...descriptor,
      multisample: descriptor.multisample && { ...descriptor.multisample },
    };

    return limited(() => ownRender.call(device, copy));
  };

  device.createComputePipelineAsync = (descriptor) => {
    const copy = { ...descriptor };

    return limited(() => ownCompute.call(device, copy));
  };

  const ownPipeline = backend.createRenderPipeline;

  backend.createRenderPipeline = (
    renderObject: {
      material?: Material;
      context: { fullscreenPass?: boolean };
    },
    promises: Promise<void>[] | null
  ) => {
    const { material } = renderObject;
    const built = material && patient.get(material);

    if (material && built && promises === null) {
      patient.delete(material);
      const compiled: Promise<void>[] = [];
      ownPipeline.call(backend, renderObject, compiled);
      void Promise.all(compiled).then(built);

      return;
    }

    // compileAsync()'s own, and a pass that's better late than blank.
    const asIs =
      promises !== null ||
      (renderObject.context.fullscreenPass === true && hasFirstViewLoaded());

    // The promises only tell compileAsync() when they're done: three skips
    // the draw until then all the same.
    ownPipeline.call(backend, renderObject, asIs ? promises : []);
  };

  inBackground.add(renderer);

  const remove = addLoadingSource(
    () => compiling,
    () => waiting.length
  );

  return () => {
    inBackground.delete(renderer);
    device.createRenderPipelineAsync = ownRender;
    device.createComputePipelineAsync = ownCompute;
    backend.createRenderPipeline = ownPipeline;
    remove();
  };
}

/**
 * See compileInBackground: for as long as it's mounted in the Canvas,
 * before anything's drawn.
 */
export function CompileInBackground() {
  const renderer = useRenderer();

  useLayoutEffect(() => compileInBackground(renderer), [renderer]);

  return null;
}

/** How often it looks for something in the scene that's not been built, ms. */
const LOOK_EVERY = 1000;

/** Sweeps running, so the frame knows to put the renderer's target back. */
const sweeping = new WeakMap<Renderer, number>();

/**
 * Whether a precompile is under way. Up to r187 three's
 * PassNode.compileAsync() left the pass's target as the renderer's until it
 * was done, frames drawn in the meantime included, so whoever draws to the
 * canvas sets it back to null first while this is true. r188 puts it back
 * itself, and what keeps a frame for the next still waits for the end.
 */
export function precompiling(renderer: Renderer) {
  return sweeping.has(renderer);
}

/** What three keys a material's shader by, near enough: one built is all built. */
function shaderOf(object: Object3D, material: Material) {
  // SAFETY: only read, and only if they're there.
  const mesh = object as Partial<InstancedMesh & SkinnedMesh>;

  return [
    material.version,
    mesh.isInstancedMesh === true,
    mesh.isSkinnedMesh === true,
    ...Object.keys(mesh.geometry?.attributes ?? {}),
  ].join();
}

/** True inside Three's suppressed draw only. A real frame can run while
 * an asynchronous shader sweep is still outstanding. */
export function compilingDraw(renderer: Pick<WebGPURenderer, "render">) {
  return (
    "_precompilationState" in renderer && renderer._precompilationState != null
  );
}

/**
 * Keeps three from drawing while it precompiles. compileAsync() runs each
 * material's updateBefore, as a draw does, and some of those draw: a
 * reflector renders the whole scene into its mirror, which was a frame of
 * 150 to 230 ms on an M1 for the Bucket Fountain's pool, and
 * viewportLinearDepth copies the frame's depth, which with no frame under
 * way has three r187 destroy the canvas's depth buffer while the canvas's
 * pass still holds a view of it, and every frame after is a validation
 * error.
 *
 * Nothing a precompile draws is ever seen, so while three's in the middle
 * of one, by its own private state, its render and its copy of the frame do
 * nothing. Returns a function that puts them back, or null if this three
 * hasn't that state to go by, and a precompile isn't safe.
 */
export function drawNothingInPrecompile(
  renderer: Pick<WebGPURenderer, "render" | "copyFramebufferToTexture">
) {
  if (!("_precompilationState" in renderer)) return null;
  const { render, copyFramebufferToTexture } = renderer;

  renderer.render = function (scene, camera) {
    if (!compilingDraw(renderer)) render.call(this, scene, camera);
  };

  renderer.copyFramebufferToTexture = function (texture, rectangle) {
    if (!compilingDraw(renderer))
      copyFramebufferToTexture.call(this, texture, rectangle);
  };

  return () => {
    renderer.render = render;
    renderer.copyFramebufferToTexture = copyFramebufferToTexture;
  };
}

const pending = new WeakSet<Object3D>();

/**
 * Include this mesh in the next background sweep even when its layer has
 * hidden it for distance or visibility. Use one small representative per
 * shader, since Three also uploads its geometry during compilation.
 */
export function precompileHidden(object: Object3D) {
  pending.add(object);
}

/** What a sweep changed in the scene to list it, to put back. */
interface Listing {
  /** How many shaders it found that no sweep had. */
  fresh: number;
  restore: () => void;
}

/**
 * Readies the scene for compileAsync() to list only what no sweep has
 * built: one object for each such shader is kept from being culled, so it's
 * listed wherever the camera's looking, and every material that's all been
 * swept is hidden, so three's not handed the whole scene again. Marks them
 * swept.
 */
function listUnswept(
  scene: Object3D,
  swept: WeakMap<Material, Set<string>>
): Listing {
  const fresh = new Set<Material>();
  const stale = new Set<Material>();
  const culled: Object3D[] = [];
  const revealed: Object3D[] = [];
  let count = 0;

  scene.traverseVisible((object) => {
    // traverseVisible visits a parent before testing its children.
    for (const child of object.children) {
      if (!pending.delete(child) || child.visible) continue;
      child.visible = true;
      revealed.push(child);
    }

    // SAFETY: meshes, lines, points and sprites have one; nothing else does.
    const { material } = object as { material?: Material | Material[] };

    if (!material) return;

    for (const each of Array.isArray(material) ? material : [material]) {
      const key = shaderOf(object, each);
      const keys = swept.get(each) ?? new Set();

      if (keys.has(key)) {
        stale.add(each);
        continue;
      }

      swept.set(each, keys.add(key));
      fresh.add(each);
      count++;

      if (object.frustumCulled) {
        object.frustumCulled = false;
        culled.push(object);
      }
    }
  });

  const hidden = [...stale].filter((each) => !fresh.has(each) && each.visible);

  for (const each of hidden) each.visible = false;

  return {
    fresh: count,
    restore: () => {
      for (const object of revealed) object.visible = false;

      for (const object of culled) object.frustumCulled = true;

      for (const each of hidden) each.visible = true;
    },
  };
}

/**
 * Has three build and compile the shaders in the scene that no sweep has
 * yet, for what's out of the camera's view as well as what's in it, with
 * its own compileAsync(): the node graphs built into WGSL a few
 * milliseconds at a time between frames, and the pipelines compiled in the
 * background. Resolves to how many there were, once they're done.
 *
 * compileAsync() lists the scene before it first waits, so the scene's put
 * back as it was before anything's drawn.
 */
export async function precompile(
  renderer: WebGPURenderer,
  scenePass: Pick<PassNode, "compileAsync">,
  scene: Object3D,
  swept: WeakMap<Material, Set<string>>
) {
  const { fresh, restore } = listUnswept(scene, swept);

  if (fresh === 0) {
    restore();

    return 0;
  }

  sweeping.set(renderer, (sweeping.get(renderer) ?? 0) + 1);

  try {
    // Restore once, immediately after listing. Visibility can change on
    // every frame while the compilation promise is pending.
    let done;

    try {
      done = scenePass.compileAsync(renderer);
    } finally {
      restore();
    }

    await done;
  } finally {
    const left = sweeping.get(renderer)! - 1;

    if (left) sweeping.set(renderer, left);
    else sweeping.delete(renderer);
  }

  return fresh;
}

/**
 * Keeps what's in the scene precompiled (see precompile), once the first
 * view's in: every second, whatever shaders have come into it since.
 * ?off=precompile leaves them to be built as they're first drawn.
 */
export function usePrecompile(scenePass: PassNode) {
  const renderer = useRenderer();
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    if (!isWebGPU(renderer) || switchedOff("precompile")) {
      return;
    }

    const restore = drawNothingInPrecompile(renderer);

    if (!restore) {
      console.warn("precompile: three's changed under it, so it's off");

      return;
    }

    const swept = new WeakMap<Material, Set<string>>();
    let busy = false;

    const timer = setInterval(() => {
      if (busy || document.hidden || !hasFirstViewLoaded()) return;

      busy = true;
      void precompile(renderer, scenePass, scene, swept)
        .catch(console.error)
        .finally(() => {
          busy = false;
        });
    }, LOOK_EVERY);

    return () => {
      clearInterval(timer);
      restore();
    };
  }, [renderer, scene, scenePass]);
}
