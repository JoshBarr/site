import {
  MeshBasicNodeMaterial,
  QuadMesh,
  RenderTarget,
  WebGPURenderer,
} from "three/webgpu";
import { abs, max, uniform, uv, vec3, vec4 } from "three/tsl";
import { nightGlow, setNightGlow } from "../../src/components/scene/glow";
import { ownedTargets } from "../../src/components/scene/owned";
import { isWebGPU } from "../../src/components/scene/renderer";
import { retainRenderer } from "../../src/components/scene/rendererResources";

// Measure linear light before tonemapping. Offset the small source relative
// to the filter grid, as a window crossing the screen does in flight.
export async function probe(webgl) {
  const renderer = new WebGPURenderer({ forceWebGL: webgl });
  await renderer.init();

  if (isWebGPU(renderer) === webgl) throw Error("Unexpected backend");

  const release = retainRenderer(renderer);
  const size = 256;
  const output = new RenderTarget(size, size, { depthBuffer: false });
  const offset = uniform(0);
  const ambient = uniform(0);
  const lamp = uniform(0);
  const distance = abs(uv().sub(0.5).mul(size).sub(offset));
  const inside = max(distance.x, distance.y).lessThan(2);
  const image = vec4(vec3(ambient.add(inside.select(lamp, 0))), 1);

  async function render(off) {
    history.replaceState(null, "", "?off=" + off);
    const { keep, dispose } = ownedTargets();
    const material = new MeshBasicNodeMaterial();
    const glow = nightGlow(renderer, image, true, keep);
    material.fragmentNode = vec4(glow.rgb.mul(4), 1);
    const quad = new QuadMesh(material);

    async function draw(light, background, strength, x = 0) {
      await new Promise(requestAnimationFrame);
      offset.value = x;
      lamp.value = light;
      ambient.value = background;
      setNightGlow(renderer, strength);
      quad.render(renderer);

      const pixels = await renderer.readRenderTargetPixelsAsync(
        output,
        0,
        0,
        size,
        size
      );

      let energy = 0;
      let peak = 0;
      let moment = 0;

      for (let i = 0; i < size * size; i++) {
        const value = pixels[4 * i];
        const dx = (i % size) + 0.5 - size / 2 - x;
        energy += value;
        moment += value * dx * dx;
        peak = Math.max(peak, value);
      }

      return { energy, peak, width: energy ? Math.sqrt(moment / energy) : 0 };
    }

    try {
      return {
        below: await draw(0, 0.9, 1),
        dawn: await draw(5, 0, 0),
        flat: await draw(0, 1.2, 1),
        centre: await draw(6, 0, 1),
        shifted: await draw(6, 0, 2 / 3, 2),
      };
    } finally {
      material.dispose();
      dispose();
    }
  }

  try {
    renderer.setSize(size, size);
    renderer.setRenderTarget(output);

    return {
      reference: await render("glowpyramid"),
      candidate: await render(""),
    };
  } finally {
    renderer.setRenderTarget(null);
    output.dispose();
    release();
    await renderer.dispose();
  }
}
