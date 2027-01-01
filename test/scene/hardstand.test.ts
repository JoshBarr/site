import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ASHORE,
  boatAshore,
  type Sort,
} from "../../scripts/cities/wellington/hardstand";
import { ModelBuilder } from "../../src/components/scene/models/builder";

const boats = ASHORE.flatMap(({ boats }) => boats);

type Ashore = (typeof boats)[number];

const middle = ([, e0, n0, e1, n1]: Ashore) => [(e0 + e1) / 2, (n0 + n1) / 2];

const apart = ([a, b]: number[], [c, d]: number[]) => Math.hypot(a - c, b - d);

/** One of each sort, as long as the longest there is of it. */
const longest = new Map<Sort, number>();

for (const [sort, e0, n0, e1, n1] of boats)
  longest.set(
    sort,
    Math.max(longest.get(sort) ?? 0, Math.hypot(e1 - e0, n1 - n0))
  );

function built(sort: Sort, long: number, plain = false) {
  const b = new ModelBuilder();
  boatAshore(b, sort, long, 200, plain);
  const shape = b.build();
  shape.computeBoundingBox();

  return shape;
}

describe("the boats ashore", () => {
  it("has none standing in another", () => {
    const close = boats.flatMap((a, i) =>
      boats.slice(i + 1).filter((b) => apart(middle(a), middle(b)) < 0.6)
    );

    expect(close).toEqual([]);
  });

  it.each([...longest])("stands a %s on the ground", (sort, long) => {
    const shape = built(sort, long);
    const { min, max } = shape.boundingBox!;
    expect(min.y).toBeGreaterThanOrEqual(-0.01);
    expect(min.y).toBeLessThan(0.1);
    // A mast's the tallest thing on any of them, and a trailer the longest.
    expect(max.y).toBeLessThan(long * 1.6 + 1);
    expect(max.z - min.z).toBeLessThan(long + 1.6);

    // Every paint's a grey.
    const paint = shape.getAttribute("color").array;

    for (let i = 0; i < paint.length; i += 3) {
      expect(paint[i]).toBe(paint[i + 1]);
      expect(paint[i]).toBe(paint[i + 2]);
    }
  });

  it.each([...longest])("has little of a %s from far off", (sort, long) => {
    const [fine, plain] = [false, true].map((far) => {
      const shape = built(sort, long, far);

      return (shape.index ?? shape.getAttribute("position")).count / 3;
    });

    expect(fine).toBeLessThan(700);
    expect(plain).toBeLessThan(fine * 0.6);
  });

  it("has no cars parked where they are", () => {
    const view = readFileSync("public/roads/wellington/parking.bin");

    const cars = Array.from({ length: view.length / 13 }, (_, i) => [
      view.readInt32LE(i * 13) / 10 - 1000,
      -view.readInt32LE(i * 13 + 4) / 10,
    ]);

    const inBoats = cars.filter((car) =>
      boats.some((boat) => apart(car, middle(boat)) < 1.5)
    );

    expect(inBoats).toEqual([]);
  });
});
