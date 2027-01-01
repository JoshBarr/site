// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  decked,
  footbridge,
  footbridgesIn,
} from "../../scripts/cities/wellington/suburbs/footbridges";
import { SUBURBS } from "../../scripts/cities/wellington/suburbs/plans";
import { WATERFRONT_ORIGIN } from "../../src/components/scene/port/wharfPlan";
import { suburbAt } from "../../scripts/cities/wellington/suburbs/where";
import { ModelBuilder } from "../../src/components/scene/models/builder";

describe("the suburbs' footbridges", () => {
  it("are each in the suburb they're listed in", () => {
    for (const suburb of SUBURBS)
      for (const [wide, , path] of footbridgesIn(suburb)) {
        expect(wide).toBeGreaterThan(0.4);
        expect(path.length).toBeGreaterThan(1);

        const ends = [path[0], path.at(-1)!].map(([e, n]) =>
          suburbAt(WATERFRONT_ORIGIN[0] + e, WATERFRONT_ORIGIN[1] + n)
        );

        expect(ends).toContain(suburb);
      }
  });

  it("go straight from bank to bank over a gully", () => {
    expect(decked([0, 2, 4, 6], [10, 4, 3, 13])).toEqual([10, 11, 12, 13]);
  });

  it("go over a rise between the banks, and not through it", () => {
    expect(decked([0, 2, 4, 6], [0, 5, 1, 2])).toEqual([0, 5, 3.5, 2]);
  });

  it("have their deck over the banks, and rails where it's high", async () => {
    const top = async (drop: number, long: number) => {
      const b = new ModelBuilder();

      await footbridge(
        b,
        [
          1.2,
          false,
          [
            [0, 0],
            [long, 0],
          ],
        ],
        ([e]) => Promise.resolve(e > 0.5 && e < long - 0.5 ? -drop : 0)
      );

      const y = b.build().getAttribute("position");

      return Math.max(...Array.from({ length: y.count }, (_, i) => y.getY(i)));
    };

    expect(await top(0.4, 3)).toBeCloseTo(0.06);
    expect(await top(3, 8)).toBeCloseTo(1.11);
  });
});
