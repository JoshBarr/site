import { useEffect, useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Group,
  InstancedMesh,
  type Material,
  Mesh,
  type Object3D,
  type PassNode,
  type Renderer,
  Sphere,
  type WebGPURenderer,
} from "three/webgpu";
import { addLoadingSource, countLoaded, hasFirstViewLoaded } from "./loading";
import { isWebGPU, useRenderer } from "./renderer";
import { BuiltShaders, drawable, type Drawn } from "./shaders";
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
const sweeping = new WeakMap<object, number>();

/** By pass, the compiling still to be done for it. */
const compilingFor = new WeakMap<object, Promise<unknown>>();

/**
 * Disposes a pass that's swept (see precompile), once three's done building
 * for it. compileAsync() can't be stopped part way, and a pipeline made for
 * a depth buffer that's gone has no format for it, so it fails: the frame's
 * passes are replaced as the first view loads, at dusk and as rain starts.
 */
export function disposeSwept(scenePass: Pick<PassNode, "dispose">) {
  const compiling = compilingFor.get(scenePass);
  const dispose = () => scenePass.dispose();

  if (compiling) void compiling.then(dispose, dispose);
  else dispose();
}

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

const preferred = new WeakSet<Object3D>();

/** See standIn. */
const standIns = new WeakSet<Object3D>();

/**
 * Of the objects with this one's shader, has the background sweep build it
 * from this. three sends an object's geometry to the GPU as it builds its
 * shader, so it's for a small one, where others are large or not yet filled.
 */
export function precompileHidden(object: Object3D) {
  preferred.add(object);
}

/**
 * A point of a triangle with `attributes`, three vertices of them, that's
 * never drawn: for a shader whose own objects are made as they come near,
 * which is too late to build it. While this is in the scene three keeps the
 * shader too, where it forgets one when the last object with it's disposed.
 * `instanced` for InstancedMeshes, whose shaders are their own.
 *
 * Its shader's built behind the loading screen, so it's for the few that
 * are dear: the buildings' take a fifth of a second between them on a
 * processor a quarter as fast as an M1's.
 */
export function standIn(
  material: Material,
  attributes: Record<string, BufferAttribute>,
  instanced = false
) {
  const geometry = new BufferGeometry();

  for (const [name, attribute] of Object.entries(attributes))
    geometry.setAttribute(name, attribute);
  geometry.boundingSphere = new Sphere();

  const mesh = instanced
    ? new InstancedMesh(geometry, material, 1)
    : new Mesh(geometry, material);

  mesh.name = "stand-in";
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  precompileHidden(mesh);
  standIns.add(mesh);

  return mesh;
}

/** Three vertices of nothing, `size` floats each, for a stand-in. */
export const blank = (size: number) =>
  new BufferAttribute(new Float32Array(3 * size), size);

/**
 * Has a stand-in drawn the once, by whatever camera or light sees its layer:
 * for a pass the sweep can't build for, like the sea's mirror or a shadow
 * map. Put in as a layer mounts, it's built behind the loading screen.
 */
export function drawOnce(mesh: Mesh) {
  mesh.visible = true;
  mesh.frustumCulled = false;
  mesh.onAfterRender = mesh.onAfterShadow = () => {
    mesh.visible = false;
  };

  return mesh;
}

/**
 * One object for each shader the camera could be shown and no sweep has
 * built, seen now or not: most of what's hidden is for being too far off,
 * and would hold up the frame it came near in. Marks them built. Stand-ins
 * alone if `loading`: the first view waits for whatever's compiling.
 */
function listUnswept(
  scene: Object3D,
  camera: Camera,
  built: BuiltShaders,
  loading: boolean
) {
  const first: Drawn[] = [];
  const rest: Drawn[] = [];

  scene.traverse((object) => {
    if (loading && !standIns.has(object)) return;

    if (object.layers.test(camera.layers) && drawable(object))
      (preferred.has(object) ? first : rest).push(object);
  });

  return [...first, ...rest].filter(
    (object) => built.missing(object).length > 0
  );
}

/**
 * Readies `objects` for three to list, each without its children, whether
 * it's hidden or out of view. Returns what holds them, and a function that
 * puts them back.
 */
