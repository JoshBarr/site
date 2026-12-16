import { BufferAttribute, BufferGeometry } from "three/webgpu";
import { DrawList } from "../multiDraw";

/**
 * The sea's drawn this far from the camera, m: to RADIUS in rings fine
 * enough for its waves, and on to FAR_RADIUS, past the terrain's root and
 * out around the South Island (../farland) to the horizon, in rings each
 * FAR_STEP of its radius wider than the last. Out there it's a flat sheet
 * (no wave's drawn past a few kilometres), bent over the Earth's curve.
 * Inside the camera's far plane.
 */
const RADIUS = 45000;
export const FAR_RADIUS = 240000;
const FAR_STEP = 0.08;

// Work across neighbouring slices before advancing a ring. Their shared
// vertices (including the wave and wind lookups) stay in the vertex cache.
const WIDTH = 8;

/**
 * The same grid of rings for the water and depth sheet. Each radial spoke
 * sits next to the next in memory, with the first repeated at the seam.
 * An indirect draw can slide a small index pattern along these spokes by
 * changing only baseVertex. The fallback uses a contiguous run of indices.
 */
export function createSurfaceGeometry(
  segments: number,
  mode: "sheet" | "direct" | "indirect" = "sheet"
) {
  const indirect = mode === "indirect";
  const wrap = mode === "direct";
  const radii = [0];

  while (radii[radii.length - 1] < FAR_RADIUS) {
    const r = radii[radii.length - 1];
    radii.push(
      r < RADIUS
        ? r + Math.max(1.5, (r * 2 * Math.PI) / segments)
        : Math.min(r * (1 + FAR_STEP), FAR_RADIUS)
    );
  }

  const rings = radii.length;
  const vertices = (segments + 1) * rings;
  const positions = new Float32Array(vertices * 3);

  for (let s = 0; s < segments; s++) {
    const angle = (s / segments) * Math.PI * 2;
    const x = Math.cos(angle);
    const z = Math.sin(angle);

    for (let r = 1; r < rings; r++) {
      const at = (s * rings + r) * 3;
      positions[at] = x * radii[r];
      positions[at + 2] = z * radii[r];
    }
  }

  positions.copyWithin(segments * rings * 3, 0, rings * 3);

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  const perSlice = 3 + (rings - 2) * 6;

  const Index =
    (indirect ? (WIDTH + 1) * rings : vertices) > 65535
      ? Uint32Array
      : Uint16Array;

  const slices = indirect ? WIDTH + 1 : segments * (wrap ? 2 : 1);
  const indices = new Index(perSlice * slices);
  let at = 0;

  function pattern(first: number, width: number) {
    for (let r = 0; r < rings - 1; r++) {
      for (let s = first; s < first + width; s++) {
        const a = s * rings + r;
        const b = a + rings;

        if (r) {
          indices[at++] = a;
          indices[at++] = b;
          indices[at++] = a + 1;
        }

        indices[at++] = b;
        indices[at++] = b + 1;
        indices[at++] = a + 1;
      }
    }
  }

  geometry.setIndex(new BufferAttribute(indices, 1));

  if (!indirect) {
    for (let s = 0; s < segments; s++) pattern(s, 1);

    if (wrap) indices.copyWithin(at, 0, at);
    geometry.setDrawRange(0, at);

    return {
      geometry,
      draw(start: number, count: number, _hidden = 0) {
        geometry.setDrawRange(start * perSlice, count * perSlice);
      },
    };
  }

  // A full block followed by a one-slice pattern for the exact remainder
  // on each side of the seam. Neither end of the wedge is rounded.
  pattern(0, WIDTH);
  pattern(0, 1);
  const list = new DrawList(Math.ceil(segments / WIDTH) + 2 * (WIDTH - 1));
  list.attach(geometry);
  geometry.addEventListener("dispose", () => list.attribute.dispose());

  function span(start: number, count: number, skip: number) {
    while (count > 0) {
      const full = count >= WIDTH;
      const width = full ? WIDTH : 1;
      list.push(
        (full ? 0 : WIDTH * perSlice) + skip * width,
        width * (perSlice - skip),
        0,
        1,
        undefined,
        start * rings
      );
      start += width;
      count -= width;
    }
  }

  return {
    geometry,
    draw(start: number, count: number, hidden = 0) {
      list.begin();
      // Skip only complete rings. Keep the triangles straddling the
      // boundary, including the centre fan when the eye is low.
      let lo = 0;
      let hi = rings;

      while (lo + 1 < hi) {
        const mid = (lo + hi) >>> 1;

        if (radii[mid] < hidden) lo = mid;
        else hi = mid;
      }

      const skip = lo ? 3 + (lo - 1) * 6 : 0;
      const first = Math.min(count, segments - start);

      if (skip < perSlice) {
        span(start, first, skip);
        span(0, count - first, skip);
      }

      list.end();
    },
  };
}
