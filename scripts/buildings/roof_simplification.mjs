import { MeshoptSimplifier } from "meshoptimizer";
import { dropSmallIslands, triangleNormal } from "./awnings.mjs";

// Keep the same slope cutoff when selecting and simplifying council roofs.
export const ROOF_MIN_NZ = 0.25;

function folded(p, faces) {
  for (let i = 0; i < faces.length; i += 3) {
    const [x, y, z] = triangleNormal(p, faces[i], faces[i + 1], faces[i + 2]);

    if (z <= 0 || z < ROOF_MIN_NZ * Math.hypot(x, y, z)) return true;
  }

  return false;
}

// A collapse across a dormer can turn a slope into a vertical or inverted
// triangle. Reversing it alone would leave both neighbours winding the same
// way on their shared edge. Retry from the uncollapsed roof, preserving
// veranda anchors and the island filter, before extracting the wall outline.
export function simplifyRoof(
  { positions, local, roof: original, source },
  { level, error, islandArea },
  awnings
) {
  const roof = awnings?.roof ?? original;
  const flags = ["ErrorAbsolute", "Prune"];

  if (!roof.length) return [];

  for (let attempt = 0; attempt < 5; attempt++) {
    const tolerance = error / 2 ** attempt;

    const [simplified] = awnings
      ? MeshoptSimplifier.simplifyWithAttributes(
          roof,
          local,
          3,
          new Float32Array(),
          0,
          [],
          awnings.anchors,
          0,
          tolerance,
          flags
        )
      : MeshoptSimplifier.simplify(roof, local, 3, 0, tolerance, flags);

    const kept = dropSmallIslands(positions, simplified, islandArea);

    if (level !== 7 || !source || !folded(positions, kept)) return kept;
  }

  return dropSmallIslands(positions, roof, islandArea);
}

// A small disconnected roof island can be the lid of a chimney. Its sides
// were omitted when the roof was extracted, so pruning the lid would leave
// a hole. Only recover a closed patch of actual source faces directly
// above a clockwise inner boundary. Keep real shafts and courtyards open.
export function chimneyFaces(
  { positions: p, source },
  outline,
  remap,
  minArea
) {
  const faces = [];
  const from = new Map();

  for (const edge of outline) from.set(edge.a, from.has(edge.a) ? null : edge);
  const ids = [...remap.keys()];

  for (const first of outline) {
    const ring = [];
    let edge = first;

    while (edge && edge.a >= first.a && ring.length < 8) {
      ring.push(edge);
      edge = from.get(edge.b);

      if (edge === first) break;
    }

    if (edge !== first || ring.length < 3) continue;
    const rim = ring.map((e) => ids[e.a]);
    let area = 0;

    for (let k = 2; k < rim.length; k++)
      area += triangleNormal(p, rim[0], rim[k - 1], rim[k])[2] / 2;

    if (area >= -0.04 || area < -minArea) continue;
    const corners = new Set(rim);

    for (let v = 0; v < p.length / 3; v++) {
      if (remap.has(v)) continue;

      if (
        rim.some((a) => {
          const h = p[3 * v + 2] - p[3 * a + 2];

          return (
            h > 0.1 &&
            h < 5 &&
            Math.hypot(p[3 * v] - p[3 * a], p[3 * v + 1] - p[3 * a + 1]) < 0.03
          );
        })
      )
        corners.add(v);
    }

    if (corners.size === rim.length) continue;

    // Each rim edge must meet a reversed edge in the source. The
    // remaining sides and cap must also cancel in opposite pairs.
    const boundary = new Map();

    const add = (a, b) => {
      const key = Math.min(a, b) * 1e7 + Math.max(a, b);
      boundary.set(key, (boundary.get(key) ?? 0) + (a < b ? 1 : -1));
    };

    for (const { a, b } of ring) add(ids[a], ids[b]);
    const patch = [];
    let cap = false;

    for (let i = 0; i < source.length; i += 3) {
      const a = source[i],
        b = source[i + 1],
        c = source[i + 2];

      if (!corners.has(a) || !corners.has(b) || !corners.has(c)) continue;

      if (remap.has(a) && remap.has(b) && remap.has(c)) continue;

      if (
        !remap.has(a) &&
        !remap.has(b) &&
        !remap.has(c) &&
        triangleNormal(p, a, b, c)[2] > 0
      )
        cap = true;
      add(a, b);
      add(b, c);
      add(c, a);
      patch.push(a, b, c);
    }

    if (!cap || [...boundary.values()].some((n) => n !== 0)) continue;

    for (const side of ring) side.hidden = true;
    faces.push(...patch);
  }

  return faces;
}
