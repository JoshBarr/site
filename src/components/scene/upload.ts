import type { BufferAttribute, InterleavedBuffer } from "three/webgpu";

/**
 * Sends the first `items` of an attribute to the GPU, and no more. Left to
 * itself three sends the whole array, and the vehicles' have room for every
 * one there could ever be: over 100 KB a frame for a dozen aircraft lights
 * and six planes, which the page waits on once the GPU's busy.
 */
export function send(
  attribute: BufferAttribute | InterleavedBuffer,
  items: number
) {
  if (items <= 0) return;
  const size = "stride" in attribute ? attribute.stride : attribute.itemSize;
  // Ranges not yet sent (it wasn't drawn) would pile up.
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, items * size);
  attribute.needsUpdate = true;
}
