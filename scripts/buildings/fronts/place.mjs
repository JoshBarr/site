// Where the readings' walls stand in the world, so that a rebuilt city can
// have them again whatever its walls are numbered, and wherever eaves have
// moved them to. walls.mjs wrote both the numbers and the places.
import { existsSync } from "node:fs";
import { readFile, stat, writeFile } from "node:fs/promises";

const at = (block, file) => `.cache/fronts/${block}/${file}.json`;

/** A read wall is this near one that's there now, across it, m. */
const ACROSS = 0.8;

/** And turned no more than this from it, by cosine. */
const TURNED = 0.97;

/** Over this much of its length a wall has been read, or isn't, m or share. */
const READ = 0.5;

/** What's cut off the end of a verandah or a garage leaves this much of it. */
const LEFT = 0.6;

const time = async (file) =>
  existsSync(file) ? (await stat(file)).mtimeMs : 0;

/** A block's openings, each wall by its two ends: x and z, then its foot. */
export async function placed(block) {
  const [openings, walls, out] = ["openings", "walls", "placed"].map((file) =>
    at(block, file)
  );

  if (!existsSync(openings)) return [];

  if ((await time(out)) > Math.max(await time(openings), await time(walls)))
    return JSON.parse(await readFile(out, "utf8"));

  const places = new Map(
    JSON.parse(await readFile(walls, "utf8")).walls.map((wall) => [
      `${wall.tile}/${wall.corners}`,
      wall.triangles,
    ])
  );

  const round = (v) => Math.round(v * 1000) / 1000;

  const list = JSON.parse(await readFile(openings, "utf8")).map(
    ({ tile, corners, items }) => {
      const triangles = places.get(`${tile}/${corners}`);

      if (!triangles)
        throw Error(`${block} has readings of a wall it hasn't: ${corners}`);
      const [[a, foot, b]] = triangles;

      return {
        tile,
        a: [a[0], a[2]].map(round),
        b: [b[0], b[2]].map(round),
        low: round(foot[1]),
        high: round(Math.max(a[1], b[1])),
        items,
      };
    }
  );

  await writeFile(out, JSON.stringify(list));

  return list;
}

const lineOf = ([ax, az], [bx, bz]) => {
  const width = Math.hypot(bx - ax, bz - az);

  return { width, right: [(bx - ax) / width, (bz - az) / width] };
};

/**
 * The walls there are now, each `{ corners, a, b, low, roof }`, that were read
 * as one of these, with what was seen on them. Nothing seen is a reading too:
 * a wall without windows.
 */
export function hung(readings, walls) {
  const cells = new Map();
  const cell = ([x, z]) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`;

  const reading = readings.map((r) => ({ ...r, ...lineOf(r.a, r.b) }));

  // By every square a read wall passes through, or passes near.
  for (const r of reading) {
    const keys = new Set();

    for (let s = -1; s < r.width + 1; s += 4)
      for (const dx of [-1, 1])
        for (const dz of [-1, 1])
          keys.add(
            cell([r.a[0] + r.right[0] * s + dx, r.a[1] + r.right[1] * s + dz])
          );

    for (const key of keys) cells.set(key, [...(cells.get(key) ?? []), r]);
  }

  const best = new Map();
  const found = [];

  for (const wall of walls) {
    const { a, b, low, roof } = wall;
    const { width, right } = lineOf(a, b);
    const near = new Set();

    for (let s = 0; s <= width; s += 4)
      for (const r of cells.get(
        cell([a[0] + right[0] * s, a[1] + right[1] * s])
      ) ?? [])
        near.add(r);

    let read = 0;
    const entry = { corners: wall.corners, items: [] };

    for (const r of near) {
      if (r.right[0] * right[0] + r.right[1] * right[1] < TURNED) continue;
      const [dx, dz] = [r.a[0] - a[0], r.a[1] - a[1]];
      const off = Math.abs(dx * right[1] - dz * right[0]);
      const start = dx * right[0] + dz * right[1];
      const from = Math.max(0, start);
      const to = Math.min(width, start + r.width);

      if (off > ACROSS || to - from < 0.2) continue;

      if (r.high < low + 0.5 || r.low > roof(width / 2) - 0.5) continue;
      read += to - from;

      for (const item of r.items) {
        const middle = start + (item.left + item.right) / 2;
        const height = (item.sill + item.head) / 2;

        if (middle < 0 || middle > width) continue;

        if (height < low || height > roof(middle)) continue;
        const left = Math.max(0, start + item.left);
        const end = Math.min(width, start + item.right);

        if (end - left < LEFT * (item.right - item.left)) continue;
        const prior = best.get(item);

        if (prior && prior.off <= off) continue;

        if (prior)
          prior.entry.items.splice(prior.entry.items.indexOf(prior.hung), 1);
        const hung = { ...item, left, right: end };
        entry.items.push(hung);
        best.set(item, { off, entry, hung });
      }
    }

    if (read > Math.min(READ * width, 6) || entry.items.length)
      found.push(entry);
  }

  return { found, hung: best.size };
}