function gather(objects: Object3D[]) {
  const were = objects.map((object) => ({
    object,
    visible: object.visible,
    frustumCulled: object.frustumCulled,
    children: object.children,
  }));

  for (const object of objects) {
    object.visible = true;
    object.frustumCulled = false;
    object.children = [];
  }

  // They stay their own parents' children, and where they are.
  const group = new Group();
  group.children = objects;
  group.matrixWorldAutoUpdate = false;

  return {
    group,
    restore: () => {
      for (const { object, ...was } of were) Object.assign(object, was);
    },
  };
}

/** By renderer, what it's to compile in place of the whole scene, if anything. */
const instead = new WeakMap<object, Group | null>();

/**
 * Lets a sweep have three compile part of a scene, lit and fogged as all of
 * it is. Done the once, before the first view's in: each time a method's
 * put over one of the renderer's own, V8 throws out the code it's compiled
 * that uses the renderer, a hundred functions of every frame.
 */
function compileParts(renderer: Pick<WebGPURenderer, "compileAsync">) {
  if (instead.has(renderer)) return;
  instead.set(renderer, null);
  const { compileAsync } = renderer;

  renderer.compileAsync = function (scene, camera, target, onProgress) {
    const part = instead.get(renderer);

    return part
      ? compileAsync.call(this, part, camera, scene, onProgress)
      : compileAsync.call(this, scene, camera, target, onProgress);
  };
}

/**
 * Has three build and compile the shaders in the scene that no sweep has
 * yet, for what's hidden or out of the camera's view as well as what's in
 * it, with its own compileAsync(): the node graphs built into WGSL a few
 * milliseconds at a time between frames, and the pipelines compiled in the
 * background. Resolves to how many there were, once they're done.
 *
 * compileAsync() lists what it's given before it first waits, so it's all
 * put back as it was before anything's drawn.
 */
export async function precompile(
  renderer: Pick<WebGPURenderer, "compileAsync" | "depth" | "sortObjects">,
  scenePass: Pick<PassNode, "camera"> & {
    compileAsync: (renderer: WebGPURenderer) => Promise<void>;
    renderTarget?: { depthBuffer: boolean };
  },
  scene: Object3D,
  built: BuiltShaders,
  loading = false
) {
  const objects = listUnswept(scene, scenePass.camera, built, loading);

  if (objects.length === 0) return 0;

  sweeping.set(renderer, (sweeping.get(renderer) ?? 0) + 1);

  try {
    // Restore once, immediately after listing. Visibility can change on
    // every frame while the compilation promise is pending.
    let done;
    const { depth: canvasDepth, sortObjects } = renderer;
    const { group, restore } = gather(objects);
    compileParts(renderer);

    try {
      // Three's compileAsync takes depth from the renderer when it lists
      // objects, even for an offscreen pass. Match the scene target while
      // listing so shaders writing frag_depth get a depth attachment.
      renderer.depth = scenePass.renderTarget?.depthBuffer ?? canvasDepth;

      // In whatever order: to sort them, three measures the bounds of every
      // one that's not been drawn yet, all at once.
      renderer.sortObjects = false;

      // The pass sets up its target, then hands over the whole scene.
      instead.set(renderer, group);
      // SAFETY: it's three's renderer, or a test's of as much as this needs.
      done = scenePass.compileAsync(renderer as WebGPURenderer);
    } finally {
      instead.set(renderer, null);
      renderer.depth = canvasDepth;
      renderer.sortObjects = sortObjects;
      restore();
    }

    compilingFor.set(scenePass, done);
    await done;
  } finally {
    compilingFor.delete(scenePass);
    const left = sweeping.get(renderer)! - 1;

    if (left) sweeping.set(renderer, left);
    else sweeping.delete(renderer);
  }

  return objects.length;
}

/**
 * Keeps what's in the scene precompiled (see precompile): the stand-ins
 * while the first view loads, and once it's in, every second, whatever
 * shaders have come into it since.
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

    compileParts(renderer);
    const built = new BuiltShaders();
    let busy = false;

    const timer = setInterval(() => {
      if (busy || document.hidden) return;

      busy = true;
      void precompile(renderer, scenePass, scene, built, !hasFirstViewLoaded())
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
