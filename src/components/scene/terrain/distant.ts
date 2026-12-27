import type { Vector3 } from "three/webgpu";
import type { DrawNode } from "./quadtree";

/**
 * Moves the patches that are all past `reach` from the eye into their own
 * draw. Blades of grass, lawns and the bush's litter come to nothing out
 * there: with the code for them left in to be stepped over, a night frame at
 * 2880 × 1408 on an M1 took 0.15 to 0.2 ms more (meter.mjs, 2026-12-27).
 *
 * Leaving out the near shadow map too, for those past its square, saved
 * nothing: they're a twentieth of the picture.
 */
export function splitDistant(
  at: Vector3,
  reach: number,
  ground: DrawNode[],
  distant: DrawNode[]
) {
  distant.length = 0;
  let kept = 0;

  for (const patch of ground) {
    const { originX, originZ, size } = patch;
    const x = Math.max(originX - at.x, at.x - originX - size, 0);
    const z = Math.max(originZ - at.z, at.z - originZ - size, 0);

    if (x * x + z * z > reach * reach) distant.push(patch);
    else ground[kept++] = patch;
  }

  ground.length = kept;
}
