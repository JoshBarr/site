// The plain walls of one block as the scene draws them, for photos.py.
//
//   node scripts/buildings/bake.mjs --plain
//   node scripts/buildings/fronts/walls.mjs newtown
//
// Reads the finest tiles as they are before any real fronts are drawn. A
// block is a circle, or a box less the blocks it's `without`. Their walls are
// still written, as `elsewhere`, since they can stand in the way of others.
// Or it's a file of `sites`: buildings by name, with their outlines, and each
// wall says which it's of (elevations.py).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { brotliDecompressSync } from "node:zlib";
import { createJiti } from "jiti";
import { wallPairs } from "../window_study.mjs";
import { oddFaces } from "./bays.mjs";

const load = createJiti(import.meta.url);
const scene = "../../../src/components/scene/";
const { decodeTile } = load(scene + "buildings/decode.ts");
const { decodeWindows } = load(scene + "buildings/windowLayout.ts");
const { VERTICAL_SCALE } = load(scene + "terrain/scale.ts");

const ROOT = ".cache/fronts/plain";
const block = process.argv[2];

const blocks = JSON.parse(
  await readFile("scripts/buildings/fronts/blocks.json", "utf8")
);

if (!blocks[block]) throw Error("Which block? " + Object.keys(blocks));

/** An outline off by as much as this still has its building's walls, m. */
const LOOSE = 2.5;

const sites = blocks[block].sites
  ? JSON.parse(
      await readFile("scripts/buildings/fronts/" + blocks[block].sites, "utf8")
    ).map(({ ring }) => {
      const [e, n] = [0, 1].map((k) => ring.map((p) => p[k]));

      return {
        ring,
        box: [
          Math.min(...e) - LOOSE,
          Math.min(...n) - LOOSE,
          Math.max(...e) + LOOSE,
          Math.max(...n) + LOOSE,
        ],
      };
    })
  : undefined;

/** Which site a spot is in, or just outside, in NZTM: -1 for none. */
const siteAt = (e, n) =>
  sites.findIndex(({ ring, box }) => {
    if (e < box[0] || n < box[1] || e > box[2] || n > box[3]) return false;
    let inside = false;

    for (const [i, [e0, n0]] of ring.entries()) {
      const [e1, n1] = ring[(i + 1) % ring.length];
      const [de, dn] = [e1 - e0, n1 - n0];

      const t = Math.min(
        1,
        Math.max(0, ((e - e0) * de + (n - n0) * dn) / (de * de + dn * dn || 1))
      );

      if (Math.hypot(e - e0 - t * de, n - n0 - t * dn) < LOOSE) return true;

      if (n0 > n !== n1 > n && e < e0 + (de * (n - n0)) / dn) inside = !inside;
    }

    return inside;
  });

/** Whether a block has the spot, in NZTM. */
const has = ({ centre, radius, box, without = [] }, e, n) =>
  box
    ? e > box[0] &&
      n > box[1] &&
      e < box[2] &&
      n < box[3] &&
      !without.some((other) => has(blocks[other], e, n))
    : Math.hypot(e - centre[0], n - centre[1]) <= radius;

const { centre = [0, 0], radius = 0 } = blocks[block];

const [west, south, east, north] = (sites
  ? [0, 1, 2, 3].map((k) =>
      Math[k < 2 ? "min" : "max"](...sites.map(({ box }) => box[k]))
    )
  : blocks[block].box) ?? [
  centre[0] - radius,
  centre[1] - radius,
  centre[0] + radius,
  centre[1] + radius,
];

const { levels, encoding, origin } = JSON.parse(
  await readFile(ROOT + "/manifest.json", "utf8")
);

const walls = [];

/** Those that aren't four-cornered, of the sites (bays.mjs). */
const odd = [];

const read = async (file) =>
  new Uint8Array(brotliDecompressSync(await readFile(file))).buffer;

