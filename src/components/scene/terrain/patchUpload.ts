import type { InstancedBufferAttribute } from "three/webgpu";
import { sendRange } from "../upload";
import type { DrawNode } from "./quadtree";

// Compare at the precision the GPU receives. A new slot can leave the UV
// transform intact, and a shorter selection can reuse both buffers as is.
function put(
  attribute: InstancedBufferAttribute,
  i: number,
  x: number,
  y: number,
  z: number,
  w: number
) {
  const a = attribute.array;
  const offset = i * 4;

  if (
    a[offset] === Math.fround(x) &&
    a[offset + 1] === Math.fround(y) &&
    a[offset + 2] === Math.fround(z) &&
    a[offset + 3] === Math.fround(w)
  )
    return false;

  attribute.setXYZW(i, x, y, z, w);

  return true;
}

/** At most one new span per attribute. Keep any writes still awaiting a draw. */
export function uploadPatches(
  nodes: readonly DrawNode[],
  tileA: InstancedBufferAttribute,
  tileB: InstancedBufferAttribute
) {
  let firstA = nodes.length;
  let firstB = nodes.length;
  let endA = 0;
  let endB = 0;

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];

    if (put(tileA, i, n.originX, n.originZ, n.size, n.slot)) {
      firstA = Math.min(firstA, i);
      endA = i + 1;
    }

    if (put(tileB, i, n.u0, n.v0, n.uvScale, n.level)) {
      firstB = Math.min(firstB, i);
      endB = i + 1;
    }
  }

  if (endA) sendRange(tileA, firstA * 4, (endA - firstA) * 4);

  if (endB) sendRange(tileB, firstB * 4, (endB - firstB) * 4);
}
