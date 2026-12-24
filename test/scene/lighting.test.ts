import { rendererKey } from "./rendererKey";
import { Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { bindingsFor } from "../../src/components/scene/lighting/bindings";
import { lightsFor } from "../../src/components/scene/environment";
import { applyLighting } from "../../src/components/scene/lighting/apply";
import {
  calibrateDaylight,
  physicalDaylight,
} from "../../src/components/scene/lighting/daylight";
import {
  lightingAt,
  nightFor,
} from "../../src/components/scene/lighting/snapshot";
import { SkyProbe } from "../../src/components/scene/lighting/skyProbe";
import { skyForRenderer } from "../../src/components/scene/sky/skyModel";
import { sunDirection } from "../../src/components/scene/sun";
import { vehicleSkyFor } from "../../src/components/scene/traffic/vehicleSky";
import type { Conditions } from "../../src/components/scene/weather";

const reference = { haze: 3.912 / 30000, hazeHeight: 900 };

describe("calibrated daylight", () => {
  it("keeps the physical sky and scales it to the scene's reference sun", () => {
    const physical = physicalDaylight(60, reference);
    const sky = calibrateDaylight(physical);

    expect(sky.light).toBe(physical.light);
    expect(physical.light.sun).toBeCloseTo(0.76329481, 7);
    expect(sky.sun).toBeCloseTo(3, 7);
    expect(sky.scale).toBeCloseTo(3.93032938, 7);
    expect(sky.level).toBeCloseTo(2.59807621, 7);
    expect(sky.under).toBeCloseTo(0.49211812, 7);
  });

  it("adapts to diminishing light up to the twilight limit", () => {
    const scale = (altitude: number) =>
      calibrateDaylight(physicalDaylight(altitude, reference)).scale;

    expect(scale(6)).toBeCloseTo(39.1500071, 6);
    expect(scale(0)).toBeCloseTo(189.826667, 5);
    expect(scale(-12)).toBeCloseTo(400 * scale(60), 7);
  });
});

function at(utc: string, cloudCover = 0) {
  const conditions: Conditions = {
    time: utc,
    cloudCover,
    cloudBase: 900,
    visibility: 30000,
    humidity: 0.7,
    precipitation: 0,
    wind: { speed: 7, direction: 340 },
    windAloft: { speed: 10, direction: 340 },
  };

  return lightingAt(new Date(utc), conditions, 900);
}

describe("lightingAt", () => {
  const conditions: Conditions = {
    time: "2026-11-22T00:00:00Z",
    cloudCover: 0.5,
    cloudBase: 900,
    visibility: 30000,
    humidity: 0.7,
    precipitation: 0,
    wind: { speed: 7, direction: 340 },
    windAloft: { speed: 10, direction: 340 },
  };

  const noon = "2026-11-22T00:00:00Z";

  const ask = (time = noon, seen = conditions, haze = 900) =>
    lightingAt(new Date(time), seen, haze);

  it("keeps the last, for a clock that asks ahead of the frame", () => {
    const ready = ask();

    expect(ask()).toBe(ready);
  });

  it("works it out again for another time, weather or haze", () => {
    const ready = ask();

    expect(ask("2026-11-22T00:00:20Z")).not.toBe(ready);
    expect(ask(noon, { ...conditions })).not.toBe(ask());
    expect(ask(noon, conditions, 600)).not.toBe(ask());
    expect(ask()).toEqual(ready);
  });
});

describe("Wellington lighting", () => {
  const renderer = rendererKey();
  const environment = { ...bindingsFor(renderer), ...lightsFor(renderer) };
  const { sunUnderCloud, sunOnDeck, hazeDensity } = environment;
  const { meterSky, nightSky, stopDown } = skyForRenderer(renderer);
  const vehicleSky = vehicleSkyFor(renderer);

  function irradiance(normal: Vector3) {
    const probe = environment.skyDome;

    if (!(probe instanceof SkyProbe)) throw Error("Missing scene probe");

    return probe.sh.getIrradianceAt(normal, new Vector3()).x * probe.intensity;
  }

  it("updates one world-space sky through low sun, cloud and night", () => {
    const probe = environment.skyDome;
    const clear = at("2026-11-10T06:22:00Z");
    const facing = new Vector3(...clear.solarDirection).setY(0).normalize();
    const away = facing.clone().negate();
    applyLighting(renderer, clear);
    expect(irradiance(facing)).toBeGreaterThan(irradiance(away));
    const initial = irradiance(facing);

    for (const uniform of [
      at("2026-11-10T06:22:00Z", 1),
      at("2026-11-25T12:00:00Z"),
    ]) {
      applyLighting(renderer, uniform);
      expect(environment.skyDome).toBe(probe);
      expect(irradiance(facing)).toBeCloseTo(irradiance(away), 8);
      expect(irradiance(facing)).toBeCloseTo(uniform.skylight * 0.675, 8);
    }

    applyLighting(renderer, clear);
    expect(irradiance(facing)).toBeCloseTo(initial, 8);
  });

  it("switches the city on from 4° to −6°, preloading a degree early", () => {
    expect(nightFor(4)).toBe(0);
    expect(nightFor(0)).toBeCloseTo(0.352, 8);
    expect(nightFor(-1)).toBe(0.5);
    expect(nightFor(-6)).toBe(1);
    expect(at("2026-11-10T06:38:00Z").preloadLights).toBe(false);
    expect(at("2026-11-10T06:39:00Z").preloadLights).toBe(true);
    expect(at("2026-11-10T07:06:00Z").light.moon).toBe(false);
    expect(at("2026-11-10T07:07:00Z").light.moon).toBe(true);
  });

  // Values from the scene before extraction. A gap sees the full sun,
  // while the probe and the meter account for the whole sky.
  it.each([
    [0, 1, 2.98681687, 0.40956388, 0.16756079],
    [0.5, 0.42, 4.23017047, 1.2500457, 0.15508339],
    [1, 0, 10.81549903, 2.26695, 1],
  ])(
    "publishes daylight under %f cloud cover",
    (cover, beam, direct, diffuse, stop) => {
      const version = vehicleSky.texture.version;
      const lighting = at("2026-11-10T00:00:00Z", cover);

      expect(vehicleSky.texture.version).toBe(version);
      expect(lighting.night).toBe(0);
      expect(lighting.light.direction).toEqual(sunDirection(lighting.sun));
      applyLighting(renderer, lighting);
      expect(vehicleSky.texture.version).toBe(version + 1);
      expect(hazeDensity.value).toBeCloseTo(Math.log(20) / 30000, 10);
      expect(environment.sunLight.intensity).toBeCloseTo(direct, 6);
      expect(environment.sunIntensity.value).toBeCloseTo(direct / 3, 6);
      expect(irradiance(new Vector3(0, 1, 0))).toBeCloseTo(diffuse, 6);
      expect(irradiance(new Vector3(0, -1, 0))).toBeCloseTo(diffuse * 0.35, 6);
      expect(environment.skylight.value).toBeCloseTo(diffuse, 6);
      expect(environment.moonlit.value).toBe(0);
      expect(environment.skyBrightness.value).toBe(1);
      expect(nightSky.value).toBe(0);
      expect(sunUnderCloud.value).toBeCloseTo(beam, 7);
      expect(sunOnDeck.value).toBeCloseTo(lighting.sky.level / Math.PI, 7);

      meterSky(new Vector3(...lighting.solarDirection), Infinity);
      expect(stopDown.value).toBeCloseTo(stop, 6);
    }
  );

  it("keeps the sunset sky oriented to the sun when the moon lights the ground", () => {
    const lighting = at("2026-11-10T07:30:00Z");

    expect(lighting.solarDirection).toEqual(sunDirection(lighting.sun));
    expect(lighting.solarDirection[1]).toBeLessThan(0);
    expect(lighting.night).toBeCloseTo(0.89167944, 7);
    applyLighting(renderer, lighting);
    expect(environment.sunDirection.value.y).toBeCloseTo(0.13500439, 7);
    expect(environment.moonlit.value).toBe(1);
    expect(environment.skyBrightness.value).toBeCloseTo(0.29070329, 7);
    expect(nightSky.value).toBeCloseTo(0.18238273, 7);
    expect(environment.skylight.value).toBeCloseTo(0.55046759, 7);
  });

  it("keeps the night fill when the moon sets", () => {
    const full = at("2026-11-25T12:00:00Z");

    applyLighting(renderer, full);
    expect(environment.sunLight.intensity).toBeCloseTo(0.29973524, 7);
    expect(environment.sunIntensity.value).toBeCloseTo(0.29973524 / 3, 7);
    expect(environment.skyBrightness.value).toBeCloseTo(0.34986762, 7);

    applyLighting(renderer, at("2026-11-10T12:00:00Z", 1));
    expect(environment.sunIntensity.value).toBe(0);
    expect(environment.skylight.value).toBeCloseTo(0.85, 7);
    expect(nightSky.value).toBeCloseTo(0.2, 7);
  });
});
