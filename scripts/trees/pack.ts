// Keep the original record ranks and band boundaries for distance thinning.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  TreeIndex,
  TREE_BYTES,
  bandEnd,
  type TreesManifest,
  type TreeTile,
} from "../../src/components/scene/trees/manifest";
import { treePages, pageLayout } from "../../src/components/scene/trees/pages";
import { clearRoads } from "./clearRoads";
import { packRecords } from "./records";

const root = "public/trees/";
const source = readFileSync("public/roads/wellington/trees.json", "utf8");

const {
  roadExclusions,
  ...manifest
}: TreesManifest & { roadExclusions: Record<string, number[]> } =
  JSON.parse(source);

const survey: TreesManifest = JSON.parse(
  readFileSync(root + "manifest.json", "utf8")
);

if (!manifest.version || manifest.version !== survey.version)
  throw Error(
    "Tree survey changed. Refresh road exclusions with npm run build:assets -- wellington."
  );

const counts: Record<string, number[]> = {};

const version = createHash("sha256")
  .update("planes-br-v2")
  .update(pageLayout)
  .update(source)
  .digest("hex")
  .slice(0, 12);

const index = new TreeIndex({ ...manifest, version, counts });

for (const tile of index.tiles) {
  const removed = roadExclusions[tile.key];

  if (!removed?.length) continue;
  counts[tile.key] = manifest.bands.map((fraction) => {
    const end = bandEnd(tile.count, fraction);

    return end - removed.filter((i) => i < end).length;
  });
}

function records(tile: TreeTile, band: number) {
  const { key, count } = tile;
  const start = band ? bandEnd(count, manifest.bands[band - 1]) : 0;
  const end = bandEnd(count, manifest.bands[band]);

  if (start === end) return Buffer.alloc(0);
  const file = `${root}${band}/${key}.bin`;
  const data = readFileSync(file);

  if (data.length !== (end - start) * TREE_BYTES)
    throw Error("Unexpected size of " + file);

  const kept = clearRoads(
    new Uint16Array(new Uint8Array(data).buffer),
    start,
    roadExclusions[key]
  );

  if (
    kept.byteLength !==
    (index.end(tile, band) - index.end(tile, band - 1)) * TREE_BYTES
  )
    throw Error("Invalid exclusions for " + file);

  return Buffer.from(kept.buffer, kept.byteOffset, kept.byteLength);
}

function publish(path: string, records: Buffer) {
  mkdirSync(dirname(root + path), { recursive: true });
  writeFileSync(root + path, packRecords(records));
}

const { pages, loose } = treePages(index);

for (const { path, tiles, bytes, first, next } of pages.values()) {
  const output = Buffer.concat(
    tiles.flatMap((tile) =>
      Array.from({ length: next - first }, (_, i) => records(tile, first + i))
    )
  );

  if (output.length !== bytes) throw Error("Unexpected size of " + path);
  publish(path, output);
}

for (const tile of index.tiles) {
  for (let i = loose; i < manifest.bands.length; i++) {
    const data = records(tile, i);

    if (data.length) publish(`pages/${version}/${i}/${tile.key}.bin`, data);
  }
}

writeFileSync(root + "pages/manifest.json", JSON.stringify(index.manifest));
