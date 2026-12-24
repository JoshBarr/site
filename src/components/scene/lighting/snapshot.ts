import { cloudsOver } from "../clouds/layers";
import { skyBrightnessFor, skylightFor } from "../environment";
import { hazeDensityForVisibility } from "../haze";
import { moonAt, moonlight } from "../sky/moon";
import { type SunPosition, sunDirection, sunPosition } from "../sun";
import type { Conditions } from "../weather";
import { type Sky, skyFor } from "./daylight";

/**
 * Night falls through civil twilight, from the sun going behind the hills:
 * sun altitude, degrees. The lights come on one by one through it, and the
 * city's glow in the haze and clouds grows with them.
 */
const DUSK = [4, -6];

/**
 * 0 by day to 1 at night: how far through lighting-up. Each window and lamp
 * has its own moment in it to switch on.
 */
export function nightFor(altitude: number) {
  const [start, end] = DUSK;
  const t = Math.min(Math.max((altitude - start) / (end - start), 0), 1);

  return t * t * (3 - 2 * t);
}

/** The scene's directional light: the sun, or while it's down the moon. */
interface SceneLight {
  direction: [number, number, number];
  /** As the light's intensity: 3 for the full sun. */
  intensity: number;
  moon: boolean;
}

/** Switch at the horizon. The moon's phase and the remaining twilight set its intensity. */
function lightAt(sun: SunPosition, time: Date, sky: Sky): SceneLight {
  if (sun.altitude < 0) {
    const { body, direction, altitude } = moonAt(time.getTime());

    return {
      direction,
      intensity: moonlight(body, altitude, sun.altitude),
      moon: true,
    };
  }

  // Direct light above the clouds. The local shadow sample accounts for gaps.
  return { direction: sunDirection(sun), intensity: sky.sun, moon: false };
}

function workOut(time: Date, conditions: Conditions, hazeHeight: number) {
  const sun = sunPosition(time);
  const { cloudCover, visibility } = conditions;
  const haze = hazeDensityForVisibility(visibility);
  const sky = skyFor(sun.altitude, haze, hazeHeight, cloudsOver(conditions));
  const light = lightAt(sun, time, sky);
  const night = nightFor(sun.altitude);
  const moonIntensity = light.moon ? light.intensity : 0;

  return {
    sun,
    // The scattering table follows the setting sun even under moonlight.
    solarDirection: light.moon ? sunDirection(sun) : light.direction,
    haze,
    cloudCover,
    sky,
    light,
    night,
    moonIntensity,
    skylight: skylightFor(cloudCover, 1 - night, sky.under),
    skyBrightness: skyBrightnessFor(night, moonIntensity),
    preloadLights: sun.altitude < DUSK[0] + 1,
  };
}

export type Lighting = ReturnType<typeof workOut>;

let last: {
  time: number;
  conditions: Conditions;
  hazeHeight: number;
  lighting: Lighting;
} | null = null;

/**
 * Shared by all views until the next clock tick, seek or weather update. The
 * last is kept, so it can be asked for ahead of the frame that needs it.
 */
export function lightingAt(
  time: Date,
  conditions: Conditions,
  hazeHeight: number
) {
  if (
    last?.time !== time.getTime() ||
    last.conditions !== conditions ||
    last.hazeHeight !== hazeHeight
  )
    last = {
      time: time.getTime(),
      conditions,
      hazeHeight,
      lighting: workOut(time, conditions, hazeHeight),
    };

  return last.lighting;
}
