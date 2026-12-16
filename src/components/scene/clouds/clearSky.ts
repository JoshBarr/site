import { perRenderer, rendererNode } from "../rendererResources";
import { uniform } from "three/tsl";
import { switchedOff } from "../stats";
import type { CloudLayers } from "./density";
import type { RainUniforms } from "./rain";

// Under a sky with no cloud in it and no rain, the march finds nothing, the
// history keeps nothing and the blur softens nothing: three passes and the
// sun's map made every frame for a picture that's clear through. On an M1
// they're 0.6 ms of the frame (2026-12-02, the city view, ?cloud=0). So
// once the sky's been empty a while they rest, and what would lay their
// picture over the frame leaves it out, until there's cloud again.
// ?off=clearskip keeps them going.

/**
 * How many frames the passes go on for after the sky's emptied: the history
 * lets go of the cloud it held over these (it's eased toward what the march
 * finds, a fifth a frame at its slowest), so what it's left holding is the
 * empty sky, and cloud coming back fades in from that.
 */
export const SETTLE = 120;

/**
 * Whether the passes may rest, and after how many frames of an empty sky.
 * The cost table's to switch (scripts/perf/cost.mjs), in a page whose sky
 * stays empty.
 */
export const skyRest = {
  allowed: typeof location === "undefined" || !switchedOff("clearskip"),
  settle: SETTLE,
};

/**
 * 1 while the clouds' passes are drawn, 0 while they rest: what lays their
 * picture over the frame reads it only at 1. The frame runner sets it.
 */
export const skyMarchedFor = perRenderer(() => uniform(1));
export const skyMarched = rendererNode(skyMarchedFor);

/**
 * Whether there's nothing for the march to draw: no cloud in any layer, no
 * deck over the low one (the overcast's, or the measured rain's), and no
 * rain falling. Each is a uniform the march itself leaves a part out by
 * (./cloudNode.ts), read here as it reads them.
 */
export function skyEmpty(layers: CloudLayers, rain: RainUniforms) {
  return (
    // (base, top, coverage, density); the cirrus's (altitude, coverage).
    layers.low.shape.value.z <= 0 &&
    layers.mid.shape.value.z <= 0 &&
    layers.cirrus.shape.value.y <= 0 &&
    layers.deckLid.value <= 0 &&
    layers.measuredDeck.value <= 0 &&
    rain.extinction.value <= 0
  );
}

/**
 * Told each frame whether the sky's `empty`, says whether the clouds'
 * passes can rest: once it's been empty for more than SETTLE frames
 * together, and not from the frame it isn't.
 */
export function createSkyRest() {
  let empty = 0;

  return (isEmpty: boolean) => {
    empty = isEmpty && skyRest.allowed ? empty + 1 : 0;

    return empty > skyRest.settle;
  };
}
