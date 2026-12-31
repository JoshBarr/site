import { describe, expect, it } from "vitest";
import {
  BusRoutes,
  IndexedShape,
  layChain,
} from "../../src/components/scene/buses/routes";
import { easedDistance } from "../../src/components/scene/buses/ease";
import { follow, roadAt } from "../../src/components/scene/buses/run";
import { Roads } from "../../src/components/scene/traffic/roads";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import type { Point } from "../../src/components/scene/trains/network";
import type { Bus } from "../../src/lib/buses";
import { originIndex } from "../fixtures/terrain";

// Metlink's routes as the scene has them (public/buses/routes.json), and a
// bus's fixes put on its route. Here route 14 runs 500 m north up one road
// from the origin, then 300 m east along another; back the same way. World
// x is east, z south.

type Place = [easting: number, northing: number, height: number];

/**
 * routes.json's chains: decimetres, each point a step from the last, each
 * chain's first from the first of the chain before. And how high they are at
 * each point: how far along, decimetres, and centimetres, by steps too; the
 * same both ways, or `over` higher coming back.
 */
function encode(chains: Place[][], over = 0) {
  let previous = [0, 0];

  return {
    chains: chains.map((places) => {
      let last = previous;

      return places.flatMap(([e, n], k) => {
        const q = [Math.round(e * 10), Math.round(n * 10)];
        const step = q.map((v, i) => v - last[i]);

        if (k === 0) previous = q;
        last = q;

        return step;
      });
    }),
    heights: chains.map((places) => {
      let last = [0, 0, 0];
      let s = 0;

      return places.flatMap(([e, n, h], k) => {
        if (k) s += Math.hypot(e - places[k - 1][0], n - places[k - 1][1]);
        const q = [Math.round(s * 10), Math.round(h * 100), over * 100];
        const step = q.map((v, i) => v - last[i]);
        last = q;

        return step;
      });
    }),
  };
}

const along = (from: Place, to: Place, steps: number): Place[] =>
  Array.from({ length: steps + 1 }, (_, k): Place => [
    from[0] + ((to[0] - from[0]) * k) / steps,
    from[1] + ((to[1] - from[1]) * k) / steps,
    from[2] + ((to[2] - from[2]) * k) / steps,
  ]);

const UP_THE_ROAD = along([0, 0, 10], [0, 500, 20], 5);
const ALONG_THE_TOP = along([0, 500, 20], [300, 500, 20], 3);

const routes = new BusRoutes(
  {
    ...encode([UP_THE_ROAD, ALONG_THE_TOP]),
    // Chains by number from 1, each a step from the last; back is negative.
    shapes: [
      [1, 1],
      [-2, 1],
    ],
    routes: { "14": { name: "14 Wilton", directions: [[0], [1]] } },
  },
  originIndex()
);

const START = Date.parse("2026-11-03T08:00:00+13:00");

/** Route 14's bus heard at each of `fixes`: e, n, seconds after START. */
const bus = (
  fixes: [number, number, number][],
  { route = "14", direction = 0 } = {}
): Bus => {
  const trail = fixes.map(([e, n, s]): [number, number, number] => [
    e,
    n,
    START + s * 1000,
  ]);

  const [e, n, time] = trail.at(-1) ?? [0, 0, START];

  return {
    id: "2158",
    route,
    direction,
    position: [e, n],
    bearing: null,
    time,
    trail,
  };
};

const run = (
  b: Bus,
  heightAt: ((x: number, z: number) => number | undefined) | null = null,
  eased = true
) => follow(b, routes, originIndex(), START, heightAt, eased);

