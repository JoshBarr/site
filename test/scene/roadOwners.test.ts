import { describe, expect, it } from "vitest";
import { ownedBy } from "../../scripts/traffic/owned.mjs";
import { underpasses } from "../../scripts/lib/underpasses.mjs";

describe("a mapped road a highway runs along", () => {
  // Half a kilometre east, its points east, north and up; lines are x and z.
  const points = Array.from({ length: 26 }, (_, i) => [20 * i, 0, 5]).flat();
  const left = ownedBy({ carriageways: { SH1N: { points } } }, [0, 0]);

  it("is the highway's, whichever way it was mapped", () => {
    expect(
      left([
        [0, 0.5],
        [500, 0.5],
      ])
    ).toEqual([]);
    expect(
      left([
        [500, 0.5],
        [0, 0.5],
      ])
    ).toEqual([]);
  });

  it("is a street's where the highway stops short of it", () => {
    const road = [
      [300, 0],
      [400, 0],
      [500, 0],
      [600, 0],
      [700, 0],
    ];

    expect(left(road)).toEqual([
      [
        [500, 0],
        [600, 0],
        [700, 0],
      ],
    ]);
  });

  it("is a street's beside the highway, or across it", () => {
    const beside = [
      [0, 4],
      [500, 4],
    ];

    const across = [
      [250, -100],
      [250, 100],
    ];

    expect(left(beside)).toEqual([beside]);
    expect(left(across)).toEqual([across]);
  });

  it("isn't cut where it's short or has to stay whole", () => {
    const short = [
      [440, 0],
      [500, 0],
      [540, 0],
    ];

    expect(left(short)).toEqual([]);

    const deck = [
      [100, 0],
      [500, 0],
      [1000, 0],
    ];

    expect(left(deck, true)).toEqual([deck]);
  });
});

describe("a road mapped in a tunnel", () => {
  /** Metres north of a place in Wellington, as OpenStreetMap has it. */
  const at = (north: number) => ({ lat: -41.2 + north / 111_050, lon: 174.8 });

  const way = (id: number, from: number, to: number, tags = {}) => ({
    id,
    geometry: [at(from), at(to)],
    tags: { tunnel: "yes", highway: "primary", ...tags },
  });

  it("goes under another road if it's short", () => {
    const found = underpasses([
      way(1, 0, 30),
      way(2, 100, 400),
      way(3, 500, 530, { highway: "footway" }),
      way(4, 600, 630, { tunnel: "building_passage" }),
    ]);

    expect(found).toEqual(new Set([1]));
  });

  it("is in the hill if it's a piece of a longer one", () => {
    expect(underpasses([way(1, 0, 30), way(2, 30, 400)]).size).toBe(0);
  });
});
