// WCC source and simplified walls share NZTM coordinates, but the latter
// can move under the eaves. Project parallel planes onto each finished
// segment. Only cut complete rectangles, clear of corners and the roof.
import { ShapeUtils, Vector2 } from "three";

export function wallBoxes(a, b, bottom, planes) {
  const [x, y, h] = a;
  const length = Math.hypot(b[0] - x, b[1] - y);

  if (length < 0.8) return [];
  const dx = (b[0] - x) / length;
  const dy = (b[1] - y) / length;
  const roof = (s) => h + (b[2] - h) * (s / length);
  const matches = [];

  for (const { origin, right, boxes } of planes) {
    const cos = dx * right[0] + dy * right[1];

    if (cos < 0.997) continue;
    const offset = (origin[0] - x) * dx + (origin[1] - y) * dy;
    const depth = (origin[0] - x) * dy - (origin[1] - y) * dx;
    const skew = right[0] * dy - right[1] * dx;

    for (const [kind, u, v, low, head] of boxes) {
      const left = offset + u * cos;
      const rightEdge = offset + v * cos;
      // The synthetic fascia lowers the finished wall by 20 cm. Keep the
      // source sill and trim a small overrun, never a whole misplaced row.
      const high = Math.min(head, Math.min(roof(left), roof(rightEdge)) - 0.08);
      const gap = depth + skew * (u + v) * 0.5;

      if (
        gap < -0.12 ||
        gap > 0.75 ||
        left < 0.09 ||
        rightEdge > length - 0.09 ||
        low < bottom + 0.1 ||
        head - high > 0.32 ||
        high - low < 0.55 ||
        rightEdge <= left
      )
        continue;

      if (
        matches.some(
          (m) =>
            left < m.right + 0.06 &&
            rightEdge > m.left - 0.06 &&
            low < m.high + 0.06 &&
            high > m.low - 0.06
        )
      )
        continue;
      matches.push({ kind, left, right: rightEdge, low, high });
    }
  }

  return matches;
}

// Cut flush panels into the existing mesh. No depth bias, texture lookup,
// per-building draw call or second pass. Duplicate vertices along seams so
// interpolation never mixes the grid, blank surrounds and pane coordinates.
export function mappedWall(out, triangles, tags, a, b, bottom, planes) {
  const boxes = wallBoxes(a, b, bottom, planes);

  if (!boxes.length) return false;
  const width = Math.hypot(b[0] - a[0], b[1] - a[1]);

  const outline = [
    new Vector2(0, bottom),
    new Vector2(width, bottom),
    new Vector2(width, b[2]),
    new Vector2(0, a[2]),
  ];

  const holes = boxes.map(({ left, right, low, high }) => [
    new Vector2(left, low),
    new Vector2(right, low),
    new Vector2(right, high),
    new Vector2(left, high),
  ]);

  const faces = ShapeUtils.triangulateShape(outline, holes);
  const base = out.length / 3;

  const push = ({ x, y }, tag) => {
    tags.set(out.length / 3, tag);
    out.push(
      a[0] + ((b[0] - a[0]) * x) / width,
      a[1] + ((b[1] - a[1]) * x) / width,
      y
    );
  };

  for (const p of outline) push(p, 1);

  for (const hole of holes) for (const p of hole) push(p, 1);

  for (const face of faces)
    for (const index of face) triangles.push(base + index);

  for (const [i, hole] of holes.entries()) {
    const start = out.length / 3;
    const { kind, left, right, low, high } = boxes[i];

    // Two corner bits, one wide-pane bit and a stable per-building id.
    const code =
      ((start & 8191) << 3) | (right - left > 0.88 * (high - low) ? 4 : 0);

    const tag = (kind === "door" ? 3 : 2) << 16;

    for (const [j, uv] of [0, 1, 3, 2].entries())
      push(hole[j], tag | code | uv);
    triangles.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }

  return true;
}

