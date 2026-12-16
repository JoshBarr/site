// One shared Three material, two independent renderer contexts on the same page.
import {
  DepthTexture,
  MeshBasicNodeMaterial,
  PerspectiveCamera,
  QuadMesh,
  RenderTarget,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { ivec2, textureLoad, vec3, vec4 } from "three/tsl";
import { sunIntensity } from "../../src/components/scene/environment";
import {
  keepLastDepth,
  lastDepthFor,
} from "../../src/components/scene/lastDepth";
import { applyLighting } from "../../src/components/scene/lighting/apply";
import { previewLighting } from "../../src/components/scene/lighting/PreviewLights";
import {
  rendererNode,
  retainRenderer,
} from "../../src/components/scene/rendererResources";
import {
  skyForRenderer,
  skyRadiance,
  stopDown,
} from "../../src/components/scene/sky/skyModel";
import { isWebGPU } from "../../src/components/scene/renderer";

async function canvas(webgl, preset, depth) {
  const renderer = new WebGPURenderer({ forceWebGL: webgl });
  await renderer.init();

  if (isWebGPU(renderer) === webgl) throw Error("Unexpected backend");
  const release = retainRenderer(renderer);
  const camera = new PerspectiveCamera();

  const source = new RenderTarget(8, 8, {
    depthTexture: new DepthTexture(8, 8),
  });

  const pixel = new RenderTarget(1, 1, { depthBuffer: false });
  const done = lastDepthFor(renderer).want();
  const light = previewLighting(preset);
  applyLighting(renderer, light);
  skyForRenderer(renderer).meterSky(new Vector3(...light.solarDirection), 1);
  renderer.setRenderTarget(source);
  renderer.setClearDepth(depth);
  renderer.clear();
  keepLastDepth(renderer, source, camera);

  return {
    async read(quad) {
      renderer.setRenderTarget(pixel);
      quad.render(renderer);

      const rgba = await renderer.readRenderTargetPixelsAsync(
        pixel,
        0,
        0,
        1,
        1
      );

      return Array.from(rgba.slice(0, 4));
    },
    async close() {
      renderer.setRenderTarget(null);
      done();
      release();
      source.dispose();
      pixel.dispose();
      await Promise.resolve();
      await renderer.dispose();
    },
  };
}

export async function probe(webgl) {
  const material = new MeshBasicNodeMaterial();

  const depth = rendererNode(
    (renderer) => textureLoad(lastDepthFor(renderer).map, ivec2(0)).r
  );

  material.fragmentNode = vec4(
    sunIntensity.div(8),
    stopDown,
    depth,
    skyRadiance(vec3(0, 1, 0)).mul(0.25)
  );
  const quad = new QuadMesh(material);
  const a = await canvas(webgl, "low", 0.25);
  const first = await a.read(quad);
  const b = await canvas(webgl, "overcast", 0.75);
  const second = await b.read(quad);
  const repeat = await a.read(quad);
  await a.close();
  const survivor = await b.read(quad);
  material.dispose();
  await b.close();

  return { first, second, repeat, survivor };
}
