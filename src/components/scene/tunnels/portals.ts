import { Vector3, Vector4 } from "three/webgpu";
import { abs, dot, positionWorld, uniform, vec2 } from "three/tsl";
import type { DrawNode } from "../terrain/quadtree";
import type { Bore } from "./bores";

// The terrain is a height field, including the slope across a tunnel
// entrance. Clip only the intersection with the bore under the hood.
// Two nearby mouths cover both directions from inside a short tunnel.
const cuts = Array.from({ length: 2 }, () => ({
  end: uniform(new Vector4(0, 0, 0, 0)),
  axis: uniform(new Vector4()),
}));

const INTO_BORE = 18;

// Also changes when the bores arrive while the camera is stationary.
export let portalVersion = 0;

/** Only patches touching a cut need a fragment shader that can discard.
 * Keep a metre of slack for world coordinates rounded by the GPU. */
export function splitPortals(ground: DrawNode[], portals: DrawNode[]) {
  portals.length = 0;

  if (!cuts[0].end.value.w && !cuts[1].end.value.w) return;
  let kept = 0;

  for (const patch of ground) {
    const { originX, originZ, size } = patch;
    let cut = false;

    for (const { end } of cuts) {
      const { x, z, w } = end.value;

      if (!w) continue;
      const margin = INTO_BORE + w + 1;

      if (
        originX <= x + margin &&
        originX + size >= x - margin &&
        originZ <= z + margin &&
        originZ + size >= z - margin
      ) {
        cut = true;
        break;
      }
    }

    if (cut) portals.push(patch);
    else ground[kept++] = patch;
  }

  ground.length = kept;
}

export function portalCuts(bores: Bore[]) {
  const ends = bores
    .filter((b) => b.openRoad)
    .flatMap((b) =>
      [0, b.points.length - 1].map((i) => {
        const p = new Vector3(...b.points[i]);
        const q = new Vector3(...b.points[i === 0 ? 1 : i - 1]);
        const d = q.sub(p);
        const length = Math.hypot(d.x, d.z);

        return {
          p,
          axis: new Vector4(
            d.x / length,
            d.z / length,
            d.y / length,
            b.height + 0.35
          ),
          half: b.left[i] + 0.3,
        };
      })
    );

  return (eye?: Vector3) => {
    if (eye)
      ends.sort(
        (a, b) => a.p.distanceToSquared(eye) - b.p.distanceToSquared(eye)
      );

    for (const [i, { end, axis }] of cuts.entries()) {
      const e = ends[i];

      if (!eye || !e) {
        if (end.value.w) portalVersion++;
        end.value.w = 0;
        continue;
      }

      if (
        end.value.x !== e.p.x ||
        end.value.z !== e.p.z ||
        end.value.w !== e.half
      )
        portalVersion++;
      end.value.set(e.p.x, e.p.y, e.p.z, e.half);
      axis.value.copy(e.axis);
    }
  };
}

export function outsidePortals() {
  const masks = cuts.map(({ end, axis }) => {
    const delta = positionWorld.sub(end.xyz);
    const along = dot(delta.xz, axis.xy);
    const side = dot(delta.xz, vec2(axis.y, axis.x.negate()));
    const up = delta.y.sub(along.mul(axis.z));

    return abs(side)
      .greaterThanEqual(end.w)
      .or(along.lessThan(-4))
      .or(along.greaterThan(INTO_BORE))
      .or(up.lessThan(-0.4))
      .or(up.greaterThan(axis.w));
  });

  return masks[0].and(masks[1]);
}
