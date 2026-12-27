import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { bakeLandmarks } from "../../scripts/buildings/landmarks";
import {
  prepareBuildingTile,
  streetVariant,
} from "../../scripts/buildings/prepare";
import { landmarks } from "../../scripts/cities/wellington/landmarks";
import { clearStreetObstructions } from "../../scripts/cities/wellington/roadClearance";
import { prepareGround } from "../../scripts/cities/wellington/terrain";
import world from "../../src/city/wellington/world.json";
import { decodeTile } from "../../src/components/scene/buildings/decode";
import { createFloodlights } from "../../src/components/scene/buildings/floodlights";
import {
  BuildingIndex,
  type BuildingsManifest,
} from "../../src/components/scene/buildings/manifest";
import { TileIndex } from "../../src/components/scene/terrain/manifest";

const buildings = async (): Promise<BuildingsManifest> =>
  JSON.parse(await readFile("public/buildings/manifest.json", "utf8"));

it("assigns landmark lighting across LODs and preserves the actual Te Papa footprint", async () => {
  const manifest = await buildings();
  expect(bakeLandmarks(manifest, [])).toBeUndefined();
  const baked = bakeLandmarks(manifest, landmarks)!;

  for (const level of manifest.levels) {
    expect(
      Object.entries(baked.tiles).some(
        ([key, ids]) =>
          key.startsWith(level.level + "/") && ids.includes("tePapa")
      )
    ).toBe(true);
  }

  expect(baked.tiles["7/62/69"]).toBeUndefined();
  const { map } = createFloodlights(baked);
  const i = Math.floor((1749200 - manifest.origin[0] - baked.x0) / baked.texel);
  const j = Math.floor((manifest.origin[1] - 5427460 - baked.z0) / baked.texel);
  const start = (j * baked.width + i) * 4;
  expect(Array.from(map.image.data!.slice(start, start + 4))).toEqual([
    64, 48, 140, 51,
  ]);
  expect(map.image.data![0]).toBe(0);
  map.dispose();
});

it("bakes a street variant without disturbing the original material and vertex order", async () => {
  const manifest = await buildings();
  const key = "7/62/69";

  const row = manifest.levels
    .find((l) => l.level === 7)!
    .tiles.find(([x, y]) => x === 62 && y === 69)!;

  const [, , minX, minZ, maxX, maxZ] = row;
  const frame = { minX, minZ, maxX, maxZ, encoding: manifest.encoding };
  const file = await readFile("public/buildings/" + key + ".bin");

  const base = await prepareBuildingTile(
    new Uint8Array(file).buffer,
    manifest.encoding
  );

  const variant = await streetVariant(base, frame, (data) =>
    clearStreetObstructions(key, data)
  );

  const { data: original } = await decodeTile(base, frame);
  const { data: city } = await decodeTile(variant!, frame);
  expect(city!.index.length).toBeLessThan(original!.index.length);

  // A corner nothing's drawn with any more keeps its height, where a roof's
  // has the roof's normal.
  const changed = [...new Set(city!.index)].filter((v) =>
    [0, 1, 2, 3].some(
      (k) => city!.extra[4 * v + k] !== original!.extra[4 * v + k]
    )
  );

  expect(changed).toEqual([]);
  expect(
    Buffer.from(city!.position.buffer).equals(
      Buffer.from(original!.position.buffer)
    )
  ).toBe(true);
  await expect(decodeTile(base.slice(0, -4), frame)).rejects.toThrow(/façade/);

  const only = {
    ...manifest,
    levels: [{ level: 7, error: 0, tiles: [row] }],
  };

  const index = new BuildingIndex(only);
  expect(index.url(index.roots[0])).toContain(key + ".bin?");
});

it("cuts only the backdrop side of the boundary on the coarse terrain too", async () => {
  const index = new TileIndex(
    JSON.parse(await readFile("public/terrain/manifest.json", "utf8"))
  );

  const tile = index.get(0, 0, 0)!;
  const { samples, manifest } = index;
  const { origin, rootSize, tileCells, apron, encoding } = manifest;
  const data = new Uint8Array(samples * samples * 2).fill(255);
  prepareGround(index, tile, data);
  const view = new DataView(data.buffer);

  for (let col = 0; col < samples; col++) {
    const east =
      origin[0] - rootSize / 2 + ((col - apron) * rootSize) / tileCells;

    const cap = (encoding.offset + world.terrain.floor) * encoding.scale;
    expect(view.getUint16(col * 2)).toBe(
      east < world.terrain.replaceWestOf ? cap : 65535
    );
  }
});
