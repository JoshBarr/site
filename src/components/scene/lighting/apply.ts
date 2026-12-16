import { LightProbe, type Renderer } from "three/webgpu";
import { lightsFor } from "../environment";
import { bindingsFor } from "./bindings";
import { skyForRenderer } from "../sky/skyModel";
import { vehicleSkyFor } from "../traffic/vehicleSky";
import { REFERENCE_SUN } from "./daylight";
import { diffuseSky, fitDiffuse } from "./diffuse";
import type { Lighting } from "./snapshot";

/** Publish one clock and weather sample to Three, TSL and the reflected sky. */
export function applyLighting(renderer: Renderer, lighting: Lighting) {
  const environment = bindingsFor(renderer);
  const { sunLight, skyDome } = lightsFor(renderer);

  const { sun, solarDirection, sky, cloudCover, light, night, skylight } =
    lighting;

  environment.hazeDensity.value = lighting.haze;
  sunLight.intensity = light.intensity;
  environment.sunDirection.value.set(...light.direction);
  environment.sunIntensity.value = light.intensity / REFERENCE_SUN;
  environment.moonlit.value = light.moon ? 1 : 0;

  // The coefficients already include the calibrated strength. Only the
  // comparison hemisphere needs a multiplier on its unit sky colour.
  if (skyDome instanceof LightProbe) {
    skyDome.sh.copy(fitDiffuse(diffuseSky(lighting)));
  } else {
    skyDome.intensity = skylight;
  }

  environment.skylight.value = skylight;
  environment.skyBrightness.value = lighting.skyBrightness;

  skyForRenderer(renderer).showSky(
    sky,
    solarDirection,
    night,
    lighting.moonIntensity,
    cloudCover
  );
  vehicleSkyFor(renderer).update(sky, sun, night, cloudCover);
}
