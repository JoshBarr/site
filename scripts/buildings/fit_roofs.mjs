// Reads each footprint's roof from the 1m lidar: flat, single-pitch
// (skillion), gabled or hipped, its eaves' height and its pitch, for
// build_tiles.mjs to build in place of a flat-topped box.
//
//   .venv-terrain/bin/python -I scripts/buildings/fetch_roof_lidar.py
//   node scripts/buildings/fit_roofs.mjs
//
// Each shape is fitted to the surface's height above the ground at every
// metre sample at least INSET in from the outline (nearer, the samples mix
// in the ground around), by least squares, twice, the second time without
// the samples furthest off (a tree over a corner, an aerial, a chimney).
// The shapes are then compared on all the samples, each sample's miss
// counted up to MISS only, with a cost for each number fitted (BIC). A
// pitched roof has to beat a flat one clearly, pitch within reason, and
// agree with the height build_footprints.py believed (which isn't the
// lidar's where that read a tree), or the building stays flat.
//
// Output: .cache/buildings/roofs.json
//   {"roofs": {"<osm id>@<e>,<n>": [type, ...]}} keyed by the id and the
//   footprint's first corner, rounded; type (roofs.mjs ROOF):
//     1 skillion  [1, a, gx, gy]: height a + gx·x + gy·y, x and y metres
//                 east and north of the first corner
//     2 gable     [2, eave, slope]
//     3 hip       [3, eave, slope]
//   Heights are metres above the ground; flat roofs aren't listed.

import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  ROOF,
  edgeDistance,
  inside,
  peakRise,
  riseAt,
  wingsOf,
} from "./roofs.mjs";
import { BUILT } from "./since.mjs";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);

const CACHE = path.join(ROOT, ".cache/buildings");
const FOOTPRINTS = path.join(CACHE, "footprints.json");
const LIDAR = path.join(CACHE, "chm1m");
const OUT = path.join(CACHE, "roofs.json");

// The terrain's quadtree (scripts/terrain/build_tiles.py): root centred on
// ORIGIN, ROOT_SIZE across; the lidar's tiles are its level 6.
const ORIGIN = [1748000, 5428000];
const ROOT_SIZE = 65536;
const TILE = ROOT_SIZE / 2 ** 6;
const WEST = ORIGIN[0] - ROOT_SIZE / 2;
const NORTH = ORIGIN[1] + ROOT_SIZE / 2;

/** Samples nearer the outline than this, m, are left out. */
const INSET = 0.7;

/** Fewer samples than this and the roof isn't read. */
const MIN_SAMPLES = 10;

/** A sample's miss counts up to this, m. */
const MISS = 0.8;

/** A pitched roof has to beat a flat one's score by this much. */
const BETTER = 8;

/** A gable or hip wins over a single pitch within this much of its score. */
const FAVOUR = 6;

/** Pitches believed, rise a metre in: about 5° to 50°. */
const SLOPE = [0.08, 1.2];

/** Eaves believed, m above the ground. */
const EAVE = [1.8, 30];

/** A single pitch steeper than this is two planes read as one. */
const SKILLION_MAX = 0.6;

/** Or one rising less than this across the building, m, a flat roof. */
const SKILLION_RISE = 0.8;

const tiles = new Map();

async function tile(tx, ty) {
  const key = `${tx}_${ty}`;

  if (!tiles.has(key)) {
    const file = path.join(LIDAR, `${key}.npy`);
    let data = null;

    if (existsSync(file)) {
      const buf = await readFile(file);
      // .npy: magic, version, header length, header, then the array.
      const headerLength = buf.readUInt16LE(8);
      const offset = 10 + headerLength;
      data = new Uint16Array(
        buf.buffer.slice(buf.byteOffset + offset, buf.byteOffset + buf.length)
      );
    }

    tiles.set(key, data);
  }

  return tiles.get(key);
}

/** Height above the ground at the metre sample (i, j) east and south, or null. */
async function heightAt(col, row) {
  const tx = Math.floor(col / TILE);
  const ty = Math.floor(row / TILE);
  const data = await tile(tx, ty);

  if (!data) return null;
  const v = data[(row - ty * TILE) * TILE + (col - tx * TILE)];

  return v === 0 ? null : v / 100;
}

/** Least squares for rows of features against targets. */
function solve(rows, targets) {
  const n = rows[0].length;
  const a = Array.from({ length: n }, () => new Float64Array(n + 1));

  rows.forEach((row, k) => {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) a[i][j] += row[i] * row[j];
      a[i][n] += row[i] * targets[k];
    }
  });

  for (let i = 0; i < n; i++) {
    let pivot = i;

    for (let r = i + 1; r < n; r++) {
      if (Math.abs(a[r][i]) > Math.abs(a[pivot][i])) pivot = r;
    }

    [a[i], a[pivot]] = [a[pivot], a[i]];

    if (Math.abs(a[i][i]) < 1e-9) return null;

    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = a[r][i] / a[i][i];

      for (let c = i; c <= n; c++) a[r][c] -= f * a[i][c];
    }
  }

  return a.map((row, i) => row[n] / row[i]);
}

