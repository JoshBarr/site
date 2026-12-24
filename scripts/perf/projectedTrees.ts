import { Frustum, Matrix4, PerspectiveCamera, Vector3 } from "three/webgpu";
import type {
  Pose,
  ViewSample,
} from "../../src/components/scene/world/prediction";
import { type TreeIndex } from "../../src/components/scene/trees/manifest";
import {
  createTreeViews,
  type TreeViewCache,
} from "../../src/components/scene/trees/views";

type Projection = Pick<ViewSample, "aspect" | "near" | "far">;

// A second selector owns its scratch rows. Projecting a future camera must
// never overwrite the live draw lists or the priorities of queued uploads.
// The offline replay can omit the cache to ask for all required prefixes.
export function projectedTrees(index: TreeIndex, full = 2500, most = 20000) {
  const plan = createTreeViews(index);
  const camera = new PerspectiveCamera();
  const matrix = new Matrix4();
  const frustum = new Frustum();

  const empty = {
    resident: new Map(),
    failed: new Set<string>(),
    inFlight: new Set<string>(),
  };

  const sun = new Vector3();

  return (pose: Pose, lens: Projection, cache?: TreeViewCache) => {
    camera.position.fromArray(pose.eye);
    camera.quaternion.fromArray(pose.rotation);
    camera.fov = pose.fov;
    camera.near = lens.near;
    camera.far = lens.far;
    camera.aspect = lens.aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem);

    const demand = plan(cache ?? empty, {
      eye: camera.position,
      camera: frustum,
      near: null,
      sun,
      focal: 0,
      full,
      most,
      cap: Infinity,
      compare: false,
      inspect: !cache,
    });

    // Borrowed until the next projection.
    return demand.camera;
  };
}
