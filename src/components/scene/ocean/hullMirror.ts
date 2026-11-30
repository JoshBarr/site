import {
  Camera,
  Color,
  HalfFloatType,
  InstancedMesh,
  LinearFilter,
  RenderTarget,
  Scene,
  Vector2,
  WebGPURenderer,
} from "three/webgpu";
import { uniform } from "three/tsl";
import { seaLevel } from "../environment";
import { switchedOff } from "../stats";
import { place } from "./keptMirror";

// The ships in the sea's mirror (see ./shallows.ts; ?off=hullmirror).
// The sea's mirror keeps its land and buildings for a second at a time
// (./keptMirror.ts), which a ship under way can't be kept in, so the ships
// are drawn on their own: plain stand-ins of their hulls and superstructure
// (../vessels/Vessels.tsx adds them to `scene`), unlit but for the light
// on them, into a picture a fraction of the screen's size that the sea
// reads blurred. A reflection off water that moves is soft anyway.

const params =
  typeof location === "undefined"
    ? new URLSearchParams()
    : new URLSearchParams(location.search);

/** The picture's size, of the screen's each way. ?hullscale= tries another. */
const SCALE = Number(params.get("hullscale")) || 0.125;

const target = new RenderTarget(1, 1, { type: HalfFloatType });

target.texture.minFilter = target.texture.magFilter = LinearFilter;

target.texture.generateMipmaps = false;

export const hullMirror = {
  /** The stand-ins, and nothing else. */
  scene: new Scene(),
  /** What they look like in the sea's mirror, premultiplied. */
  target,
  /** 1 while the picture has ships in it, for the sea to read it. */
  on: uniform(0),
  /** The picture's texel, of its width and height. */
  texel: uniform(new Vector2(1, 1)),
};

/** Whether the trial's mirrored ships are wanted at all. */
export const HULL_MIRROR =
  typeof location === "undefined" || !switchedOff("hullmirror");

const size = new Vector2();
const colour = new Color();
let eye: Camera | null = null;

/** Whether any stand-in has a ship to show. */
function anyShown() {
  for (const child of hullMirror.scene.children) {
    if (child instanceof InstancedMesh && child.count > 0) return true;
  }

  return false;
}

/**
 * Draws the stand-ins as the sea mirrors them from `camera`: called by the
 * sea's mirror, each frame it's drawn in.
 */
export function drawHullMirror(renderer: WebGPURenderer, camera: Camera) {
  if (!anyShown()) {
    hullMirror.on.value = 0;

    return;
  }

  renderer.getDrawingBufferSize(size);

  const width = Math.max(Math.round(size.x * SCALE), 1);
  const height = Math.max(Math.round(size.y * SCALE), 1);

  if (target.width !== width || target.height !== height) {
    target.setSize(width, height);
    hullMirror.texel.value.set(1 / width, 1 / height);
  }

  eye ??= camera.clone();
  place(eye, camera, seaLevel.value, 1);

  const drawingTo = renderer.getRenderTarget();
  const mrt = renderer.getMRT();
  const autoClear = renderer.autoClear;
  const alpha = renderer.getClearAlpha();

  renderer.getClearColor(colour);
  renderer.setMRT(null);
  renderer.setRenderTarget(target);
  renderer.autoClear = true;
  renderer.setClearColor(0x000000, 0);

  renderer.render(hullMirror.scene, eye);

  renderer.setClearColor(colour, alpha);
  renderer.autoClear = autoClear;
  renderer.setRenderTarget(drawingTo);
  renderer.setMRT(mrt);

  // As the kept mirror's: a render call inside the scene's moves three's
  // count of them on, or the scene's pass keys its draws by this one's
  // lights (see ./keptMirror.ts).
  // SAFETY: three's types have the count read-only; three counts it the
  // same way.
  (renderer.info as { calls: number }).calls++;

  hullMirror.on.value = 1;
}
