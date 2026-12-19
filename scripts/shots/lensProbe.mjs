// Browser-only test of the production lens. A vertical section across a
// silhouette is constant in Y, so one row captures the entire edge profile.
import {
  DataTexture,
  FloatType,
  LinearFilter,
  MeshBasicNodeMaterial,
  PerspectiveCamera,
  QuadMesh,
  RedFormat,
  RenderTarget,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { texture } from "three/tsl";
import {
  depthOfField,
  focusOn,
  setFNumber,
  updateLens,
} from "../../src/components/scene/lens";
import { ownedTargets } from "../../src/components/scene/owned";
import { isWebGPU } from "../../src/components/scene/renderer";
import { retainRenderer } from "../../src/components/scene/rendererResources";

const width = 256;
const height = 1000; // maximum radius 8 pixels
const focus = 100;
const near = 40;
const far = 800;

function pattern(camera) {
  const values = new Uint8Array(width * 4);
  const depths = new Float32Array(width);

  function strip(start, end, distance, grey) {
    for (let x = start; x < end; x++) {
      values.set([grey, grey, grey, 255], 4 * x);
      depths[x] =
        ((1 - camera.near / distance) * camera.far) /
        (camera.far - camera.near);
    }
  }

  // A soft near edge over a focused background, a two-pixel post in
  // focus, then a lamp on the far plane next to a dark foreground.
  strip(0, 32, near, 0);
  strip(32, 64, focus, 255);
  strip(64, 96, far, 255);
  strip(73, 75, focus, 0);
  strip(96, 128, near, 0);
  strip(128, 160, far, 0);
  strip(132, 136, far, 255);
  strip(160, 202, focus, 255);
  strip(174, 176, near, 0);
  strip(202, 226, near, 100);
  strip(226, 256, far, 100);

  const image = new DataTexture(values, width, 1);
  image.magFilter = image.minFilter = LinearFilter;
  image.needsUpdate = true;
  const depth = new DataTexture(depths, width, 1, RedFormat, FloatType);
  depth.needsUpdate = true;

  return { image, depth };
}

export async function probe(webgl) {
  const renderer = new WebGPURenderer({ forceWebGL: webgl });
  await renderer.init();

  if (isWebGPU(renderer) === webgl) throw Error("Unexpected backend");

  const release = retainRenderer(renderer);
  const camera = new PerspectiveCamera(50, width / height, 1, 1000);
  const target = new Vector3(0, 0, -focus);
  const { image, depth } = pattern(camera);
  const output = new RenderTarget(width, height, { depthBuffer: false });
  focusOn(target);

  async function render(off, sizes) {
    history.replaceState(null, "", "?off=" + off);
    const { keep, dispose } = ownedTargets();
    const material = new MeshBasicNodeMaterial();
    material.fragmentNode = depthOfField(
      renderer,
      texture(image),
      texture(depth),
      keep
    ).image;
    const quad = new QuadMesh(material);

    const draw = async (aperture) => {
      // Three updates RTT nodes once per animation frame. GPU readback can
      // finish before that frame ends, especially for a single scanline.
      await new Promise(requestAnimationFrame);
      setFNumber(aperture);
      updateLens(renderer, camera, target, 20);
      quad.render(renderer);

      const pixels = await renderer.readRenderTargetPixelsAsync(
        output,
        0,
        Math.floor(output.height / 2),
        width,
        1
      );

      return Array.from({ length: width }, (_, i) => pixels[4 * i]);
    };

    try {
      const results = [];

      for (const size of sizes) {
        renderer.setRenderTarget(null);
        renderer.setSize(width, size);
        output.setSize(width, size);
        renderer.setRenderTarget(output);
        const open = await draw(1);
        const normal = await draw(4);
        const stopped = await draw(22);
        results.push({ open, normal, stopped, height: size });
      }

      return results;
    } finally {
      dispose();
      material.dispose();
    }
  }

  try {
    return {
      previous: (await render("signeddof", [height]))[0],
      signed: await render("", [height, 1500, 750, 999]),
      off: (await render("dof", [height]))[0],
      full: (await render("doftaps", [height]))[0],
    };
  } finally {
    renderer.setRenderTarget(null);
    output.dispose();
    image.dispose();
    depth.dispose();
    release();
    await renderer.dispose();
  }
}
