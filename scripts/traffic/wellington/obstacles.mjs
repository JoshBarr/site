// Some small structures in the scene are absent from the street bake's
// footprint file. Read the same meshes as the renderer, across all LODs.
import { readFileSync, writeFileSync } from "node:fs";
import { createJiti } from "jiti";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
} from "three";

const { decodeTile } = createJiti(import.meta.url)(
  "../../../src/components/scene/buildings/decode.ts"
);

const root = "public/buildings/";
const { levels, encoding } = JSON.parse(readFileSync(root + "manifest.json"));
const records = [];

const shelters = process.argv.includes("--shelters")
  ? JSON.parse(readFileSync(0, "utf8"))
  : [];

const conflicts = new Set();
const replacements = [];
const material = new MeshBasicMaterial({ side: DoubleSide });
const probe = new Raycaster();

for (const { level, tiles } of levels) {
  for (const [x, z, minX, minZ, maxX, maxZ] of tiles) {
    if (minX > 8000 || maxX < -7800 || maxZ < -15900 || minZ > 7100) continue;
    const key = level + "/" + x + "/" + z;

    const { data } = await decodeTile(
      new Uint8Array(readFileSync(root + key + ".bin")).buffer,
      { minX, minZ, maxX, maxZ, encoding }
    );

    if (!data) continue;
    const bounds = new Map();

    for (let i = 0; i < data.position.length; i += 3) {
      const seed = data.extra[(i / 3) * 4 + 1];

      const u = data.position[i],
        v = data.position[i + 2],
        h = data.position[i + 1];

      let b = bounds.get(seed);

      if (!b) {
        b = [u, v, u, v, h, h];
        bounds.set(seed, b);
      }

      b[0] = Math.min(b[0], u);
      b[1] = Math.min(b[1], v);
      b[2] = Math.max(b[2], u);
      b[3] = Math.max(b[3], v);
      b[4] = Math.min(b[4], h);
      b[5] = Math.max(b[5], h);
    }

    for (const [seed, b] of bounds) {
      const w = b[2] - b[0],
        d = b[3] - b[1];

      if (Math.min(w, d) >= 1.6 && Math.max(w, d) <= 7 && w * d <= 28) {
        records.push([key, seed, ...b]);
      }
    }

    // A surveyed canopy can be part of a larger building. Keep that mesh
    // intact if a wall cuts through the shelter or its roof covers the seat.
    if (level !== 7 || !shelters.length) continue;
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(data.position, 3));
    geo.setIndex(new BufferAttribute(data.index, 1));
    const mesh = new Mesh(geo, material);

    for (const [id, u, h, v, yaw, width, depth] of shelters) {
      if (u < minX - 3 || u > maxX + 3 || v < minZ - 3 || v > maxZ + 3)
        continue;

      const dx = Math.sin(yaw),
        dz = Math.cos(yaw);

      probe.ray.origin.set(u, h + 1, v);
      probe.ray.direction.set(0, 1, 0);
      probe.far = 2.5;
      const hits = probe.intersectObject(mesh);
      probe.ray.origin.set(u + (dx * depth) / 2, h + 1, v + (dz * depth) / 2);
      probe.ray.direction.set(-dx, 0, -dz);
      probe.far = depth;
      probe.intersectObject(mesh, false, hits);

      // Only replace a low, standalone block that the shelter actually
      // intersects. Larger structures and joined canopies remain intact.
      for (const seed of new Set(
        hits.map((hit) => data.extra[hit.face.a * 4 + 1])
      )) {
        const [x0, z0, x1, z1, low, high] = bounds.get(seed);

        const cx = (x0 + x1) / 2,
          cz = (z0 + z1) / 2;

        if (
          Math.hypot(cx - u, cz - v) > 1.35 ||
          low > h + 0.45 ||
          high - h < 1 ||
          high - h > 4.5 ||
          Math.max(x1 - x0, z1 - z0) > 7 ||
          Math.hypot(x1 - x0, z1 - z0) > Math.hypot(width, depth) * 1.6 + 0.5
        ) {
          conflicts.add(id);
        } else {
          replacements.push([id, key, seed, Math.round(cx), Math.round(cz)]);
        }
      }
    }

    geo.dispose();
  }
}

if (process.argv.includes("--shelters"))
  console.log(JSON.stringify({ conflicts: [...conflicts], replacements }));

writeFileSync(
  ".cache/traffic/wellington/small-buildings.json",
  JSON.stringify(records)
);
