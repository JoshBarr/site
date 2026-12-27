// The buildings as the close mesh gets them, in shards that can be worked on
// side by side: SHELL_DUMP=<dir> node scripts/buildings/build_tiles.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { serialize } from "node:v8";

const SHARD = 8000;

export async function dumpShells(buildings, dir, extra) {
  await mkdir(dir, { recursive: true });

  for (let from = 0; from < buildings.length; from += SHARD) {
    const rows = [];

    for (const b of buildings.slice(from, from + SHARD)) {
      // Functions don't serialise. A building over a road keeps a flag.
      const { deckAt, ring: _ring, ...rest } = b;
      rows.push({ ...rest, deck: Boolean(deckAt), ...(await extra(b)) });
    }

    await writeFile(`${dir}/${from / SHARD}.bin`, serialize(rows));
  }

  console.log(`${buildings.length} buildings dumped`);
}
