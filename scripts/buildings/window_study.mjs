// Offline samples only. Keep all positions in source NZTM metres, before
// the render-time terrain scale, ground correction and tile quantisation.
import { mkdir, writeFile } from "node:fs/promises";
import { triangleNormal } from "./awnings.mjs";

const areas = [
  ["Kelburn", 1747541, 5427658],
  ["Newtown", 1748962, 5425009],
  ["Cuba St", 1748476, 5426690],
];

export function nearestStreet([x, y], streets, size) {
  let best = 60,
    point;

  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const key = [Math.floor(x / size) + i, Math.floor(y / size) + j].join(
        ","
      );

      for (const { a, b } of streets.get(key) ?? []) {
        const dx = b[0] - a[0],
          dy = b[1] - a[1];

        const t = Math.max(
          0,
          Math.min(
            1,
            ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)
          )
        );

        const e = a[0] + dx * t,
          n = a[1] + dy * t;

        const distance = Math.hypot(x - e, y - n);

        if (distance < best) {
          best = distance;
          point = [e, n];
        }
      }
    }

  return point;
}

/** An edge from one vertex to another as one number, quicker than a string. */
const edge = (u, v) => u * 2 ** 26 + v;

// Plain wall pairs, recessed shopfronts and upper strips all share a
// diagonal. Ignore tagged fascia, posts, underside and roof triangles.
export function wallPairs({ positions: p, triangles: t, tags }) {
  const pairs = new Map(),
    walls = [];

  for (let i = 0; i < t.length; i += 3) {
    const ids = [t[i], t[i + 1], t[i + 2]];

    if (tags && ids.some((v) => tags.has(v))) continue;
    const [x, y, z] = triangleNormal(p, ...ids);
    const len = Math.hypot(x, y);

    if (Math.abs(z) > 1e-6 || len < 1e-6) continue;
    const right = [-y / len, x / len];
    const order = (v) => p[3 * v] * right[0] + p[3 * v + 1] * right[1];
    const along = ids.map(order);
    const across = Math.max(...along) - Math.min(...along);

    if (across < 1.1) continue;

    for (let k = 0; k < 3; k++) {
      const u = ids[k],
        v = ids[(k + 1) % 3];

      if (
        Math.abs(along[k] - along[(k + 1) % 3]) < 1 ||
        Math.abs(p[u * 3 + 2] - p[v * 3 + 2]) < 1.2
      )
        continue;
      const other = pairs.get(edge(v, u));

      if (other === undefined) {
        pairs.set(edge(u, v), i);
        continue;
      }

      const four = [...new Set([...ids, ...t.slice(other, other + 3)])].sort(
        (a, b) => order(a) - order(b) || p[a * 3 + 2] - p[b * 3 + 2]
      );

      if (four.length !== 4) continue;
      const [footA, a, footB, b] = four;

      const vertical = (u, v) =>
        p[3 * u] === p[3 * v] && p[3 * u + 1] === p[3 * v + 1];

      if (
        !vertical(a, footA) ||
        !vertical(b, footB) ||
        Math.abs(p[footA * 3 + 2] - p[footB * 3 + 2]) > 0.001
      )
        continue;
      walls.push({
        a: Array.from(p.slice(3 * a, 3 * a + 3)),
        b: Array.from(p.slice(3 * b, 3 * b + 3)),
        bottom: p[3 * footA + 2],
        faces: [other, i],
        corners: [a, b, footA, footB],
      });
    }
  }

  return walls;
}

export async function captureWalls(
  buildings,
  streets,
  size,
  seedOf,
  makeMesh,
  groundHeight
) {
  const samples = [];

  for (const b of buildings) {
    if (
      !b.source ||
      b.deckAt ||
      b.patterns ||
      b.area < 35 ||
      seedOf(b) >= 32768
    )
      continue;

    const area = areas.find(
      ([, x, y]) => Math.hypot(b.centre[0] - x, b.centre[1] - y) < 180
    );

    if (!area) continue;
    const mesh = await makeMesh(b);

    if (!mesh) continue;
    const walls = wallPairs(mesh);

    if (!walls.length) continue;
    const { ground, shift, centre, top, character = 0, id } = b;

    for (const w of walls) {
      w.shopfront =
        mesh.shopfronts.has(w.corners.join()) &&
        Math.hypot(w.a[0] - w.b[0], w.a[1] - w.b[1]) > 2;
      w.grade = await Promise.all(
        [w.a, w.b].map(
          async ([x, y]) => ((await groundHeight(x, y)) ?? ground) - shift
        )
      );
    }

    const key =
      "w" +
      id +
      "@" +
      Math.floor(b.positions[0]) +
      "," +
      Math.floor(b.positions[1]);

    samples.push({
      key,
      area: area[0],
      centre,
      street: nearestStreet(centre, streets, size),
      seed: seedOf(b) & 1023,
      character,
      ground: ground - shift,
      top,
      walls,
      positions: Array.from(mesh.positions),
      triangles: mesh.triangles,
    });
  }

  const dir = new URL("../../.cache/window-layout/", import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL("walls.json", dir), JSON.stringify(samples));
  console.log("Captured", samples.length, "building meshes");
}
