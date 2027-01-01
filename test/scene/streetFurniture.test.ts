import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ModelBuilder } from "../../src/components/scene/models/builder";
import yards from "../../src/components/scene/terrain/yardsBake.json";
import { climb } from "../../scripts/cities/wellington/street/flight";
import { FURNITURE } from "../../scripts/cities/wellington/street/furniture";
import { stairs } from "../../scripts/cities/wellington/street/stairs";
import type {
  Settled,
  Spot,
} from "../../scripts/cities/wellington/street/types";

const settled: Settled = JSON.parse(
  readFileSync("scripts/cities/wellington/street/settled.json", "utf8")
);

const mapped = { id: 1, wide: 2, steps: 0, rails: null };

const open = (height: (spot: Spot) => number) => (spot: Spot) => ({
  y: height(spot),
  blocked: false,
  road: false,
});

describe("a flight of stairs", () => {
  /** Level for 3 m, up 2 m over 4, level for 3, and the same again. */
  const ground = ([e]: Spot) => {
    const rise = (from: number) => Math.min(Math.max((e - from) / 2, 0), 2);

    return 5 + rise(3) + rise(10);
  };

  const path: Spot[] = [
    [0, 0],
    [17, 0],
  ];

  const flight = climb({ ...mapped, path }, open(ground));

  if ("why" in flight) throw Error(flight.why);

  it("gets from the bottom to the top, whichever way it's mapped", () => {
    expect(flight.foot).toBeCloseTo(5, 1);
    expect(flight.foot + flight.riser * flight.steps.length).toBeCloseTo(9, 1);

    expect(
      climb({ ...mapped, path: path.toReversed() }, open(ground))
    ).toMatchObject({ foot: flight.foot, riser: flight.riser });
  });

  it("keeps its steps over the ground, and has a landing where it's level", () => {
    const at = flight.steps.map(([e]) => e);

    for (const [k, e] of at.entries()) {
      const next = at[k + 1] ?? 17;
      expect(next - e).toBeGreaterThan(0.25);
      // Up to the next step, the ground's no higher than this one.
      const step = flight.foot + (k + 1) * flight.riser;
      expect(ground([next - 0.1, 0])).toBeLessThan(step + 0.1);
    }

    const gaps = at.slice(1).map((e, k) => e - at[k]);
    expect(Math.max(...gaps)).toBeGreaterThan(2.5);
  });

  it("isn't built where there's nothing to climb, or under a building", () => {
    expect(
      climb(
        { ...mapped, path },
        open(() => 3)
      )
    ).toEqual({ why: "level" });

    expect(
      climb({ ...mapped, path }, (spot) => ({
        ...open(ground)(spot),
        blocked: true,
      }))
    ).toEqual({ why: "under a building" });
  });

  it("is solid from every side it's seen from", () => {
    const b = new ModelBuilder();
    stairs(b, flight);
    const shape = b.build();
    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox!;
    expect(min.y).toBeLessThan(5);
    // The handrail over the top step.
    expect(max.y).toBeGreaterThan(9.8);
    expect(max.z - min.z).toBeLessThan(3);
  });
});

describe("what's settled in the streets", () => {
  it("is all of a kind there's a model for", () => {
    for (const [kind, ...numbers] of settled.things) {
      expect(FURNITURE).toHaveProperty(kind);
      expect(numbers.every(Number.isFinite)).toBe(true);
    }
  });

  it("stands what's on the wharves on their decks, not the sea bed", () => {
    // Queens Wharf's outer arm, and the Taranaki Street wharf's east side.
    for (const [west, east, south, north] of [
      [-25, 20, 190, 302],
      [305, 320, -425, -410],
    ]) {
      const there = settled.things.filter(
        ([, e, n]) => e > west && e < east && n > south && n < north
      );

      expect(there.length).toBeGreaterThan(2);

      for (const [kind, e, n, y] of there)
        expect(y, `${kind} at ${e}, ${n}`).toBeGreaterThan(2);
    }
  });

  it("has stairs a person could climb", () => {
    for (const { id, riser, steps, sides, wide } of settled.flights) {
      expect(riser, String(id)).toBeGreaterThan(0.05);
      expect(riser, String(id)).toBeLessThan(0.35);
      expect(wide, String(id)).toBeGreaterThan(0.7);
      expect(sides, String(id)).toHaveLength(steps.length + 1);
    }
  });
});

it("serves the ground maps the scene asks for", () => {
  for (const { name, file } of [yards.large, yards.small]) {
    const hash = createHash("sha256")
      .update(readFileSync("public/details/" + name))
      .digest("hex");

    expect(hash.startsWith(file), name).toBe(true);
  }
});
