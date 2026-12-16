import { type Camera, Matrix4, PerspectiveCamera } from "three/webgpu";
import { currentSeek } from "../clock";

// The same camera can feed several histories. Each acknowledges a cut or
// seek only when it has produced its own new picture.
const cuts = new WeakMap<Camera, number>();

/** Call when a camera is placed immediately, including a cut to a new subject. */
export function markCameraCut(camera: Camera) {
  cuts.set(camera, (cuts.get(camera) ?? 0) + 1);
}

export function watchView(camera: Camera) {
  let cut = cuts.get(camera);
  let seek = currentSeek();

  return {
    change(): "cut" | "seek" | null {
      if (seek !== currentSeek()) return "seek";

      if (cut !== cuts.get(camera)) return "cut";

      return null;
    },
    accept() {
      cut = cuts.get(camera);
      seek = currentSeek();
    },
  };
}

/** The pass and cloud march sample different grids. A change of scene
 * scale alone leaves the clouds' canvas-relative grid intact. */
export function createViewHistory(camera: Camera) {
  const view = watchView(camera);
  const projection = new Matrix4();
  let width = 0;
  let height = 0;
  let scale = 0;

  return {
    jump: view.change,
    gridChange(w: number, h: number, resolution: number) {
      if (!scale) return "first";

      if (width !== w || height !== h) return "resize";

      if (!projection.equals(camera.projectionMatrix)) {
        const was = projection.elements;
        const now = camera.projectionMatrix.elements;
        const zoom = now[5] / was[5];

        // A smooth zoom and the automatic near plane retain the previous
        // projection for reprojection. Start fresh on a shifted or reshaped
        // frustum, or a jump of at least a factor of two in the lens.
        if (
          !(camera instanceof PerspectiveCamera) ||
          now[8] !== was[8] ||
          now[9] !== was[9] ||
          Math.abs(now[0] / was[0] - zoom) > 1e-6 ||
          zoom <= 0.5 ||
          zoom >= 2
        )
          return "projection";
      }

      return scale === resolution ? null : "scale";
    },
    // The haze ground test uses today's inverse projection on yesterday's
    // depth, so even a near-plane adjustment rules out that shortcut.
    sameProjection() {
      return projection.equals(camera.projectionMatrix);
    },
    accept(w: number, h: number, resolution: number) {
      view.accept();
      width = w;
      height = h;
      scale = resolution;
      projection.copy(camera.projectionMatrix);
    },
  };
}
