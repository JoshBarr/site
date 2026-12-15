import { type Point, RAIL_TOP, type RailNetwork } from "./network";
import { PANTOGRAPH_RISE } from "./models";
import { MATANGI } from "./run";

// The contact wire meets the raised collector in models.ts. Keep the
// messenger separate so it can sag between supports without clipping a car.
const CONTACT = RAIL_TOP + MATANGI.height + PANTOGRAPH_RISE;
const MESSENGER = CONTACT + 1.15;
const SPAN = 46;
const OUT = 3.25;

/** Centreline and electrification from OSM. Support positions are inferred.
 * Return the same start, end, sag and diameter records as the power grid. */
export function overhead(network: RailNetwork) {
  const { tunnel, electrified } = network.flags;
  const lines: number[] = [];
  const supported = new Set<number>();

  function join(a: Point, b: Point, width: number) {
    // Sag is sampled along the span, so each individual segment is straight.
    lines.push(...a, ...b, 0, width);
  }

  for (const way of network.ways) {
    if (!electrified || !(way.flags & electrified) || way.flags & tunnel)
      continue;
    const points = way.points.map((i) => network.point(i));
    const distance = [0];

    for (let i = 1; i < points.length; i++) {
      const [x, , z] = points[i],
        [a, , b] = points[i - 1];

      distance.push(distance[i - 1] + Math.hypot(x - a, z - b));
    }

    const length = distance.at(-1)!;

    if (length < 0.1) continue;
    const spans = Math.max(1, Math.round(length / SPAN));

    const at = (i: number, up: number): Point => {
      const [x, y, z] = points[i];

      return [x, y + up, z];
    };

    // Follow the grades and curves of the actual track, including bridges.
    // End spans at way boundaries. Adjacent ways share the same mast.
    let start = 0;
    let next = 1;

    for (let i = 0; i < points.length; i++) {
      const end = i === points.length - 1;

      if (!end && i && (next >= spans || distance[i] < (next * length) / spans))
        continue;

      if (i) next++;

      if (i > start) {
        const span = distance[i] - distance[start];
        const sag = Math.min(0.5, span * span * 0.00022);

        const drop = (j: number) => {
          const t = (distance[j] - distance[start]) / span;

          return MESSENGER - 4 * sag * t * (1 - t);
        };

        for (let j = start; j < i && span > 0; j++) {
          if (distance[j + 1] === distance[j]) continue;
          join(at(j, CONTACT), at(j + 1, CONTACT), 0.042);
          join(at(j, drop(j)), at(j + 1, drop(j + 1)), 0.035);

          if (j > start) join(at(j, CONTACT), at(j, drop(j)), 0.017);
        }
      }

      start = i;

      if (supported.has(way.points[i])) continue;
      const [x, y, z] = points[i];

      const a = points[Math.max(i - 1, 0)],
        b = points[Math.min(i + 1, points.length - 1)];

      const dx = b[0] - a[0],
        dz = b[2] - a[2],
        d = Math.hypot(dx, dz);

      if (d < 0.01) continue;

      // On paired tracks, put poles on the outside. Leave out a support
      // rather than plant it on a neighbouring running line in a yard.
      for (const side of [1, -1]) {
        const arm = (offset: number, up: number): Point => [
          x - ((side * dz) / d) * offset,
          y + up,
          z + ((side * dx) / d) * offset,
        ];

        const [px, , pz] = arm(OUT, 0);

        if (
          network
            .candidates(px, pz, null, 2.2)
            .some(({ snap }) => Math.abs(snap.y - y) < 5)
        )
          continue;
        join(arm(OUT, -1.4), arm(OUT, MESSENGER + 0.45), 0.18);
        join(arm(OUT, MESSENGER), arm(-0.35, MESSENGER), 0.11);
        join(arm(OUT, CONTACT - 0.35), arm(0.9, MESSENGER), 0.08);
        join(arm(1.5, MESSENGER), at(i, CONTACT), 0.047);
        supported.add(way.points[i]);
        break;
      }
    }
  }

  return new Float32Array(lines);
}
