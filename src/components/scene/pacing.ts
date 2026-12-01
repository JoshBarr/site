import { useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { arrivals, ROOM, TIGHT } from "./arrivals";
import { hasFirstViewLoaded } from "./loading";
import { longFrames, watchLongAnimationFrames } from "./longFrames";
import { stagger } from "./stagger";
import { sceneShown } from "./visibility";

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
 * stutter. With ?longframes, logs the frames that ran long and what was in
 * them (./longFrames.ts).
 */
export function usePacing() {
  useEffect(() => {
    const driven = stagger.drive();
    const drained = arrivals.drain();
    const unwatched = watchLongAnimationFrames();

    return () => {
      driven();
      drained();
      unwatched();
    };
  }, []);

  useFrame(() => {
    const loading = !hasFirstViewLoaded();

    // By the frame's own time, the screen's refresh it's drawn for (the
    // timeline's, what requestAnimationFrame hands its callbacks): when
    // this runs within the frame wanders by milliseconds once the GPU's
    // behind, and gaps measured from it missed nearly every late frame. Not
    // while it loads: every frame's long then, behind the fill.
    longFrames.frame(
      Number(document.timeline.currentTime ?? performance.now()),
      sceneShown() && !loading
    );
    stagger.begin();

    if (stagger.going) longFrames.note(`turn ${stagger.going}`);

    const room = stagger.busy ? TIGHT : ROOM;
    arrivals.settle(loading ? null : room);
  }, FIRST);
}
