import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vitest";
import { decodeStreet } from "../../scripts/traffic/surveyGeometry";
import { Asphalt } from "../../src/components/scene/traffic/surface";
import { buildStreets } from "../../src/components/scene/traffic/streets";

const root = "public/roads/wellington";

const { survey } = JSON.parse(readFileSync(root + "/manifest.json", "utf8"));

/** A square's seal and its other streets, as they're drawn. */
function open(key: string) {
  const raw = gunzipSync(readFileSync(`${root}/streets/${key}.bin`));
  const { data, geo } = decodeStreet(new Uint8Array(raw).buffer, key);
  const seal = new Asphalt();
  seal.add(geo);
  const streets = new Asphalt();
  streets.add(buildStreets(data).geometry);

  return { data, seal, streets };
}

/** The surface there near `level`, m, or nothing: it hands back what it's given. */
function height(surface: Asphalt, x: number, z: number, level: number) {
  const y = surface.height(x, z, level);

  return y === level ? undefined : y;
}

it("runs the regional streets onto the council's seal without a step", () => {
  const steps: number[] = [];

  for (const key of survey.streets) {
    const { data, seal, streets } = open(key);

    for (const { rows } of data.roads) {
      const last = rows.length - 9;

      if (last < 9) continue;

      for (const [end, inner] of [
        [0, 9],
        [last, last - 9],
      ]) {
        const [x, z] = [rows[end] / 10, rows[end + 1] / 10];
        const [dx, dz] = [x - rows[inner] / 10, z - rows[inner + 1] / 10];
        const length = Math.hypot(dx, dz) || 1;
        const level = (rows[end + 5] / 100) * 1.15;

        const at = (surface: Asphalt, on: number) =>
          height(
            surface,
            x + (dx / length) * on,
            z + (dz / length) * on,
            level
          );

        const before = at(streets, -0.3);
        const after = at(seal, 0.5);

        // Further apart, one's over the other.
        if (before && after && Math.abs(before - after) < 3)
          steps.push(Math.abs(before - after));
      }
    }
  }

  expect(steps.length).toBeGreaterThan(200);
  expect(steps.filter((step) => step > 0.2).length).toBeLessThan(12);
});
