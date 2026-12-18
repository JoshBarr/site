import { useFrame } from "@react-three/fiber";
import { CAMERA_READY_PRIORITY } from "../frameOrder";
import { devicePixelAngle, pixelAngle } from "../landmarks/common";

/** Once per perspective canvas, after the rig and before any view tests. */
export function useFrameCamera() {
  useFrame(({ camera, size, viewport }) => {
    // lookAt, a floor correction or a cut can leave the inverse matrix stale.
    // Publish it even when the ocean and the shadow layers are switched off.
    camera.updateMatrixWorld();

    // Use the actual vertical projection, including zoom and view offsets.
    pixelAngle.value =
      2 / (camera.projectionMatrix.elements[5] * Math.max(size.height, 1));
    devicePixelAngle.value = pixelAngle.value / viewport.dpr;
  }, CAMERA_READY_PRIORITY);
}
