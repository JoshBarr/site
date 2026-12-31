import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { levelsAt } from "../../scripts/buses/levels";
import {
  easeGround,
  followLevel,
  type Level,
  type Place,
  thin,
} from "../../scripts/buses/heights";
import {
  BusRoutes,
  type RoutesFile,
} from "../../src/components/scene/buses/routes";
import { KEEP_LEFT } from "../../src/components/scene/buses/run";
import { keepLeft } from "../../src/components/scene/buses/side";
import { TileIndex } from "../../src/components/scene/terrain/manifest";

// How high a bus stands along its route (scripts/buses/settle.ts), from the
// roads that are drawn there. Places are 2 m apart.

const road = (y: number): Level => ({ y, on: "road" });
const ground = (y: number): Level => ({ y, on: "ground" });

const along = (...stretches: [count: number, ...levels: Level[]][]): Place[] =>
  stretches
    .flatMap(([count, ...levels]) =>
      Array.from({ length: count }, () => levels)
    )
    .map((levels, i) => ({ gap: i ? 2 : 0, levels }));

const heights = (places: Place[]) => followLevel(places).map(({ y }) => y);

describe("where one road crosses another", () => {
  it("a bus stays on the one it's on", () => {
    // Over a road, on a bridge it's come onto level; and under one.
    const crossing: [number, ...Level[]] = [6, road(4), road(12)];

    expect(
      new Set(heights(along([20, road(12)], crossing, [20, road(12)])))
    ).toEqual(new Set([12]));

    expect(
      new Set(heights(along([20, road(4)], crossing, [20, road(4)])))
    ).toEqual(new Set([4]));
  });

  it("a bus comes down a ramp by degrees, not off its side", () => {
    // A ramp down over the road it joins, 1 in 20, to the end.
    const ramp = Array.from({ length: 100 }, (_, i) => 10 - i * 0.1);

    const places = ramp.map((y, i): Place => ({
      gap: i ? 2 : 0,
      levels: i > 10 ? [road(0), road(y)] : [road(y)],
    }));

    // By the foot of it they're as good as one road.
    heights(places).forEach((y, i) =>
      expect(Math.abs(y - ramp[i])).toBeLessThan(0.5)
    );
  });

  it("a bus under a motorway keeps to the ground, with no road drawn", () => {
    const places = along(
      [20, road(3)],
      [30, road(11), ground(3)],
      [20, road(3)]
    );

    expect(new Set(heights(places))).toEqual(new Set([3]));
  });

  it("a bus carries on over a gap in its bridge", () => {
    // The deck's missing for 10 m, over a road 10 m down.
    const places = along([20, road(14)], [5, road(4)], [20, road(14), road(4)]);

    const found = followLevel(places);

    expect(new Set(found.map(({ y }) => y))).toEqual(new Set([14]));
    expect(found.filter(({ on }) => on === "air")).toHaveLength(5);
  });
});

describe("where there's no road", () => {
  it("a bus isn't dropped into a hole, or stood on a bank", () => {
    const gaps = [0, 10, 10, 10, 10];
    const fixed = [true, false, false, false, true];

    // No steeper than one in five from the roads either side.
    expect(easeGround([5, 0, -9, 0, 5], gaps, fixed)).toEqual([5, 3, 1, 3, 5]);
    expect(easeGround([5, 9, 20, 9, 5], gaps, fixed)).toEqual([5, 7, 9, 7, 5]);
    expect(easeGround([5, 5.5, 6, 5.5, 5], gaps, fixed)).toEqual([
      5, 5.5, 6, 5.5, 5,
    ]);
  });
});

describe("fewer heights", () => {
  const s = Array.from({ length: 101 }, (_, i) => i);

  it("keep to the road, both ways along it", () => {
    const out = s.map((d) => Math.sin(d / 15) * 3);
    const back = s.map((d) => Math.sin(d / 15) * 3 + d / 50);
    const kept = thin(s, [out, back], 0.05);

    expect(kept.length).toBeLessThan(25);

    for (const h of [out, back])
      for (let k = 1; k < kept.length; k++) {
        const [a, b] = [kept[k - 1], kept[k]];

        for (let i = a; i <= b; i++)
          expect(
            Math.abs(h[i] - h[a] - ((h[b] - h[a]) * (i - a)) / (b - a))
          ).toBeLessThanOrEqual(0.0501);
      }
  });

  it("are only the ends of a steady hill, and those asked for", () => {
    const hill = s.map((d) => d / 10);

    expect(thin(s, [hill], 0.05)).toEqual([0, 100]);
    expect(thin(s, [hill], 0.05, [40])).toEqual([0, 40, 100]);
  });
});

describe("the buses' routes", () => {
  const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
  const file: RoutesFile = json("public/buses/routes.json");
  const index = new TileIndex(json("public/terrain/manifest.json"));
  const routes = new BusRoutes(file, index);

  it("lie on the roads as they're drawn now", async () => {
    // Forty of them, where they're in the middle of the city, in their lane.
    const points = Object.entries(file.routes)
      .slice(0, 40)
      .flatMap(([route, { directions }]) =>
        directions.flatMap((_, way) => routes.shapesFor(route, way))
      )
      .flatMap((shape) => keepLeft(shape.points, KEEP_LEFT))
      .filter(([x, , z]) => x > 0 && x < 1000 && z > -1000 && z < 0);

    const roads = await levelsAt(points.map(([x, , z]) => [x, z]));

    const off = points.flatMap(([, y], i) =>
      roads[i].length ? Math.min(...roads[i].map((up) => Math.abs(up - y))) : []
    );

    // If they don't, a road's moved: npx jiti scripts/buses/settle.ts.
    expect(off.length).toBeGreaterThan(1000);
    expect(off.filter((d) => d > 0.1).length / off.length).toBeLessThan(0.03);
  });
});
