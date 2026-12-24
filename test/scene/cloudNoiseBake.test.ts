import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DataTexture, RGFormat } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { coverageMapAt } from "../../src/components/scene/clouds/coverage";
import { gunzipSync } from "node:zlib";
import { cloudNoiseBytes, packCloudNoise } from "../../scripts/clouds/noiseGen";
import { unpackCloudNoise } from "../../src/components/scene/clouds/noiseGen";
import bake from "../../src/components/scene/clouds/noiseBake.json";

const sha = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

describe("the baked cloud noise", () => {
  const made = cloudNoiseBytes(bake.size, bake.weatherSize);
  const file = new Uint8Array(readFileSync("public/clouds/noise.bin"));

  it("is of the noise as it's generated now", () => {
    expect(
      sha(gunzipSync(file)),
      "the noise changed: run npx jiti scripts/clouds/bake_noise.ts"
    ).toBe(sha(packCloudNoise(made)));
  });

  it("is the file the bake wrote", () => {
    expect(file.length).toBe(bake.bytes);
    expect(sha(file)).toBe(bake.file);
  });

  it("exposes each texture directly from the decoded buffer", () => {
    const raw = gunzipSync(file);
    const noise = unpackCloudNoise(raw, bake.size, bake.weatherSize);

    expect(noise?.detail.buffer).toBe(raw.buffer);
    expect(Buffer.from(noise!.detail).equals(Buffer.from(made.detail))).toBe(
      true
    );
    expect(noise?.weather.length).toBe(bake.weatherSize ** 2 * 2);
    expect(noise?.body.buffer).toBe(raw.buffer);
    expect(noise?.weather.buffer).toBe(raw.buffer);
    expect(Buffer.from(noise!.body).equals(Buffer.from(made.body))).toBe(true);
    expect(Buffer.from(noise!.weather).equals(Buffer.from(made.weather))).toBe(
      true
    );
  });

  it("refuses a file of the wrong size", () => {
    expect(
      unpackCloudNoise(
        gunzipSync(file).subarray(1),
        bake.size,
        bake.weatherSize
      )
    ).toBeNull();
  });
});

it("samples both weather channels across the repeating seam for rain on the lens", () => {
  const bytes = new Uint8Array([0, 20, 40, 60, 80, 100, 120, 140]);
  const weather = new DataTexture(bytes, 2, 2, RGFormat);
  // The origin sits halfway between the four corners on both scales.
  const { broad, map } = coverageMapAt(weather, 0, 0, { x: 0, y: 0 }, 0);

  expect(broad.r).toBeCloseTo(60 / 255);
  expect(broad.g).toBeCloseTo(80 / 255);
  expect(map).toBeCloseTo((60 / 255 - 0.5) * 1.9 + 0.5);
});
