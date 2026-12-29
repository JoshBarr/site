// The council's 3D city models many bus shelters as small buildings of their
// own. List every small standing piece near a surveyed shelter, at each level
// it is drawn at, so the bake can stand the shelter there and hide the block.
// A model's number can be shared, so pieces are told apart by what touches.
// One that's `joined` to its neighbour is what's wholly inside its own square.
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";

const { decodeSurvey } = createJiti(import.meta.url)(
  "../../buildings/prepare.ts"
);

const root = "public/buildings/";
const REACH = 14;
const { levels, encoding } = JSON.parse(readFileSync(root + "manifest.json"));
const { sites, joined } = JSON.parse(readFileSync(0, "utf8"));
const pieces = [];

for (const { level, tiles } of levels) {
  for (const [x, z, minX, minZ, maxX, maxZ] of tiles) {
    const near = sites.filter(
      ([u, v]) =>
        u > minX - REACH &&
        u < maxX + REACH &&
        v > minZ - REACH &&
        v < maxZ + REACH
    );

    if (!near.length) continue;
    const key = level + "/" + x + "/" + z;

    const { data } = await decodeSurvey(
      new Uint8Array(readFileSync(root + key + ".bin")).buffer,
      { minX, minZ, maxX, maxZ, encoding }
    );

    if (!data) continue;
    const { position, extra, index } = data;
    const corners = new Map();
    const parent = [];
    const corner = new Int32Array(position.length / 3);

    const find = (a) => {
      while (parent[a] !== a) a = parent[a] = parent[parent[a]];

      return a;
    };

    for (let v = 0; v < corner.length; v++) {
      const at = [0, 1, 2].map((k) => Math.round(position[v * 3 + k] * 20));
      const name = extra[v * 4 + 1] + "," + at;

      if (!corners.has(name)) {
        corners.set(name, parent.length);
        parent.push(parent.length);
      }

      corner[v] = corners.get(name);
    }

    for (let i = 0; i < index.length; i += 3)
      for (const next of [index[i + 1], index[i + 2]])
        parent[find(corner[index[i]])] = find(corner[next]);

    const found = new Map();

    const add = (id, v, joined) => {
      let piece = found.get(id);

      if (!piece) {
        const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity];
        piece = {
          seed: extra[v * 4 + 1],
          box: [...box, -Infinity],
          at: [],
          joined,
        };
        found.set(id, piece);
      }

      piece.at.push(v);

      for (let k = 0; k < 3; k++) {
        const value = position[v * 3 + k];
        piece.box[k] = Math.min(piece.box[k], value);
        piece.box[k + 3] = Math.max(piece.box[k + 3], value);
      }
    };

    for (const v of index) add(find(corner[v]), v);

    for (const [id, u, w, reach] of level === 7 ? joined : []) {
      const inside = (v) =>
        Math.abs(position[v * 3] - u) < reach &&
        Math.abs(position[v * 3 + 2] - w) < reach;

      for (let i = 0; i < index.length; i += 3) {
        const corners = index.subarray(i, i + 3);

        if (!corners.every(inside)) continue;

        for (const v of corners) add(id + "," + extra[v * 4 + 1], v, id);
      }
    }

    for (const { seed, box, at, joined } of found.values()) {
      const u = (box[0] + box[3]) / 2,
        v = (box[2] + box[5]) / 2;

      if (Math.max(box[3] - box[0], box[5] - box[2]) > 10) continue;

      if (Math.min(box[3] - box[0], box[5] - box[2]) < 0.8) continue;

      if (box[4] - box[1] > 6 && !joined) continue;

      if (!near.some((s) => Math.hypot(s[0] - u, s[1] - v) < REACH)) continue;

      const plan = new Set(
        [...at].map((i) =>
          [position[i * 3], position[i * 3 + 2]]
            .map((value) => value.toFixed(2))
            .join()
        )
      );

      pieces.push({
        key,
        seed,
        joined,
        bottom: box[1],
        top: box[4],
        plan: [...plan].map((p) => p.split(",").map(Number)),
      });
    }
  }
}

console.log(JSON.stringify(pieces));
