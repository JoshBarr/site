import { LightProbe } from "three/webgpu";
import * as environment from "../environment";
import { hazeDensity } from "../haze";
import { showSky } from "../sky/skyModel";
import { vehicleSky } from "../traffic/vehicleSky";
import { REFERENCE_SUN } from "./daylight";
import { diffuseSky, fitDiffuse } from "./diffuse";
import type { Lighting } from "./snapshot";

/** Publish one clock and weather sample to Three, TSL and the reflected sky. */
export function applyLighting(lighting: Lighting) {
  const { sun, solarDirection, sky, cloudCover, light, night, skylight } =
    lighting;

  hazeDensity.value = lighting.haze;
  environment.sunLight.intensity = light.intensity;
  environment.sunDirection.value.set(...light.direction);
  environment.sunIntensity.value = light.intensity / REFERENCE_SUN;
  environment.moonlit.value = light.moon ? 1 : 0;

  // The coefficients already include the calibrated strength. Only the
  // comparison hemisphere needs a multiplier on its unit sky colour.
  const { skyDome } = environment;

  if (skyDome instanceof LightProbe) {
    skyDome.sh.copy(fitDiffuse(diffuseSky(lighting)));
  } else {
    skyDome.intensity = skylight;
  }

  environment.skylight.value = skylight;
  environment.skyBrightness.value = lighting.skyBrightness;

  showSky(sky, solarDirection, night, lighting.moonIntensity, cloudCover);
  vehicleSky.update(sky, sun, night, cloudCover);
}
