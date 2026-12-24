import { describe, expect, it } from "vitest";
import {
  NOISE_SIZE,
  noiseTexels,
} from "../../src/components/scene/traffic/sealNoise";

const texels = noiseTexels();

const at = (x: number, y: number, which: number) =>
  texels[
    (((y + NOISE_SIZE) % NOISE_SIZE) * NOISE_SIZE +
      ((x + NOISE_SIZE) % NOISE_SIZE)) *
      2 +
      which
  ];

describe("the noise in a road's seal", () => {
  it.each([0, 1])("is level on the whole (%i)", (which) => {
    let sum = 0;
    let square = 0;

    for (let i = which; i < texels.length; i += 2) {
      const value = (texels[i] - 127.5) / 127.5;
      sum += value;
      square += value * value;
    }

    const count = texels.length / 2;

    expect(Math.abs(sum / count)).toBeLessThan(0.01);
    expect(Math.sqrt(square / count)).toBeGreaterThan(0.2);
    expect(Math.sqrt(square / count)).toBeLessThan(0.5);
  });

  it("repeats without a seam", () => {
    const steps = (x: number) => {
      let sum = 0;

      for (let y = 0; y < NOISE_SIZE; y++)
        sum += Math.abs(at(x, y, 0) - at(x - 1, y, 0));

      return sum / NOISE_SIZE;
    };

    const inside = Array.from({ length: 15 }, (_, i) => steps((i + 1) * 16));

    expect(steps(0)).toBeLessThan(Math.max(...inside) * 1.2);
    expect(steps(0)).toBeGreaterThan(Math.min(...inside) * 0.8);
  });
});