describe("bus routes", () => {
  it("are named as on the front of the bus", () => {
    expect(routes.nameOf("14")).toBe("14 Wilton");
    expect(routes.nameOf("999")).toBe("999");
  });

  it("put their chains together into the way each direction goes", () => {
    const [out] = routes.shapesFor("14", 0);
    const [back] = routes.shapesFor("14", 1);

    expect(out.points[0]).toEqual([0, 10 * VERTICAL_SCALE, -0]);
    expect(out.points.at(-1)).toEqual([300, 20 * VERTICAL_SCALE, -500]);
    expect(out.length).toBeCloseTo(800, 0);

    // The chain they share once, where they meet.
    expect(out.points).toHaveLength(6 + 3);
    expect(back.points.map(([x, , z]) => [x, z])).toEqual(
      out.points.map(([x, , z]) => [x, z]).reverse()
    );
  });

  it("are as high as the road is in the lane a bus takes", () => {
    // A road that slopes across, 30 cm higher on the side buses come back.
    const sloping = new BusRoutes(
      {
        ...encode([UP_THE_ROAD], 0.3),
        shapes: [[1], [-1]],
        routes: { "1": { name: "1", directions: [[0], [1]] } },
      },
      originIndex()
    );

    const [out] = sloping.shapesFor("1", 0);
    const [back] = sloping.shapesFor("1", 1);

    expect(out.points[0][1]).toBeCloseTo(10 * VERTICAL_SCALE, 6);
    expect(back.points.at(-1)![1]).toBeCloseTo(10.3 * VERTICAL_SCALE, 6);
    expect(back.points[0][1]).toBeCloseTo(20.3 * VERTICAL_SCALE, 6);
  });

  it("rise and fall between their points, not only at them", () => {
    // 100 m of straight road in one step, over a hump two-fifths along; and
    // on round a corner that has no height of its own.
    const line = [0, 0, 100, 0, 100, 50];
    const heights = [0, 1000, 0, 400, 300, 0, 1100, -200, 0];
    const up = (h: number) => h * VERTICAL_SCALE;

    expect(layChain(line, heights, false)).toEqual([
      [0, up(10), 0],
      [40, up(13), 0],
      [100, expect.closeTo(up(13 - (2 * 60) / 110), 6), 0],
      [100, up(11), 50],
    ]);

    expect(layChain(line, heights, true).map(([x]) => x)).toEqual([
      100, 100, 40, 0,
    ]);
  });

  it("have no ways for a route that isn't known", () => {
    expect(routes.shapesFor("999", 0)).toEqual([]);
  });

  it("are put together a way at a time, for whoever can't wait for them all", () => {
    const fresh = new BusRoutes(
      {
        ...encode([UP_THE_ROAD, ALONG_THE_TOP]),
        shapes: [[1, 1], [1], [-2, 1]],
        routes: { "1": { name: "1", directions: [[0, 1], [2]] } },
      },
      originIndex()
    );

    // Two ways out: one each time it's asked, then nothing left to do.
    expect(fresh.prepare("1", 0)).toBe(false);
    expect(fresh.prepare("1", 0)).toBe(false);
    expect(fresh.prepare("1", 0)).toBe(true);

    // Those already wanted aren't done again.
    fresh.shapesFor("1", 1);
    expect(fresh.prepare("1", 1)).toBe(true);
    expect(fresh.prepare("999", 0)).toBe(true);
  });
});

describe("where a bus says it's going", () => {
  // Route 1 goes up the road and along the top to Churton Park, or only
  // up the road to Johnsonville; and back to Island Bay.
  const signed = new BusRoutes(
    {
      ...encode([UP_THE_ROAD, ALONG_THE_TOP]),
      shapes: [[1, 1], [1], [-2, 1]],
      headsigns: ["Churton Park", "Johnsonville", "Island Bay"],
      routes: {
        "10": {
          name: "1",
          directions: [[0, 1], [2]],
          headsigns: [[0, 1], [-1]],
          usual: [0, 2],
        },
      },
    },
    originIndex()
  );

  it("is what most trips show that go the way it's going", () => {
    expect(signed.destinationOf("10", 0, 0)).toBe("Churton Park");
    expect(signed.destinationOf("10", 0, 1)).toBe("Johnsonville");
  });

  it("is what most of its route's show, off every way it goes", () => {
    expect(signed.destinationOf("10", 0)).toBe("Churton Park");
    // Or on a way the timetable has no headsign for.
    expect(signed.destinationOf("10", 1, 0)).toBe("Island Bay");
  });

  it("is nothing for a route that isn't known, or a file without them", () => {
    expect(signed.destinationOf("999", 0)).toBe("");
    expect(routes.destinationOf("14", 0, 0)).toBe("");
  });

  it("goes with the way its fixes fit", () => {
    const going = (fixes: [number, number, number][]) =>
      follow(bus(fixes, { route: "10" }), signed, originIndex(), START, () => 0)
        ?.destination;

    // Round the corner at the top: only Churton Park's way goes there.
    expect(
      going([
        [0, 400, 0],
        [0, 500, 20],
        [100, 500, 40],
      ])
    ).toBe("Churton Park");

    // Nowhere near either: what the route usually says.
    expect(
      going([
        [2000, 2000, 0],
        [2000, 2100, 20],
      ])
    ).toBe("Churton Park");
  });
});

