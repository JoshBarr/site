import type { Vector3 } from "three/webgpu";
import { SPILL_REACH } from "../air/localLights";
import type { DrawNode } from "./quadtree";

/**
 * How much of the ground anything shines on: none of it, what's near the
 * eye, or the lot.
 */
export const DARK = 0,
  NEAR = 1,
  ALL = 2;

/**
 * Moves the patches that lamps or an earthquake's circle can show on into
 * their own draw. The rest, nearly all the land there is, use a shader
 * without either: they come to nothing there, but the code for them slowed
 * every pixel of it (0.6 ms of a 2880 × 1408 frame on an M1).
 */
export function splitLit(
  shining: number,
  at: Vector3,
  ground: DrawNode[],
  lit: DrawNode[]
) {
  lit.length = 0;

  if (shining === DARK) return;
  let kept = 0;

  for (const patch of ground) {
    const { originX, originZ, size } = patch;
    const x = Math.max(originX - at.x, at.x - originX - size, 0);
    const z = Math.max(originZ - at.z, at.z - originZ - size, 0);

    if (shining === ALL || x * x + z * z < SPILL_REACH * SPILL_REACH)
      lit.push(patch);
    else ground[kept++] = patch;
  }

  ground.length = kept;
}
