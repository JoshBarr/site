// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
} from "three";
import type { Camera, Material, Object3D } from "three";
import type { WebGPURenderer } from "three/webgpu";
import { BuiltShaders } from "../../src/components/scene/shaders";

// The scene's pipelines compile in the background, a few at a time, and
// count as loading while they do. What's loading is kept in a module, so
// each test imports it afresh.

async function load() {
  vi.resetModules();

  return {
    ...(await import("../../src/components/scene/loading")),
    ...(await import("../../src/components/scene/pipelines")),
  };
}

/** The pipelines made each way, by label. */
interface Made {
  sync: string[];
  async: string[];
}

/** A pipeline compile the test finishes when it likes. */
interface Compile {
  descriptor: { label: string; multisample?: { count: number } };
  finish: () => void;
}

/**
 * A renderer whose backend makes pipelines the way three's WebGPUBackend
 * does: synchronously unless it's given an array for the promises, then
 * with the device's createRenderPipelineAsync. Like three's, its one
 * descriptor is reset when the call returns.
 */
function fakeRenderer() {
  const compiles: Compile[] = [];
  const made: Made = { sync: [], async: [] };
  const descriptor = { label: "", multisample: { count: 1 } };

  const compile = (d: Compile["descriptor"]) =>
    new Promise<object>((resolve) => {
      compiles.push({ descriptor: d, finish: () => resolve({}) });
    });

  const device = {
    createRenderPipelineAsync: compile,
    createComputePipelineAsync: compile,
  };

  const backend = {
    isWebGPUBackend: true,
    device,
    createRenderPipeline(
      renderObject: {
        label: string;
        material?: Material;
        context: { fullscreenPass: boolean };
      },
      promises: Promise<void>[] | null
    ) {
      descriptor.label = renderObject.label;
      descriptor.multisample.count = 4;

      if (promises === null) {
        made.sync.push(renderObject.label);
      } else {
        made.async.push(renderObject.label);
        promises.push(this.device.createRenderPipelineAsync(descriptor));
      }

      descriptor.label = "";
      descriptor.multisample.count = 1;
    },
  };

  const renderer = { backend };

  const draw = (label: string, fullscreenPass = false, material?: Material) =>
    backend.createRenderPipeline(
      { label, material, context: { fullscreenPass } },
      null
    );

  return { renderer, backend, device, compiles, made, draw };
}

