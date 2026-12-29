import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import type { BufferGeometry } from "three/webgpu";
import { CIVIC } from "../../scripts/cities/wellington/civic";
import { MONUMENTS } from "../../scripts/cities/wellington/monuments";

/** How far outside its outline a model can reach, m: a canopy, or a sign by the road. */
const REACH = 60;

/**
 * Triangles: a part's added to a block, and a whole building has none. All of
 * them in view cost 0.5–0.8 ms a frame on an M1, at Parliament and downtown.
 */
const PART = 12_000;
const WHOLE = 35_000;

/**
 * How far under the ground at its middle a part taken out can end, m. The one
 * furthest down is the verandah at Whitcoulls, whose back is up on The Terrace.
 */
const DOWNHILL = -8;

/** How far a monument goes from its middle, m. */
const AROUND = 40;

/** Real numbers in every attribute, and every colour a grey. */
function expectSound({
  solid,
  glass,
}: {
  solid: BufferGeometry;
  glass?: BufferGeometry;
}) {
  // One bad number would put it in a tile that never loads.
  for (const shape of [solid, glass])
    for (const { array } of Object.values(shape?.attributes ?? {}))
      expect(array.every(Number.isFinite)).toBe(true);

  // The scene is grey, but for what moves.
  const { array: colour } = solid.getAttribute("color");
  let tinted = 0;

  for (let i = 0; i < colour.length; i += 3)
    if (colour[i] !== colour[i + 1] || colour[i] !== colour[i + 2]) tinted++;
  expect(tinted).toBe(0);
}

interface Site {
  osm: number;
  ring: [number, number][];
}

const sites: Site[] = JSON.parse(
  await readFile("scripts/buildings/fronts/public.json", "utf8")
);

describe("public buildings modelled by hand", () => {
  it("are each one building", () => {
    expect(new Set(CIVIC.map(({ id }) => id)).size).toBe(CIVIC.length);
    expect(new Set(CIVIC.map(({ osm }) => osm)).size).toBe(CIVIC.length);
  });

  it.each(CIVIC.map((civic) => [civic.name, civic] as const))(
    "%s is sound",
    (_, { osm, site: [east, north], instead, gone = [], create }) => {
      const { solid, glass } = create();
      const place = solid.getAttribute("position");
      const panes = glass?.getAttribute("position");
      const triangles = (place.count + (panes?.count ?? 0)) / 3;
      expect(triangles).toBeGreaterThan(100);
      expect(triangles).toBeLessThan(instead === "building" ? WHOLE : PART);

      expectSound({ solid, glass });

      const { ring } = sites.find((s) => s.osm === osm)!;
      const xs = ring.map(([e]) => e - east);
      const zs = ring.map(([, n]) => north - n);

      const near = (x: number, z: number) =>
        x > Math.min(...xs) - REACH &&
        x < Math.max(...xs) + REACH &&
        z > Math.min(...zs) - REACH &&
        z < Math.max(...zs) + REACH;

      for (let i = 0; i < place.count; i++)
        if (!near(place.getX(i), place.getZ(i)))
          throw Error("Out of place at " + [place.getX(i), place.getZ(i)]);

      for (const { outline, high } of gone) {
        expect(outline.length).toBeGreaterThan(2);
        expect(outline.every(([x, z]) => near(x, z))).toBe(true);
        expect(high).toBeGreaterThan(DOWNHILL);
      }
    }
  );
});

describe("monuments", () => {
  it("each have a name of their own", () => {
    const ids = [...CIVIC, ...MONUMENTS].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("are sound", () => {
    for (const { name, create } of MONUMENTS) {
      const { solid, glass } = create();
      const { array, count } = solid.getAttribute("position");
      expect(count / 3, name).toBeGreaterThan(20);
      expect(count / 3, name).toBeLessThan(PART);
      expectSound({ solid, glass });

      expect(
        array.every((v, i) => i % 3 === 1 || Math.abs(v) < AROUND),
        name
      ).toBe(true);
    }
  });
});
