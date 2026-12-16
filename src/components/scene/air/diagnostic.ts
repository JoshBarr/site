import {
  type Camera,
  Mesh,
  MeshBasicNodeMaterial,
  type Node,
  PerspectiveCamera,
  PlaneGeometry,
  type Scene,
  type TextureNode,
} from "three/webgpu";
import {
  abs,
  cameraProjectionMatrixInverse,
  cameraWorldMatrix,
  exp,
  float,
  Fn,
  getViewPosition,
  isBackgroundDepth,
  Loop,
  max,
  mix,
  positionGeometry,
  screenUV,
  uniform,
  vec3,
  vec4,
} from "three/tsl";
import { hazeColor, hazeDensity, hazeHeight } from "../haze";
import { hazeGlowAtNight } from "../skyglow";
import type { Keep } from "../owned";
import { throughWeather, weatherAir } from "./composition";

const DISTANCE = 4000;
const GREY = 0.18;
const STEPS = 32;

/** A real, fogged surface at fixed view Z, covering the middle half of each axis. */
function addCard(scene: Scene, keep: Keep) {
  // Subdivide for the vertex samples of sky and city light in the scene fog.
  const geometry = keep(new PlaneGeometry(1, 1, 64, 64));
  const material = keep(new MeshBasicNodeMaterial());

  const ray = cameraProjectionMatrixInverse.mul(
    vec4(positionGeometry.xy, 0, 1)
  );

  const view = ray.xyz.mul(float(-DISTANCE).div(ray.z));
  material.positionNode = cameraWorldMatrix.mul(vec4(view, 1)).xyz;
  material.colorNode = vec3(GREY);

  const card = new Mesh(geometry, material);
  card.frustumCulled = false;
  card.name = "Haze reference";
  scene.add(card);
  keep({ dispose: () => card.removeFromParent() });
}

/** Midpoint integration, independent of the closed form in the material. */
function transmission(eye: Node<"vec3">, point: Node<"vec3">) {
  const start = max(eye.y, 0);
  const end = max(point.y, 0);
  const sum = float(0).toVar();

  Loop(STEPS, ({ i }) => {
    const height = mix(start, end, float(i).add(0.5).div(STEPS));
    sum.addAssign(exp(height.negate().div(hazeHeight)));
  });

  return exp(sum.mul(hazeDensity).mul(point.distance(eye)).div(-STEPS));
}

/**
 * Two coloured sheets in front of the real fogged card. Sweep the near
 * opacity across the card, from a gap to a dense patch. For the reference,
 * start from bare grey and walk the three air intervals back to front.
 * The production path sees only the forward colour. Use daylight so both
 * sides have a constant air source along each ray.
 */
function overlapError(
  eye: Node<"vec3">,
  point: Node<"vec3">,
  drawn: Node<"vec3">
) {
  const ray = point.sub(eye);
  const direction = ray.normalize();
  const near = mix(eye, point, 0.2);
  const far = mix(eye, point, 0.8);
  const red = vec3(0.85, 0.12, 0.06);
  const blue = vec3(0.08, 0.3, 0.95);
  const opacity = screenUV.x.sub(0.3).mul(2).clamp(0, 1);
  const haze = hazeColor(direction);
  const back = mix(haze, vec3(GREY), transmission(far, point));
  const middle = mix(haze, mix(back, blue, 0.7), transmission(near, far));

  const expected = mix(
    haze,
    mix(middle, red, opacity),
    transmission(eye, near)
  );

  const air = weatherAir(eye, direction, screenUV, null);
  const a = ray.length().mul(0.2);
  const b = ray.length().mul(0.8);
  const foreground = air.contribute(a, opacity);
  const background = air.contribute(b, opacity.oneMinus().mul(0.7));
  const light = red.mul(foreground).add(blue.mul(background)).add(air.light());
  const weather = vec4(light, opacity.oneMinus().mul(0.3));

  return abs(throughWeather(drawn, weather).sub(expected)).mul(32);
}

/** Raw linear channels on the canvas, before any optics or display transform. */
export function airDiagnostic(
  scene: Scene,
  camera: Camera,
  depth: TextureNode,
  output: TextureNode,
  keep: Keep
) {
  const mode = new URLSearchParams(globalThis.location?.search).get("air");

  if (
    !(camera instanceof PerspectiveCamera) ||
    (mode !== "transmission" &&
      mode !== "light" &&
      mode !== "depth" &&
      mode !== "overlap" &&
      mode !== "error")
  ) {
    return null;
  }

  addCard(scene, keep);
  const inverse = uniform(camera.projectionMatrixInverse);
  const world = uniform(camera.matrixWorld);
  const eye = uniform(camera.position);

  return Fn(() => {
    const z = depth.sample(screenUV).r;
    const view = getViewPosition(screenUV, z, inverse);
    const point = world.mul(vec4(view, 1)).xyz;
    const inside = abs(screenUV.sub(0.5));
    const card = max(inside.x, inside.y).lessThan(0.25);
    // Depth precision falls as the near plane moves in. Leave a small
    // tolerance around the card, especially from street level.
    const visible = abs(view.z.add(DISTANCE)).lessThan(12);
    const drawn = output.sample(screenUV).rgb;
    const context = drawn.mul(0.25);

    if (mode === "depth") {
      const accepted = visible.select(vec3(0, 1, 0), vec3(1, 0, 0));

      return vec4(card.select(accepted, context), 1);
    }

    if (mode === "overlap") {
      const difference = overlapError(eye, point, drawn);

      return vec4(card.and(visible).select(difference, context), 1);
    }

    const t = transmission(eye, point);
    const sky = isBackgroundDepth(z);

    if (mode === "transmission") return vec4(vec3(sky.select(float(0), t)), 1);

    const source = hazeColor(point.sub(eye)).add(hazeGlowAtNight(eye, point));
    const light = source.mul(t.oneMinus());

    if (mode === "light") return vec4(sky.select(vec3(0), light), 1);

    const expected = light.add(t.mul(GREY));
    const difference = abs(drawn.sub(expected)).mul(32);

    return vec4(card.and(visible).select(difference, context), 1);
  })();
}
