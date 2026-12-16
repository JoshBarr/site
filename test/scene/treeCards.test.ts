import { describe, expect, it } from "vitest";
import atlas from "../../src/components/scene/trees/impostorBake.json";
import fits from "../../src/components/scene/trees/cardFits.json";
import { TREE_LAYERS } from "../../src/components/scene/trees/impostor";
import {
  cardRange,
  shadowCards,
  corners,
  indices,
  QUAD,
  HEX,
  TRIANGLE,
  stem,
  shoulder,
  crown,
  spread,
  tip,
} from "../../src/components/scene/trees/cards";

describe("tree impostor cards", () => {
  it("keeps nearby and low-sun shadows and caps distant casters at the visible count", () => {
    expect(shadowCards(100, 80, 0, 1000, 1)).toBe(80);
    expect(shadowCards(100, 80, 2000, 1000, 1)).toBe(25);
    expect(shadowCards(100, 80, 2000, 1000, 0.2)).toBe(80);
    expect(shadowCards(100, 80, 2000, 2000, 1)).toBe(80);
    expect(shadowCards(100, 0, 2000, 1000, 1)).toBe(0);
  });

  it("switches each tier independently at 18 pixels", () => {
    for (const hex of [false, true]) {
      for (const triangle of [false, true]) {
        expect(cardRange(17.99, hex, triangle)).toBe(
          triangle ? TRIANGLE : QUAD
        );
        expect(cardRange(18, hex, triangle)).toBe(hex ? HEX : QUAD);
      }
    }
  });

  it("keeps the quad first and draws each polygon front-facing at its fitted area", () => {
    expect(QUAD.first).toBe(0);

    for (const [range, vertices, area] of [
      [QUAD, 4, 4],
      [HEX, 6, (stem + crown) * (1 + shoulder) + 2 * crown * (1 - shoulder)],
      [TRIANGLE, 3, spread * (1 - tip)],
    ] as const) {
      const draw = indices.slice(range.first, range.first + range.count);
      expect(new Set(draw).size).toBe(vertices);
      let sum = 0;

      for (let i = 0; i < draw.length; i += 3) {
        const a = 2 * draw[i],
          b = 2 * draw[i + 1],
          c = 2 * draw[i + 2];

        const twice =
          (corners[b] - corners[a]) * (corners[c + 1] - corners[a + 1]) -
          (corners[c] - corners[a]) * (corners[b + 1] - corners[a + 1]);

        expect(twice).toBeGreaterThan(0);
        sum += twice / 2;
      }

      expect(sum).toBeCloseTo(area, 5);
    }
  });
});

describe("baked four-vertex fits", () => {
  it("matches the atlas used by the scene", () => {
    expect(fits.source, "run npx jiti scripts/trees/fitCards.ts").toBe(
      atlas.source
    );
  });

  for (const mode of ["rect", "trapezoid", "fitted"] as const) {
    it(`keeps every ${mode} in the original card and facing the camera`, () => {
      expect(fits[mode]).toHaveLength(TREE_LAYERS * fits.bands);

      for (const row of fits[mode]) {
        expect(row).toHaveLength(8);
        expect(Math.max(...row.map(Math.abs))).toBeLessThanOrEqual(1000);

        for (let i = 0; i < 8; i += 2) {
          const j = (i + 2) % 8;
          const k = (i + 4) % 8;
          expect(
            (row[j] - row[i]) * (row[k + 1] - row[i + 1]) -
              (row[j + 1] - row[i + 1]) * (row[k] - row[i])
          ).toBeGreaterThan(0);
        }

        if (mode !== "fitted") {
          expect(row[1]).toBe(row[3]);
          expect(row[5]).toBe(row[7]);
          expect(row[0]).toBe(-row[2]);
          expect(row[4]).toBe(-row[6]);
        }

        if (mode === "rect") expect(row[2]).toBe(row[4]);
      }
    });
  }
});
