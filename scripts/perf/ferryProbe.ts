// Isolate cabin emission at the mesh/card handover. Keep all four ferries
// in one batch, as in Wellington. No sky, navigation lights or bloom.
import {
  Matrix4,
  Mesh,
  PerspectiveCamera,
  RenderTarget,
  Scene,
  WebGPURenderer,
} from "three/webgpu";
import { uniform } from "three/tsl";
import { resources } from "../assets/lodCosts.mjs";
import { isWebGPU } from "../../src/components/scene/renderer";
import { fleet } from "../../src/city/wellington/harbourShips";
import { createShipModel } from "../../src/components/scene/vessels/models";
import { createShipCards } from "../../src/components/scene/vessels/shipCards";
import { shipMaterial } from "../../src/components/scene/vessels/shipMaterial";

const ferries = fleet.filter((s) => s.kind === "passenger" && s.length > 100);
const cell = 128;
const width = cell * ferries.length;
const focal = 5000;
const dpr = 2;
const pixels = 50 * dpr;

function measure(low: Uint8Array, far: Uint8Array, column: number) {
  let reference = 0,
    glow = 0,
    difference = 0,
    peak = 0;

  for (let y = 0; y < cell; y++) {
    for (let x = column * cell; x < (column + 1) * cell; x++) {
      const i = (y * width + x) * 4;

      for (let c = 0; c < 3; c++) {
        const a = low[i + c],
          b = far[i + c];

        reference += a;
        glow += b;
        difference += Math.abs(a - b);
        peak += Math.max(a, b);
      }
    }
  }

  // Equivalent white CSS pixels.
  const unit = 255 * 3 * dpr * dpr;

  return {
    name: ferries[column].name,
    reference: reference / unit,
    glow: glow / unit,
    difference: difference / unit,
    peak: peak / unit,
  };
}

export async function turn(webgl: boolean, elevation: number) {
  const renderer = new WebGPURenderer({ forceWebGL: webgl, alpha: true });
  await renderer.init();

  if (isWebGPU(renderer) === webgl) throw Error("Unexpected renderer backend");
  renderer.info.autoReset = false;
  const target = new RenderTarget(width, cell, { samples: 4 });
  renderer.setRenderTarget(target);
  renderer.setClearColor(0, 0);

  const camera = new PerspectiveCamera(
    (360 / Math.PI) * Math.atan(cell / (2 * focal)),
    width / cell,
    1,
    12000
  );

  const tilt = (elevation * Math.PI) / 180;
  camera.position.set(0, focal * Math.sin(tilt), focal * Math.cos(tilt));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const scene = new Scene();
  const paint = shipMaterial(uniform(1), undefined, false);

  const ships = ferries.map((item, i) => {
    const spec = { ...item, mmsi: i + 1, antenna: null };
    const mesh = new Mesh(createShipModel(spec, true).geometry, paint);
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);

    return { spec, mesh, pose: new Matrix4(), x: (i + 0.5) * cell - width / 2 };
  });

  const render = () => renderer.render(scene, camera);

  async function capture() {
    render();

    const data = await renderer.readRenderTargetPixelsAsync(
      target,
      0,
      0,
      width,
      cell
    );

    if (!(data instanceof Uint8Array)) throw Error("Expected RGBA8");

    return data;
  }

  async function run(size: 64 | 128) {
    const cards = createShipCards(ships.length, undefined, () => size);
    scene.add(cards.group);
    const frames: { angle: number; row: ReturnType<typeof measure>[] }[] = [];
    let cost;

    try {
      // One complete turn through the wrap, sampled every two degrees.
      for (let angle = 0; angle <= 360; angle += 2) {
        for (const { mesh, pose, spec, x } of ships) {
          pose.makeRotationY((angle * Math.PI) / 180);
          mesh.scale.setScalar(pixels / spec.length);
          pose.scale(mesh.scale).setPosition(x, -8, 0);
          mesh.matrix.copy(pose);
          mesh.matrixWorldNeedsUpdate = true;
          mesh.visible = true;
        }

        cards.group.visible = false;
        const low = await capture();

        for (const { mesh } of ships) mesh.visible = false;
        cards.group.visible = true;

        // Wait for the requested neighbours so network timing cannot change
        // the blend. Missing images or a fallback must fail the comparison.
        const until = performance.now() + 10000;

        for (;;) {
          let ready = true;
          cards.begin(1);

          for (const { spec, pose } of ships) {
            const drawn = cards.add(spec, pose, camera.position, pixels);
            const loaded = cards.residency(spec.mmsi);

            if (loaded.state === "error" || performance.now() > until)
              throw Error("Unable to load " + spec.name);

            if (!drawn || loaded.state !== "ready" || loaded.frame !== size)
              ready = false;
          }

          cards.end();

          if (ready) break;
          await new Promise(requestAnimationFrame);
        }

        cost ??= resources(renderer, render);
        const far = await capture();

        const row = ships.map((_, column) => measure(low, far, column));

        frames.push({ angle, row });
      }

      return { size, cost, frames };
    } finally {
      scene.remove(cards.group);
      cards.dispose();
    }
  }

  try {
    return [await run(128), await run(64)];
  } finally {
    for (const { mesh } of ships) mesh.geometry.dispose();
    paint.dispose();
    target.dispose();
    renderer.dispose();
  }
}
