import { Vector2 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { MapWindow } from "../../src/components/scene/clouds/sunDepth";

const TEXEL = 40000 / 256;
const HALF = 20000 - TEXEL;

function held(window: MapWindow) {
  const centre = new Vector2();
  const half = new Vector2();
  window.held(centre, half);

  return { centre, half };
}

describe("the cloud shadow map's window", () => {
  it("holds all of its country, less a texel, once it's drawn whole", () => {
    const window = new MapWindow();
    window.reset(1000, -3000);
    const { centre, half } = held(window);

    expect(Math.abs(centre.x - 1000)).toBeLessThanOrEqual(TEXEL / 2);
    expect(Math.abs(centre.y + 3000)).toBeLessThanOrEqual(TEXEL / 2);
    expect(half.x).toBeCloseTo(HALF);
    expect(half.y).toBeCloseTo(HALF);
  });

  it("only holds what's in both windows while it moves to the next", () => {
    const window = new MapWindow();
    window.reset(0, 0);
    window.advance(4 * TEXEL, 0);
    const { centre, half } = held(window);

    // From 4 texels in, to where the last window ended.
    expect(centre.x - half.x).toBeCloseTo(-HALF + 4 * TEXEL);
    expect(centre.x + half.x).toBeCloseTo(HALF);
    expect(half.y).toBeCloseTo(HALF);

    window.advance(4 * TEXEL, 0);
    expect(held(window).half.x).toBeCloseTo(HALF);
    expect(held(window).centre.x).toBeCloseTo(4 * TEXEL);
  });

  it("is lost once the camera's jumped past what it can catch up with", () => {
    const window = new MapWindow();
    window.reset(0, 0);

    expect(window.lost(4000, -4000)).toBe(false);
    expect(window.lost(6000, 0)).toBe(true);
    expect(window.lost(0, -6000)).toBe(true);
  });
});
