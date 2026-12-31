import { perRenderer, rendererNode } from "./rendererResources";
import {
  Camera,
  type Node,
  type TextureNode,
  PerspectiveCamera,
  Vector2,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import {
  abs,
  clamp,
  float,
  screenSize,
  smoothstep,
  uniform,
  vec2,
  vec4,
} from "three/tsl";
import { lensPasses } from "./lensPasses";
import type { MotionBlur } from "./frame/motionBlur";
import { switchedOff } from "./stats";
import type { Keep } from "./owned";

// Thin-lens depth of field. The blur circle is A·f/s · |1 − s/d| for aperture
// A, focal length f, focus distance s and depth d. A real lens focused
// hundreds of metres away is sharp to the horizon, so the aperture here is
// miniature-scale, and grows with s so that A·f/s holds steady: the blur at
// the horizon is set by the f-number alone, wherever the focus is, and the
// depth of field is the same share of the focus distance at every range.
// Focus is autofocus's: the orbit target, or a landmark in front of it, or
// exactly a point the viewer held a press on to orbit around.

/** Blur at the horizon, as a fraction of the largest blur, at f/4. */
const BLUR_AT_F4 = 0.3;

const MAX_RADIUS_OF_HEIGHT = 0.008;

const lensFor = perRenderer(() => {
  /** Blur at the horizon, as a fraction of the largest blur. */
  const backgroundBlur = uniform(BLUR_AT_F4);

  /** Distance to the plane of focus, metres. */
  const focusDistance = uniform(1000);

  /** Largest blur radius in UV units, set as a fraction of the frame height. */
  const radius = uniform(new Vector2());

  /** The scene camera's planes, for depths read in the blur's own pass. */
  const near = uniform(5);
  const far = uniform(80000);

  return { backgroundBlur, focusDistance, radius, near, far };
});

const backgroundBlur = rendererNode(
  (renderer) => lensFor(renderer).backgroundBlur
);

const focusDistance = rendererNode(
  (renderer) => lensFor(renderer).focusDistance
);

/**
 * Focus this far toward the camera from the orbit target. Blur levels off behind
 * focus but grows without bound in front, so pulling focus in a little barely
 * softens the subject and keeps the foreground much sharper.
 */
const FOCUS_PULL = 0.6;

/** Seconds for focus to settle most of the way on a new subject. */
const FOCUS_TIME = 0.3;

/**
 * A landmark this near the middle of the frame, as a fraction of the frame
 * height, takes the focus: thin towers far off are hard to aim at exactly.
 */
const FOCUS_SLOP = 0.01;

/**
 * The target within this share of its distance of the picked point is still
 * on it: the controls' bounds and easing leave it a hair off.
 */
const PICKED_SLOP = 0.01;

/** Full and third stops, widest first, as a camera's dial has them. */
export const F_NUMBERS = [
  1, 1.1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.5, 2.8, 3.2, 3.5, 4, 4.5, 5, 5.6, 6.3,
  7.1, 8, 9, 10, 11, 13, 14, 16, 18, 20, 22,
];

/** The scene's own: autofocus's look before there were controls. */
export const DEFAULT_F_NUMBER = 4;

let fNumber = DEFAULT_F_NUMBER;

/** A point the viewer picked to orbit around, focused on exactly. */
let picked: Vector3 | null = null;

/**
 * Focuses exactly on `point` while the orbit target's there: picked by the
 * viewer, it's the subject itself, not the ground behind one.
 */
export function focusOn(point: Vector3) {
  picked = (picked ?? new Vector3()).copy(point);
}

export const getFNumber = () => fNumber;

/** Opens (smaller) or stops down (larger) the lens: more blur or less. */
export function setFNumber(n: number) {
  fNumber = Math.min(
    Math.max(n, F_NUMBERS[0]),
    F_NUMBERS[F_NUMBERS.length - 1]
  );
}

/** Something standing on the ground that autofocus can land on. */
export type FocusSubject =
  | {
      /** A vertical mast, e.g. a tower. */
      kind: "post";
      /** World position of the base. */
      base: [number, number, number];
      height: number;
      /** Radius at a height above the base, m. */
      radius: (height: number) => number;
    }
  | {
      /** A ball, e.g. the disc a rotor sweeps, whichever way it faces. */
      kind: "ball";
      centre: [number, number, number];
      radius: number;
    };

const subjects = new Set<FocusSubject[]>();

/** Lets autofocus land on these. Returns a function that takes them away. */
export function addFocusSubjects(list: FocusSubject[]) {
  subjects.add(list);

  return () => {
    subjects.delete(list);
  };
}

const size = new Vector2();
const origin = new Vector3();
const axis = new Vector3();
const toTarget = new Vector3();

/**
 * Distance along the view axis to the nearest subject it passes within
 * `slop` (radians) of, measured to the subject's centre line. Infinity for
 * none.
 */
function landmarkDistance(slop: number) {
  let nearest = Infinity;
  const across = axis.x * axis.x + axis.z * axis.z;

  // Every pylon and mast, each frame. Read by index and measured without
  // Math.hypot: unpacking a place and calling that each allocate.
  for (const list of subjects) {
    for (const subject of list) {
      if (subject.kind === "post") {
        if (across < 1e-6) continue;
        // Closest approach to the mast's axis, seen from above.
        const { base } = subject;
        const x = base[0];
        const y = base[1];
        const z = base[2];
        const t = ((x - origin.x) * axis.x + (z - origin.z) * axis.z) / across;

        if (t <= 0 || t >= nearest) continue;
        const up = origin.y + axis.y * t - y;

        if (up < 0 || up > subject.height + t * slop) continue;

        const dx = origin.x + axis.x * t - x;
        const dz = origin.z + axis.z * t - z;
        const miss = Math.sqrt(dx * dx + dz * dz);

        const radius = subject.radius(Math.min(up, subject.height));

        if (miss <= radius + t * slop) nearest = t;
      } else {
        const { centre } = subject;
        const dx = centre[0] - origin.x;
        const dy = centre[1] - origin.y;
        const dz = centre[2] - origin.z;
        const t = dx * axis.x + dy * axis.y + dz * axis.z;

        if (t <= 0 || t >= nearest) continue;

        const miss = Math.sqrt(
          Math.max(dx * dx + dy * dy + dz * dz - t * t, 0)
        );

        if (miss <= subject.radius + t * slop) nearest = t;
      }
    }
  }

  return nearest;
}

/**
 * Focus on what the camera orbits around, `target`, racking smoothly as it
 * moves, and size the blur to the frame. A landmark in the middle of the
 * frame, in front of the target, gets the focus to itself, unless the target
 * was picked by the viewer. With `own`, the telescope's: the scene's
 * f-number, whatever the viewer set.
 */
export function updateLens(
  renderer: WebGPURenderer,
  camera: Camera,
  target: Vector3,
  delta: number,
  own = false
) {
  const { backgroundBlur, focusDistance, radius, near, far } =
    lensFor(renderer);

  renderer.getDrawingBufferSize(size);
  radius.value.set(
    (MAX_RADIUS_OF_HEIGHT * size.y) / size.x,
    MAX_RADIUS_OF_HEIGHT
  );

  if (camera instanceof PerspectiveCamera) {
    near.value = camera.near;
    far.value = camera.far;
  }

  backgroundBlur.value =
    (BLUR_AT_F4 * DEFAULT_F_NUMBER) / (own ? DEFAULT_F_NUMBER : fNumber);

  camera.getWorldPosition(origin);
  camera.getWorldDirection(axis);
  // Along the view axis, as depth is.
  const subject = Math.max(toTarget.subVectors(target, origin).dot(axis), 10);
  let focus: number;

  if (picked && picked.distanceTo(target) < subject * PICKED_SLOP) {
    focus = subject;
  } else {
    const fov = camera instanceof PerspectiveCamera ? camera.fov : 50;
    const slop = 2 * Math.tan((fov * Math.PI) / 360) * FOCUS_SLOP;
    const landmark = landmarkDistance(slop);

    // Landmarks are the subject themselves: no pull toward the camera.
    focus = landmark < subject ? landmark : subject * FOCUS_PULL;
  }

  // Ease by ratio, so racking 200 m → 2 km takes as long as 2 km → 20 km.
  const ease = 1 - Math.exp(-delta / FOCUS_TIME);
  focusDistance.value *= Math.pow(focus / focusDistance.value, ease);
}

/** Signed blur at a scene depth (negative in front of focus), -1..1. */
const blurAt = (viewZ) =>
  clamp(
    backgroundBlur.mul(float(1).sub(focusDistance.div(viewZ.negate()))),
    -1,
    1
  );

/**
 * How blurred something `distance` m along the view axis is, 0..1 of the
 * largest blur: for what blurs into bright blots, to fade it instead.
 */
export const lensBlur = (distance) =>
  switchedOff("dof")
    ? float(0)
    : smoothstep(0, 1, abs(blurAt(distance.negate())));

/**
 * How big the lens's passes are, of the canvas each way. Half of it, but no
 * finer on the screen than at 1.5 pixels to a CSS one: what's out of focus
 * has nothing to show for it.
 */
export const lensSize = (renderer: Pick<WebGPURenderer, "getPixelRatio">) =>
  0.5 * Math.min(1, 1.5 / renderer.getPixelRatio());

/**
 * `image` at `at` as the lens's passes read it. One reading between four
 * pixels is their average, which is all there is under a texel at half size.
 * Smaller than that and it steps over some of them: a far window would have
 * its halo or not by where it fell, and flicker. So it's read in four places.
 */
export function readForLens(
  renderer: Pick<WebGPURenderer, "getPixelRatio">,
  image: TextureNode,
  at: Node<"vec2">
) {
  if (lensSize(renderer) === 0.5) return image.sample(at);

  const { x, y } = screenSize.reciprocal().mul(0.25);

  return [vec2(x, y), vec2(x.negate(), y), vec2(x, y.negate())]
    .concat(vec2(x.negate(), y.negate()))
    .map((by) => image.sample(at.add(by)))
    .reduce<Node<"vec4">>((sum, each) => sum.add(each), vec4(0))
    .mul(0.25);
}

/**
 * The same lens and scene planes apply to both weather paths. `coarse` is the
 * picture made from readForLens; `through` gives a sharp one as the lens has it.
 */
export function depthOfField(
  renderer: WebGPURenderer,
  coarse: Node<"vec4">,
  depth: TextureNode,
  keep: Keep,
  motion: MotionBlur | null = null
) {
  if (switchedOff("dof")) {
    return { through: (color: Node<"vec4">) => color, bokeh: null };
  }

  const { radius, near, far } = lensFor(renderer);

  const reversed = renderer.reversedDepthBuffer;
  const size = lensSize(renderer);

  return lensPasses(
    depth,
    { radius, near, far, blurAt, reversed, size, coarse, motion },
    keep
  );
}
