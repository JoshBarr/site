// @vitest-environment happy-dom
import {
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  NearestFilter,
  RTTNode,
  WebGPURenderer,
} from "three/webgpu";
import { texture, vec4 } from "three/tsl";
import { afterEach, expect, it, vi } from "vitest";
import { depthOfField, lensSize } from "../../src/components/scene/lens";
import { ownedTargets, type Keep } from "../../src/components/scene/owned";
import { retainRenderer } from "../../src/components/scene/rendererResources";

afterEach(() => vi.unstubAllGlobals());

it.each(["", "doftaps", "signeddof", "dof"])(
  "keeps the lens within three half-size targets and releases every one (?off=%s)",
  (off) => {
    vi.stubGlobal("location", new URL("https://example.test/?off=" + off));

    const renderer = new WebGPURenderer({
      canvas: document.createElement("canvas"),
    });

    const release = retainRenderer(renderer);
    const owner = ownedTargets();
    const passes: RTTNode[] = [];

    const keep: Keep = (object) => {
      if (object instanceof RTTNode) passes.push(object);

      return owner.keep(object);
    };

    const image = vec4(1);
    const depth = new DepthTexture(1281, 801);
    const frees = vi.fn();

    try {
      const { through, bokeh } = depthOfField(
        renderer,
        image,
        texture(depth),
        keep
      );

      if (off === "dof") {
        expect(through(image)).toBe(image);
        expect(bokeh).toBeNull();
        expect(passes).toHaveLength(0);
      } else {
        expect(bokeh).toBe(passes[2]);
        expect(passes.map((pass) => pass.name)).toEqual([
          "Lens input",
          "Lens blur",
          "Lens bokeh",
        ]);

        for (const [i, pass] of passes.entries()) {
          pass.setSize(1281, 801);
          const target = pass.renderTarget;

          if (!target) throw Error("Missing lens target");
          expect([target.width, target.height]).toEqual([640, 400]);
          expect(target.depthBuffer).toBe(false);
          expect(target.textures).toHaveLength(1);
          expect(target.texture.type).toBe(HalfFloatType);

          const filter =
            i === 2 || off === "signeddof" ? LinearFilter : NearestFilter;

          expect(target.texture.minFilter).toBe(filter);
          expect(target.texture.magFilter).toBe(filter);
          target.addEventListener("dispose", frees);
        }
      }
    } finally {
      owner.dispose();
      release();
      depth.dispose();
    }

    expect(frees).toHaveBeenCalledTimes(passes.length);
  }
);

it("keeps its passes as fine as at 1.5 pixels to a CSS one, and no finer", () => {
  const at = (ratio: number) => lensSize({ getPixelRatio: () => ratio });

  expect(at(1)).toBe(0.5);
  expect(at(1.5)).toBe(0.5);
  expect(at(2) * 2).toBe(at(1.5) * 1.5);
});
