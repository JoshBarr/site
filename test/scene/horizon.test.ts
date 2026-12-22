import { expect, it } from "vitest";
import {
  BEARINGS,
  CHANNELS,
  radianceAt,
  skyLight,
} from "../../src/components/scene/sky/atmosphere";
import {
  fitHorizon,
  HORIZON_TERMS,
} from "../../src/components/scene/sky/horizon";

// The haze on everything reads the horizon's light as a polynomial in the
// cosine of the bearing from the sun, where the sky reads the model's table.
// They meet at the skyline, so they have to agree.

const through = (visibility: number) => ({
  haze: Math.log(20) / visibility,
  hazeHeight: 900,
});

/** The most the two horizons differ by, of the brightest on it. */
function apart(altitude: number, visibility: number) {
  const light = skyLight(altitude, through(visibility));
  const terms = fitHorizon(light.table);
  const table = light.table.slice();

  for (let i = 0; i < BEARINGS; i++) {
    const cosine = Math.cos((Math.PI * i) / (BEARINGS - 1));

    for (const value of [0, 1, 2])
      table[i * CHANNELS + value] = terms.reduceRight(
        (sum, term) => sum * cosine + term[value],
        0
      );
  }

  const along = (from: typeof light) =>
    Array.from({ length: BEARINGS }, (_, i) =>
      radianceAt(from, altitude, 0, i)
    );

  const sky = along(light);
  const haze = along({ ...light, table });

  return (
    Math.max(...sky.map((value, i) => Math.abs(value - haze[i]))) /
    Math.max(...sky)
  );
}

it("has a term for each power of the cosine, and three values in each", () => {
  const terms = fitHorizon(skyLight(30, through(20_000)).table);

  expect(terms).toHaveLength(HORIZON_TERMS);

  for (const term of terms) {
    expect(term).toHaveLength(3);
    expect(term.every(Number.isFinite)).toBe(true);
  }
});

it.each([1000, 9000, 40_000])(
  "meets the sky's own light along the horizon in %i m of visibility",
  (visibility) => {
    for (const altitude of [2, 7, 20, 50, 72])
      expect(apart(altitude, visibility)).toBeLessThan(0.006);

    for (const altitude of [-6, -4, -2, 0])
      expect(apart(altitude, visibility)).toBeLessThan(0.02);
  }
);
