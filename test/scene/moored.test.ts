import { describe, expect, it } from "vitest";
import {
  between,
  boatsInBerths,
  boatsSeen,
  clearOfBoat,
  clearOfFixed,
  fitBoats,
  hullOf,
  type Moored,
} from "../../scripts/cities/wellington/moored";
import { offQuay, QUAYS } from "../../src/components/scene/port/wharfPlan";

// The boats in the marinas and on the moorings: none may lie across another,
// or across anything fixed, wherever the wind swings those on buoys.

/** Open water, well off Wellington's south coast. */
const SEA: [number, number] = [1750000, 5410000];

const boat = (part: Partial<Moored> = {}): Moored => ({
  at: SEA,
  bearing: 0,
  length: 10,
  beam: 3.4,
  sailing: true,
  place: "sea",
  ...part,
});

const beside = (e: number, n = 0): [number, number] => [SEA[0] + e, SEA[1] + n];

/** Whether two boats touch in any of the winds round the compass. */
function touch(a: Moored, b: Moored) {
  // The wind doesn't move two that are both made fast.
  const winds = a.bearing === null || b.bearing === null ? 360 : 1;

  for (let wind = 0; wind < winds; wind += 5) {
    const at = (wind * Math.PI) / 180;

    if (between(hullOf(a, at), hullOf(b, at)) === 0) return true;
  }

  return false;
}

describe("the water between boats", () => {
  it("is measured between hulls, not middles", () => {
    const water = between(hullOf(boat()), hullOf(boat({ at: beside(5) })));
    expect(water).toBeCloseTo(1.6);
    expect(clearOfBoat(boat(), boat({ at: beside(3) }))).toBe(false);
    expect(clearOfBoat(boat(), boat({ at: beside(0, 9) }))).toBe(false);
  });

  it("is none where one hull is wholly within the other", () => {
    const small = boat({ length: 2, beam: 1 });
    expect(between(hullOf(boat()), hullOf(small))).toBe(0);
  });

  it("allows for every wind on a buoy", () => {
    const swinging = boat({ bearing: null });
    // Out of reach of its 14 m circle, then just within it.
    expect(clearOfBoat(swinging, boat({ at: beside(17) }))).toBe(true);
    expect(clearOfBoat(swinging, boat({ at: beside(15) }))).toBe(false);
    // Two swing together, so they can lie closer than their circles.
    const other = boat({ at: beside(11), bearing: null });
    expect(clearOfBoat(swinging, other)).toBe(true);
    expect(touch(swinging, other)).toBe(false);
    expect(clearOfBoat(swinging, boat({ at: beside(9), bearing: null }))).toBe(
      false
    );
  });
});

describe("fitBoats", () => {
  it("leaves alone boats that are clear already", () => {
    const boats = [boat(), boat({ at: beside(6) })];
    expect(fitBoats(boats)).toEqual(boats);
  });

  it("moves one of two that touch, a little", () => {
    const [a, b] = fitBoats([boat(), boat({ at: beside(2.5) })]);
    expect(clearOfBoat(a, b)).toBe(true);
    expect(Math.abs(b.at[0] - a.at[0])).toBeLessThan(5);
    expect(b.length).toBe(10);
  });

  it("leaves out boats there's no room for", () => {
    const heap = Array.from({ length: 5 }, () => boat({ beam: 2 }));
    const fitted = fitBoats(heap);
    expect(fitted.length).toBeGreaterThan(1);
    expect(fitted.length).toBeLessThan(5);
  });
});

describe("Wellington's moored boats", () => {
  const seen = [...boatsSeen, ...boatsInBerths()];
  const boats = fitBoats(seen);

  it("keeps nearly all of them", () => {
    expect(boats.length).toBeGreaterThan(0.98 * seen.length);
  });

  it("keeps each hull off the others in any wind", () => {
    const touching: string[] = [];

    boats.forEach((a, i) => {
      for (const b of boats.slice(i + 1)) {
        if (Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > 50) continue;

        if (touch(a, b)) touching.push([a.place, a.at, b.at].join(" "));
      }
    });

    expect(touching).toEqual([]);
  });

  it("keeps each off the pontoons, breakwaters and wharves", () => {
    expect(boats.filter((each) => !clearOfFixed(each))).toEqual([]);
  });

  it("keeps them out over the water beside a quay", () => {
    const under = boats.flatMap((each) =>
      hullOf(each).rings[0].filter(([e, n]) =>
        Object.values(QUAYS)
          .flat()
          .some(({ path, apron = 5 }) => {
            const off = offQuay(path, [e - 1749000, n - 5428000]);

            return off !== null && off < 0 && off > -apron;
          })
      )
    );

    expect(under).toEqual([]);
  });

  it("draws the boats at Clyde Quay where the photos have them", () => {
    const there = boats.filter(({ place }) => place === "Clyde Quay");
    expect(there).toHaveLength(boatsSeen.length);

    // Two lie closer to their finger than the gap kept here.
    there.forEach(({ at: [e, n] }, i) => {
      const [se, sn] = boatsSeen[i].at;
      expect(Math.hypot(e - se, n - sn)).toBeLessThan(0.6);
    });
  });
});
