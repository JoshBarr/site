import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { exposeForCost } from "./cost";
import { arrivals, ROOM, TIGHT } from "./arrivals";
import { backlogOf } from "./backlog";
import { watchView } from "./frame/viewHistory";
import { READ_PRIORITY } from "./frameOrder";
import { hasFirstViewLoaded } from "./loading";
import { longFrames, watchLongAnimationFrames } from "./longFrames";
import { useRenderer } from "./renderer";
import { scheduleFor } from "./stagger";
import { sceneShown } from "./visibility";
import { admissionFor } from "./world/admission";

/**
 * Ahead of everything else in the frame, the controls too (drei's are at
 * -1): what's let through is settled before anything asks. Below zero, so
 * the drawing isn't taken over.
 */
const FIRST = -100;

/**
 * Starts each frame of the scene: lets one of the staggered jobs through
 * (./stagger.ts), and puts in the tiles that have arrived, as many as the
 * frame has room for (./arrivals.ts): less on a frame with a job in it, and
 * all of them until the first view's in, while there's nothing on screen to
 * stutter. Both wait while the GPU's behind (./backlog.ts). With ?longframes, logs the frames that ran long and what was in
 * them (./longFrames.ts).
 */
export function usePacing(mobile: boolean) {
  const camera = useThree((state) => state.camera);
  const renderer = useRenderer();
  const backlog = useMemo(() => backlogOf(renderer), [renderer]);
  const stagger = scheduleFor(camera);
  const reads = admissionFor(camera);
  const view = useMemo(() => watchView(camera), [camera]);

  useEffect(() => {
    exposeForCost({
      refresh: stagger.inspect,
      reads: reads.trace,
      memory: reads.memory?.diagnostics ? reads.memory : undefined,
    });
    const driven = stagger.drive();
    const drained = arrivals.drain();
    const unwatched = watchLongAnimationFrames();

    return () => {
      driven();
      drained();
      unwatched();
      exposeForCost({
        refresh: undefined,
        reads: undefined,
        memory: undefined,
      });
    };
  }, [stagger, reads]);

  useFrame(() => {
    const loading = !hasFirstViewLoaded();

    // By the frame's own time, the screen's refresh it's drawn for (the
    // timeline's, what requestAnimationFrame hands its callbacks): when
    // this runs within the frame wanders by milliseconds once the GPU's
    // behind, and gaps measured from it missed nearly every late frame. Not
    // while it loads, when the intro sets its own frame rate.
    longFrames.frame(
      Number(document.timeline.currentTime ?? performance.now()),
      sceneShown() && !loading
    );

    const cut = view.change() === "cut";
    const held = backlog.hold() && !loading && !cut;

    if (held) longFrames.note("held");
    stagger.begin(held);
    reads.begin(!loading);

    if (stagger.going) longFrames.note(`turn ${stagger.going}`);

    const room = stagger.busy ? TIGHT : ROOM;
    view.accept();

    if (!held) arrivals.settle(loading ? null : cut ? { ...room, cut } : room);

    reads.memory?.begin(!loading, mobile);
  }, FIRST);

  useFrame(() => {
    reads.dispatch();
    reads.memory?.budget?.trim();
  }, READ_PRIORITY);
}
