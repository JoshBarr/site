import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  levelGround,
  movedBy,
  touchesLevel,
} from "../../scripts/cities/wellington/levelGround";
import { TileIndex } from "../../src/components/scene/terrain/manifest";

// The ground as it's baked under a lake and a court, from the survey's tiles.

const index = new TileIndex(
  JSON.parse(readFileSync("public/terrain/manifest.json", "utf8"))
);

const { origin, rootSize, tileCells, apron, encoding } = index.manifest;
const LEVEL = index.maxLevel;
const size = index.tileSize(LEVEL);

/** Metres east and north of the middle of town, as the suburbs' plans are. */
const across = ([e, n]: [number, number]) => [
  (1749000 + e - origin[0] + rootSize / 2) / size,
  (origin[1] - 5428000 - n + rootSize / 2) / size,
];

async function ground(
  at: [number, number],
  built: (sample: number) => boolean = () => false
) {
  const [x, y] = across(at).map(Math.floor);
  const tile = index.get(LEVEL, x, y)!;

  const { data, info } = await sharp(`public/terrain/${LEVEL}/${x}/${y}.webp`)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const heights = new Uint8Array(index.samples ** 2 * 2);

  for (let i = 0; i < heights.length / 2; i++)
    heights.set(data.subarray(i * info.channels, i * info.channels + 2), i * 2);

  const was = heights.slice();
  levelGround(index, tile, heights, built);

  const read = (own: Uint8Array, place: [number, number]) => {
    const [u, v] = across(place);
    const i = Math.round((u - x) * tileCells) + apron;
    const j = Math.round((v - y) * tileCells) + apron;
    const k = 2 * (j * index.samples + i);

    return (own[k] * 256 + own[k + 1]) / encoding.scale - encoding.offset;
  };

  return {
    tile,
    was: (place: [number, number]) => read(was, place),
    now: (place: [number, number]) => read(heights, place),
  };
}

describe("level ground", () => {
  it("puts a lake's bed under its water out to its shore", async () => {
    const landing: [number, number] = [-2236, -545];
    const lake = await ground(landing);
    expect(touchesLevel(index, lake.tile)).toBe(true);
    expect(lake.was(landing)).toBeGreaterThan(141);
    expect(lake.now(landing)).toBeLessThan(140.98);
  });

  it("leaves what a building stands on", async () => {
    const landing: [number, number] = [-2236, -545];
    const lake = await ground(landing, () => true);
    expect(lake.now(landing)).toBe(lake.was(landing));
  });

  it("stands a court at its height in the survey, and its walls up straighter", async () => {
    const court = await ground([-501, -5837]);
    // Its terrace is at 15.6 m in the survey's own heights, a metre apart.
    expect(Math.abs(court.now([-501, -5837]) - 15.6)).toBeLessThan(0.05);

    const moved = Array.from({ length: 21 }, (_, i): [number, number] => [
      -501,
      -5857 + i * 2,
    ]).map((place) => Math.abs(court.now(place) - court.was(place)));

    expect(Math.max(...moved)).toBeGreaterThan(0.3);
  });

  it("says how far it moved, for what's stood on the survey's ground", async () => {
    const court = await ground([-501, -5837]);
    const moved = movedBy(index);
    const step = size / tileCells;

    // On the samples themselves, since between them it's shared out.
    const on = (v: number, from: number) =>
      Math.round((v - from) / step) * step;

    for (let n = -5857; n <= -5817; n += 2) {
      const e = origin[0] + on(1749000 - 501, origin[0]);
      const north = origin[1] + on(5428000 + n, origin[1]);
      const place: [number, number] = [e - 1749000, north - 5428000];

      expect(moved(e, north)).toBeCloseTo(
        court.now(place) - court.was(place),
        5
      );
    }

    // And nothing in the middle of the harbour.
    expect(moved(1752000, 5430500)).toBe(0);
  });
});
