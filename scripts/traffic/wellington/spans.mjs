// The council's 3D city has the bridges the building bake leaves out
// (../../buildings/road_structures.json). List each one's top as triangles
// from above, for its outline, and the highways and tracks of the city's
// squares, for what a bridge can stand on. Read by bridges.py, on stdout.
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";
import { lowerRoutes } from "../overpasses.mjs";

const { decodeSurvey } = createJiti(import.meta.url)(
  "../../buildings/prepare.ts"
);

const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const root = "public/buildings/";
const boxes = read("scripts/buildings/road_structures.json");
const { levels, encoding } = read(root + "manifest.json");
const { level, tiles } = levels.at(-1);

/** The boxes are to a decimetre, m. */
const SLACK = 0.1;

/** Steeper than this isn't its top. */
const FLAT = 0.7;

const found = boxes.map(() => []);

for (const [x, z, minX, minZ, maxX, maxZ] of tiles) {
  const near = boxes.flatMap((b, i) =>
    b[0] <= maxX && b[2] >= minX && b[1] <= maxZ && b[3] >= minZ ? [i] : []
  );

  if (!near.length) continue;

  const { data } = await decodeSurvey(
    new Uint8Array(readFileSync(`${root}${level}/${x}/${z}.bin`)).buffer,
    { minX, minZ, maxX, maxZ, encoding }
  );

  if (!data) continue;
  const { position: p, extra, index } = data;
  const parent = [];
  const ids = new Map();

  const find = (a) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];

    return a;
  };

  // What shares a corner is one model.
  const corner = (v) => {
    const key = [
      extra[v * 4 + 1],
      Math.round(p[v * 3] * 4),
      Math.round(p[v * 3 + 2] * 4),
    ].join();

    let id = ids.get(key);

    if (id === undefined) {
      id = parent.length;
      ids.set(key, id);
      parent.push(id);
    }

    return id;
  };

  const of = new Int32Array(index.length / 3);

  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => corner(index[i + k]));
    parent[find(a)] = find(b);
    parent[find(b)] = find(c);
    of[i / 3] = a;
  }

  const extents = new Map();

  for (let i = 0; i < index.length; i++) {
    const id = find(of[Math.floor(i / 3)]);
    const [u, w] = [p[index[i] * 3], p[index[i] * 3 + 2]];
    const box = extents.get(id) ?? [Infinity, Infinity, -Infinity, -Infinity];
    extents.set(id, [
      Math.min(box[0], u),
      Math.min(box[1], w),
      Math.max(box[2], u),
      Math.max(box[3], w),
    ]);
  }

  const own = new Map();

  for (const [id, box] of extents)
    for (const i of near)
      if (box.every((v, k) => Math.abs(v - boxes[i][k]) < SLACK))
        own.set(id, i);

  for (let i = 0; i < index.length; i += 3) {
    const at = own.get(find(of[i / 3]));

    if (at === undefined) continue;
    const [a, b, c] = [0, 1, 2].map((k) => index[i + k] * 3);
    const u = [0, 1, 2].map((k) => p[b + k] - p[a + k]);
    const v = [0, 1, 2].map((k) => p[c + k] - p[a + k]);
    const up = u[2] * v[0] - u[0] * v[2];

    const size = Math.hypot(
      u[1] * v[2] - u[2] * v[1],
      up,
      u[0] * v[1] - u[1] * v[0]
    );

    if (up < FLAT * size || !size) continue;
    found[at].push(
      [a, b, c].map((k) =>
        [p[k], -p[k + 2], p[k + 1]].map((n) => +n.toFixed(2))
      )
    );
  }
}

const near = await lowerRoutes(
  read("public/terrain/manifest.json"),
  read("public/roads/roads.json")
);

const seen = new Set();

for (const key of read("public/roads/wellington/manifest.json").survey
  .streets) {
  const [x, z] = key.split("_").map((n) => n * 1024);

  for (let u = 16; u < 1024; u += 32)
    for (let v = 16; v < 1024; v += 32)
      for (const e of near(x + u, z + v)) seen.add(e);
}

const routes = [...seen].map((e) => [
  e.x,
  -e.z,
  e.y,
  e.x + e.dx,
  -e.z - e.dz,
  e.y + e.dy,
  e.half,
  e.clearance,
  e.kind === "rail" ? 1 : 0,
]);

process.stdout.write(JSON.stringify({ tops: found, routes }));
