import { useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { arrivals, ROOM, TIGHT } from "./arrivals";
import { hasFirstViewLoaded } from "./loading";
import { stagger } from "./stagger";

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
 * stutter.
 */
export function usePacing() {
  useEffect(() => {
    const driven = stagger.drive();
    const drained = arrivals.drain();

    return () => {
      driven();
      drained();
    };
  }, []);

  useFrame(() => {
    stagger.begin();

    const room = stagger.busy ? TIGHT : ROOM;

    arrivals.settle(hasFirstViewLoaded() ? room : null);
  }, FIRST);
}