/** Fits, drops the worst misses, fits again: coefficients and score. */
function fit(features, heights) {
  let keep = heights.map((_, k) => k);
  let coefficients = null;

  for (let pass = 0; pass < 2; pass++) {
    coefficients = solve(
      keep.map((k) => features[k]),
      keep.map((k) => heights[k])
    );

    if (!coefficients) return null;

    const misses = heights.map((h, k) =>
      Math.abs(h - features[k].reduce((s, f, i) => s + f * coefficients[i], 0))
    );

    const sorted = [...misses].sort((a, b) => a - b);
    const spread = Math.max(0.5, 3 * 1.4826 * sorted[sorted.length >> 1]);
    keep = keep.filter((k) => misses[k] <= spread);

    if (keep.length < MIN_SAMPLES) return null;
  }

  const n = heights.length;
  let loss = 0;

  heights.forEach((h, k) => {
    const miss =
      h - features[k].reduce((s, f, i) => s + f * coefficients[i], 0);

    loss += Math.min(miss * miss, MISS * MISS);
  });

  const score =
    n * Math.log(Math.max(loss / n, 0.01)) + coefficients.length * Math.log(n);

  return { coefficients, score };
}

async function main() {
  const { buildings: mapped } = JSON.parse(await readFile(FOOTPRINTS, "utf8"));
  const roofs = {};

  // And what's been built since, but for those newer than the lidar.
  const buildings = [...mapped, ...BUILT.filter(([, , , roof]) => !roof)];

  const counts = {
    unread: 0,
    flat: 0,
    skillion: 0,
    gable: 0,
    hip: 0,
    disagree: 0,
  };

  for (const [id, height, flat] of buildings) {
    const [e0, n0] = flat;
    const ring = [];

    for (let i = 0; i < flat.length; i += 2) {
      ring.push([flat[i] - e0, flat[i + 1] - n0]);
    }

    let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];

    for (const [x, y] of ring) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }

    // Metre samples, centred on whole metres plus a half from the root.
    const xs = [];
    const ys = [];
    const hs = [];
    const c0 = Math.floor(e0 + minX - WEST);
    const c1 = Math.ceil(e0 + maxX - WEST);
    const r0 = Math.floor(NORTH - (n0 + maxY));
    const r1 = Math.ceil(NORTH - (n0 + minY));

    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const x = WEST + col + 0.5 - e0;
        const y = NORTH - row - 0.5 - n0;

        if (!inside(ring, x, y) || edgeDistance(ring, x, y) < INSET) continue;
        const h = await heightAt(col, row);

        if (h === null) continue;
        xs.push(x);
        ys.push(y);
        hs.push(h);
      }
    }

    if (hs.length < MIN_SAMPLES) {
      counts.unread++;
      continue;
    }

    const flatFit = fit(
      hs.map(() => [1]),
      hs
    );

    if (!flatFit) {
      counts.unread++;
      continue;
    }

    let best = { type: ROOF.flat, score: flatFit.score - BETTER };

    const skillion = fit(
      xs.map((x, k) => [1, x, ys[k]]),
      hs
    );

    if (skillion) {
      const [a, gx, gy] = skillion.coefficients;
      const slope = Math.hypot(gx, gy);

      if (
        slope >= SLOPE[0] &&
        slope <= SKILLION_MAX &&
        skillion.score < best.score
      ) {
        best = {
          type: ROOF.skillion,
          score: skillion.score,
          roof: [ROOF.skillion, a, gx, gy],
        };
      }
    }

    const { wings } = wingsOf(ring);

    if (wings.length) {
      for (const type of [ROOF.gable, ROOF.hip]) {
        if (type === ROOF.gable && !wings.every((w) => w.rect)) continue;
        const rise = xs.map((x, k) => riseAt(wings, type, x, ys[k]) ?? 0);

        const pitched = fit(
          rise.map((r) => [1, r]),
          hs
        );

        if (!pitched) continue;
        const [eave, slope] = pitched.coefficients;

        if (slope < SLOPE[0] || slope > SLOPE[1]) continue;

        if (eave < EAVE[0] || eave > EAVE[1]) continue;

        // A gable or hip is favoured over a single pitch that fits about
        // as well: the plane's third number buys it a little on any roof.
        const score =
          pitched.score - (best.type === ROOF.skillion ? FAVOUR : 0);

        if (score >= best.score) continue;
        best = { type, score: pitched.score, roof: [type, eave, slope], wings };
      }
    }

    // Against what build_footprints.py believed: a guess for a building
    // under a tree, or the lidar's own upper quartile.
    if (best.type === ROOF.gable || best.type === ROOF.hip) {
      const [, eave, slope] = best.roof;
      const ridge = eave + slope * peakRise(best.wings, best.type);

      if (height < eave - 1 || height > ridge + 1.5) {
        counts.disagree++;
        best = { type: ROOF.flat };
      }
    } else if (best.type === ROOF.skillion) {
      const [, a, gx, gy] = best.roof;
      const along = ring.map(([x, y]) => a + gx * x + gy * y);

      if (
        Math.max(...along) - Math.min(...along) < SKILLION_RISE ||
        Math.min(...along) < EAVE[0] ||
        height < Math.min(...along) - 1 ||
        height > Math.max(...along) + 1.5
      ) {
        counts.disagree++;
        best = { type: ROOF.flat };
      }
    }

    const name = Object.keys(ROOF).find((k) => ROOF[k] === best.type);
    counts[name]++;

    if (best.type !== ROOF.flat) {
      roofs[`${id}@${Math.round(e0)},${Math.round(n0)}`] = best.roof.map(
        (v, i) => (i === 0 ? v : Math.round(v * 1000) / 1000)
      );
    }
  }

  await writeFile(OUT, JSON.stringify({ roofs }));
  console.log(counts);
}

await main();
