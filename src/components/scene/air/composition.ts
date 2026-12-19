import type { Node } from "three/webgpu";
import { float, If, max, vec3 } from "three/tsl";
import { hazeAlongRay, hazeColor } from "../haze";
import { lightHaze } from "../hazeShadow";
import type { createHazeVolume } from "../hazeVolume";
import { airGlow, glowInAir, hazeGlowAtNight } from "../skyglow";

type Scalar = Node<"float">;

type Vec3 = Node<"vec3">;

export type AirVolume = Pick<
  ReturnType<typeof createHazeVolume>,
  "prefix" | "rays"
>;

/** Weather stores added light in RGB and transmission in A. */
export function throughWeather(behind: Vec3, weather: Node<"vec4">) {
  return behind.mul(weather.a).add(weather.rgb);
}

/**
 * The forward pixel already contains air all the way to the surface. A
 * weather sample covering w of it must replace that fraction with both
 * its own attenuated light and the air between the eye and the sample.
 * The weather texture's transmission therefore excludes air entirely.
 */
export function weatherAir(
  eye: Vec3,
  direction: Vec3,
  uv: Node<"vec2">,
  volume: AirVolume | null
) {
  const clearAt = hazeAlongRay(eye.y, direction.y);
  const amount = float(0).toVar();
  const moment = float(0).toVar();
  const lighting = volume && vec3(0).toVar();

  return {
    /** Keep the prefix. Return the weight of the sample's own radiance. */
    contribute(at: Scalar, covered: Scalar, fade?: Scalar) {
      const prefix = volume?.prefix(uv, at);
      const air = prefix ? clearAt(at).mul(prefix.a.oneMinus()) : clearAt(at);
      const clear = fade ? air.mul(fade) : air;
      const visible = covered.mul(clear).toVar();
      const restored = covered.sub(visible);
      amount.addAssign(restored);
      moment.addAssign(at.mul(restored));

      // The volume has already integrated the air along this prefix.
      // Weight it by coverage alone, or we'd attenuate that air twice.
      if (prefix && lighting) {
        lighting.addAssign(prefix.rgb.mul(covered));
      }

      return visible;
    },

    /** Evaluate the sky and sun once after accumulating all the samples. */
    light() {
      const result = vec3(0).toVar();

      If(amount.greaterThan(0), () => {
        // With no volume, keep the night march to one per ray. Its endpoint
        // is the mean distance of the air we put back, weighted by light.
        const end = eye.add(direction.mul(moment.div(max(amount, 1e-8))));
        const glow = hazeGlowAtNight(eye, end, "weather");
        const base = hazeColor(direction).add(glow).mul(amount);

        if (volume && lighting) {
          const shaded = lightHaze(base, direction, {
            lost: lighting.r,
            lit: lighting.g,
            rays: volume.rays,
          });

          result.assign(shaded.add(airGlow(lighting.b).mul(glowInAir)));
        } else {
          result.assign(base);
        }
      });

      return result;
    },
  };
}
