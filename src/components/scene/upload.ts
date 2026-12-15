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

/** Queue a changed span in array elements. WebGPU issues a write per
 * range, so fold consecutive tile arrivals into the last pending write. */
export function sendRange(
  attribute: BufferAttribute | InterleavedBuffer,
  start: number,
  count: number
) {
  const tail = attribute.updateRanges.at(-1);

  if (tail && start <= tail.start + tail.count && start + count >= tail.start) {
    const end = Math.max(tail.start + tail.count, start + count);
    tail.start = Math.min(start, tail.start);
    tail.count = end - tail.start;
  } else {
    attribute.addUpdateRange(start, count);
  }

  attribute.needsUpdate = true;
}
