// Where the readings' walls stand in the world, so that a rebuilt city can
// have them again whatever its walls are numbered, and wherever eaves have
// moved them to.
//
//   node scripts/buildings/fronts/place.mjs island-bay
//
// Takes what find.py found on a block's walls, or on every block's, from
// .cache/fronts into openings/, which the building bake reads.
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { brotliCompressSync, brotliDecompressSync } from "node:zlib";

const HERE = "scripts/buildings/fronts/";
const PLACED = HERE + "openings/";

/** A read wall is this near one that's there now, across it, m. */
export const ACROSS = 0.8;

/** And turned no more than this from it, by cosine. */
export const TURNED = 0.97;

/** Over this much of its length a wall has been read, or isn't, m or share. */
const READ = 0.5;

/** What's cut off the end of a verandah or a garage leaves this much of it. */
const LEFT = 0.6;

/** A block's openings, each wall by its two ends: x and z, then its foot. */
async function placed(block) {
  const read = async (file) =>
    JSON.parse(await readFile(`.cache/fronts/${block}/${file}.json`, "utf8"));

  const { walls } = await read("walls");

  const places = new Map(
    walls.map((wall) => [`${wall.tile}/${wall.corners}`, wall])
  );

  return (await read("openings")).map(({ tile, corners, items }) => {
    const wall = places.get(`${tile}/${corners}`);

    if (!wall)
      throw Error(`${block} has readings of a wall it hasn't: ${corners}`);

    if (wall.odd) return { tile, ...wall.odd, items, odd: true };
    const [[a, foot, b]] = wall.triangles;

    return {
      tile,
      a: [a[0], a[2]],
      b: [b[0], b[2]],
      low: foot[1],
      high: Math.max(a[1], b[1]),
      items,
    };
  });
}

const cm = (v) => Math.round(v * 100);

/**
 * Walls as they're kept: a column for each number, in centimetres, and most
 * of them from the one before, which is what makes them small.
 */
export function pack(walls) {
  const tiles = [];
  const wall = { x: [], z: [], dx: [], dz: [], low: [], tall: [], items: [] };
  const item = { kind: [], left: [], wide: [], sill: [], tall: [], posts: [] };
  const odd = [];
  let [x, z, low] = [0, 0, 0];

  for (const [i, one] of walls.entries()) {
    const { tile, a, b, low: foot, high, items } = one;

    if (one.odd) odd.push(i);

    if (tiles.at(-2) === tile) tiles[tiles.length - 1]++;
    else tiles.push(tile, 1);
    const at = [cm(a[0]), cm(a[1]), cm(foot)];
    wall.x.push(at[0] - x);
    wall.z.push(at[1] - z);
    wall.dx.push(cm(b[0]) - at[0]);
    wall.dz.push(cm(b[1]) - at[1]);
    wall.low.push(at[2] - low);
    wall.tall.push(cm(high) - at[2]);
    wall.items.push(items.length);
    [x, z, low] = at;

    for (const { kind, left, right, sill, head, posts } of items) {
      item.kind.push(kind);
      item.left.push(cm(left));
      item.wide.push(cm(right) - cm(left));
      item.sill.push(cm(sill) - low);
      item.tall.push(cm(head) - cm(sill));

      if (kind === "v") item.posts.push(posts);
    }
  }

  item.kind = item.kind.join("");

  return brotliCompressSync(JSON.stringify({ tiles, wall, item, odd }));
}

export function unpack(bytes) {
  const {
    tiles,
    wall,
    item,
    odd = [],
  } = JSON.parse(brotliDecompressSync(bytes));

  const uneven = new Set(odd);
  const walls = [];
  let [x, z, low, i, k, v] = [0, 0, 0, 0, 0, 0];

  for (let t = 0; t < tiles.length; t += 2)
    for (let n = 0; n < tiles[t + 1]; n++, i++) {
      x += wall.x[i];
      z += wall.z[i];
      low += wall.low[i];
      const items = [];

      for (const end = k + wall.items[i]; k < end; k++) {
        const kind = item.kind[k];
        const sill = low + item.sill[k];

        items.push({
          kind,
          left: item.left[k] / 100,
          right: (item.left[k] + item.wide[k]) / 100,
          sill: sill / 100,
          head: (sill + item.tall[k]) / 100,
          ...(kind === "v" && { posts: item.posts[v++] }),
        });
      }

      walls.push({
        tile: tiles[t],
        a: [x / 100, z / 100],
        b: [(x + wall.dx[i]) / 100, (z + wall.dz[i]) / 100],
        low: low / 100,
        high: (low + wall.tall[i]) / 100,
        items,
        ...(uneven.has(i) && { odd: true }),
      });
    }

  return walls;
}

/** The files the building bake's fronts come from. */
export const frontFiles = async () =>
  (await readdir(PLACED)).map((file) => PLACED + file);

/** Every wall read, by the finest tile it's on: `x/y`. */
export async function readFronts() {
  const blocks = JSON.parse(await readFile(HERE + "blocks.json", "utf8"));
  const walls = new Map();

  // A wall on the edge of two suburbs can be in both: the first's.
  // Public buildings were read by eye, and what a suburb has there goes.
  for (const [block, { sites }] of Object.entries(blocks)) {
    const file = PLACED + block + ".json.br";

    if (!existsSync(file)) continue;

    for (const wall of unpack(await readFile(file))) {
      const id = [wall.tile, wall.a, wall.b, wall.low].join("/");

      if (!walls.has(id)) walls.set(id, { ...wall, sited: Boolean(sites) });
    }
  }

  const tiles = Object.groupBy(walls.values(), ({ tile }) => tile);

  for (const own of Object.values(tiles)) {
    const seen = own.filter((wall) => wall.sited).map(withLine);

    for (const wall of seen.length ? own : [])
      if (!wall.sited) wall.items = unseen(wall, seen);
  }

  return new Map(Object.entries(tiles));
}

const lineOf = ([ax, az], [bx, bz]) => {
  const width = Math.hypot(bx - ax, bz - az);

  return { width, right: [(bx - ax) / width, (bz - az) / width] };
};

const withLine = (wall) => ({ ...wall, ...lineOf(wall.a, wall.b) });

/** What's on a wall, but not where any of these stand along it. */
function unseen(wall, others) {
  const { right } = lineOf(wall.a, wall.b);

  const spans = others.flatMap((o) => {
    if (o.right[0] * right[0] + o.right[1] * right[1] < TURNED) return [];
    const [dx, dz] = [o.a[0] - wall.a[0], o.a[1] - wall.a[1]];

    if (Math.abs(dx * right[1] - dz * right[0]) > ACROSS) return [];

    if (o.high < wall.low + 0.5 || o.low > wall.high - 0.5) return [];
    const start = dx * right[0] + dz * right[1];

    return [[start, start + o.width]];
  });

  return wall.items.filter(
    ({ left, right: end }) =>
      !spans.some(([a, b]) => left < b - 0.1 && end > a + 0.1)
  );
}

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

if (process.argv[1] === import.meta.filename) {
  const blocks = process.argv.slice(2);
  await mkdir(PLACED, { recursive: true });

  for (const block of blocks.length ? blocks : await readdir(".cache/fronts")) {
    if (!existsSync(`.cache/fronts/${block}/openings.json`)) continue;
    const walls = await placed(block);
    await writeFile(PLACED + block + ".json.br", pack(walls));
    console.log(block, walls.length, "walls");
  }
}
