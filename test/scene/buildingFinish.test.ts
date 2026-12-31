import { decodeSurvey as decodeTile } from "../../scripts/buildings/prepare";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import type { BuildingsManifest } from "../../src/components/scene/buildings/manifest";
import {
  shadeFor,
  shadeOfBlock,
} from "../../src/components/scene/buildings/material";
import { nearestTo, peaksOf } from "../../src/components/scene/buildings/peaks";
import {
  HAS_TOWER,
  HAS_TRIM,
  HAS_WINDOWS,
} from "../../src/components/scene/buildings/plainFirst";
import { TOWER_ROWS } from "../../src/components/scene/buildings/seed";

// How little of its façades a tile can be shaded with goes by how near its
// nearest building is, which mustn't ever be put further off than it is.

const extent = { minX: 0, minZ: 0, maxX: 800, maxZ: 800 };

/** Two triangles: a low roof by the corner, and a tower's across the tile. */
const position = Float32Array.from([
  10, 5, 10, 20, 8, 10, 10, 5, 20, 450, 90, 450, 650, 90, 450, 450, 90, 480,
]);

const extra = new Uint16Array(24);

extra.fill(TOWER_ROWS + 1, 12);

const peaks = peaksOf(position, extra, [0, 1, 2, 3, 4, 5], extent);

it("measures to the building under the eye, not the tile's tallest", () => {
  const low = nearestTo({ x: 15, y: 108, z: 15 }, peaks, extent);
  expect(low.any).toBeCloseTo(100);
  // The tower's in the squares from 400 m east and south.
  expect(low.towers).toBeCloseTo(Math.hypot(385, 385, 18));

  // Over the middle of its long roof, with none of its corners in the square.
  const over = nearestTo({ x: 550, y: 100, z: 460 }, peaks, extent);
  expect(over.any).toBeCloseTo(10);
  expect(over.towers).toBeCloseTo(10);
});

it("is never further than a real tile's nearest corner", async () => {
  const manifest: BuildingsManifest = JSON.parse(
    await readFile("public/buildings/manifest.json", "utf8")
  );

  const level = manifest.levels.find((l) => l.level === 7)!;
  const entry = level.tiles.find((t) => t[0] === 65 && t[1] === 64)!;
  const [, , minX, minZ, maxX, maxZ] = entry;
  const tile = { minX, minZ, maxX, maxZ, encoding: manifest.encoding };

  const { data } = await decodeTile(
    new Uint8Array(await readFile("public/buildings/7/65/64.bin")).buffer,
    tile
  );

  const p = data!.position;

  for (let i = 0; i < 40; i++) {
    const eye = {
      x: minX + ((i * 0.37) % 1.6) * (maxX - minX),
      y: 20 + i * 12,
      z: minZ + ((i * 0.61) % 1.4) * (maxZ - minZ),
    };

    let corner = Infinity;

    for (let v = 0; v < p.length; v += 3)
      corner = Math.min(
        corner,
        Math.hypot(p[v] - eye.x, p[v + 1] - eye.y, p[v + 2] - eye.z)
      );

    expect(nearestTo(eye, data!.peaks!, tile).any).toBeLessThanOrEqual(corner);
  }
});

