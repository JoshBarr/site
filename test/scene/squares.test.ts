// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { Plan } from "../../src/components/scene/port/wharfPlan";
import {
  SQUARE_PLANS,
  type SquarePlan,
} from "../../scripts/cities/wellington/squares/plans";
import streets from "../../scripts/cities/wellington/squares/streets.json";

const GREY = /^#([0-9a-f]{2})\1\1$/;

/** How far an area may run past its square's outline, m. */
const OVER = 3;

const places = ({ areas }: SquarePlan) => areas.flatMap(({ ring }) => ring);

function spread(ring: readonly number[][]) {
  const [e, n] = [ring.map((p) => p[0]), ring.map((p) => p[1])];

  return {
    west: Math.min(...e),
    east: Math.max(...e),
    south: Math.min(...n),
    north: Math.max(...n),
  };
}

function area(ring: readonly Plan[]) {
  const twice = ring.reduce((sum, [e, n], i) => {
    const [f, m] = ring[(i + 1) % ring.length];

    return sum + e * m - f * n;
  }, 0);

  return Math.abs(twice) / 2;
}

describe.each(SQUARE_PLANS)("the plan %s", (_, plan) => {
  it("is in greys", () => {
    for (const { tone } of [...plan.areas, ...(plan.lines ?? [])])
      expect(tone).toMatch(GREY);
  });

  it("has somewhere to paint, inside its outline", () => {
    expect(area(plan.outline)).toBeGreaterThan(4);
    expect(plan.fine).toBeGreaterThan(0);
    const [all, painted] = [spread(plan.outline), spread(places(plan))];
    expect(painted.west).toBeGreaterThan(all.west - OVER);
    expect(painted.east).toBeLessThan(all.east + OVER);
    expect(painted.south).toBeGreaterThan(all.south - OVER);
    expect(painted.north).toBeLessThan(all.north + OVER);
  });
});

describe("the streets round the squares", () => {
  it("names squares that there are", () => {
    const ids = SQUARE_PLANS.map(([id]) => id);

    for (const id of streets.medians) expect(ids).toContain(id);
  });

  it("only opens a kerb along the edge of what's been paved", () => {
    const corners = Object.values(streets.paved)
      .flat()
      .map((p) => p.join());

    for (const edge of Object.values(streets.flush))
      for (const p of edge) expect(corners).toContain(p.join());
  });
});
