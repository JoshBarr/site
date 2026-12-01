// Bakes the clouds' tiling noise ahead: the scene loads it instead of
// working it out in a worker (src/components/scene/clouds/noiseWorker.ts),
// which took 1.25 s of a core on an M1 at every load, and several times that
// on a phone.
//
//   npx jiti scripts/clouds/bake_noise.ts
//
// Writes public/clouds/noise.bin and src/components/scene/clouds/noiseBake.json
// (the sizes and the hash of what was baked, which
// test/scene/cloudNoiseBake.test.ts holds the generator to: change the noise
// and this has to be run again). The bytes are the worker's exactly: the
// shape noise's four channels, then the weather map's first two (its blue is
// always 0 and its alpha 255, so they're put back as it loads).

import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  NOISE_SIZE,
  WEATHER_SIZE,
} from "../../src/components/scene/clouds/density";
import {
  cloudNoiseBytes,
  packCloudNoise,
} from "../../src/components/scene/clouds/noiseGen";

const OUT = join("public", "clouds", "noise.bin");
const STAMP = join("src", "components", "scene", "clouds", "noiseBake.json");

const started = performance.now();
const noise = cloudNoiseBytes(NOISE_SIZE, WEATHER_SIZE);
const file = packCloudNoise(noise);
const hash = createHash("sha256").update(file).digest("hex");

mkdirSync(join("public", "clouds"), { recursive: true });

writeFileSync(OUT, file);

writeFileSync(
  STAMP,
  `${JSON.stringify(
    {
      size: NOISE_SIZE,
      weatherSize: WEATHER_SIZE,
      bytes: file.byteLength,
      file: hash,
    },
    null,
    2
  )}\n`
);

console.log(
  `${OUT}: ${(file.byteLength / 1e6).toFixed(2)} MB, ${hash.slice(0, 12)}, ` +
    `${(performance.now() - started).toFixed(0)} ms`
);
