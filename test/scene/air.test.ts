import { Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import {
  atEye,
  integrate,
  join,
  segment,
  through,
} from "../../src/components/scene/air/transport";
import {
  hazeHeight,
  hazeTransmittanceBetween,
} from "../../src/components/scene/haze";

const black = [0, 0, 0] as const;
const grey = [0.18, 0.18, 0.18] as const;

function close(
  actual: readonly number[],
  expected: readonly number[],
  digits = 12
) {
  for (let i = 0; i < 3; i++) {
    expect(actual[i]).toBeCloseTo(expected[i], digits);
  }
}

describe("linear light along a ray", () => {
  it("passes clear rays, stops at a surface and preserves a luminous point", () => {
    const clear = segment(4000, 0, black);
    const wall = { light: grey, transmission: 0 };
    const lamp = { light: [8, 4, 2] as const, transmission: 1 };
    const fog = segment(10, Math.log(2) / 10, [0.01, 0.02, 0.03]);

    expect(join(clear, wall)).toEqual(wall);
    expect(join(wall, lamp)).toEqual(wall);
    const near = join(fog, lamp);
    const far = join(lamp, wall);
    const both = join(near, wall);
    close(both.light, join(fog, far).light);
    close(both.light, through(fog, [8.18, 4.18, 2.18]));
    expect(both.transmission).toBe(0);
    expect(join(lamp, fog).light[0] - near.light[0]).toBeCloseTo(4);
  });

  it.each([0, 1e-20, 0.005, 1])(
    "is independent of the split at extinction %g/m",
    (extinction) => {
      const fog = (length: number) =>
        segment(length, extinction, [0.03, 0.04, 0.02]);

      const whole = fog(1000);

      for (const cut of [0, 0.1, 13, 500, 999, 1000]) {
        const split = join(fog(cut), fog(1000 - cut));
        expect(split.transmission).toBeCloseTo(whole.transmission, 12);
        close(through(split, grey), through(whole, grey));
      }

      if (extinction < 1e-19) close(whole.light, [30, 40, 20]);
    }
  );
});

describe("air and cloud overlap", () => {
  const air = {
    enter: 0,
    exit: 100,
    extinction: 0.01,
    source: [0.01, 0, 0] as const,
  };

  const cloud = {
    enter: 20,
    exit: 60,
    extinction: 0.03,
    source: [0, 0, 0.03] as const,
  };

  const ridge = { kind: "surface", distance: 10, radiance: grey } as const;

  it("rejects invalid boundaries and treats a surface at the eye as visible", () => {
    for (const distance of [-1, Infinity, NaN]) {
      expect(() => integrate(distance, [air])).toThrow(RangeError);
      expect(() => segment(distance, 0, black)).toThrow(RangeError);
      expect(() => segment(1, distance, black)).toThrow(RangeError);
    }

    for (const exit of [10, Infinity, NaN]) {
      expect(() => integrate(100, [{ ...cloud, exit }])).toThrow(RangeError);
    }

    const behind = { ...cloud, enter: -20, exit: -10 };
    expect(atEye(ridge, [behind])).toEqual(grey);
    expect(atEye({ ...ridge, distance: 0 }, [air])).toEqual(grey);
  });

  it("clips a cloud behind a ridge and clips the far side at a hit inside it", () => {
    expect(atEye(ridge, [cloud, air])).toEqual(atEye(ridge, [air]));
    const hit = integrate(30, [cloud, air]);
    const front = Math.exp(-0.2);
    const mixed = 1 - Math.exp(-0.4);

    expect(hit.transmission).toBeCloseTo(Math.exp(-0.6), 12);
    close(hit.light, [
      1 - front + (front * mixed) / 4,
      0,
      (front * mixed * 3) / 4,
    ]);
  });

  it("combines rates inside the cloud between two stretches of clear air", () => {
    const path = integrate(100, [cloud, air]);
    expect(path).toEqual(integrate(100, [air, cloud]));
    expect(path.transmission).toBeCloseTo(Math.exp(-2.2), 12);
    const front = Math.exp(-0.2);
    const throughDeck = Math.exp(-1.6);
    const rear = Math.exp(-0.4);

    close(path.light, [
      1 -
        front +
        (front * (1 - throughDeck)) / 4 +
        front * throughDeck * (1 - rear),
      0,
      (front * (1 - throughDeck) * 3) / 4,
    ]);
  });

  it("starts inside a deck and preserves the atmosphere beyond the sky boundary", () => {
    const sky = { kind: "sky", distance: 20, radiance: [2, 3, 4] } as const;
    const deck = { ...cloud, enter: -10 };
    const t = Math.exp(-0.6);

    expect(atEye(sky, [])).toEqual(sky.radiance);
    close(atEye(sky, [deck]), [2 * t, 3 * t, 4 * t + (1 - t)]);
  });

  it("never re-applies or inverts air already baked into a forward pixel", () => {
    const dense = { ...air, extinction: 10 };
    const pixel = atEye(ridge, [dense]);

    expect(pixel[0]).toBeCloseTo(0.001, 12);
    expect(atEye({ kind: "fogged", radiance: pixel }, [air, cloud])).toEqual(
      pixel
    );
  });

  it.each([0, 1e-8, 0.5, 1])(
    "keeps the far sheet at its own depth through a near opacity of %g",
    (opacity) => {
      const haze = (length: number) =>
        segment(length, air.extinction, air.source);

      const near = {
        light: [0, opacity, 0] as const,
        transmission: 1 - opacity,
      };

      const far = { light: [0, 0, 0.7] as const, transmission: 0.3 };
      const reference = [haze(20), near, haze(60), far, haze(20)].reduce(join);
      const fogged = through(haze(100), grey);

      // Each sheet replaces just its share of the already-fogged pixel.
      const layer = (
        distance: number,
        source: readonly [number, number, number],
        weight: number
      ) => {
        const [r, g, b] = through(haze(distance), source);

        return {
          light: [r * weight, g * weight, b * weight] as const,
          transmission: 1 - weight,
        };
      };

      const weather = join(
        layer(20, [0, 1, 0], opacity),
        layer(80, [0, 0, 1], 0.7)
      );

      close(through(weather, fogged), through(reference, grey));
    }
  );
});

it.each([
  [0, 0],
  [900, 900.01],
  [900, 100],
  [900, 1800],
  [100, -50],
])("matches forward fog for a grey card from %im to %im", (start, end) => {
  const eye = new Vector3(0, start, 0);
  const point = new Vector3(0, end, -4000);
  const density = 1e-4;
  const t = hazeTransmittanceBetween(eye, point, density);
  const source = [0.9, 0.7, 0.6] as const;
  const length = eye.distanceTo(point);
  const step = length / 32;
  let path = integrate(0, []);

  for (let i = 0; i < 32; i++) {
    const u = (i + 0.5) / 32;
    const height = (1 - u) * Math.max(0, start) + u * Math.max(0, end);
    const k = density * Math.exp(-height / hazeHeight.value);
    path = join(
      path,
      segment(step, k, [source[0] * k, source[1] * k, source[2] * k])
    );
  }

  expect(path.transmission).toBeCloseTo(t, 4);
  close(
    through(path, grey),
    source.map((c) => 0.18 * t + c * (1 - t)),
    4
  );
});