describe("the least shader that shows all of a tile", () => {
  const by = { night: true, spilling: false, floodlit: false };
  const off = (any: number, towers = Infinity) => ({ any, towers });

  it("keeps every part of the façade until it's faded out", () => {
    expect(shadeFor(off(94), by)).toBeUndefined();
    expect(shadeFor(off(96), by)).toBe("plain");
    // Street light reaches further, when there is any.
    const lit = { ...by, spilling: true };
    expect(shadeFor(off(94), lit)).toBeUndefined();
    expect(shadeFor(off(96), lit)).toBe("lamplit");
    expect(shadeFor(off(96), { ...lit, floodlit: true })).toBeUndefined();
    expect(shadeFor(off(96), { ...lit, night: false })).toBeUndefined();
    expect(shadeFor(off(163), lit)).toBe("plain");
    expect(shadeFor(off(241), lit)).toBe("distant");
    expect(shadeFor(off(241, 500), lit)).toBe("plain");
    expect(shadeFor(off(641, 641), lit)).toBe("distant");
  });

  it("leaves a wall's shine out by moonlight, not while the sun sets", () => {
    const moon = { ...by, moonlit: true };
    expect(shadeFor(off(241), by)).toBe("distant");
    expect(shadeFor(off(241), moon)).toBe("moonlit");
    // Nearer ones have it whatever the light.
    expect(shadeFor(off(96), moon)).toBe("plain");
    expect(shadeFor(off(241), { ...moon, night: false })).toBe("bare");
    expect(shadeFor(off(9000), { ...moon, floodlit: true })).toBe("floodlit");
  });

  it("leaves the night's lights out by day", () => {
    const day = { ...by, night: false };
    expect(shadeFor(off(94), day)).toBeUndefined();
    expect(shadeFor(off(96), day)).toBe("daylit");
    expect(shadeFor(off(241), day)).toBe("bare");
  });

  it("keeps a floodlit landmark's lights at any distance", () => {
    const hero = { ...by, floodlit: true };
    expect(shadeFor(off(50), hero)).toBeUndefined();
    expect(shadeFor(off(200), hero)).toBe("floodlit");
    expect(shadeFor(off(9000), hero)).toBe("floodlit");
  });
});

describe("the least shader for one block of a tile", () => {
  const day = { night: false, spilling: false, floodlit: false };
  const night = { ...day, night: true, moonlit: true };

  it("has no window code in it where there are no windows", () => {
    for (const by of [day, night]) {
      expect(shadeOfBlock(96, 0, undefined, by)).toBe("bare");
      expect(shadeOfBlock(900, 0, "daylit", by)).toBe("bare");
    }

    expect(shadeOfBlock(900, 0, "moonlit", night)).toBe("bare");
  });

  it("keeps the cladding, the street's light and a landmark's on any of them", () => {
    expect(shadeOfBlock(94, 0, undefined, day)).toBeUndefined();
    const lit = { ...night, spilling: true };
    expect(shadeOfBlock(96, 0, undefined, lit)).toBe("lamplit");
    const hero = { ...night, floodlit: true };
    expect(shadeOfBlock(200, 0, "plain", hero)).toBe("floodlit");
    expect(shadeOfBlock(9000, 0, "moonlit", hero)).toBe("floodlit");
  });

  it("shows windows as far as they can be seen, and towers' further", () => {
    expect(shadeOfBlock(239, HAS_WINDOWS, "daylit", day)).toBe("daylit");
    expect(shadeOfBlock(241, HAS_WINDOWS, "daylit", day)).toBe("bare");
    expect(shadeOfBlock(241, HAS_TOWER, "daylit", day)).toBe("daylit");
    expect(shadeOfBlock(641, HAS_TOWER, "daylit", day)).toBe("bare");
    // By night they have their lights on however far off.
    expect(shadeOfBlock(241, HAS_WINDOWS, "plain", night)).toBe("moonlit");
    expect(shadeOfBlock(900, HAS_WINDOWS, "moonlit", night)).toBe("moonlit");
  });

  it("has all of a tile's boards as its nearest, however far across it they are", () => {
    for (const whole of [undefined, "lamplit", "plain", "moonlit"] as const)
      expect(shadeOfBlock(600, HAS_TRIM, whole, night)).toBe(whole);

    // And with a landmark's lights on them, as shadeFor has it for the tile.
    const hero = { ...night, spilling: true, floodlit: true };

    for (const any of [50, 150, 230, 900]) {
      const off = { any, towers: Infinity };
      const whole = shadeFor(off, { ...hero, floodlit: false });

      expect(shadeOfBlock(900, HAS_TRIM | HAS_WINDOWS, whole, hero)).toBe(
        shadeFor(off, hero)
      );
    }
  });
});