// Normalised bay and storey coordinates, measured against the original
// NZTM wall. Fit the simplified segment back to its nearest parallel face.
// A face of no kind is plain wall, and never stands in for another.
export function towerWall(out, triangles, tags, a, b, bottom, patterns) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);

  if (length < 1e-6 || !patterns.length) return false;
  let best = null;
  let cost = Infinity;
  let donor;
  let score = -1;

  for (const face of patterns) {
    // Prefer a broad elevation of the same tower tier. A podium on a
    // different level can have a completely different window pattern.
    const height = Math.abs(Math.max(a[2], b[2]) - face.top);
    const area = face.width * face.height;
    const weight = area / (1 + Math.max(0, height - 3));

    if (weight > score && face.kind !== null) {
      donor = face;
      score = weight;
    }

    const [dx, dy] = face.right;
    const [x, y] = face.origin;
    const u = (a[0] - x) * dx + (a[1] - y) * dy;
    const v = (b[0] - x) * dx + (b[1] - y) * dy;

    if (v - u < length * 0.991 || u < -1 || v > face.width + 1) continue;

    const gap = Math.max(
      ...[a, b].map((p) => Math.abs((p[0] - x) * dy - (p[1] - y) * dx))
    );

    if (gap > 1 || height > 3 || gap + height * 0.1 >= cost) continue;
    best = { face, u, v };
    cost = gap + height * 0.1;
  }

  if (!best) {
    if (!donor) return false;

    // Rotate the repeat onto the return. Project from a fixed corner so
    // neighbouring segments of a long wall don't each restart at bay zero.
    const [x, y] = donor.origin;
    const dx = (b[0] - a[0]) / length;
    const dy = (b[1] - a[1]) / length;
    const start = (a[0] - x) * dx + (a[1] - y) * dy;

    best = { face: donor, u: start, v: start + length };
  }

  const { face, u, v } = best;

  if (face.kind === null) {
    plainWall(out, triangles, tags, a, b, bottom);

    return true;
  }

  const [pitch, phase] = face.across ?? [2.4, 0];
  const [storey, offset] = face.down ?? [3.6, 0];
  // Start the repeat at an integer boundary near the lower left. Leave
  // ground and podium below the photographed area free of tower windows.
  const base = Math.max(bottom, face.top - face.height);
  const low = Math.min(a[2], b[2]) - base < 2 ? bottom : base;

  if (Math.min(a[2], b[2]) - low < 2) return false;
  const y0 = Math.floor((low - face.top) / storey - offset);
  const row = (y) => Math.round(((y - face.top) / storey - offset - y0) * 32);

  if (row(Math.max(a[2], b[2])) > 2047) return false;

  // A return can be much longer than its source. Rebase every 62 bays
  // to fit the 11-bit coordinate while keeping the fractional phase.
  const pieces = Math.ceil((v - u) / (62 * pitch));
  const column = (t) => (u + (v - u) * t) / pitch + phase;
  let left = a;

  for (let i = 1; i <= pieces; i++) {
    const t = i / pieces;
    const right = i === pieces ? b : a.map((x, j) => x + (b[j] - x) * t);
    const from = column((i - 1) / pieces);
    const x0 = Math.floor(from);
    const start = out.length / 3;

    for (const foot of [false, true]) {
      for (const [p, col] of [
        [left, from],
        [right, column(t)],
      ]) {
        const h = foot ? low : p[2];
        const coord = Math.round((col - x0) * 32) | (row(h) << 11);
        tags.set(out.length / 3, { kind: face.kind, coord });
        out.push(p[0], p[1], h);
      }
    }

    triangles.push(start, start + 3, start + 1, start, start + 2, start + 3);
    left = right;
  }

  if (low > bottom)
    plainWall(
      out,
      triangles,
      tags,
      [a[0], a[1], low],
      [b[0], b[1], low],
      bottom
    );

  return true;
}

/** A wall with no windows, from its top at `a` and `b` down to `bottom`. */
function plainWall(out, triangles, tags, a, b, bottom) {
  const start = out.length / 3;

  for (const [x, y, h] of [a, b, [a[0], a[1], bottom], [b[0], b[1], bottom]]) {
    tags.set(out.length / 3, 1);
    out.push(x, y, h);
  }

  triangles.push(start, start + 3, start + 1, start, start + 2, start + 3);
}
