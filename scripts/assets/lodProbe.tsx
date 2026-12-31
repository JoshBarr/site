// Bundled into an isolated page by evaluate.mjs. Use the same React draws
// and per-frame bindings as /models, with a fixed virtual lens and no floor.
import { useEffect } from "react";
import { createRoot, extend, useFrame } from "@react-three/fiber";
import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Light,
  Mesh,
  PerspectiveCamera,
  RenderTarget,
  WebGPURenderer,
} from "three/webgpu";
import { time, uniform } from "three/tsl";
import {
  PreviewResources,
  isWebGPU,
} from "../../src/components/scene/renderer";
import {
  PreviewLights,
  type PreviewSky,
} from "../../src/components/scene/lighting/PreviewLights";
import { aircraftPreviews } from "../../src/components/scene/flights/AircraftPreview";
import { transitPreviews } from "../../src/components/scene/models/TransitPreview";
import { shipPreviews } from "../../src/components/scene/vessels/ShipPreview";
import { shelterPreviews } from "../../src/components/scene/traffic/ShelterPreview";
import { vehiclePreviews } from "../../src/components/scene/traffic/VehiclePreview";
import { plantPreviews } from "../../src/components/scene/vegetation/PlantPreview";
import { kanukaPreview } from "../../src/components/scene/trees/TreePreview";
import {
  detailName,
  previewAngle,
  previewFov,
  type PreviewModel,
  type Residency,
} from "../../src/components/scene/models/preview";
import {
  compareLOD,
  cutsFor,
  type Capture,
  planTrial,
  type Trial,
  type Cut,
  type Metrics,
} from "./lodScore";
import { resources, timings } from "./lodCosts.mjs";

const catalogue = new Map<string, PreviewModel>();

// Only this standalone page imports the probe. Keep TSL leaf flutter frozen
// across GPU readbacks, even if the browser advances several display frames.
time.onRenderUpdate(() => 0);

function register(id: string, item: PreviewModel) {
  const key = id
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  if (!key || catalogue.has(key)) throw Error("Ambiguous model " + id);
  catalogue.set(key, item);
}

for (const model of plantPreviews)
  register(model.atlas?.recipe === "wetland" ? "wetland" : model.name, model);

register("kanuka", kanukaPreview);

for (const model of [
  ...shipPreviews,
  ...vehiclePreviews,
  ...shelterPreviews,
  ...transitPreviews,
])
  register(model.name, model);

for (const model of aircraftPreviews) {
  for (const item of model.variants ?? [model]) {
    if (item.code && !catalogue.has(item.code.toLowerCase()))
      register(item.code, item);
  }
}

export function list(height: number) {
  return Array.from(catalogue, ([id, item]) => ({
    id,
    name: item.name,
    cuts: cutsFor(item, height),
    recipe: item.atlas?.recipe,
    frames: item.atlas?.frames,
  }));
}

const standardViews = [
  { name: "Broadside", azimuth: 90, elevation: 5 },
  { name: "Quarter", azimuth: 220, elevation: 19 },
  { name: "End", azimuth: 4, elevation: 11 },
  { name: "Above", azimuth: 128, elevation: 64 },
];

const skies: PreviewSky[] = ["noon", "low", "overcast"];
const tick = () => new Promise(requestAnimationFrame);

function Frame({ ready }: { ready: () => void }) {
  useEffect(ready, [ready]);
  useFrame(() => {}, 1);

  return <PreviewResources />;
}

// The contact sheet records coverage as well as shading. Show both on
// neutral grey and the error image at the same device pixel size.
function strip(
  a: Capture,
  b: Capture,
  score: ReturnType<typeof compareLOD>,
  size: number,
  flip: boolean,
  night = false
) {
  const canvas = document.createElement("canvas");
  canvas.width = size * 3;
  canvas.height = size;
  const context = canvas.getContext("2d")!;
  const pixels = context.createImageData(canvas.width, size);

  function put(
    col: number,
    raw: Uint8Array | Uint8ClampedArray,
    mask?: Float32Array
  ) {
    for (let i = 0; i < size * size; i++) {
      const y = Math.floor(i / size);

      const p =
        4 *
        ((flip ? size - 1 - y : y) * canvas.width + col * size + (i % size));

      for (let k = 0; k < 3; k++) {
        const value = raw[i * 4 + k];
        pixels.data[p + k] = mask
          ? 255 * (value / 255 + 0.18 * (1 - mask[i])) ** (1 / 2.2)
          : value;
      }

      pixels.data[p + 3] = 255;
    }
  }

  if (night) {
    const glow = (values: Uint8Array) =>
      new Uint8ClampedArray(values.map((v) => 255 * (v / 255) ** (1 / 2.2)));

    put(0, glow(a.emission!));
    put(1, glow(b.emission!));
    put(2, glow(a.emission!.map((v, i) => Math.abs(v - b.emission![i]))));
  } else {
    put(0, a.black, score.fine);
    put(1, b.black, score.coarse);
    put(2, score.diff);
  }

  context.putImageData(pixels, 0, 0);

  return canvas.toDataURL();
}

