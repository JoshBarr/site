import { describe, expect, it } from "vitest";
import {
  shadowCards,
  cardGeometry,
} from "../../src/components/scene/trees/cards";

describe("tree impostor cards", () => {
  it("keeps nearby and low-sun shadows and caps distant casters at the visible count", () => {
    expect(shadowCards(100, 80, 0, 1000, 1)).toBe(80);
    expect(shadowCards(100, 80, 2000, 1000, 1)).toBe(25);
    expect(shadowCards(100, 80, 2000, 1000, 0.2)).toBe(80);
    expect(shadowCards(100, 80, 2000, 2000, 1)).toBe(80);
    expect(shadowCards(100, 0, 2000, 1000, 1)).toBe(0);
  });

  it("draws one quad for the camera and shadow passes", () => {
    const card = cardGeometry();
    expect(card.attributes.corner.count).toBe(4);
    expect(Array.from(card.index!.array)).toEqual([0, 1, 2, 0, 2, 3]);
    card.dispose();
  });
});
