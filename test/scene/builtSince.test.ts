import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { signedArea } from "../../scripts/buildings/roofs.mjs";
import { BUILT, isGone, withoutLost } from "../../scripts/buildings/since.mjs";

type Point = [number, number];

const since: {
  gone: string[];
  cut: { key: string; outline: Point[] }[];
  built: [number, number, number[], number[]?][];
} = JSON.parse(readFileSync("scripts/buildings/since.json", "utf8"));

/** Plan area of triangles as e, n, h, e, n, h…, from a corner near by. */
function plan(soup: number[], [e, n]: Point) {
  let sum = 0;

  for (let i = 0; i < soup.length; i += 9) {
    const ring = [0, 3, 6].map((k) => [soup[i + k] - e, soup[i + k + 1] - n]);
    sum += Math.abs(signedArea(ring));
  }

  return sum;
}

describe("What's been built and taken down since the council's models", () => {
  it("takes down each listed building once", () => {
    expect(new Set(since.gone).size).toBe(since.gone.length);
    expect(isGone(since.gone[0])).toBe(true);
    expect(isGone("w0@0,0")).toBe(false);
  });

  it("builds on outlines that run anticlockwise, each with its own id", () => {
    expect(new Set(BUILT.map(([id]: [number]) => id)).size).toBe(BUILT.length);

    for (const [id, height, flat] of since.built) {
      const ring: number[][] = [];

      for (let i = 0; i < flat.length; i += 2) {
        ring.push([flat[i] - flat[0], flat[i + 1] - flat[1]]);
      }

      expect(signedArea(ring), `${id}`).toBeGreaterThan(2.5);
      expect(height, `${id}`).toBeGreaterThan(1.5);
    }
  });

  it("cuts a lost wing out of a roof and leaves the rest on its slope", () => {
    for (const { key, outline } of since.cut) {
      const [e, n] = outline[0];
      const at = (x: number, y: number) => [e + x, n + y, 5 + x / 10];

      const roof = [
        [at(-90, -90), at(90, -90), at(90, 90)],
        [at(-90, -90), at(90, 90), at(-90, 90)],
      ].flat(2);

      const left: number[] = withoutLost(key, roof);

      const lost = since.cut
        .filter((other) => other.key === key)
        .reduce(
          (sum, other) =>
            sum + signedArea(other.outline.map(([x, y]) => [x - e, y - n])),
          0
        );

      expect(plan(left, outline[0])).toBeCloseTo(180 ** 2 - lost, 1);

      for (let i = 0; i < left.length; i += 3) {
        expect(left[i + 2]).toBeCloseTo(5 + (left[i] - e) / 10, 5);
      }
    }
  });

  it("gives back what it's given for a building that's lost nothing", () => {
    const roof = [0, 0, 1, 1, 0, 1, 0, 1, 1];
    expect(withoutLost("w0@0,0", roof)).toBe(roof);
  });
});