for (const row of levels.find((l) => l.level === 7).tiles) {
  const [x, y, minX, minZ, maxX, maxZ] = row;

  if (
    minX > east - origin[0] ||
    maxX < west - origin[0] ||
    minZ > origin[1] - south ||
    maxZ < origin[1] - north
  )
    continue;

  // Nothing in it with a window: sheds on the hills, or one great hall.
  if (row[14] === undefined && !sites) continue;

  if (
    sites &&
    !sites.some(
      ({ box }) =>
        box[0] < maxX + origin[0] &&
        box[2] > minX + origin[0] &&
        box[1] < origin[1] - minZ &&
        box[3] > origin[1] - maxZ
    )
  )
    continue;

  const base = `${ROOT}/7/${x}/${y}`;

  const { data, local } = await decodeTile(await read(base + ".bin"), {
    minX,
    minZ,
    maxX,
    maxZ,
    encoding,
    pooled: true,
  });

  if (!data) continue;

  const win = row[14]
    ? await decodeWindows(await read(base + ".win"), row[13])
    : { walls: [], boxes: new Uint16Array(), starts: [] };

  const { position: p, extra, index } = data;
  const flat = new Float64Array(p.length);

  for (let i = 0; i < p.length; i += 3)
    flat.set([p[i], -p[i + 2], p[i + 1]], i);

  const laidOut = new Map();
  const nameOf = (corners) => [...corners].sort((a, b) => a - b).join();

  for (let i = 0; i < win.starts.length; i++)
    laidOut.set(nameOf(win.walls.slice(6 * i, 6 * i + 4)), i);

  const point = (v) => [p[3 * v], p[3 * v + 1], p[3 * v + 2]];

  const pairs = wallPairs({ positions: flat, triangles: [...index] });

  const liftOf = (v) =>
    ((local[4 * v + 3] / 65535) * encoding.ground.range + encoding.ground.min) *
    (VERTICAL_SCALE - 1);

  for (const { corners } of pairs) {
    const [a, b, footA, footB] = corners;
    const [A, B] = [point(a), point(b)];

    const e = origin[0] + (A[0] + B[0]) / 2;
    const n = origin[1] - (A[2] + B[2]) / 2;
    const site = sites ? siteAt(e, n) : undefined;

    if (site === -1) continue;
    const elsewhere = !sites && !has(blocks[block], e, n);

    if (
      elsewhere &&
      !(blocks[block].box && has({ ...blocks[block], without: [] }, e, n))
    )
      continue;
    const width = Math.hypot(B[0] - A[0], B[2] - A[2]);
    const k = laidOut.get(nameOf(corners));
    const start = win.starts[k];
    const own = local[4 * a + 3];

    walls.push({
      tile: `${x}/${y}`,
      building: `${x}/${y}/${own}/${extra[4 * a + 1]}`,
      corners,
      site,
      elsewhere,
      normal: [-(B[2] - A[2]) / width, (B[0] - A[0]) / width],
      // What the scene's height is above the model's, less the datum.
      lift: liftOf(a),
      triangles: [
        [A, point(footA), B],
        [B, point(footA), point(footB)],
      ],
      above: [
        [extra[4 * a], extra[4 * footA], extra[4 * b]],
        [extra[4 * b], extra[4 * footA], extra[4 * footB]],
      ],
      // Laid out with nothing on: a lower copy of the wall, out of sight.
      hidden: k !== undefined && !win.walls[6 * k + 4],
      // The estimated openings: left, right, sill and head as stored.
      boxes:
        k === undefined
          ? []
          : Array.from({ length: win.walls[6 * k + 4] }, (_, j) =>
              // Not the typed array itself: JSON makes an object of one.
              Array.from(
                win.boxes.subarray(4 * (start + j), 4 * (start + j) + 4)
              )
            ),
    });
  }

  if (!sites) continue;
  const paired = new Set(pairs.flatMap(({ faces }) => faces));

  for (const { faces, a, b, normal, low, high } of oddFaces(
    index,
    point,
    paired
  )) {
    const [A, B] = [point(a), point(b)];

    const site = siteAt(
      origin[0] + (A[0] + B[0]) / 2,
      origin[1] - (A[2] + B[2]) / 2
    );

    if (site === -1) continue;
    const corners = faces.map((i) => [index[i], index[i + 1], index[i + 2]]);

    odd.push({
      tile: `${x}/${y}`,
      building: `${x}/${y}/${local[4 * a + 3]}/${extra[4 * a + 1]}`,
      corners: ["odd", a, b, faces[0]],
      site,
      odd: { a: [A[0], A[2]], b: [B[0], B[2]], low, high },
      normal,
      lift: liftOf(a),
      triangles: corners.map((of) => of.map(point)),
      above: corners.map((of) => of.map((v) => extra[4 * v])),
      hidden: false,
      boxes: [],
    });
  }
}

await mkdir(".cache/fronts/" + block, { recursive: true });

await writeFile(
  `.cache/fronts/${block}/walls.json`,
  JSON.stringify({ origin, walls: [...walls, ...odd] })
);

console.log(
  walls.filter((w) => !w.elsewhere).length + odd.length,
  "walls,",
  new Set(walls.map((w) => w.building)).size,
  "buildings"
);
