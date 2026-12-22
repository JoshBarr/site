// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { BufferGeometry, Mesh, MeshBasicMaterial, Scene } from "three";
import type { Material } from "three";
import type { WebGPURenderer } from "three/webgpu";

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
  /** A mesh as the scene's are: culled when it's out of view. */
  function mesh() {
    return new Mesh(new BufferGeometry(), new MeshBasicMaterial());
  }

  /**
   * A pass whose compileAsync() lists the scene as three's does, before it
   * first waits: what's visible, and whether it'd be culled. It's done when
   * the test says.
   */
  function fakePass(scene: Scene) {
    const listed: { mesh: Mesh; culled: boolean }[][] = [];
    let finish = () => {};

    const pass = {
      compileAsync() {
        const list: { mesh: Mesh; culled: boolean }[] = [];

        scene.traverseVisible((object) => {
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

    return {
      pass,
      listed,
      finish: () => finish(),
    };
  }

  // SAFETY: the fake pass doesn't look at it.
  const renderer = {} as WebGPURenderer;

  it("hands three what's in the scene, in view or not, and puts it back", async () => {
    const { precompile, precompiling } = await load();
    const scene = new Scene();
    const [a, b] = [mesh(), mesh()];
    scene.add(a, b);
    const { pass, listed, finish } = fakePass(scene);

    const done = precompile(renderer, pass, scene, new WeakMap());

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

  it("lists a requested hidden mesh once and preserves later camera changes", async () => {
    const { precompile, precompileHidden } = await load();
    const scene = new Scene();
    const [warm, cold] = [mesh(), mesh()];
    warm.visible = cold.visible = false;
    scene.add(warm, cold);
    precompileHidden(warm);
    const { pass, listed, finish } = fakePass(scene);
    const swept = new WeakMap<Material, Set<string>>();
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
    const swept = new WeakMap<Material, Set<string>>();
    const old = mesh();
    scene.add(old);
    const { pass, listed, finish } = fakePass(scene);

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
    const swept = new WeakMap<Material, Set<string>>();
    const only = mesh();
    scene.add(only);
    const { pass, finish } = fakePass(scene);

    const first = precompile(renderer, pass, scene, swept);
    finish();
    await first;

    // SAFETY: the one material it was made with.
    (only.material as MeshBasicMaterial).needsUpdate = true;
    const second = precompile(renderer, pass, scene, swept);
    finish();

    expect(await second).toBe(1);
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
