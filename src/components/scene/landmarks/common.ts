import { type RootState, useFrame } from "@react-three/fiber";
import { PerspectiveCamera } from "three/webgpu";
import { cos, sin, uniform, vec3 } from "three/tsl";

// State and helpers shared by the landmark assets.

/**
 * Angle one CSS pixel subtends at the centre of the view, in radians. Distance
 * times this is the size of a pixel there, which thin structures use to stay
 * at least a pixel wide rather than flicker in and out.
 */
export const pixelAngle = uniform(0.001);

/** The same for a device pixel, as screen-space derivatives see them. */
export const devicePixelAngle = uniform(0.001);

/** Device pixels per metre at unit depth, including the current lens zoom. */
export function focalPixels({
  camera,
  size,
  viewport,
}: Pick<RootState, "camera" | "size" | "viewport">) {
  return (
    0.5 *
    camera.projectionMatrix.elements[5] *
    Math.max(1, size.height * viewport.dpr)
  );
}

/** 0..1: how far through lighting-up; each obstruction light has its moment. */
export const obstructionLights = uniform(0);

/** Keeps pixelAngle current. Mount once per canvas. */
export function usePixelAngle() {
  useFrame(({ camera, size, viewport }) => {
    const fov = camera instanceof PerspectiveCamera ? camera.fov : 50;
    pixelAngle.value =
      (2 * Math.tan((fov * Math.PI) / 360)) / Math.max(size.height, 1);
    devicePixelAngle.value = pixelAngle.value / viewport.dpr;
  });
}

// Rotations about the axes, right-handed, for node vectors.

export function rotateX(v, angle) {
  const c = cos(angle);
  const s = sin(angle);

  return vec3(v.x, v.y.mul(c).sub(v.z.mul(s)), v.y.mul(s).add(v.z.mul(c)));
}

export function rotateY(v, angle) {
  const c = cos(angle);
  const s = sin(angle);

  return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
}

export function rotateZ(v, angle) {
  const c = cos(angle);
  const s = sin(angle);

  return vec3(v.x.mul(c).sub(v.y.mul(s)), v.x.mul(s).add(v.y.mul(c)), v.z);
}

export { random } from "../random";
