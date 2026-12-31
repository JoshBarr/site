// node_modules/.bin/jiti scripts/traffic/wellington/roofs.ts
// Where buildings as drawn stand over the ground, verandahs and all, and how
// far down each one's walls go, for grade.py. The outlines it has miss some,
// and bare-earth lidar has taken many a verandah for the ground.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import {
  models,
  NONE,
  Plan,
  roofs,
  SQUARE,
  type Tile,
  tilesOver,
} from "../../placement/drawn";
import { inParts } from "../../placement/parts";

const out = ".cache/traffic/wellington/roofs/";

// SAFETY: fronts.py writes it just before it runs this.
const { squares } = JSON.parse(
  readFileSync(".cache/traffic/wellington/squares.json", "utf8")
) as { squares: [number, number][] };

/** The lowest corner of what's over each cell, as drawn, m. */
function feet(plan: Plan, tiles: Tile[], hold: Float32Array) {
  const foot = new Float32Array(plan.cells ** 2).fill(Infinity);

  for (const { data } of tiles) {
    const { index, position, extra } = data;
    const end = data.near ?? index.length;
    const lowest = new Map<number, number>();

    for (let i = 0; i < position.length / 3; i++) {
      const seed = extra[i * 4 + 1];
      const y = position[i * 3 + 1];

      if (!(lowest.get(seed)! <= y)) lowest.set(seed, y);
    }

    for (let i = 0; i < end; i += 3) {
      const low = lowest.get(extra[index[i] * 4 + 1])!;
      plan.triangle(position, index[i], index[i + 1], index[i + 2], (cell) => {
        foot[cell] = Math.min(foot[cell], low);
      });
    }
  }

  // One modelled by hand stands on whatever's there.
  for (let i = 0; i < foot.length; i++)
    if (foot[i] === Infinity && hold[i] !== NONE) foot[i] = -Infinity;

  return foot;
}

const clamp = (cm: number) => Math.max(-32767, Math.min(32767, Math.round(cm)));

/**
 * The highest roof over each square metre, then the lowest foot there, cm as
 * drawn; no roof is -32768.
 */
async function look(items: [number, number][]) {
  for (const [x, z] of items) {
    const plan = new Plan(x, z);
    const tiles = await tilesOver(plan);
    const top = roofs(plan, tiles);
    models(plan, top);
    const foot = feet(plan, tiles, top);
    const area = SQUARE * SQUARE;

    const over = new Int16Array(2 * area)
      .fill(-32768, 0, area)
      .fill(32767, area);

    for (let i = 0; i < top.length; i++) {
      if (top[i] === NONE) continue;
      const row = Math.floor(i / plan.cells) >> 1;
      const at = row * SQUARE + ((i % plan.cells) >> 1);
      over[at] = Math.max(over[at], clamp(top[i] * 100));
      over[area + at] = Math.min(over[area + at], clamp(foot[i] * 100));
    }

    writeFileSync(out + x + "_" + z + ".bin", gzipSync(over));
  }

  return items.length;
}

mkdirSync(out, { recursive: true });

await inParts(
  "scripts/traffic/wellington/roofs.ts",
  () => squares,
  look,
  (counts) =>
    console.log(
      "roofs over",
      counts.reduce((a, b) => a + b, 0),
      "squares"
    )
);
