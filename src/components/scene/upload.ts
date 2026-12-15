import type { BufferAttribute, InterleavedBuffer } from "three/webgpu";

/**
 * Sends the first `items` of an attribute, skipping a retained prefix. Left to
 * itself three sends the whole array, and the vehicles' have room for every
 * one there could ever be: over 100 KB a frame for a dozen aircraft lights
 * and six planes, which the page waits on once the GPU's busy.
 */
export function send(
  attribute: BufferAttribute | InterleavedBuffer,
  items: number,
  retained = 0
) {
  if (items <= retained) return;
  const size = "stride" in attribute ? attribute.stride : attribute.itemSize;

  // If the previous draw was skipped, its prefix may still be pending.
  const start = Math.min(
    retained * size,
    attribute.updateRanges[0]?.start ?? Infinity
  );

  attribute.clearUpdateRanges();
  attribute.addUpdateRange(start, items * size - start);
  attribute.needsUpdate = true;
}
