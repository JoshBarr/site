import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { overcast } from "../environment";
import { switchedOff } from "../stats";
import { type Conditions, windVector } from "../weather";
import { sceneNow } from "../clock";
import {
  cloudField,
  pullFor,
  type SeenClouds,
  setCloudField,
} from "./cloudField";
import {
  CloudLayerUniforms,
  cloudLayers as layers,
  deckLid,
  cloudNoise,
  NOISE_SIZE,
  WEATHER_SIZE,
} from "./density";
import { shapesFor } from "./layers";
import { applyRain, createRainUniforms } from "./rain";
import {
  type PlacedGauge,
  type RadarRates,
  rainField,
  setRainField,
  stepRainField,
} from "./rainField";
import { type CloudNoiseBytes, unpackCloudNoise } from "./noiseGen";
import noiseBake from "./noiseBake.json";

/**
 * Clouds drift at the real wind speed times this. Real time reads as
 * almost still from a distance.
 */
const DRIFT_SPEED = 2;

/** Wind picks up and veers with height. */
const MID_SPEED = 1.6;
const CIRRUS_SPEED = 3;
const CIRRUS_VEER = 25;

/** How often the radar's showers are carried on downwind, ms. */
const RAIN_STEP = 1000;

/** The baked noise (scripts/clouds/bake_noise.ts), in public/. */
const CLOUD_NOISE_URL = "/clouds/noise.bin";

/**
 * Fills the shared noise textures: from the baked copy
 * (scripts/clouds/bake_noise.ts), or where that can't be had, or with
 * ?off=noisebake, worked out in a worker as before. True once they hold
 * the noise.
 */
function useCloudNoise() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let worker: Worker | null = null;
    let cancelled = false;

    const filled = ({ shape, weather }: CloudNoiseBytes) => {
      cloudNoise.filled(shape, weather);
      setReady(true);
    };

    const work = () => {
      if (cancelled) return;
      worker = new Worker(new URL("./noiseWorker.ts", import.meta.url));
      worker.onmessage = ({ data }: MessageEvent<CloudNoiseBytes>) => {
        filled(data);
        worker?.terminate();
      };

      worker.postMessage({ size: NOISE_SIZE, weatherSize: WEATHER_SIZE });
    };

    if (switchedOff("noisebake")) work();
    else {
      fetch(`${CLOUD_NOISE_URL}?v=${noiseBake.file.slice(0, 12)}`)
        .then((response) => {
          if (!response.ok) throw new Error(`${response.status}`);

          return response.arrayBuffer();
        })
        .then((buffer) => {
          if (cancelled) return;

          const noise = unpackCloudNoise(
            new Uint8Array(buffer),
            NOISE_SIZE,
            WEATHER_SIZE
          );

          if (!noise) {
            throw new Error("the baked noise isn't the size it was baked at");
          }

          filled(noise);
        })
        .catch((error) => {
          console.warn("clouds: baked noise not loaded, working it out", error);
          work();
        });
    }

    return () => {
      cancelled = true;
      worker?.terminate();
    };
  }, []);

  return ready;
}

/**
 * Sets the layers to the weather's (./layers.ts). Not `shown`, the sky's no
 * less overcast, but there's no cloud to see.
 */
function applyConditions(
  conditions: Conditions,
  shown: boolean,
  low: CloudLayerUniforms,
  mid: CloudLayerUniforms,
  cirrus: CloudLayerUniforms
) {
  const shapes = shapesFor(conditions, shown);

  overcast.value = shapes.overcast;
  deckLid.value = shown ? shapes.lid : 0;
  low.shape.value.set(...shapes.low);
  mid.shape.value.set(...shapes.mid);
  cirrus.shape.value.set(...shapes.cirrus);
}

/** Advance the shared decks at the wind speed for their height. */
function driftClouds(
  { speed, direction }: Conditions["windAloft"],
  delta: number
) {
  const drift = (layer: CloudLayerUniforms, factor: number, veer = 0) => {
    const [vx, vz] = windVector(speed * factor, direction + veer);
    // Sampling at p + offset moves the pattern along -offset.
    layer.offset.value.x -= vx * delta * DRIFT_SPEED;
    layer.offset.value.y -= vz * delta * DRIFT_SPEED;
  };

  drift(layers.low, 1);
  drift(layers.mid, MID_SPEED);
  drift(layers.cirrus, CIRRUS_SPEED, CIRRUS_VEER);
}

export interface CloudWeather {
  conditions: Conditions;
  gauges?: PlacedGauge[] | null;
  radar?: RadarRates[] | null;
  seen?: SeenClouds | null;
  hidden?: boolean;
}

/** Observations override forecast rain. The map hides the weather while
 * retaining the effect of overcast skies on the ground light.
 */
export function useCloudWeather({
  conditions: forecast,
  gauges = null,
  radar = null,
  seen = null,
  hidden = false,
}: CloudWeather) {
  const noiseReady = useCloudNoise();
  const rain = useMemo(createRainUniforms, []);

  // A shared texture too; its pull fades as the scan ages.
  useEffect(() => {
    if (!seen) {
      setCloudField(null);

      return;
    }

    setCloudField(seen, sceneNow() - seen.time);

    const timer = setInterval(() => {
      cloudField.pull.value = pullFor(sceneNow() - seen.time);
    }, 60_000);

    return () => clearInterval(timer);
  }, [seen]);

  // The field's a shared texture, filled as the gauges and the radar's
  // scans change. Showers with no scans to follow drift on the wind aloft.
  const { speed: aloft, direction: aloftFrom } = forecast.windAloft;

  const [measured, setMeasured] = useState<number | null>(null);

  // Only a committed view may update the shared texture. Retire the old
  // scan's timer in the same commit that installs the next observation.
  useLayoutEffect(() => {
    const [x, z] = windVector(aloft, aloftFrom);

    setMeasured(
      setRainField(
        gauges,
        radar && { scans: radar, now: sceneNow(), drift: [x, z] }
      )
    );

    if (!radar) return;

    const timer = setInterval(() => {
      setMeasured(stepRainField(sceneNow()));
    }, RAIN_STEP);

    return () => clearInterval(timer);
  }, [gauges, radar, aloft, aloftFrom]);

  const conditions = useMemo(
    () =>
      measured === null ? forecast : { ...forecast, precipitation: measured },
    [forecast, measured]
  );

  useLayoutEffect(() => {
    applyConditions(conditions, !hidden, layers.low, layers.mid, layers.cirrus);
    applyRain(hidden ? { ...conditions, precipitation: 0 } : conditions, rain);
    rainField.deck.value = !hidden && measured ? 1 : 0;
  }, [conditions, rain, hidden, measured]);

  return {
    hidden,
    noiseReady,
    rain,
    precipitation: conditions.precipitation,
    drift: (delta: number) => driftClouds(conditions.windAloft, delta),
  };
}
