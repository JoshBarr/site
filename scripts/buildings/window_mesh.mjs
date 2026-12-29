// Coordinates within one wall, in metres. Positive depth faces the street.
// Only the close variant cuts holes. The flat variant keeps two triangles.
import { ShapeUtils, Vector2 } from "three/webgpu";

export const RECESS = 0.14;

/** On a panel in front of a wall (fronts/draw.mjs), which hides what's set
 * back any further than the panel stands out, m. */
export const FLUSH = 0.015;
export const TRIM = 0.065;
export const BAR = 0.045;

/** Boards round a weatherboard house's windows and at its corners, m. */
export const FACING = 0.07;
export const CORNER = 0.095;
const PROUD = 0.022;

/** A downpipe: how far in from the corner, how thick, how far off, m. */
export const PIPE = { in: 0.2, radius: 0.04, off: 0.055 };

export function windowMesh(
  { a, b, bottom },
  { boxes, details },
  close,
  panels = false,
  {
    boards = false,
    left = false,
    right = false,
    pipe = false,
    recess = RECESS,
  } = {}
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

  // Painted timber standing off the wall, along a line in plan with the
  // street on its left.
  const upright = (line) => {
    const top = (u) => a[2] + ((b[2] - a[2]) * u) / width;

    for (let k = 0; k + 1 < line.length; k++) {
      const [[u, d], [v, e]] = [line[k], line[k + 1]];
      quad(
        [
          [u, bottom, d],
          [v, bottom, e],
          [v, top(v), e],
          [u, top(u), d],
        ],
        5,
        -1
      );
    }
  };

  if (close && boards && left)
    upright([
      [0, -CORNER],
      [-PROUD, -CORNER],
      [-PROUD, PROUD],
      [CORNER, PROUD],
      [CORNER, 0],
    ]);

  if (close && boards && right)
    upright([
      [width - CORNER, 0],
      [width - CORNER, PROUD],
      [width + PROUD, PROUD],
      [width + PROUD, -CORNER],
      [width, -CORNER],
    ]);

  if (close && pipe)
    upright(
      Array.from({ length: 7 }, (_, k) => {
        const turn = Math.PI * (1.1 - (1.2 * k) / 6);

        return [
          width - PIPE.in + PIPE.radius * Math.cos(turn),
          PIPE.off + PIPE.radius * Math.sin(turn),
        ];
      })
    );

  for (let [i, [kind, l, r, s, h]] of boxes.entries()) {
    const { panes, rail } = details[i];
    const z = -recess;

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

    let outer = rect(l, r, s, h, 0);

    if (!close) {
      quad(outer, kind === "door" ? 4 : 1, i);
      continue;
    }

    // The facing's outside is the opening's, so it's the same size from afar.
    if (boards && r - l > 0.5 && h - s > 0.5) {
      const edge = rect(l, r, s, h, PROUD);
      join(outer, edge, 5);
      outer = rect(l + FACING, r - FACING, s, h - FACING, PROUD);
      join(edge, outer, 5);
      [l, r, h] = [l + FACING, r - FACING, h - FACING];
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
