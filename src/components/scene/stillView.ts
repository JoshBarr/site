import { Camera, Matrix4, Vector3 } from "three/webgpu";
import { scheduleFor } from "./stagger";

const before = new Vector3();
const now = new Vector3();
const degree = Math.cos(Math.PI / 180);

// Only for depth-tested reprojection. The caller bounds the translation
// in metres. A turn over one degree always requires a fresh view.
function smallStep(a: Matrix4, b: Matrix4, metres: number) {
  return (
    before
      .setFromMatrixPosition(a)
      .distanceToSquared(now.setFromMatrixPosition(b)) <=
      metres * metres &&
    before.setFromMatrixColumn(a, 2).dot(now.setFromMatrixColumn(b, 2)) >=
      degree
  );
}

// Some of a frame's work is for the view and nothing else: the copy of the
// scene's depth the sea reads, the sky in the sea's mirror, the haze's
// volume. While the camera's still they come out the same frame after
// frame, but for what moves in the scene, which is slow (cloud) or small (a
// ship's hull). So with the camera still they're made every few frames and
// kept between; the frame the camera moves, they're made again, and every
// frame while it does. Each has a turn of its own among those few frames
// (./stagger.ts), so that held still they aren't all made on the same one.

/**
 * Whether what was made for `camera`'s view can stand: for `frames` frames at
 * most, while the camera and the size it's drawn at are as they were. It's
 * made again on the `turn`th of every `frames` frames the scene draws, where
 * the scene's counting them; where it isn't, `frames` after it last was.
 */
export function createStillView(camera: Camera, frames: number, turn = 0) {
  const stagger = scheduleFor(camera);
  const world = new Matrix4();
  const lens = new Matrix4();
  let width = 0;
  let height = 0;
  let age = Infinity;

  return {
    /**
     * Asked once a frame, with the size the view's drawn at: true if what
     * was last made still stands.
     */
    stands(drawnWidth: number, drawnHeight: number, maxStep = 0) {
      age++;

      if (
        age >= frames ||
        drawnWidth !== width ||
        drawnHeight !== height ||
        !camera.projectionMatrix.equals(lens)
      )
        return false;

      if (camera.matrixWorld.equals(world)) return !stagger.turn(frames, turn);

      return (
        maxStep > 0 &&
        age === 1 &&
        smallStep(camera.matrixWorld, world, maxStep)
      );
    },

    /** It's been made again, for the view as it is now. */
    made(drawnWidth: number, drawnHeight: number) {
      age = 0;
      width = drawnWidth;
      height = drawnHeight;
      world.copy(camera.matrixWorld);
      lens.copy(camera.projectionMatrix);
    },
  };
}
