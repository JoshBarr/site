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
// The narrower ones make up what's left at the ends of a wedge.
const WIDTHS = [8, 4, 2, 1];

/**
 * How many rings a step takes in, further off. The rings are as far apart as
 * the slices are wide, which is square seen from above; seen along the water
 * from 250 m up, a cell 25 pixels across is 4 tall 1.5 km off and one 6 km
 * off. A pixel with an edge in it is shaded once for each triangle there, so
 * the far sea was shaded several times over.
 */
const JOINS = [1, 2, 4, 8, 16];

/** Joined rings are changed over only at every so many, where all of them
 * have one: both sides share its vertices, so nothing opens between them. */
const GROUP = JOINS[JOINS.length - 1];

/** As tall as a cell of joined rings can be on the screen, in pixels. */
const TALLEST = 8;

/** What the sea's seen from, for how many of its rings to join. */
export interface Seen {
  /** The eye's height over the water, m. */
  height: number;
  /** A device pixel's angle, radians. */
  pixel: number;
  /** How far the waves lift it, m. Nothing's joined where that's a pixel. */
  waves: number;
}

/** How many rings `step` m apart can be joined, `radius` m off. */
export function joined(
  radius: number,
  step: number,
  { height, pixel, waves }: Seen
) {
  if (radius * pixel <= waves) return 0;

  const tall =
    (step * Math.max(height, 0)) / (radius * radius + height * height) / pixel;

  let join = 0;

  while (join < JOINS.length - 1 && JOINS[join + 1] * tall <= TALLEST) join++;

  return join;
}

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
    (indirect ? (WIDTHS[0] + 1) * rings : vertices) > 65535
      ? Uint32Array
      : Uint16Array;

  const indices: number[] = [];

  /** Slices from `first`, every `step`th ring. Only single rings have the
   * fan in the middle; the rest start from the first group's edge. */
  function pattern(first: number, width: number, step = 1) {
    for (let r = step > 1 ? GROUP : 0; r < rings - 1; r += step) {
      const on = Math.min(step, rings - 1 - r);

      for (let s = first; s < first + width; s++) {
        const a = s * rings + r;
        const b = a + rings;

        if (r) indices.push(a, b, a + on);

        indices.push(b, b + on, a + on);
      }
    }
  }

  if (!indirect) {
    for (let s = 0; s < segments; s++) pattern(s, 1);
    const once = new Index(indices);
    const all = new Index(once.length * (wrap ? 2 : 1));
    all.set(once);

    if (wrap) all.set(once, once.length);
    geometry.setIndex(new BufferAttribute(all, 1));
    geometry.setDrawRange(0, once.length);

    return {
      geometry,
      draw(start: number, count: number, _hidden = 0, _seen?: Seen) {
        geometry.setDrawRange(start * perSlice, count * perSlice);
      },
    };
  }

  // Where each width's pattern starts, for each step.
  const starts = WIDTHS.map((width) =>
    JOINS.map((step) => {
      const start = indices.length;
      pattern(0, width, step);

      return start;
    })
  );

  geometry.setIndex(new BufferAttribute(new Index(indices), 1));

  const groups = Math.ceil((rings - 1) / GROUP);

  // The wedge can be cut in two at the seam, and each part draw one run of
  // rings after another.
  const list = new DrawList(
    (Math.ceil(segments / WIDTHS[0]) + 2 * (WIDTHS.length - 1)) *
      2 *
      JOINS.length
  );

  list.attach(geometry);
  geometry.addEventListener("dispose", () => list.attribute.dispose());

  /** How far into a pattern of one slice, `join`ed, ring `r` is. */
  const into = (join: number, r: number) => {
    const step = JOINS[join];

    if (step === 1) return r ? 3 + (r - 1) * 6 : 0;

    return Math.ceil((r - GROUP) / step) * 6;
  };

  /** Slices from `start`, rings `from` to `to`. */
  function span(
    start: number,
    count: number,
    join: number,
    from: number,
    to: number
  ) {
    const first = into(join, from);
    const length = into(join, to) - first;

    for (let i = 0; i < WIDTHS.length; i++) {
      const width = WIDTHS[i];

      for (; count >= width; start += width, count -= width) {
        list.push(
          starts[i][join] + first * width,
          length * width,
          0,
          1,
          undefined,
          start * rings
        );
      }
    }
  }

  return {
    geometry,
    draw(start: number, count: number, hidden = 0, seen?: Seen) {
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

      const first = Math.min(count, segments - start);

      const joinOf = (group: number) => {
        const r = group * GROUP;

        return group && seen
          ? joined(radii[r], radii[r + 1] - radii[r], seen)
          : 0;
      };

      let group = Math.floor(lo / GROUP);

      while (lo < rings - 1 && count) {
        const join = joinOf(group);

        do group++;
        while (group < groups && joinOf(group) === join);

        // Down to a ring this step has, short of the ones skipped.
        const from = lo - (lo % JOINS[join]);
        const to = Math.min(group * GROUP, rings - 1);
        span(start, first, join, from, to);
        span(0, count - first, join, from, to);
        lo = to;
      }

      list.end();
    },
  };
}
