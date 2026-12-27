// After a building rebake: the readings name a wall by its corners' numbers
// in the plain tiles, which a rebuilt tile gives out afresh.
//
//   mv .cache/fronts/plain .cache/fronts/baked
//   node scripts/buildings/bake.mjs --plain
//   node scripts/buildings/fronts/renumber.mjs .cache/fronts/baked
//   .cache/facades/venv/bin/python scripts/buildings/fronts/renumber.py
//
// Finds each old wall among the new ones by where it stands, and writes
// .cache/fronts/renumbered.json, by tile, old corners to new (null for a wall
// that's gone), for renumber.py to put through the readings.
import { readFile, writeFile } from "node:fs/promises";
import { brotliDecompressSync } from "node:zlib";
import { createJiti } from "jiti";
import { wallPairs } from "../window_study.mjs";

const load = createJiti(import.meta.url);

const { decodeTile } = load(
  "../../../src/components/scene/buildings/decode.ts"
);

const NOW = ".cache/fronts/plain";
const before = process.argv[2];

/** A tile's bounds can move with its buildings, and its steps are 1 cm. */
const SAME = 0.04;

const manifestOf = async (root) =>
  JSON.parse(await readFile(root + "/manifest.json", "utf8"));

const rowsOf = ({ levels }) =>
  new Map(
    levels
      .find((l) => l.level === 7)
      .tiles.map((row) => [`${row[0]}/${row[1]}`, row])
  );

async function wallsOf(root, { encoding }, row) {
  const [x, y, minX, minZ, maxX, maxZ] = row;
  const file = await readFile(`${root}/7/${x}/${y}.bin`);

  const { data } = await decodeTile(
    new Uint8Array(brotliDecompressSync(file)).buffer,
    { minX, minZ, maxX, maxZ, encoding, pooled: true }
  );

  const flat = new Float64Array(data.position.length);

  for (let i = 0; i < flat.length; i += 3)
    flat.set(
      [data.position[i], -data.position[i + 2], data.position[i + 1]],
      i
    );

  return wallPairs({ positions: flat, triangles: [...data.index] }).map(
    ({ corners }) => ({
      corners,
      // flatMap leaves a typed array whole, so not a slice of `flat`.
      place: corners.flatMap((v) => [0, 1, 2].map((k) => flat[3 * v + k])),
    })
  );
}

const was = await manifestOf(before);
const is = await manifestOf(NOW);
const rows = rowsOf(is);
const out = {};
let kept = 0;
let gone = 0;

for (const [tile, row] of rowsOf(was)) {
  const now = rows.get(tile);

  // The same bytes, so the same numbers.
  if (now?.[13] === row[13]) continue;
  const old = await wallsOf(before, was, row);
  const found = now ? await wallsOf(NOW, is, now) : [];
  const cells = new Map();
  const cell = (x, y) => Math.round(x) * 1e6 + Math.round(y);

  for (const wall of found) {
    const key = cell(wall.place[0], wall.place[1]);
    cells.set(key, [...(cells.get(key) ?? []), wall]);
  }

  out[tile] = {};

  for (const { corners, place } of old) {
    const near = [-SAME, SAME].flatMap((dx) =>
      [-SAME, SAME].map((dy) => cell(place[0] + dx, place[1] + dy))
    );

    const wall = [...new Set(near)]
      .flatMap((key) => cells.get(key) ?? [])
      .find(
        (w) =>
          !w.taken && w.place.every((v, i) => Math.abs(v - place[i]) < SAME)
      );

    if (wall) wall.taken = true;
    out[tile][corners.join()] = wall?.corners ?? null;

    if (wall) kept++;
    else gone++;
  }
}

// Renumbering drops the readings of walls that are gone.
if (gone > kept) throw Error(`Only ${kept} walls found again, ${gone} gone`);

await writeFile(".cache/fronts/renumbered.json", JSON.stringify(out));

console.log(
  `${Object.keys(out).length} tiles rebuilt: ${kept} walls found again, ${gone} gone`
);
