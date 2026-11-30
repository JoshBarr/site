import type { Frustum, Vector3 } from "three/webgpu";
import { Sphere } from "three/webgpu";
import type { Carriageway } from "./roads";
import { SECTION, type Traffic } from "./sim";

// Which stretches of road can be seen, for the traffic on them: in the
// view and near enough to draw. Cars on the rest are stepped less often
// (see sim.ts), and not placed to be drawn at all.

/**
 * Past a stretch's line, m: its lanes either side of the road's line, and
 * far off, a car drawn up to six times its length (Traffic.tsx MAX_GROW).
 */
const PAD = 100;

/** A sphere round each SECTION m of `road`, as `Flow.seen` counts them: x, y, z, radius. */
export function stretchBounds(road: Carriageway) {
  const count = Math.max(Math.ceil(road.length / SECTION), 1);
  const bounds = new Float32Array(count * 4);
  const min = [0, 0, 0];
  const max = [0, 0, 0];
  const place = { x: 0, y: 0, z: 0 };

  const add = (x: number, y: number, z: number, first: boolean) => {
    const p = [x, y, z];

    for (let k = 0; k < 3; k++) {
      min[k] = first ? p[k] : Math.min(min[k], p[k]);
      max[k] = first ? p[k] : Math.max(max[k], p[k]);
    }
  };

  let i = 0;

  for (let n = 0; n < count; n++) {
    const s0 = n * SECTION;
    const s1 = Math.min(s0 + SECTION, road.length);
    road.placeAt(s0, 0, place);
    add(place.x, place.y, place.z, true);
    road.placeAt(s1, 0, place);
    add(place.x, place.y, place.z, false);

    while (i < road.count && road.s[i] <= s0) i++;

    for (let j = i; j < road.count && road.s[j] < s1; j++) {
      add(road.x[j], road.y[j], road.z[j], false);
    }

    const cx = (min[0] + max[0]) / 2;
    const cy = (min[1] + max[1]) / 2;
    const cz = (min[2] + max[2]) / 2;
    bounds[n * 4] = cx;
    bounds[n * 4 + 1] = cy;
    bounds[n * 4 + 2] = cz;
    bounds[n * 4 + 3] = Math.hypot(max[0] - cx, max[1] - cy, max[2] - cz) + PAD;
  }

  return bounds;
}

const sphere = new Sphere();

/**
 * Marks each stretch of `traffic`'s roads seen if it's within `range` of
 * `eye` and in `frustum`: `bounds` from stretchBounds, a road each.
 */
export function markSeen(
  traffic: Traffic,
  bounds: Float32Array[],
  frustum: Frustum,
  eye: Vector3,
  range: number
) {
  traffic.flows.forEach((flow, f) => {
    const b = bounds[f];
    const { seen } = flow;

    for (let n = 0; n < seen.length; n++) {
      const x = b[n * 4];
      const y = b[n * 4 + 1];
      const z = b[n * 4 + 2];
      const r = b[n * 4 + 3];
      const dx = x - eye.x;
      const dy = y - eye.y;
      const dz = z - eye.z;
      const reach = range + r;

      if (dx * dx + dy * dy + dz * dz > reach * reach) {
        seen[n] = 0;
        continue;
      }

      sphere.center.set(x, y, z);
      sphere.radius = r;
      seen[n] = frustum.intersectsSphere(sphere) ? 1 : 0;
    }
  });
}
