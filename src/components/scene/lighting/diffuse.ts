import { SphericalHarmonics3, Vector3 } from "three/webgpu";
import { GROUND_BOUNCE } from "./daylight";
import {
  BEARINGS,
  ELEVATIONS,
  elevationOf,
  radianceAt,
} from "../sky/atmosphere";
import type { Lighting } from "./snapshot";

/**
 * Integrate in bearing and sin(elevation), where each cell's area is its
 * solid angle. The trapezoid weights also integrate a constant dome's
 * upward cosine exactly. Columns 0 and π belong to both mirrored halves.
 */
export function sampleDome(
  azimuth: number,
  radiance: (row: number, column: number) => number
) {
  const samples: { direction: Vector3; weight: number }[] = [];
  const width = Math.PI / (BEARINGS - 1);
  const bearing = (azimuth * Math.PI) / 180;
  const rise = (j: number) => Math.sin(elevationOf(j));
  let up = 0;

  for (let j = 0; j < ELEVATIONS; j++) {
    const y = rise(j);
    const radius = Math.cos(elevationOf(j));

    const span =
      (rise(Math.min(j + 1, ELEVATIONS - 1)) - rise(Math.max(0, j - 1))) / 2;

    for (let i = 0; i < BEARINGS; i++) {
      const weight = radiance(j, i) * span * width;
      const count = i === 0 || i === BEARINGS - 1 ? 1 : 2;

      for (let side = 0; side < count; side++) {
        const angle = bearing + (side ? -i : i) * width;

        const direction = new Vector3(
          radius * Math.sin(angle),
          y,
          -radius * Math.cos(angle)
        );

        up += y * weight;
        samples.push({ direction, weight });
      }
    }
  }

  function irradiance(normal: Vector3) {
    let total = 0;

    for (const { direction, weight } of samples) {
      total += Math.max(0, normal.dot(direction)) * weight;
    }

    return total;
  }

  return { samples, up, irradiance };
}

/** Only light through the gaps keeps its bearing. Cloud and night fill are uniform. */
export function diffuseSky({
  sun,
  night,
  sky,
  skylight,
}: Pick<Lighting, "sun" | "night" | "sky" | "skylight">) {
  const clear = Math.min(skylight, sky.beam * sky.sky * (1 - night));

  // Scattered light alone. The disc stays in the directional light.
  const dome =
    clear > 0
      ? sampleDome(sun.azimuth, (j, i) =>
          radianceAt(sky.light, sun.altitude, j, i)
        )
      : null;

  const scale = dome?.up ? clear / dome.up : 0;
  const uniform = skylight - (scale ? clear : 0);
  const ground = skylight * GROUND_BOUNCE;

  /** Reference cosine integral, including the two uniform hemispheres. */
  function irradiance(normal: Vector3) {
    return (
      (dome ? dome.irradiance(normal) * scale : 0) +
      (uniform * (1 + normal.y)) / 2 +
      (ground * (1 - normal.y)) / 2
    );
  }

  return { dome, scale, uniform, ground, skylight, irradiance };
}

// Three's getShIrradianceAt applies the cosine convolution in the shader.
// These are its factors for constant, linear and second-order terms.
const CONSTANT = 0.886227;
const LINEAR = 2 * 0.511664;
const UP = new Vector3(0, 1, 0);

/** Project once per sky update. Both mesh and card pass their world normal to LightProbe. */
export function fitDiffuse(
  { dome, scale, uniform, ground, skylight }: ReturnType<typeof diffuseSky>,
  order: 1 | 2 = 2
) {
  const sh = new SphericalHarmonics3();
  const c = sh.coefficients;
  const basis: number[] = [];

  if (dome) {
    for (const { direction, weight } of dome.samples) {
      SphericalHarmonics3.getBasisAt(direction, basis);

      for (let k = 0; k < (order === 1 ? 4 : 9); k++) {
        c[k].addScalar(basis[k] * weight * scale);
      }
    }
  }

  // Exact difference between roof and underside, including ground bounce.
  c[1].setScalar((skylight - ground) / (2 * LINEAR));

  if (order === 1) {
    c[0].setScalar((skylight + ground) / (2 * CONSTANT));

    // A first-order fit can go negative opposite a bright, low sun.
    const horizontal = Math.hypot(c[2].x, c[3].x) * LINEAR;
    const limit = Math.sqrt(skylight * ground);

    if (horizontal > limit) {
      c[2].multiplyScalar(limit / horizontal);
      c[3].multiplyScalar(limit / horizontal);
    }
  } else {
    c[0].addScalar((uniform + ground) / (2 * CONSTANT));

    // Correct the common error at both poles with the vertical P2 term.
    // This leaves the sphere mean intact. Three's quadratic basis has its
    // axis along Z, so combine terms 6 and 8 to point it up Y.
    const error = sh.getIrradianceAt(UP, new Vector3()).x - skylight;
    const correction = error / (0.247708 + 0.743125);

    c[6].addScalar(correction);
    c[8].addScalar((correction * 0.743125) / 0.429043);
  }

  return sh;
}
