// Gives every tree the room there is for it: out of the buildings, off the
// roads and the railway and clear of their bridges, as the scene draws them,
// which isn't quite where the lidar saw them.
//
//   npx jiti scripts/trees/fit.ts [--check]
//
// Run it after the trees, buildings or streets steps, or measure.py, then pack.ts. Writes
// fits.json.br beside this, and leaves the surveyed tiles alone.
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import {
  TREE_BYTES,
  TreeIndex,
  bandEnd,
  groundOf,
  type TreesManifest,
} from "../../src/components/scene/trees/manifest";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { createGroundSampler } from "../lib/geo.mjs";
import {
  CELL,
  NONE,
  Plan,
  SQUARE,
  models,
  nearest,
  railway,
  roads,
  roofs,
  squares,
  tilesOver,
} from "../placement/drawn";
import { inParts } from "../placement/parts";
import { LEVEL, deckBeside, fit, readFits, writeFits } from "./fits";
import { measure, partsIn, readMeasured } from "./measured";

/** A crown can reach this far out of its tile, m. */
const MARGIN = 16;

const manifest: TreesManifest & { roadExclusions: Record<string, number[]> } =
  JSON.parse(readFileSync("public/roads/wellington/trees.json", "utf8"));

const { encoding, bands } = manifest;
const index = new TreeIndex(manifest);
const { tiles: measured } = readMeasured(manifest.version).measured;

const tiles = new Map(
  index.tiles.map((t) => [t.minX / SQUARE + "_" + t.minZ / SQUARE, t])
);

type Found = Record<string, number[]>;

async function look(mine: [number, number][]): Promise<Found> {
  const ground = await createGroundSampler("public/terrain");
  const [east, north] = ground.manifest.origin;
  const found: Found = {};

  for (const [x, z] of mine) {
    const tile = tiles.get(x + "_" + z)!;
    const plan = new Plan(x, z, MARGIN);
    const top = roofs(plan, await tilesOver(plan));
    models(plan, top);
    const seal = await roads(plan);
    railway(plan, seal);

    const gone = new Set([
      ...(manifest.roadExclusions[tile.key] ?? []),
      ...partsIn(measured[tile.key]),
    ]);

    const rows: number[] = [];
    let last = 0;
    let start = 0;

    for (const [band, fraction] of bands.entries()) {
      const end = bandEnd(tile.count, fraction);

      if (end === start) continue;
      const bytes = readFileSync(`public/trees/${band}/${tile.key}.bin`);

      const data = measure(
        new Uint16Array(new Uint8Array(bytes).buffer),
        start,
        tile,
        measured[tile.key],
        encoding.kindBits
      );

      for (let i = 0; i < end - start; i++) {
        const tree = start + i;

        if (gone.has(tree)) continue;
        const at = (i * TREE_BYTES) / 2;
        const word = data[at + 2];
        const base = groundOf(word, encoding) * VERTICAL_SCALE;

        const stand = {
          x: tile.minX + (data[at] * tile.size) / 65535,
          z: tile.minZ + (data[at + 1] * tile.size) / 65535,
          ground: base,
          height: (data[at + 3] >> 8) * encoding.heightStep,
          radius: (data[at + 3] & 0xff) * encoding.radiusStep,
        };

        const room = fit(stand, {
          cell: CELL,
          roof: (px, pz) => {
            const cell = plan.cell(px, pz);

            return cell < 0
              ? NONE
              : Math.max(
                  top[cell],
                  deckBeside(stand, seal.high[cell]),
                  deckBeside(stand, seal.low[cell])
                );
          },
          road: (px, pz) => {
            const cell = plan.cell(px, pz);

            if (cell < 0) return false;
            const road = nearest(seal, cell, base);

            return road !== NONE && Math.abs(road - base) < LEVEL;
          },
        });

        if (!room) continue;
        const [e, n] = [east + stand.x, north - stand.z];
        const moved = room.dx || room.dz;

        // The survey's own ground may differ, so only the slope between.
        const up = moved
          ? ((await ground.groundHeight(e + room.dx, n - room.dz)) ?? 0) -
            ((await ground.groundHeight(e, n)) ?? 0)
          : 0;

        const low = word & (0xffff >> (encoding.kindBits ?? 0));

        rows.push(
          tree - last,
          Math.round(room.dx * 10),
          Math.round(room.dz * 10),
          Math.round(room.radius / encoding.radiusStep),
          Math.max(Math.round(up * encoding.ground.scale), -low)
        );
        last = tree;
      }

      start = end;
    }

    if (rows.length) found[tile.key] = rows;
  }

  return found;
}

function gather(parts: Found[]) {
  const tiles = Object.fromEntries(
    parts
      .flatMap((part) => Object.entries(part))
      .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
  );

  const fits = { version: manifest.version!, tiles };

  if (process.argv.includes("--check")) {
    if (!isDeepStrictEqual(readFits().fits, fits))
      throw Error("Trees need fitting. Run npx jiti scripts/trees/fit.ts");

    return;
  }

  let moved = 0;
  let trimmed = 0;
  let dropped = 0;

  for (const rows of Object.values(tiles))
    for (let i = 0; i < rows.length; i += 5) {
      if (!rows[i + 3]) dropped++;
      else if (rows[i + 1] || rows[i + 2]) moved++;
      else trimmed++;
    }

  console.log(
    moved,
    "trees moved,",
    trimmed,
    "trimmed where they are,",
    dropped,
    "left out,",
    writeFits(fits),
    "bytes"
  );
}

void inParts(
  "scripts/trees/fit.ts",
  () => squares().filter(([x, z]) => tiles.has(x + "_" + z)),
  look,
  gather
);