describe("a shape", () => {
  // Out 200 m east and back 2 m to the north.
  const outAndBack = new IndexedShape([
    [0, 0, 0],
    [200, 0, 0],
    [200, 0, -2],
    [0, 0, -2],
  ] satisfies Point[]);

  it("finds each pass by a point, nearest first", () => {
    const passes = outAndBack.near(50, -1.5, 10);

    expect(passes.map(({ s, distance }) => [Math.round(s), distance])).toEqual([
      [352, 0.5],
      [50, 1.5],
    ]);

    expect(passes[0].along).toEqual([-1, 0]);
  });

  it("finds nothing further than asked", () => {
    expect(outAndBack.near(50, 20, 10)).toEqual([]);
  });
});

describe("a bus followed along its route", () => {
  it("runs through its fixes at a steady pace, round the corner", () => {
    const fixes = bus([
      [1, 100, 10],
      [-1, 300, 30],
      [100, 501, 50],
    ]);

    // Under ?off=busease, straight from fix to fix.
    const r = run(fixes, null, false);

    expect(r?.fixes.map(({ s, time }) => [Math.round(s), time])).toEqual([
      [100, 10],
      [300, 30],
      [600, 50],
    ]);

    const at = (d: number) =>
      r?.s.findIndex((s) => Math.abs(s - d) < 0.5) ?? -1;

    expect(r?.arrived[at(200)]).toBeCloseTo(20, 1);
    expect(r?.left[at(200)]).toBeCloseTo(20, 1);

    // Eased, it's still speeding up halfway to the second fix (10 m/s to
    // 15), so it's there a moment later; and it's at each fix on time.
    const e = run(fixes);

    const on = (d: number) =>
      e?.s.findIndex((s) => Math.abs(s - d) < 0.5) ?? -1;

    expect(e?.arrived[on(200)]).toBeGreaterThan(20);
    expect(e?.arrived[on(200)]).toBeLessThan(21);
    expect(e?.left[on(200)]).toBe(e?.arrived[on(200)]);
    expect(e?.arrived[on(300)]).toBeCloseTo(30, 6);
    expect(r?.offRoute).toBe(false);
    // Ten metres either side to stand on, when it wasn't there.
    expect(r?.s[0]).toBeCloseTo(90, 1);
    expect(r?.arrived[0]).toBeNaN();
  });

  it("keeps to the left of the road", () => {
    const r = run(
      bus([
        [0, 100, 10],
        [0, 300, 30],
      ])
    );

    // Going north, on the west side.
    for (const [x] of r?.points ?? []) expect(x).toBeCloseTo(-1.6, 3);

    const back = run(
      bus(
        [
          [0, 300, 10],
          [0, 100, 30],
        ],
        { direction: 1 }
      )
    );

    for (const [x] of back?.points ?? []) expect(x).toBeCloseTo(1.6, 3);
  });

  it("waits at a stop, arriving and leaving at different times", () => {
    const r = run(
      bus([
        [0, 200, 10],
        [0, 200, 30],
        [0, 400, 50],
      ])
    );

    const stop = r?.s.findIndex((s) => Math.abs(s - 200) < 0.5) ?? -1;

    expect(r?.arrived[stop]).toBe(10);
    expect(r?.left[stop]).toBe(30);
  });

  it("keeps the head of its trail inside the bus, eased", () => {
    const r = run(
      bus([
        [0, 100, 10],
        [0, 100, 30],
        [0, 300, 50],
        [200, 500, 70],
      ])
    )!;

    // As the trail's drawn: each segment shown up to where its time,
    // straight between its ends, has reached the playhead.
    const head = (time: number) => {
      let tip = NaN;

      for (let i = 0; i < r.s.length - 1; i++) {
        const [from, to] = [r.left[i], r.arrived[i + 1]];

        if (Number.isNaN(from) || Number.isNaN(to) || from > time) continue;
        const t = Math.min((time - from) / (to - from || 1), 1);
        tip = r.s[i] + t * (r.s[i + 1] - r.s[i]);
      }

      return tip;
    };

    for (let time = 10; time <= 70; time += 0.25) {
      const middle = easedDistance(r.fixes, r.slopes!, time);
      const tip = head(time);

      // No trail yet, standing at its first fix; otherwise within half a
      // 12.5 m bus.
      if (Number.isNaN(tip)) expect(middle).toBe(r.fixes[0].s);
      else expect(Math.abs(tip - middle)).toBeLessThan(6.25);
    }
  });

  it("holds a bus where it was when its fix wanders back", () => {
    const r = run(
      bus([
        [0, 300, 10],
        [0, 290, 20],
      ])
    );

    expect(r?.fixes.map(({ s }) => Math.round(s))).toEqual([300, 300]);
  });

  it("starts afresh from a fix it couldn't have got to", () => {
    const r = run(
      bus([
        [0, 100, 0],
        [250, 500, 2],
      ])
    );

    expect(r?.fixes.map(({ s, time }) => [Math.round(s), time])).toEqual([
      [750, 2],
    ]);
  });

  describe("off its route", () => {
    const detour: [number, number, number][] = [
      [150, 200, 10],
      [150, 300, 30],
    ];

    it("goes straight between its fixes, on the ground", () => {
      const r = run(bus(detour), () => 12);

      expect(r?.fixes.map(({ s, time }) => [Math.round(s), time])).toEqual([
        [0, 10],
        [100, 30],
      ]);

      expect(r?.points.every(([, y]) => y === 12)).toBe(true);
      // Nothing's settled how high the road is there.
      expect(r?.offRoute).toBe(true);
    });

    it("goes over the hill between them, not through it", () => {
      const hill = (_: number, z: number) =>
        12 + Math.max(0, 9 - Math.abs(z + 250));

      const r = run(bus(detour), hill);

      expect(Math.max(...r!.points.map(([, y]) => y))).toBeGreaterThan(16);
      // It's still at each fix when it was there.
      expect(r?.fixes.map(({ time }) => time)).toEqual([10, 30]);
      expect(r!.fixes[1].s - r!.fixes[0].s).toBeGreaterThan(100);
    });

    it("stands on the road that's drawn there, not the ground under it", () => {
      const street = { height: (_x: number, _z: number, y: number) => y + 0.4 };

      // A highway going north over it, 5 m up at one end and 7 m at the other.
      const highways = new Roads(
        {
          flags: { tunnel: 1, bridge: 2, twoWay: 4 },
          junction: { joins: 1, leaves: 2 },
          links: [],
          legs: [],
          carriageways: {
            north: {
              road: "SH1",
              points: [0, 0, 5, 0, 100, 7],
              spans: [[0, 2, 2, 0, 100]],
              junctions: [],
              links: [],
              legs: [],
            },
          },
        },
        originIndex()
      );

      const [{ y }] = highways.carriageways;
      const x = highways.carriageways[0].laneCentre(0, 0);

      expect(roadAt(x, 7, -50, 0, -1, highways, street)).toBeCloseTo(
        (y[0] + y[1]) / 2,
        5
      );
      // Not one going the other way.
      expect(roadAt(x, 7, -50, 0, 1, highways, street)).toBeCloseTo(7.4, 6);
      expect(roadAt(0, 5, 0, 0, 1, null, null)).toBe(5);
    });

    it("is nowhere without the ground to put it on", () => {
      expect(run(bus(detour))).toBeNull();
      expect(run(bus(detour), () => undefined)).toBeNull();
    });

    it("is nowhere for a route that isn't known, or without a fix", () => {
      expect(run(bus([[0, 100, 10]], { route: "999" }))).toBeNull();
      expect(run({ ...bus([[0, 100, 10]]), trail: [] }, () => 0)).toBeNull();
    });
  });
});
