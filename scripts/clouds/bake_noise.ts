// Bake the two cloud volumes and weather map. Run npx jiti scripts/clouds/bake_noise.ts.
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  NOISE_SIZE,
  WEATHER_SIZE,
} from "../../src/components/scene/clouds/density";
import { cloudNoiseBytes, packCloudNoise } from "./noiseGen";

const OUT = join("public", "clouds", "noise.bin");
const STAMP = join("src", "components", "scene", "clouds", "noiseBake.json");

const started = performance.now();
const noise = cloudNoiseBytes(NOISE_SIZE, WEATHER_SIZE);
const file = gzipSync(packCloudNoise(noise), { level: 9 });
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
