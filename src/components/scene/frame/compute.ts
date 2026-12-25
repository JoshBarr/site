import type { ComputeNode, WebGPURenderer } from "three/webgpu";
import { perRenderer } from "../rendererResources";

// The frame's compute, sent as one pass just before it's drawn: the sea's
// waves, the light in the haze and the cloud toward the sun. Each used to go
// as it came up, in a pass of its own, and a tiled GPU has to stop and start
// again for every one: the smallest of them was 0.2 to 0.35 ms of a frame at
// 2880x1408 on an M1 (2026-12-22) for a quarter of the work it had been
// doing, and saved a tenth of a millisecond by doing less.

const waitingFor = perRenderer(() => {
  const asked = new Set<ComputeNode>();
  // three keeps what it knows of a pass by the list it's given.
  const sending: ComputeNode[] = [];

  return { asked, sending };
});

/**
 * Has `work` done before this frame's drawn, after what's been asked for
 * already. Its uniforms are read when it's sent, so they're to be left alone
 * until then, and its pipelines have to be ready.
 */
export function computeWithFrame(
  renderer: WebGPURenderer,
  work: ComputeNode | ComputeNode[]
) {
  const { asked } = waitingFor(renderer);

  for (const node of Array.isArray(work) ? work : [work]) {
    // Asked for in a frame that was never drawn, once is still enough.
    asked.delete(node);
    asked.add(node);
  }
}

/** Whether `work` was asked for and has yet to be sent. */
export const awaiting = (renderer: WebGPURenderer, work: ComputeNode) =>
  waitingFor(renderer).asked.has(work);

/** Sends what's been asked for this frame. */
export function sendCompute(renderer: WebGPURenderer) {
  const { asked, sending } = waitingFor(renderer);

  if (!asked.size) return;
  sending.length = 0;
  sending.push(...asked);
  asked.clear();
  renderer.compute(sending);
}
