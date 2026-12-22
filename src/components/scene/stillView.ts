import { Camera, Matrix4, Vector3 } from "three/webgpu";
import { scheduleFor } from "./stagger";

const before = new Vector3();
const now = new Vector3();

// Measure from the view that produced the texture. Several small moves
// must fit a single budget, including camera roll.
function smallStep(a: Matrix4, b: Matrix4, metres: number, degrees: number) {
  if (
    before
      .setFromMatrixPosition(a)
      .distanceToSquared(now.setFromMatrixPosition(b)) >
    metres * metres
  )
    return false;
  // The trace of the relative rotation is 1 + 2 cos(angle).
  let trace = 0;

  for (let i = 0; i < 3; i++)
    trace += before
      .setFromMatrixColumn(a, i)
      .dot(now.setFromMatrixColumn(b, i));

  return trace >= 1 + 2 * Math.cos((degrees * Math.PI) / 180);
}

// Some of a frame's work is for the view and nothing else: the copy of the
// scene's depth the sea reads, the sky in the sea's mirror, the haze's
// volume. While the camera's still they come out the same frame after
// frame, but for what moves in the scene, which is slow (cloud) or small (a
// ship's hull). So with the camera still they're made every few frames and
// kept between; moving views refresh unless a caller explicitly budgets
// a small step. Each has a turn of its own among those few frames
// (./stagger.ts), so that held still they aren't all made on the same one.

/**
 * Whether what was made for `camera`'s view can stand: for `frames` frames at
 * most, while the camera and the size it's drawn at are as they were. It's
 * made again on the `turn`th of every `frames` frames the scene draws, where
 * the scene's counting them; where it isn't, `frames` after it last was.
 * Moving by no more than a small step (`stands`), it can stand for
 * `movingFrames` of them, and is made again on their `movingTurn`th.
 */
export function createStillView(
  camera: Camera,
  frames: number,
  turn = 0,
  { movingFrames = 1, degrees = 1, movingTurn = turn } = {}
) {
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
        age <= movingFrames &&
        !stagger.turn(movingFrames + 1, movingTurn) &&
        smallStep(camera.matrixWorld, world, maxStep, degrees)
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
