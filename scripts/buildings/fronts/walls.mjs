// The plain walls of one block as the scene draws them, for photos.py.
//
//   node scripts/buildings/bake.mjs --plain
//   node scripts/buildings/fronts/walls.mjs newtown
//
// Reads the finest tiles as they are before any real fronts are drawn. A
// block is a circle, or a box less the blocks it's `without`. Their walls are
// still written, as `elsewhere`, since they can stand in the way of others.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { brotliDecompressSync } from "node:zlib";
import { createJiti } from "jiti";
import { wallPairs } from "../window_study.mjs";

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

/** Whether a block has the spot, in NZTM. */
const has = ({ centre, radius, box, without = [] }, e, n) =>
  box
    ? e > box[0] &&
      n > box[1] &&
      e < box[2] &&
      n < box[3] &&
      !without.some((other) => has(blocks[other], e, n))
    : Math.hypot(e - centre[0], n - centre[1]) <= radius;

const { centre, radius } = blocks[block];

const [west, south, east, north] = blocks[block].box ?? [
  centre[0] - radius,
  centre[1] - radius,
  centre[0] + radius,
  centre[1] + radius,
];

const { levels, encoding, origin } = JSON.parse(
  await readFile(ROOT + "/manifest.json", "utf8")
);

const walls = [];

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

  // Nothing in it with a window: sheds on the hills.
  if (row[14] === undefined) continue;

  const base = `${ROOT}/7/${x}/${y}`;

  const { data, local } = await decodeTile(await read(base + ".bin"), {
    minX,
    minZ,
    maxX,
    maxZ,
    encoding,
    pooled: true,
  });

  const win = await decodeWindows(await read(base + ".win"), row[13]);
  const { position: p, extra, index } = data;
  const flat = new Float64Array(p.length);

  for (let i = 0; i < p.length; i += 3)
    flat.set([p[i], -p[i + 2], p[i + 1]], i);

  const laidOut = new Map();
  const nameOf = (corners) => [...corners].sort((a, b) => a - b).join();

  for (let i = 0; i < win.starts.length; i++)
    laidOut.set(nameOf(win.walls.slice(6 * i, 6 * i + 4)), i);

  const point = (v) => [p[3 * v], p[3 * v + 1], p[3 * v + 2]];

  for (const { corners } of wallPairs({
    positions: flat,
    triangles: [...index],
  })) {
    const [a, b, footA, footB] = corners;
    const [A, B] = [point(a), point(b)];

    const e = origin[0] + (A[0] + B[0]) / 2;
    const n = origin[1] - (A[2] + B[2]) / 2;
    const elsewhere = !has(blocks[block], e, n);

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
      elsewhere,
      normal: [-(B[2] - A[2]) / width, (B[0] - A[0]) / width],
      // What the scene's height is above the model's, less the datum.
      lift:
        ((own / 65535) * encoding.ground.range + encoding.ground.min) *
        (VERTICAL_SCALE - 1),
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
}

await mkdir(".cache/fronts/" + block, { recursive: true });

await writeFile(
  `.cache/fronts/${block}/walls.json`,
  JSON.stringify({ origin, walls })
);

console.log(
  walls.filter((w) => !w.elsewhere).length,
  "walls,",
  new Set(walls.map((w) => w.building)).size,
  "buildings"
);
