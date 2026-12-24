import type { Object3D } from "three/webgpu";

/**
 * Fixes `object` and all that's in it where they are. Left to itself three
 * composes every object's matrix again in every pass, moved or not, and
 * takes its children's afresh from that: the tiles of streets, track and
 * shrubs were 219 of the 383 objects in the scene it did that for. Anything
 * put in it later needs fixing too, and to move it, call updateMatrix().
 */
export function holdStill<T extends Object3D>(object: T): T {
  object.traverse((child) => {
    child.updateMatrix();
    child.matrixAutoUpdate = false;
  });

  return object;
}
