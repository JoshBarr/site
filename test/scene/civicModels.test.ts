import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import type { BufferGeometry } from "three/webgpu";
import { CIVIC } from "../../scripts/cities/wellington/civic";
import { fill } from "../../scripts/cities/wellington/civic/glass";
import { PaneBuilder } from "../../scripts/cities/wellington/civic/shapes";
import { MONUMENTS } from "../../scripts/cities/wellington/monuments";
import { ModelBuilder } from "../../src/components/scene/models/builder";

/** How far outside its outline a model can reach, m: a canopy, or a sign by the road. */
const REACH = 60;

/**
 * The same for what's taken out, m. The furthest is the old Wakefield
 * Hospital, which went on well past the new one built in front of it.
 */
const CLEARED = 85;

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

/** How far a monument goes from its middle, m: a footbridge the furthest. */
const AROUND = 50;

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
      // The details bake stops on a part with nothing in it.
      expect(panes?.count).not.toBe(0);
      const triangles = (place.count + (panes?.count ?? 0)) / 3;
      expect(triangles).toBeGreaterThan(100);
      expect(triangles).toBeLessThan(instead === "building" ? WHOLE : PART);

      expectSound({ solid, glass });

      const { ring } = sites.find((s) => s.osm === osm)!;
      const xs = ring.map(([e]) => e - east);
      const zs = ring.map(([, n]) => north - n);

      const near = (x: number, z: number, reach: number) =>
        x > Math.min(...xs) - reach &&
        x < Math.max(...xs) + reach &&
        z > Math.min(...zs) - reach &&
        z < Math.max(...zs) + reach;

      for (let i = 0; i < place.count; i++)
        if (!near(place.getX(i), place.getZ(i), REACH))
          throw Error("Out of place at " + [place.getX(i), place.getZ(i)]);

      for (const { outline, high } of gone) {
        expect(outline.length).toBeGreaterThan(2);
        expect(outline.every(([x, z]) => near(x, z, CLEARED))).toBe(true);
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

describe("a room behind a glass wall", () => {
  /** A wall 10 m along x, looking south, with glass across it. */
  const opening: Parameters<typeof fill>[2] = {
    at: [0, 0],
    right: [1, 0],
    width: 10,
    foot: 0,
    roof: [4, 4],
    deep: 0.6,
    ends: [0.6, 6],
    panes: [[0.1, 9.9, 0.1, 3.4]],
    doors: [],
  };

  it("goes no further back at each end than the building does there", () => {
    const solid = new ModelBuilder();
    fill(solid, new PaneBuilder(), opening, {});
    const place = solid.build().getAttribute("position");
    let deepest = 0;

    for (let i = 0; i < place.count; i++) {
      const [x, back] = [place.getX(i), -place.getZ(i)];
      expect(back).toBeLessThan(0.6 + 0.54 * x + 0.05);
      deepest = Math.max(deepest, back);
    }

    expect(deepest).toBeCloseTo(6);
  });

  it("stays inside Rutherford House's point", async () => {
    const tiles: Record<
      string,
      { at: number[]; roof: number[]; panes: number[][]; ends?: number[] }[]
    > = JSON.parse(
      await readFile("scripts/buildings/fronts/glass.json", "utf8")
    );

    // The two walls meet there at under 60 degrees.
    const own = tiles["7/65/62"].filter(
      ({ at: [x, z] }) => Math.hypot(x - 997.7, z + 709.3) < 1
    );

    expect(own.length).toBeGreaterThan(0);
    expect(Math.min(...own.map(({ ends }) => ends?.[0] ?? 9))).toBeLessThan(1);

    // Its roof dips to 11 m up halfway along the glass that reaches it.
    const under = own.filter(({ panes }) => panes.some(([, , , y]) => y > 11));
    expect(under).toHaveLength(1);
    const [{ roof }] = under;
    expect((roof[0] + roof[1]) / 2).toBeLessThan(11);
  });
});
