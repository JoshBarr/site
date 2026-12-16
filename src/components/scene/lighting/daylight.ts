import { type CloudOver, lightUnder } from "../cloudLight";
import { type Air, skyLight, type SkyLight } from "../sky/atmosphere";

/**
 * Sun and sky in shares of the sun above the atmosphere. The direct beam
 * lands on level ground at an angle. Clouds pass some of it as diffuse light.
 */
export function physicalDaylight(
  altitude: number,
  air: Air,
  clouds: CloudOver[] = []
) {
  const light = skyLight(altitude, air);
  const direct = light.sun * Math.max(Math.sin((altitude * Math.PI) / 180), 0);
  const below = lightUnder(clouds, direct, light.sky);

  return { light, direct, below };
}

/**
 * The sun the scene's other numbers were balanced under: 60° up through air
 * you can see 30 km through. There the model's sun is the light's old
 * intensity, 3, and the exposure 1.
 */
const REFERENCE = { altitude: 60, haze: 3.912 / 30000, hazeHeight: 900 };
export const REFERENCE_SUN = 3;

/** Fraction of level diffuse irradiance returned from below the horizon. */
export const GROUND_BOUNCE = 0.35;

/**
 * How far the exposure follows the light: 0 not at all (a low sun a tenth
 * of noon's, dusk black), 1 all the way (every hour as bright as noon).
 */
const ADAPTATION = 0.8;

/** The most the camera opens up, deep into twilight. */
const MAX_EXPOSURE = 400;

/** The sky and its exposure for a moment: see skyFor. */
export interface Sky {
  light: SkyLight;
  /** The sun's light as the scene has it: a light's intensity. */
  sun: number;
  /** The sky's on level ground, the same way. */
  sky: number;
  /** What both were scaled by: the sun above the air, exposed. */
  scale: number;
  /** The sun's on level ground, with no cloud over it, the same way. */
  level: number;
  /** Of the sun's beam, the share that gets under the cloud (lightUnder). */
  beam: number;
  /** The even light on level ground under the cloud, the same way. */
  under: number;
}

let reference: { sun: number; level: number } | null = null;

/**
 * Calibrate all daylight against the light reaching the ground. This scale
 * is the same for every view. The camera still meters its own horizon.
 */
export function calibrateDaylight({
  light,
  direct,
  below,
}: ReturnType<typeof physicalDaylight>): Sky {
  if (!reference) {
    const clear = physicalDaylight(REFERENCE.altitude, REFERENCE);

    reference = {
      sun: clear.light.sun,
      level: clear.direct + clear.light.sky,
    };
  }

  const level = Math.max(below.beam * direct + below.diffuse, 1e-9);

  const exposure = Math.min(
    Math.pow(reference.level / level, ADAPTATION),
    MAX_EXPOSURE
  );

  const scale = (REFERENCE_SUN / reference.sun) * exposure;

  return {
    light,
    sun: light.sun * scale,
    sky: light.sky * scale,
    scale,
    level: direct * scale,
    beam: below.beam,
    under: below.diffuse * scale,
  };
}

/** Scene daylight for the given solar altitude, air and layers (highest first). */
export function skyFor(
  altitude: number,
  haze: number,
  hazeHeight: number,
  clouds: CloudOver[] = []
): Sky {
  return calibrateDaylight(
    physicalDaylight(altitude, { haze, hazeHeight }, clouds)
  );
}
