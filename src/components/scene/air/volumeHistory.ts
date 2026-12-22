import { type Camera, Matrix4, Vector2, Vector3 } from "three/webgpu";
import {
  If,
  abs,
  max,
  mix,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";

// Track the camera of the last *fill*. A stationary view can skip several
// draws. The previous scene depth and the volume may have different ages.
export function createVolumeHistory(camera: Camera) {
  const previous = uniform(new Matrix4());
  const shift = uniform(new Vector3());
  const weight = uniform(0);
  const eye = new Vector3();
  const density = new Vector2();
  let valid = false;
  let wasNear = false;
  let wasMoving = false;

  return {
    weight,
    invalidate() {
      valid = false;
    },
    prepare(near: boolean, moving: boolean, banks: Vector2) {
      shift.value.subVectors(camera.position, eye);
      // A prefix describes the whole path from the eye. Even when its
      // endpoint reprojects, a large translation no longer shares the path.
      const travel = shift.value.length();
      weight.value =
        valid &&
        (near || banks.lengthSq() > 0) &&
        near === wasNear &&
        moving === wasMoving &&
        density.distanceToSquared(banks) < 0.0025
          ? 0.76 * Math.max(0, 1 - travel / 12)
          : 0;
    },
    accept(near: boolean, moving: boolean, banks: Vector2) {
      valid = true;
      wasNear = near;
      wasMoving = moving;
      density.copy(banks);
      eye.copy(camera.position);
      previous.value.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse
      );
    },
    // Reproject in eye-relative coordinates, avoiding cancellation in
    // streets several kilometres from the world origin. What's kept has the
    // sun's `glow` along the ray in its first two (see ../hazeVolume.ts); it's
    // compared without it, as shares of the light, and so is `current`.
    resolve(
      source,
      direction,
      far,
      near,
      current,
      glow,
      reach: number,
      depth: number
    ) {
      const result = current.toVar();
      If(weight.greaterThan(0), () => {
        const relative = direction.mul(far).add(shift).toVar();
        const clip = previous.mul(vec4(relative, 0)).toVar();
        const ndc = clip.xy.div(max(0.0001, clip.w));
        If(clip.w.greaterThan(0).and(abs(ndc).lessThan(1).all()), () => {
          const uv = ndc.mul(vec2(0.5, -0.5)).add(0.5);
          const fraction = relative.length().div(reach);

          const z = near
            .greaterThan(0)
            .select(fraction.pow(1 / 3), fraction.sqrt());

          const kept = source
            .sample(vec3(uv, z.sub(0.5 / depth)))
            .level(0)
            .toVar();

          const old = vec4(kept.rg.div(max(glow, 1e-5)), kept.ba).toVar();
          const change = abs(old.sub(current));
          const moved = shift.length().div(max(far, 0.1));
          const retain = weight.mul(smoothstep(0.01, 0.15, moved).oneMinus());

          // Reject changes to extinction and illumination independently.
          // In particular a departing headlight must not trail in clear air.
          const air = retain.mul(
            smoothstep(
              0.025,
              0.16,
              max(change.a, max(change.r, change.g))
            ).oneMinus()
          );

          const lights = air.mul(
            smoothstep(
              0.08,
              0.55,
              change.b.div(max(0.0001, current.b))
            ).oneMinus()
          );

          result.assign(mix(current, old, vec4(air, air, lights, air)));
        });
      });

      return result;
    },
  };
}
