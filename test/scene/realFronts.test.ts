import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { drawFronts } from "../../scripts/buildings/fronts/draw.mjs";
import {
  pack,
  readFronts,
  unpack,
} from "../../scripts/buildings/fronts/place.mjs";
import {
  compactShell,
  compactWindows,
  prepareBuildingTile,
} from "../../scripts/buildings/prepare";
import { decodeTile } from "../../src/components/scene/buildings/decode";
import type { BuildingsManifest } from "../../src/components/scene/buildings/manifest";
import {
  decodeWindows,
  faceLookup,
} from "../../src/components/scene/buildings/windowLayout";

const TILE = "67/76";

/** A tile of the survey, ready to publish but for its real fronts. */
async function surveyed(name: string) {
  const survey: BuildingsManifest = JSON.parse(
    await readFile("public/buildings/manifest.json", "utf8")
  );

  const { tiles } = survey.levels.find(({ level }) => level === 7)!;

  const [, , minX, minZ, maxX, maxZ] = tiles.find(
    ([x, y]) => `${x}/${y}` === name
  )!;

  const file = await readFile(`public/buildings/7/${name}.bin`);

  return {
    frame: { minX, minZ, maxX, maxZ, encoding: survey.encoding },
    windows: await readFile(`public/buildings/7/${name}.win`),
    shell: await compactShell(
      await prepareBuildingTile(new Uint8Array(file).buffer, survey.encoding)
    ),
  };
}

describe("the openings read off the photos", () => {
  it("come back from their files as they went in, to the centimetre", () => {
    const wall = {
      tile: "64/64",
      a: [265.23, -339.42],
      b: [276, -343.23],
      low: 78.58,
      high: 91.5,
      items: [
        { kind: "w", left: 1.69, right: 2.99, sill: 89.28, head: 91.01 },
        {
          kind: "v",
          left: 3,
          right: 6.25,
          sill: 78.6,
          head: 80.9,
          posts: 2,
        },
      ],
    };

    const walls = [
      wall,
      { ...wall, tile: "64/65", low: -1.2, items: [] },
      { ...wall, tile: "64/65", items: [{ ...wall.items[1], posts: 0 }] },
    ];

    expect(unpack(pack(walls))).toEqual(walls);
  });
});

describe("a tile with its real fronts", () => {
  it("has each opening on a wall that's there, and no corner moved", async () => {
    const { frame, shell, windows } = await surveyed(TILE);
    const readings = (await readFronts()).get(TILE)!;
    const drawn = await drawFronts(shell, windows, readings, frame);
    const published = await compactShell(drawn.shell, true);

    const layout = await decodeWindows(
      new Uint8Array(await compactWindows(drawn.windows!, 7)).buffer,
      7
    );

    const [before, after] = await Promise.all(
      [drawn.shell, published].map(async (tile) => decodeTile(tile, frame))
    );

    expect(after.data!.position).toEqual(before.data!.position);
    expect(after.data!.index).toEqual(before.data!.index);

    // A real tile's worth of openings, each on a wall of two triangles.
    const { walls, boxes } = layout;
    expect(boxes.length / 4).toBeGreaterThan(100);

    const { index, position } = after.data!;
    const find = faceLookup(index, position.length / 3);

    for (let i = 0; i < walls.length; i += 6) {
      if (!walls[i + 4]) continue;
      const [a, b, c, d] = walls.subarray(i, i + 4);
      expect(find(a, b, c, d)).toHaveLength(2);
    }

    for (let i = 0; i < boxes.length; i += 4) {
      expect(boxes[i + 1]).toBeGreaterThan(boxes[i]);
      expect(boxes[i + 3] & 8191).toBeGreaterThan(boxes[i + 2] & 8191);
    }
  });
});
