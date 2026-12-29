import { describe, expect, it } from "vitest";
import { CLEARED, UMBRELLAS } from "../../scripts/cities/wellington/umbrellas";

/** As many triangles as anything this small needs. */
const TRIANGLES = 150;

/** Nearer than this, m, two would be one umbrella listed twice. */
const APART = 2;

describe("umbrellas the survey took for buildings", () => {
  it("each stand somewhere of their own", () => {
    expect(new Set(UMBRELLAS.map(({ id }) => id)).size).toBe(UMBRELLAS.length);

    for (const [i, { id, site }] of UMBRELLAS.entries())
      for (const other of UMBRELLAS.slice(i + 1))
        expect(
          Math.hypot(site[0] - other.site[0], site[1] - other.site[1]),
          id + " and " + other.id
        ).toBeGreaterThan(APART);
  });

  it("are sound, and the size of an umbrella", () => {
    for (const { id, create } of UMBRELLAS) {
      const { solid } = create();
      const { array, count } = solid.getAttribute("position");
      expect(count / 3, id).toBeLessThan(TRIANGLES);

      // One bad number would put it in a tile that never loads.
      for (const { array: values } of Object.values(solid.attributes))
        expect(values.every(Number.isFinite), id).toBe(true);

      const { array: colour } = solid.getAttribute("color");

      expect(
        colour.every((v, i) => v === colour[i - (i % 3)]),
        id + " is grey"
      ).toBe(true);

      let [top, reach] = [0, 0];

      for (let i = 0; i < array.length; i += 3) {
        top = Math.max(top, array[i + 1]);
        reach = Math.max(reach, Math.hypot(array[i], array[i + 2]));
      }

      expect(top, id).toBeGreaterThan(1.9);
      expect(top, id).toBeLessThan(4.5);
      expect(reach, id).toBeGreaterThan(0.8);
      expect(reach, id).toBeLessThan(2.5);
    }
  });

  it("have the whole of their block taken out from over them", () => {
    for (const { id, gone, create } of UMBRELLAS) {
      const [{ outline, high, dark }] = gone!;
      const { array } = create().solid.getAttribute("position");
      expect(dark, id).toBe(true);
      expect(outline.length, id).toBeGreaterThan(3);

      for (let i = 1; i < array.length; i += 3)
        expect(array[i], id).toBeLessThan(high);
    }
  });
});

describe("blocks with nothing in their place", () => {
  it("are small, and none is where an umbrella is", () => {
    for (const { site, gone } of CLEARED) {
      const [{ outline, high, dark }] = gone!;
      expect(dark).toBe(true);
      expect(outline.length).toBeGreaterThan(3);
      expect(high).toBeLessThan(4.5);

      for (const [x, z] of outline) expect(Math.hypot(x, z)).toBeLessThan(2.5);

      for (const { id, site: other } of UMBRELLAS)
        expect(
          Math.hypot(site[0] - other[0], site[1] - other[1]),
          id
        ).toBeGreaterThan(APART);
    }
  });
});
