import { isWebGPU } from "./renderer";
import { switchedOff } from "./stats";

// How far behind the GPU is. A frame that takes it a little longer than the
// screen's refresh isn't late: it waits behind the ones before it, up to six
// or seven of them. Where every frame's a little over, as flying low over the
// inner suburbs at night, that queue grows for seconds with nothing to show
// for it but what's on screen being a tenth of a second old, and then it's
// full and a frame is dropped. So while it's long, what can wait does: tiles
// that have arrived, and redrawing shadows and mirrors (./pacing.ts).
//
// Three laps of the flyover each way at 2880 x 1408 on an M1, at night
// (2026-12-27): four or more refreshes behind for 122, 51 and 1 frames of
// 3600 without it, and 3, 2 and 2 with. It held back 31 to 63 frames, and as
// much went in all told. ?off=backlog for without.

/** Behind is this many frames unfinished as another starts. It's often two. */
const BEHIND = 3;

/** What can wait still gets a frame, after so many without. */
const MOST = 6;

/**
 * Behind for this many frames in spite of it, the GPU's too slow for the
 * screen whatever waits, and holding the tiles back only keeps them from
 * being seen.
 */
const HOPELESS = 120;

/** `queue` is null where there's no telling: then it's never behind. */
export function createBacklog(
  queue: Pick<GPUQueue, "onSubmittedWorkDone"> | null
) {
  let sent = 0;
  let done = 0;
  let behind = 0;
  let held = 0;

  return {
    /**
     * Call as each frame starts, once everything of the last is sent. Says
     * whether this one's to have only what it must.
     */
    hold() {
      if (!queue) return false;
      const frame = ++sent;

      queue.onSubmittedWorkDone().then(
        () => {
          done = Math.max(done, frame);
        },
        // The device is lost, and the scene with it.
        () => {}
      );

      behind = sent - done < BEHIND ? 0 : behind + 1;
      held = behind && behind <= HOPELESS && held < MOST ? held + 1 : 0;

      return held > 0;
    },
  };
}

export function backlogOf(renderer: { backend: object }) {
  if (!isWebGPU(renderer) || switchedOff("backlog")) return createBacklog(null);

  // SAFETY: a WebGPU backend's device, which three's types leave out.
  const { device } = renderer.backend as { device?: GPUDevice };

  return createBacklog(device?.queue ?? null);
}
