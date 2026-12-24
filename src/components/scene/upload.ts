import { useLayoutEffect } from "react";
import type { BufferAttribute, InterleavedBuffer } from "three/webgpu";
import { isWebGPU, useRenderer } from "./renderer";
import { switchedOff } from "./stats";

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

/** The browser's, which TypeScript has no types for yet. */
declare const GPUBufferUsage: Record<
  "VERTEX" | "INDEX" | "COPY_SRC" | "COPY_DST",
  number
>;

/** Attributes that are all zeros but for what sendRange() has queued. */
const empties = new WeakSet<object>();

/**
 * Has only what's been queued with sendRange() sent as an attribute's first
 * drawn, for one with room for much more to come: a WebGPU buffer starts as
 * zeros. Every write to it has to be queued. Its items' bytes have to come in
 * fours, or three pads them.
 */
export function startsEmpty<T extends BufferAttribute>(attribute: T) {
  empties.add(attribute);

  return attribute;
}

/**
 * Makes startsEmpty() work. three sends all of an attribute the first time
 * it's drawn: 6 MB for the buildings' next set of buffers with one tile in
 * it, which held up a frame by 3 ms, and by 12 on a slower computer. Returns
 * a function that puts three's own way back.
 */
export function sendWhatsThere(renderer: { backend: object }) {
  if (!isWebGPU(renderer) || switchedOff("emptybuffers")) return () => {};

  // SAFETY: the backend's internals are untyped. It keeps an attribute's
  // buffer in get(attribute).buffer, and only makes one if that's not there.
  const backend = renderer.backend as any;
  const { createAttribute, createIndexAttribute } = backend;
  const { VERTEX, INDEX, COPY_SRC, COPY_DST } = GPUBufferUsage;

  function make(attribute: BufferAttribute, usage: number) {
    const data = backend.get(attribute);

    if (data.buffer || !empties.has(attribute)) return false;
    const device: GPUDevice = backend.device;
    data.buffer = device.createBuffer({
      label: attribute.name,
      size: Math.ceil(attribute.array.byteLength / 4) * 4,
      usage: usage | COPY_SRC | COPY_DST,
    });

    // The ranges go as they're sent. Should it ever be made again, as after
    // its geometry's disposed of, all of it has to.
    empties.delete(attribute);

    // Without a range it'd send the lot.
    if (attribute.updateRanges.length) backend.updateAttribute(attribute);

    return true;
  }

  backend.createAttribute = (attribute: BufferAttribute) => {
    if (!make(attribute, VERTEX)) createAttribute.call(backend, attribute);
  };

  backend.createIndexAttribute = (attribute: BufferAttribute) => {
    if (!make(attribute, INDEX)) createIndexAttribute.call(backend, attribute);
  };

  return () => {
    backend.createAttribute = createAttribute;
    backend.createIndexAttribute = createIndexAttribute;
  };
}

/** See sendWhatsThere: for as long as it's mounted in the Canvas. */
export function SendWhatsThere() {
  const renderer = useRenderer();

  useLayoutEffect(() => sendWhatsThere(renderer), [renderer]);

  return null;
}
