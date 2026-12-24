// Generate the normalized source channels before combining the three erosion octaves.
import type { CloudNoiseBytes } from "../../src/components/scene/clouds/noiseGen";
// shape.r  Perlin-Worley: billowy cloud bodies
// shape.g/b/a  Worley at rising frequencies: erosion detail
// weather.r/g  Perlin FBM at two scales: where clouds are, and variety

import {
  clamp01,
  normalise,
  perlin,
  remap,
  worley,
} from "../../src/components/scene/noise";

function worleyFbm(base: number, seed: number) {
  const coarse = worley(base, seed);
  const medium = worley(base * 2, seed + 1);
  const fine = worley(base * 4, seed + 2);

  return (u: number, v: number, w: number) =>
    coarse(u * base, v * base, w * base) * 0.625 +
    medium(u * base * 2, v * base * 2, w * base * 2) * 0.25 +
    fine(u * base * 4, v * base * 4, w * base * 4) * 0.125;
}

function generateShape(size: number) {
  const body = worleyFbm(4, 100);
  const green = worleyFbm(4, 200);
  const blue = worleyFbm(8, 300);
  const alpha = worleyFbm(16, 400);
  const octaves = Array.from({ length: 3 }, (_, o) => perlin(4 << o, 11 + o));
  const data = new Uint8Array(size * size * size * 4);

  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const v = y / size;
        const w = z / size;

        let p = 0;
        let amplitude = 0.5;

        for (
          let o = 0, f = 4;
          o < octaves.length;
          o++, f *= 2, amplitude *= 0.5
        ) {
          p += amplitude * octaves[o](u * f, v * f, w * f);
        }

        p = clamp01(p * 0.9 + 0.5);

        const billows = body(u, v, w);
        const perlinWorley = clamp01(remap(p, 0, 1, billows - 1, 1));

        const i = ((z * size + y) * size + x) * 4;
        data[i] = perlinWorley * 255;
        data[i + 1] = green(u, v, w) * 255;
        data[i + 2] = blue(u, v, w) * 255;
        data[i + 3] = alpha(u, v, w) * 255;
      }
    }
  }

  return data;
}

function generateWeather(size: number) {
  const data = new Uint8Array(size * size * 2);

  const fbm = (base: number, count: number, seed: number) => {
    const octaves = Array.from({ length: count }, (_, o) =>
      perlin(base << o, seed + o)
    );

    return (u: number, v: number) => {
      let total = 0;
      let amplitude = 0.5;

      for (let o = 0, f = base; o < count; o++, f *= 2, amplitude *= 0.5) {
        total += amplitude * octaves[o](u * f, v * f, 0.5);
      }

      return clamp01(total * 1.1 + 0.5);
    };
  };

  const cover = fbm(4, 5, 500);
  const variety = fbm(2, 4, 600);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const i = (y * size + x) * 2;
      data[i] = cover(u, v) * 255;
      data[i + 1] = variety(u, v) * 255;
    }
  }

  return data;
}

export function cloudNoiseBytes(
  size: number,
  weatherSize: number
): CloudNoiseBytes {
  const shape = normalise(generateShape(size), [0, 1, 2, 3]);
  const body = new Uint8Array(size ** 3);
  const detail = new Uint8Array(body.length);

  for (let i = 0; i < body.length; i++) {
    const j = i * 4;
    body[i] = shape[j];
    detail[i] = Math.round(
      shape[j + 1] * 0.625 + shape[j + 2] * 0.25 + shape[j + 3] * 0.125
    );
  }

  const weather = normalise(generateWeather(weatherSize), [0, 1], 2);

  return { body, detail, weather };
}

export function packCloudNoise({ body, detail, weather }: CloudNoiseBytes) {
  const file = new Uint8Array(body.length + detail.length + weather.length);
  file.set(body);
  file.set(detail, body.length);
  file.set(weather, body.length + detail.length);

  return file;
}