interface Case {
  sky: PreviewSky;
  view: string;
  metrics: Metrics;
  fine: ReturnType<typeof resources>;
  coarse: ReturnType<typeof resources>;
  strip: string;
  night?: string;
}

type Timing = Awaited<ReturnType<typeof timings>>;

interface Sample {
  pixels: number;
  cases: Case[];
  timing: Timing[];
  atlas?: { size: number; views: number };
}

interface Options extends Trial {
  id: string;
  webgl: boolean;
  overhead?: boolean;
}

export function plan(options: Options) {
  const item = catalogue.get(options.id);

  if (!item) throw Error("Unknown model " + options.id);

  return planTrial(item, options);
}

export async function evaluate(options: Options) {
  const { id, height, dpr, webgl, frame } = options;

  // Keep the standard set compatible with saved reference captures.
  const views = options.overhead
    ? [
        ...standardViews,
        { name: "Near-vertical", azimuth: 220, elevation: 89.999 },
        { name: "Overhead", azimuth: 0, elevation: 90 },
      ]
    : standardViews;

  const { cuts } = plan(options);
  const original = catalogue.get(id)!;

  const item =
    frame === undefined ? original : original.atlas!.withFrame(frame);

  const canvas = document.createElement("canvas");

  const renderer = new WebGPURenderer({
    canvas,
    forceWebGL: webgl,
    antialias: true,
    alpha: false,
    trackTimestamp: !webgl,
  });

  await renderer.init();

  if (isWebGPU(renderer) === webgl) throw Error("Unexpected backend");
  renderer.info.autoReset = false;
  const camera = new PerspectiveCamera(previewFov, 1, 0.005, 1000);
  const root = createRoot(canvas);
  extend({ Mesh, Group, DirectionalLight, HemisphereLight });
  await root.configure({
    gl: renderer,
    frameloop: "never",
    flat: true,
    dpr,
    camera,
    size: { width: height, height, left: 0, top: 0 },
  });
  const lit = uniform(0);
  const target = new RenderTarget(64, 64, { samples: 4 });

  const emission =
    item.airborne ||
    shipPreviews.includes(original) ||
    transitPreviews.includes(original);

  const angle = previewAngle(height);

  function buildSide(model: PreviewModel, level: Cut["fine"]) {
    const draw = model.build(level, false, 0, lit);
    const group = new Group();
    group.position.y = -model.centre;
    group.scale.setScalar(1 / model.length);
    let status: Residency | undefined;

    return {
      level,
      draw,
      group,
      report(value: Residency) {
        status = value;
      },
      ready(pixels: number) {
        if (status?.state === "error")
          throw Error(id + " " + level + " failed to load");
        const atlas = level === "Far" && model.bakeInfo?.(pixels * dpr);

        if (!status) return !(atlas || model.airborne || model.overlap);

        return (
          status.state === "ready" &&
          status.drawn === level &&
          (!atlas || atlas.size === status.frame)
        );
      },
    };
  }

  type Side = ReturnType<typeof buildSide>;

  async function sample(sides: Side[], pixels: number): Promise<Sample> {
    const side = Math.ceil((pixels * dpr * 1.75 + 12) / 64) * 64;

    if (side > 3072) throw Error("Requested image too large");
    target.setSize(side, side);
    renderer.setRenderTarget(target);
    const offset = (height - side / dpr) / 2;
    camera.setViewOffset(
      height,
      height,
      offset,
      offset,
      side / dpr,
      side / dpr
    );
    const cases: Case[] = [];
    const timing: Timing[] = [];

    for (const sky of skies) {
      let committed = false;

      const ready = () => {
        committed = true;
      };

      const store = root.render(
        <>
          <Frame ready={ready} />
          <PreviewLights
            sky={sky}
            reflections={transitPreviews.includes(original)}
          />
          {sides.map(({ level, group, draw, report }) => (
            <primitive key={level} object={group}>
              {draw.draw(false, pixels, false, report)}
            </primitive>
          ))}
        </>
      );

      const timeout = performance.now() + 20000;

      const wait = async () => {
        if (performance.now() > timeout)
          throw Error(
            "Preview did not settle for " +
              id +
              " " +
              sides.map((s) => s.level).join(" / ") +
              " at " +
              pixels +
              " px"
          );
        await tick();
      };

      while (!committed) await wait();
      const { scene, advance } = store.getState();
      const render = () => renderer.render(scene, camera);

      const read = async () => {
        const data = await renderer.readRenderTargetPixelsAsync(
          target,
          0,
          0,
          side,
          side
        );

        if (!(data instanceof Uint8Array)) throw Error("Expected RGBA8");

        return data;
      };

      const background = new Color(0);
      scene.background = background;

      function show(index: number) {
        sides.forEach((s, i) => {
          s.group.visible = i === index;
        });
        background.setScalar(0);
      }

      async function capture(index: number) {
        show(index);
        render();
        const cost = resources(renderer, render);
        const blackRead = read();
        background.setScalar(1);
        render();
        const [black, white] = await Promise.all([blackRead, read()]);
        const image: Capture = { black, white };

        return { image, cost };
      }

      async function take(view: (typeof views)[number]): Promise<Case> {
        camera.position.setFromSphericalCoords(
          1 / (pixels * angle),
          ((90 - view.elevation) * Math.PI) / 180,
          (view.azimuth * Math.PI) / 180
        );
        camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld();
        scene.updateMatrixWorld(true);

        // A new heading may need different cells of the same ship atlas.
        advance(0, false);

        while (!sides.every((s) => s.ready(pixels))) {
          await wait();
          advance(0, false);
        }

        // Three caches some node and lighting uniforms per animation frame.
        // Change cameras and lighting only between frames, never between
        // the two representations of a pose.
        await tick();

        const [a, b] = await Promise.all([capture(0), capture(1)]);

        if (sky === "noon" && view === views[1]) {
          for (const index of [0, 1]) {
            show(index);
            render();
            timing.push(await timings(renderer, render));
          }
        }

        if (emission && sky === "noon") {
          const lights = scene.children.filter((c) => c instanceof Light);
          const saved = lights.map((l) => l.intensity);

          try {
            lights.forEach((l) => {
              l.intensity = 0;
            });
            lit.value = 1;
            advance(0, false);
            await tick();

            for (const [i, { image }] of [a, b].entries()) {
              show(i);
              render();
              image.emission = await read();
            }
          } finally {
            lit.value = 0;
            lights.forEach((l, i) => {
              l.intensity = saved[i];
            });
            advance(0, false);
          }
        }

        // A repeat after changing the lighting must reproduce the same
        // image. This catches stale uniforms and moving geometry.
        if (sky === "noon" && view === views[0]) {
          await tick();
          const repeat = await capture(0);

          if (
            a.image.black.some(
              (v, i) => Math.abs(repeat.image.black[i] - v) > 1
            )
          )
            throw Error(
              "Could not reproduce " + id + " daylight at " + pixels + " px"
            );
        }

        const score = compareLOD(a.image, b.image, side, dpr);

        return {
          sky,
          view: view.name,
          metrics: score.metrics,
          fine: a.cost,
          coarse: b.cost,
          strip: strip(a.image, b.image, score, side, webgl),
          night: a.image.emission
            ? strip(a.image, b.image, score, side, webgl, true)
            : undefined,
        };
      }

      for (const view of views) cases.push(await take(view));
    }

    return {
      pixels,
      cases,
      timing,
      atlas:
        sides[1].level === "Far" ? item.bakeInfo?.(pixels * dpr) : undefined,
    };
  }

  async function sweep(model: PreviewModel, cut: Cut & { steps: number[] }) {
    const sides = [cut.fine, cut.coarse].map((level) =>
      buildSide(model, level)
    );

    const { fine, coarse, start, end } = cut;

    const samples: Sample[] = [];

    try {
      for (const pixels of cut.steps) samples.push(await sample(sides, pixels));
    } finally {
      for (const { draw } of sides) draw.dispose?.();
    }

    return {
      fine,
      coarse,
      start,
      end,
      label: detailName(model, fine) + " → " + detailName(model, coarse),
      samples,
    };
  }

  try {
    const results: Awaited<ReturnType<typeof sweep>>[] = [];

    for (const cut of cuts) results.push(await sweep(item, cut));

    return { id, name: item.name, views, skies, results };
  } finally {
    renderer.setRenderTarget(null);
    target.dispose();
    root.unmount();
  }
}
