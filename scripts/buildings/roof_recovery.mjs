// Reviewed L7 exceptions from audit:roofs. WCC feature IDs recur in different
// wards, so include the metre cell of the original roof centre in each key.
import reviewed from "./roof_recovery.json" with { type: "json" };
import { triangleNormal } from "./awnings.mjs";

const roofs = new Set(reviewed.roof);
const shells = new Set(reviewed.shell);

export function recoveryFor(b) {
  if (!b.source || b.deckAt || b.bridge || b.patterns || b.openings) return;
  const [e, n] = b.centre;
  const key = `w${b.id}@${Math.floor(e)},${Math.floor(n)}`;

  if (roofs.has(key)) return "roof";

  if (shells.has(key)) return "shell";
}

// These council shells are open along the terrain. Each boundary edge
// occurs just once. Retain the real upper walls, dormers, canopies and
// undersides with their original winding, including faces the roof proxy
// normally flips upward. Rebuild the strip meeting the ground.
export function sourceShell({ positions: p, source, awnings }, bottom) {
  const count = p.length / 3;
  const edges = new Map();
  const opposite = new Map();

  for (let i = 0; i < source.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = source[i + j],
        b = source[i + ((j + 1) % 3)];

      const key = Math.min(a, b) * count + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + 1);
      opposite.set(a * count + b, source[i + ((j + 2) % 3)]);
    }
  }

  const ground = new Set();

  for (const [key, uses] of edges) {
    if (uses !== 1) continue;
    ground.add(Math.floor(key / count));
    ground.add(key % count);
  }

  const positions = [],
    triangles = [];

  let eaveTriangles = 0;
  const tags = new Map();
  const slab = new Set(awnings?.detail);
  const remap = new Map();

  const vertex = (v, foot = false, blank = false) => {
    const key = foot ? ~v : blank ? count + v : v;

    if (!remap.has(key)) {
      if (blank) tags.set(positions.length / 3, 1);
      remap.set(key, positions.length / 3);
      positions.push(p[3 * v], p[3 * v + 1], foot ? bottom : p[3 * v + 2]);
    }

    return remap.get(key);
  };

  // Where a pitched edge runs into a chimney, recess the whole wall
  // between the rake and the next roof. Keep all the original joins.
  const replaced = new Set();

  for (let i = 0; i < source.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = source[i + j],
        b = source[i + ((j + 1) % 3)],
        c = source[i + ((j + 2) % 3)];

      const h = (v) => p[3 * v + 2];

      if (h(b) - h(a) < 1.5 || Math.abs(h(c) - h(a)) > 0.02) continue;

      if (Math.hypot(p[3 * b] - p[3 * c], p[3 * b + 1] - p[3 * c + 1]) > 0.08)
        continue;

      const roof = opposite.get(b * count + a),
        side = opposite.get(c * count + b);

      if (roof === undefined || side === undefined || h(side) < h(b) + 0.5)
        continue;
      const n = triangleNormal(p, b, a, roof);

      if (n[2] < 0.25 * Math.hypot(...n)) continue;

      const dx = p[3 * b] - p[3 * a],
        dy = p[3 * b + 1] - p[3 * a + 1];

      const length = Math.hypot(dx, dy);

      if (length < 2) continue;

      const d = opposite.get(a * count + c),
        e = opposite.get(a * count + d);

      if (d === undefined || e === undefined || h(d) >= h(c) || h(e) >= h(a))
        continue;
      const rim = [a, b, c, d, e];

      if (rim.some((v) => ground.has(v))) continue;
      const outer = rim.map((v) => vertex(v, false, true));
      const inner = positions.length / 3;

      for (const v of rim) {
        tags.set(positions.length / 3, 1);
        positions.push(
          p[3 * v] + (0.5 * dy) / length,
          p[3 * v + 1] - (0.5 * dx) / length,
          p[3 * v + 2] - 0.24
        );
      }

      // Vertical fascia, then a soffit parallel to the rake.
      const fa = inner + 5,
        fb = inner + 6;

      for (const v of [a, b]) {
        tags.set(positions.length / 3, 1);
        positions.push(p[3 * v], p[3 * v + 1], p[3 * v + 2] - 0.24);
      }

      triangles.push(outer[0], outer[1], fb, outer[0], fb, fa);
      triangles.push(fa, fb, inner + 1, fa, inner + 1, inner);
      triangles.push(outer[1], inner + 1, fb, outer[0], fa, inner);

      for (let k = 1; k < 5; k++) {
        const l = (k + 1) % 5;

        const u = outer[k],
          v = outer[l];

        triangles.push(u, v, inner + l, u, inner + l, inner + k);
      }

      for (let k = 1; k <= 3; k++) {
        replaced.add(a * count + rim[k]);
        triangles.push(inner, inner + k, inner + k + 1);
      }

      eaveTriangles += 14;
    }
  }

  for (let i = 0; i < source.length; i += 3) {
    const face = [source[i], source[i + 1], source[i + 2]];

    if (face.some((v, k) => replaced.has(v * count + face[(k + 1) % 3])))
      continue;
    const k = face.findIndex((v) => ground.has(v));

    if (k < 0) {
      const blank = face.every((v) => slab.has(v));

      for (const v of face) triangles.push(vertex(v, false, blank));
      continue;
    }

    // A wall can have dozens of terrain samples at its foot. One pair
    // per upper edge gives wallPairs a clean panel for recessed windows.
    const a = face[(k + 1) % 3],
      b = face[(k + 2) % 3];

    if (ground.has(a) || ground.has(b)) continue;

    if (Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1]) < 0.001)
      continue;

    const left = vertex(a),
      right = vertex(b);

    const lowLeft = vertex(a, true),
      lowRight = vertex(b, true);

    triangles.push(left, right, lowLeft, lowLeft, right, lowRight);
  }

  return { positions, triangles, eaveTriangles, tags };
}
