import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cloudNoiseBytes,
  packCloudNoise,
  unpackCloudNoise,
} from "../../src/components/scene/clouds/noiseGen";
import bake from "../../src/components/scene/clouds/noiseBake.json";

// The clouds' noise is baked ahead (scripts/clouds/bake_noise.ts) and loaded
// instead of worked out, so the generator and the bake mustn't drift apart,
// and what loads must be exactly what the worker would have made.

const sha = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

describe("the baked cloud noise", () => {
  const made = cloudNoiseBytes(bake.size, bake.weatherSize);
  const file = new Uint8Array(readFileSync("public/clouds/noise.bin"));

  it("is of the noise as it's generated now", () => {
    expect(
      sha(packCloudNoise(made)),
      "the noise changed: run npx jiti scripts/clouds/bake_noise.ts"
    ).toBe(bake.file);
  });

  it("is the file the bake wrote", () => {
    expect(file.length).toBe(bake.bytes);
    expect(sha(file)).toBe(bake.file);
  });

  it("loads into the very bytes the worker makes", () => {
    const shape = new Uint8Array(made.shape.length);
    const weather = new Uint8Array(made.weather.length);

    expect(unpackCloudNoise(file, shape, weather)).toBe(true);
    expect(Buffer.from(shape).equals(Buffer.from(made.shape))).toBe(true);
    expect(Buffer.from(weather).equals(Buffer.from(made.weather))).toBe(true);
  });

  it("refuses a file of the wrong size", () => {
    const shape = new Uint8Array(made.shape.length);
    const weather = new Uint8Array(made.weather.length);

    expect(unpackCloudNoise(file.subarray(1), shape, weather)).toBe(false);
  });
});
