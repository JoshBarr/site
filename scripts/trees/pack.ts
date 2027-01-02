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
import { readFits } from "./fits";
import { leftOut, readMeasured, stood } from "./measured";
import { packRecords } from "./records";
import {
  TRACED_BAND,
  byHand,
  clearCourts,
  clearYards,
  goneFrom,
  goneTrees,
  inTile,
  isClear,
  replacedBy,
  tracedRecord,
  tracedTrees,
} from "./traced";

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

const { fits, source: fitted } = readFits();

if (fits.version !== survey.version)
  throw Error("Tree survey changed. Run npx jiti scripts/trees/fit.ts");

const { measured, source: measures } = readMeasured(survey.version);

/** What's been done to the survey's, a list to each tile. */
const changes = { measured, fits };
const { kindBits } = manifest.encoding;

/** Trees traced by hand: their records by tile, and the survey's they're for. */
const traced = new Map<string, { records: number[]; replaced: number[] }>();

const courts = [
  ...clearCourts(manifest.origin),
  ...clearYards(manifest.origin),
];

const onCourt = isClear(courts);

const planted = tracedTrees(manifest.origin).filter(
  ({ x, z }) => !onCourt(x, z)
);

const surer = byHand(manifest.origin);
const gone = [...goneTrees(manifest.origin), ...courts];

for (const tile of new TreeIndex(survey).tiles) {
  const trees = planted.filter((t) => inTile(t, tile));

  const instead = surer.filter((t) => inTile(t, tile));

  const cleared = gone.filter(
    ({ x, z, radius }) =>
      x > tile.minX - radius &&
      x < tile.minX + tile.size + radius &&
      z > tile.minZ - radius &&
      z < tile.minZ + tile.size + radius
  );

  if (!trees.length && !cleared.length) continue;

  const whole = Buffer.concat(
    manifest.bands.map((_, band) => surveyed(tile, band).data)
  );

  const data = new Uint16Array(new Uint8Array(whole).buffer);
  const now = stood(whole, 0, tile, changes, kindBits);

  traced.set(tile.key, {
    records: trees.flatMap((t) => tracedRecord(t, tile, manifest.encoding)),
    replaced: [
      ...replacedBy(instead, [data, now], tile),
      ...goneFrom(cleared, [data, now], tile),
    ],
  });

  const row = manifest.tiles.find(([x, y]) => x === tile.x && y === tile.y)!;
  row[5] = Math.max(row[5], ...trees.map(({ height }) => height));
}

const counts: Record<string, number[]> = {};

const version = createHash("sha256")
  .update("planes-br-v2")
  .update(pageLayout)
  .update(source)
  .update(fitted)
  .update(measures)
  .update(JSON.stringify([...traced]))
  .digest("hex")
  .slice(0, 12);

const index = new TreeIndex({ ...manifest, version, counts });

/** Trees left out of a tile: on the roads, where there's no room, or no trees. */
const left = new Map(
  index.tiles.map(({ key }) => [
    key,
    [
      ...new Set([
        ...(roadExclusions[key] ?? []),
        ...leftOut(key, changes),
        ...(traced.get(key)?.replaced ?? []),
      ]),
    ].sort((a, b) => a - b),
  ])
);

for (const tile of index.tiles) {
  const removed = left.get(tile.key)!;
  const own = (traced.get(tile.key)?.records.length ?? 0) / (TREE_BYTES / 2);

  if (!removed.length && !own) continue;
  counts[tile.key] = manifest.bands.map((fraction, band) => {
    const end = bandEnd(tile.count, fraction);

    return (
      end -
      removed.filter((i) => i < end).length +
      (band < TRACED_BAND ? 0 : own)
    );
  });
}

/** A band of a tile as the survey has it, and its first tree's place in it. */
function surveyed({ key, count }: TreeTile, band: number) {
  const start = band ? bandEnd(count, manifest.bands[band - 1]) : 0;
  const end = bandEnd(count, manifest.bands[band]);

  if (start === end) return { start, data: Buffer.alloc(0) };
  const file = `${root}${band}/${key}.bin`;
  const data = readFileSync(file);

  if (data.length !== (end - start) * TREE_BYTES)
    throw Error("Unexpected size of " + file);

  return { start, data };
}

function records(tile: TreeTile, band: number) {
  const { key } = tile;
  const { start, data } = surveyed(tile, band);

  const kept = clearRoads(
    stood(data, start, tile, changes, kindBits),
    start,
    left.get(key)
  );

  const own = band === TRACED_BAND ? (traced.get(key)?.records ?? []) : [];
  const all = Uint16Array.from([...kept, ...own]);

  if (
    all.byteLength !==
    (index.end(tile, band) - index.end(tile, band - 1)) * TREE_BYTES
  )
    throw Error("Invalid exclusions for " + key);

  return Buffer.from(all.buffer);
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
