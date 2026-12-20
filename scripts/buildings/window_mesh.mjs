// Coordinates within one wall, in metres. Positive depth faces the street.
// Only the close variant cuts holes. The flat variant keeps two triangles.
import { ShapeUtils, Vector2 } from "three/webgpu";

export const RECESS = 0.14;
export const TRIM = 0.065;
export const BAR = 0.045;

export function windowMesh(
  { a, b, bottom },
  { boxes, details },
  close,
  panels = false
) {
  const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const verts = [];

  const rect = (l, r, s, h, z) => [
    [l, s, z],
    [r, s, z],
    [r, h, z],
    [l, h, z],
  ];

  const outline = [
    [0, bottom, 0],
    [width, bottom, 0],
    [width, b[2], 0],
    [0, a[2], 0],
  ];

  function quad([a, b, c, d], surface, opening) {
    for (const v of [a, b, c, a, c, d]) verts.push([...v, surface, opening]);
  }

  if (!close && !panels) {
    quad(outline, 0, -1);

    return verts;
  }

  const points = outline.concat(
    ...boxes.map(([, l, r, s, h]) => rect(l, r, s, h, 0))
  );

  const xy = points.map(([x, y]) => new Vector2(x, y));
  const holes = boxes.map((_, i) => xy.slice(4 * i + 4, 4 * i + 8));

  for (const f of ShapeUtils.triangulateShape(xy.slice(0, 4), holes))
    for (const i of f) verts.push([...points[i], 0, -1]);

  for (const [i, [kind, l, r, s, h]] of boxes.entries()) {
    const { panes, rail } = details[i];
    const z = -RECESS;

    function join(front, back, type) {
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4;
        quad([front[k], front[j], back[j], back[k]], type, i);
      }
    }

    function trim(x, y, u, v, d, material = 2) {
      const front = rect(x, y, u, v, d);
      quad(front, material, i);
      join(rect(x, y, u, v, z), front, material);
    }

    const outer = rect(l, r, s, h, 0);

    if (!close) {
      quad(outer, kind === "door" ? 4 : 1, i);
      continue;
    }

    const surround = rect(l, r, s, h, z + 0.04);
    const frame = rect(l + TRIM, r - TRIM, s + TRIM, h - TRIM, z + 0.04);
    const inner = rect(l + TRIM, r - TRIM, s + TRIM, h - TRIM, z);
    join(outer, surround, 3);
    join(surround, frame, 2);
    join(frame, inner, 2);
    quad(inner, kind === "door" ? 4 : 1, i);

    if (kind === "door") {
      trim(r - 0.22, r - 0.19, s + 0.89, s + 1.21, z + 0.065, 8);

      for (const [a, b] of [
        [s + 0.21, s + 0.87],
        [s + 1.13, h - 0.21],
      ]) {
        const rim = rect(l + 0.17, r - 0.27, a, b, z + 0.018);
        join(rect(l + 0.17, r - 0.27, a, b, z), rim, 4);
        join(rim, rect(l + 0.195, r - 0.295, a + 0.025, b - 0.025, z), 4);
      }

      continue;
    }

    trim(l - 0.045, r + 0.045, s - 0.05, s + 0.012, 0.065);

    for (let k = 1; k < panes; k++) {
      const u = l + ((r - l) * k) / panes;
      trim(u - BAR / 2, u + BAR / 2, s + TRIM, h - TRIM, z + 0.031);
    }

    if (rail) {
      const v = s + (h - s) * rail;
      trim(l + TRIM, r - TRIM, v - BAR / 2, v + BAR / 2, z + 0.037);
    }
  }

  return verts;
}
