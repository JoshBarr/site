import { Vector3 } from "three/webgpu";
import { uniform } from "three/tsl";

// How far out from the camera every building is drawn as a model. Houses
// are only in the buildings' finest level, drawn near to; past it the
// coarser levels leave them out and the terrain's painted footprints stand
// in for them (scripts/buildings/build_tiles.mjs LODS). Inside it the paint
// has nothing to stand in for, and only shows where it misses the models,
// so the terrain fades it out there (terrain/Terrain.tsx). The buildings
// say how far each frame, from the tiles they drew (Buildings.tsx): where a
// near tile's still loading, the paint stays until it's in.

/** No building's left out nearer than this, m across the ground. */
const FAR = 100_000;

/** It grows at this rate, m/s, so the paint fades off; it shrinks at once. */
const GROWS = 2000;

export const modelled = {
  /** The camera the distance is from: the scene's, in any pass. */
  from: uniform(new Vector3()),
  /** Every building within this of it, m across the ground, is a model. */
  within: uniform(0),
};

/**
 * Sets how far out the models reach: `nearest` is the distance to the
 * nearest tile drawn with buildings left out (or not yet drawn at all),
 * Infinity for none, and `delta` the time since the last frame, s.
 */
export function setModelled(from: Vector3, nearest: number, delta: number) {
  const to = Math.min(nearest, FAR);
  const now = modelled.within.value;

  modelled.from.value.copy(from);
  modelled.within.value = to < now ? to : Math.min(to, now + GROWS * delta);
}

/** None are: the paint everywhere, as with no buildings drawn. */
export function clearModelled() {
  modelled.within.value = 0;
}
