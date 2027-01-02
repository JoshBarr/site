import { describe, expect, it } from "vitest";
import { STRUCTURES } from "../../scripts/cities/wellington/grid";
import {
  landed,
  substationDetails,
  SUBSTATIONS,
} from "../../scripts/cities/wellington/substations";
import { within } from "../../scripts/cities/wellington/street/within";
import { plansIn } from "../../scripts/cities/wellington/suburbs/plans";

const drawn = substationDetails([0, 0, 0]);

describe("the substations", () => {
  it("have something of every platform to draw from near and far", () => {
    // An empty mesh would land in the tile at the middle of the world.
    for (const [all, item, plainer, outline] of drawn) {
      const [near, mid, far] = [all, plainer, outline].map(
        (shape) => shape.index?.count ?? shape.getAttribute("position").count
      );

      expect(far, item.id).toBeGreaterThan(0);
      expect(mid, item.id).toBeGreaterThan(far);
      expect(near, item.id).toBeGreaterThan(mid);

      for (const shape of [all, plainer, outline])
        expect(
          shape.getAttribute("position").array.every(Number.isFinite),
          item.id
        ).toBe(true);
    }
  });

  it("each have a name of their own", () => {
    const ids = drawn.map(([, item]) => item.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("take every line that's said to end on one of their gantries", () => {
    const ends = SUBSTATIONS.flatMap(({ platforms }) =>
      platforms.flatMap((platform) => platform.ends ?? [])
    );

    const { structures, modelled } = landed(STRUCTURES);

    expect(modelled.size).toBe(ends.length);

    for (const [id, own] of structures.entries())
      if (modelled.has(id)) expect(own[3]).toBeGreaterThan(8);
      else expect(own).toEqual(STRUCTURES[id]);
  });

  it("stand on ground that's been cleared for them", () => {
    const bare = plansIn("substations").flatMap(([, plan]) => plan.bare ?? []);

    for (const { platforms } of SUBSTATIONS)
      for (const { id, at, turn, ends = [] } of platforms) {
        // A gantry that's on a roof isn't over its yard.
        if (!ends.length) continue;

        const [c, s] = [turn, turn].map((d, i) =>
          i ? Math.sin((d * Math.PI) / 180) : Math.cos((d * Math.PI) / 180)
        );

        const over = ends.filter(([u, v]) =>
          bare.some((ring) =>
            within([at[0] + u * c - v * s, at[1] + u * s + v * c], ring)
          )
        );

        expect(over.length, id).toBeGreaterThanOrEqual(ends.length - 1);
      }
  });
});
