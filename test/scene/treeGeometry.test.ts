import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { shrubs } from "../../src/components/scene/vegetation/shrubs";
import {
  PLANT_BYTES,
  bakePlant,
  cardMaterial,
  plantCards,
} from "../../src/components/scene/vegetation/cards";

describe("low canopy", () => {
  const atlas = gunzipSync(readFileSync("public/trees/shrubs/atlas.bin"));

  for (const [i, species] of shrubs.entries()) {
    it(
      "fits the " + species.name + " mesh inside the two-triangle impostor",
      () => {
        const geometry = species.geometry();
        const p = geometry.getAttribute("position");

        let radius = 0,
          high = -Infinity,
          low = Infinity;

        for (let i = 0; i < p.count; i++) {
          radius = Math.max(radius, Math.hypot(p.getX(i), p.getZ(i)));
          low = Math.min(low, p.getY(i));
          high = Math.max(high, p.getY(i));
        }

        expect(low).toBeLessThan(0);
        expect(low).toBeGreaterThanOrEqual(-species.root);
        expect(high + species.root).toBeLessThanOrEqual(species.height);
        expect(radius).toBeLessThanOrEqual(species.radius);
        const frames = atlas.subarray(i * PLANT_BYTES, (i + 1) * PLANT_BYTES);
        expect(frames.equals(bakePlant(geometry, species))).toBe(true);
        const cards = cardMaterial(species, frames);
        const { mesh } = plantCards(cards.material, 1);
        expect(mesh.geometry.index?.count).toBe(6);
        expect(mesh.material.maskShadowNode).toBeTruthy();
        mesh.geometry.dispose();
        cards.dispose();
        geometry.dispose();
      }
    );
  }
});