/** Lets the compiles' promise chains run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("compiling in the background", () => {
  it("makes what's drawn asynchronously, from a copy of its descriptor", async () => {
    const l = await load();
    const fake = fakeRenderer();

    l.compileInBackground(fake.renderer);
    fake.draw("terrain");

    expect(fake.made).toEqual({ sync: [], async: ["terrain"] });
    // Not the one three's since reset.
    expect(fake.compiles[0].descriptor).toEqual({
      label: "terrain",
      multisample: { count: 4 },
    });
  });

  it("compiles a few at a time, and counts them all as loading", async () => {
    vi.stubGlobal("navigator", { hardwareConcurrency: 8 });
    const l = await load();
    const fake = fakeRenderer();

    l.compileInBackground(fake.renderer);

    for (let i = 0; i < 6; i++) fake.draw(`layer ${i}`);

    expect(fake.compiles).toHaveLength(4);
    expect(l.loadingCount()).toBe(4);
    expect(l.loadedShare()).toBe(0);

    // One done, the next starts.
    fake.compiles[0].finish();
    await settle();

    expect(fake.compiles).toHaveLength(5);
    expect(fake.compiles[4].descriptor.label).toBe("layer 4");
    expect(l.loadedShare()).toBeCloseTo(1 / 6);

    for (const c of fake.compiles.slice(1)) c.finish();
    await settle();
    fake.compiles[5].finish();
    await settle();

    expect(l.loadingCount()).toBe(0);
    expect(l.loadedShare()).toBe(1);
  });

  it("lets a full-screen draw wait where something's drawn over it", async () => {
    const l = await load();
    const fake = fakeRenderer();
    const material = new MeshBasicMaterial();
    const built = vi.fn();

    // Nothing compiles in the background yet, so there's nothing to wait for.
    expect(l.letWait(fake.renderer, material, built)).toBe(false);

    l.compileInBackground(fake.renderer);
    l.finishFirstView();
    expect(l.letWait(fake.renderer, material, built)).toBe(true);
    fake.draw("plain", true, material);
    expect(fake.made).toEqual({ sync: [], async: ["plain"] });
    await settle();
    expect(built).not.toHaveBeenCalled();
    fake.compiles[0].finish();
    await settle();
    expect(built).toHaveBeenCalledOnce();

    // Only the once: made again, it's the picture itself, and can't be late.
    fake.draw("plain", true, material);
    expect(fake.made.sync).toEqual(["plain"]);
  });

  it("takes fewer at once on fewer cores", async () => {
    vi.stubGlobal("navigator", { hardwareConcurrency: 2 });
    const l = await load();
    const fake = fakeRenderer();

    l.compileInBackground(fake.renderer);

    for (let i = 0; i < 3; i++) fake.draw(`layer ${i}`);

    expect(fake.compiles).toHaveLength(1);
  });

  it("makes full-screen passes as they are once the first view's in", async () => {
    const l = await load();
    const fake = fakeRenderer();

    l.compileInBackground(fake.renderer);
    fake.draw("clouds", true);
    l.finishFirstView();
    fake.draw("composite at dusk", true);
    fake.draw("night lights");

    expect(fake.made).toEqual({
      sync: ["composite at dusk"],
      async: ["clouds", "night lights"],
    });
  });

  it("leaves compileAsync's own pipelines to it", async () => {
    const l = await load();
    const fake = fakeRenderer();
    const promises: Promise<void>[] = [];

    l.compileInBackground(fake.renderer);
    fake.backend.createRenderPipeline(
      { label: "precompiled", context: { fullscreenPass: false } },
      promises
    );

    expect(promises).toHaveLength(1);
  });

  it("puts three's own way back", async () => {
    const l = await load();
    const fake = fakeRenderer();
    const { createRenderPipeline } = fake.backend;
    const { createRenderPipelineAsync } = fake.device;

    const restore = l.compileInBackground(fake.renderer);
    restore();

    expect(fake.backend.createRenderPipeline).toBe(createRenderPipeline);
    expect(fake.device.createRenderPipelineAsync).toBe(
      createRenderPipelineAsync
    );
    fake.draw("terrain");
    expect(fake.made.sync).toEqual(["terrain"]);
  });

  it("leaves the WebGL fallback alone", async () => {
    const l = await load();
    const fake = fakeRenderer();
    fake.backend.isWebGPUBackend = false;
    const { createRenderPipeline } = fake.backend;

    l.compileInBackground(fake.renderer);

    expect(fake.backend.createRenderPipeline).toBe(createRenderPipeline);
  });
});

describe("precompiling what's not been drawn", () => {
  const points = (count: number) =>
    new BufferAttribute(new Float32Array(3 * count), 3);

  /** A mesh as the scene's are: culled when it's out of view. */
  function mesh() {
    return new Mesh(new BufferGeometry(), new MeshBasicMaterial());
  }

  /**
   * A pass that hands its scene to the renderer, and a renderer whose
   * compileAsync() lists what it's given as three's does, before it first
   * waits: what's visible, and whether it'd be culled. It's done when the
   * test says.
   */
  function fakePass(scene: Scene) {
    const listed: { mesh: Mesh; culled: boolean }[][] = [];
    const targets: (Scene | undefined)[] = [];
    const camera = new PerspectiveCamera();
    let finish = () => {};

    const fake = {
      depth: false,
      compileAsync(given: Object3D, _: Camera, target?: Scene) {
        const list: { mesh: Mesh; culled: boolean }[] = [];
        targets.push(target);

        given.traverseVisible((object) => {
          if (!(object instanceof Mesh)) return;

          // SAFETY: every mesh here has the one material.
          if (!(object.material as MeshBasicMaterial).visible) return;

          list.push({ mesh: object, culled: object.frustumCulled });
        });

        listed.push(list);

        return new Promise<void>((resolve) => {
          finish = resolve;
        });
      },
    };

    // SAFETY: as much of three's as a sweep uses.
    const renderer = fake as WebGPURenderer;

    const pass = {
      camera,
      compileAsync: async (three: WebGPURenderer) => {
        await three.compileAsync(scene, camera);
      },
    };

    return {
      renderer,
      pass,
      listed,
      targets,
      finish: () => finish(),
    };
  }

  /** What a sweep of the scene finds to build. */
  async function sweep(scene: Scene, swept = new BuiltShaders()) {
    const { precompile } = await load();
    const { renderer, pass, listed, finish } = fakePass(scene);
    const done = precompile(renderer, pass, scene, swept);
    finish();
    await done;

    return (listed[0] ?? []).map((each) => each.mesh);
  }

  it("matches scene depth while listing and restores canvas depth before waiting", async () => {
    const { precompile } = await load();
    const scene = new Scene();
    scene.add(mesh());
    const { renderer: canvas, pass, finish } = fakePass(scene);

    const target = {
      camera: pass.camera,
      renderTarget: { depthBuffer: true },
      compileAsync(three: WebGPURenderer) {
        expect(canvas.depth).toBe(true);

        return pass.compileAsync(three);
      },
    };

    const done = precompile(canvas, target, scene, new BuiltShaders());
    expect(canvas.depth).toBe(false);
    finish();
    await done;
    expect(canvas.depth).toBe(false);
  });

  it("keeps a pass's targets for as long as three's building for them", async () => {
    const { disposeSwept, precompile } = await load();
    const scene = new Scene();
    scene.add(mesh());
    const { renderer, pass, finish } = fakePass(scene);
    const dispose = vi.fn();
    const swept = { ...pass, dispose };
    const done = precompile(renderer, swept, scene, new BuiltShaders());

    disposeSwept(swept);
    await Promise.resolve();
    expect(dispose).not.toHaveBeenCalled();

    finish();
    await done;
    expect(dispose).toHaveBeenCalledOnce();

    disposeSwept(swept);
    expect(dispose).toHaveBeenCalledTimes(2);
  });

  it("doesn't have three sort what it lists, which measures it all", async () => {
    const { precompile } = await load();
    const scene = new Scene();
    scene.add(mesh());
    const { renderer, pass, finish } = fakePass(scene);
    renderer.sortObjects = true;
    let sorted: boolean | undefined;

    const watched = {
      ...pass,
      compileAsync(three: WebGPURenderer) {
        sorted = three.sortObjects;

        return pass.compileAsync(three);
      },
    };

    const done = precompile(renderer, watched, scene, new BuiltShaders());

    expect(sorted).toBe(false);
    expect(renderer.sortObjects).toBe(true);
    finish();
    await done;
  });

  it("builds the stand-ins alone while it loads, and the rest after", async () => {
    const { blank, precompile, standIn } = await load();
    const scene = new Scene();
    const other = mesh();
    const dear = standIn(new MeshBasicMaterial(), { position: blank(3) });
    scene.add(other, dear);
    const { renderer, pass, listed, finish } = fakePass(scene);
    const swept = new BuiltShaders();

    const early = precompile(renderer, pass, scene, swept, true);
    finish();
    await early;
    const late = precompile(renderer, pass, scene, swept);
    finish();
    await late;

    expect(listed.map((list) => list.map((each) => each.mesh))).toEqual([
      [dear],
      [other],
    ]);
  });

  it("hands three what's in the scene, in view or not, and puts it back", async () => {
    const { precompile, precompiling } = await load();
    const scene = new Scene();
    const [a, b] = [mesh(), mesh()];
    scene.add(a, b);
    const { renderer, pass, listed, targets, finish } = fakePass(scene);

    const done = precompile(renderer, pass, scene, new BuiltShaders());

    // Lit and fogged as they are in the scene.
    expect(targets).toEqual([scene]);
    expect(listed).toEqual([
      [
        { mesh: a, culled: false },
        { mesh: b, culled: false },
      ],
    ]);
    expect([a.frustumCulled, b.frustumCulled]).toEqual([true, true]);
    expect(precompiling(renderer)).toBe(true);

    finish();

    expect(await done).toBe(2);
    expect(precompiling(renderer)).toBe(false);
  });

  it("leaves three compiling what it's asked to when there's no sweep", async () => {
    const { precompile } = await load();
    const [scene, other] = [new Scene(), new Scene()];
    const [ours, theirs] = [mesh(), mesh()];
    scene.add(ours);
    other.add(theirs);
    const { renderer, pass, listed, targets, finish } = fakePass(scene);
    const done = precompile(renderer, pass, scene, new BuiltShaders());
    finish();
    await done;
    const { compileAsync } = renderer;
    const own = renderer.compileAsync(other, pass.camera);
    finish();
    await own;

    expect(listed[1]).toEqual([{ mesh: theirs, culled: true }]);
    expect(targets[1]).toBeUndefined();

    // V8 throws out the renderer's code if its methods are changed.
    scene.add(mesh());
    const again = precompile(renderer, pass, scene, new BuiltShaders());
    finish();
    await again;
    expect(renderer.compileAsync).toBe(compileAsync);
  });

  it("builds from a small hidden mesh for all with its shader and preserves later camera changes", async () => {
    const { precompile, precompileHidden } = await load();
    const scene = new Scene();
    const [warm, cold] = [mesh(), mesh()];
    warm.material = cold.material;
    warm.visible = false;
    warm.geometry.setAttribute("position", points(3));
    cold.geometry.setAttribute("position", points(3000));
    scene.add(cold, warm);
    precompileHidden(warm);
    const { renderer, pass, listed, finish } = fakePass(scene);
    const swept = new BuiltShaders();
    const done = precompile(renderer, pass, scene, swept);

    expect(listed[0]).toEqual([{ mesh: warm, culled: false }]);
    expect(warm.visible).toBe(false);
    expect(warm.frustumCulled).toBe(true);
    warm.visible = true;
    finish();
    expect(await done).toBe(1);
    expect(warm.visible).toBe(true);
    expect(await precompile(renderer, pass, scene, swept)).toBe(0);
  });

  it("hands over only what's come since the last time", async () => {
    const { precompile } = await load();
    const scene = new Scene();
    const swept = new BuiltShaders();
    const old = mesh();
    scene.add(old);
    const { renderer, pass, listed, finish } = fakePass(scene);

    const first = precompile(renderer, pass, scene, swept);
    finish();
    await first;

    expect(await precompile(renderer, pass, scene, swept)).toBe(0);
    expect(listed).toHaveLength(1);

    const added = mesh();
    scene.add(added);
    const second = precompile(renderer, pass, scene, swept);
    finish();

    expect(await second).toBe(1);
    expect(listed[1]).toEqual([{ mesh: added, culled: false }]);
    // SAFETY: the one material it was made with.
    expect((old.material as MeshBasicMaterial).visible).toBe(true);
  });

  it("builds a material again once it's changed", async () => {
    const { precompile } = await load();
    const scene = new Scene();
    const swept = new BuiltShaders();
    const only = mesh();
    scene.add(only);
    const { renderer, pass, finish } = fakePass(scene);

    const first = precompile(renderer, pass, scene, swept);
    finish();
    await first;

    // SAFETY: the one material it was made with.
    (only.material as MeshBasicMaterial).needsUpdate = true;
    const second = precompile(renderer, pass, scene, swept);
    finish();

    expect(await second).toBe(1);
  });

  it("builds for what's hidden, however far down, but not what's still to be filled", async () => {
    const scene = new Scene();
    const [far, empty] = [mesh(), mesh()];
    const group = new Group();
    far.geometry.setAttribute("position", points(3));
    empty.visible = false;
    group.visible = false;
    scene.add(group.add(far), empty);

    expect(await sweep(scene)).toEqual([far]);
    expect(group.children).toEqual([far]);
    expect([far.visible, group.visible]).toEqual([true, false]);
  });

  // The 100 ms frame: the pool's mesh for the sea's mirror had the shader
  // marked as built, and the first near building built the view's.
  it("isn't told a shader's built by a mesh the camera can't see", async () => {
    const scene = new Scene();
    const [mirrored, seen] = [mesh(), mesh()];
    mirrored.material = seen.material;
    mirrored.layers.set(3);
    scene.add(mirrored, seen);

    expect(await sweep(scene)).toEqual([seen]);
  });

  it("tells shaders apart by what three does", async () => {
    const scene = new Scene();
    const material = new MeshBasicMaterial();
    const swept = new BuiltShaders();

    const add = (change: (made: Mesh) => void) => {
      const made = new Mesh(new BufferGeometry(), material);
      made.geometry.setAttribute("position", points(3));
      change(made);
      scene.add(made);

      return made;
    };

    const plain = add(() => {});
    expect(await sweep(scene, swept)).toEqual([plain]);

    const shadowed = add((made) => (made.receiveShadow = true));
    const uv = () => new BufferAttribute(new Float32Array(6), 2);
    const packed = new BufferAttribute(new Uint16Array(6), 2, true);
    const floats = add((made) => made.geometry.setAttribute("uv", uv()));
    const shorts = add((made) => made.geometry.setAttribute("uv", packed));
    add((made) => made.geometry.setAttribute("uv", uv()));
    expect(await sweep(scene, swept)).toEqual([shadowed, floats, shorts]);
  });

  it("builds for each instanced mesh with more attributes than three can share", async () => {
    const scene = new Scene();
    const material = new MeshBasicMaterial();

    const add = (attributes: number) => {
      const made = new InstancedMesh(new BufferGeometry(), material, 1);

      for (let i = 0; i < attributes; i++)
        made.geometry.setAttribute("a" + i, points(3));
      scene.add(made);

      return made;
    };

    const shared = add(7);
    add(7);
    const own = [add(8), add(8)];

    expect(await sweep(scene)).toEqual([shared, ...own]);
  });

  it("has a stand-in built hidden, for the meshes it matches", async () => {
    const { blank, standIn } = await load();
    const scene = new Scene();
    const material = new MeshBasicMaterial();
    const blanks = () => ({ position: blank(3) });
    const plain = standIn(material, blanks());
    const many = standIn(material, blanks(), true);
    scene.add(plain, many);

    expect([plain.visible, many.visible]).toEqual([false, false]);
    const swept = new BuiltShaders();
    expect(await sweep(scene, swept)).toEqual([plain, many]);

    const arrived = new InstancedMesh(new BufferGeometry(), material, 1);
    arrived.geometry.setAttribute("position", points(3000));
    arrived.receiveShadow = true;
    scene.add(arrived);
    expect(await sweep(scene, swept)).toEqual([]);
  });

  it("draws a stand-in the once for a pass the sweep doesn't build for", async () => {
    const { blank, drawOnce, standIn } = await load();
    const material = new MeshBasicMaterial();
    const mesh = drawOnce(standIn(material, { position: blank(3) }));

    expect([mesh.visible, mesh.frustumCulled]).toEqual([true, false]);
    // SAFETY: three's arguments, which it doesn't look at.
    (mesh.onAfterRender as () => void)();
    expect(mesh.visible).toBe(false);
  });

  /** As much of three's renderer as the guard touches. */
  interface Three {
    _precompilationState: object | null;
    render: () => void;
    copyFramebufferToTexture: () => void;
  }

  it("draws nothing while three's in the middle of a precompile", async () => {
    const { drawNothingInPrecompile } = await load();
    const drawn: string[] = [];

    const three: Three = {
      _precompilationState: null,
      render: () => drawn.push("render"),
      copyFramebufferToTexture: () => drawn.push("copy"),
    };

    const restore = drawNothingInPrecompile(three);

    three._precompilationState = {};
    three.render();
    three.copyFramebufferToTexture();

    expect(drawn).toEqual([]);

    three._precompilationState = null;
    three.render();
    three.copyFramebufferToTexture();

    expect(drawn).toEqual(["render", "copy"]);

    restore?.();
    three._precompilationState = {};
    three.render();

    expect(drawn).toEqual(["render", "copy", "render"]);
  });

  it("won't precompile with a three that can't tell it when it is", async () => {
    const { drawNothingInPrecompile } = await load();

    expect(
      drawNothingInPrecompile({
        render: () => {},
        copyFramebufferToTexture: () => {},
      })
    ).toBeNull();
  });
});
