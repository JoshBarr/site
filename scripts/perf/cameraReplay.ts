import {
  Frustum,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Vector3,
} from "three/webgpu";
import {
  createPredictor,
  discontinuity,
  HORIZONS,
  type Pose,
  type ViewSample,
} from "../../src/components/scene/world/prediction";
import {
  bandEnd,
  TREE_BYTES,
  type TreeIndex,
} from "../../src/components/scene/trees/manifest";
import { treePages } from "../../src/components/scene/trees/pages";
import { createTreeViews } from "../../src/components/scene/trees/views";

const position = (p: Pose) => new Vector3().fromArray(p.eye);
const rotation = (p: Pose) => new Quaternion().fromArray(p.rotation);

/** Match by elapsed time, even at variable frame rates. Never interpolate
 * a path across a cut. End-of-recording forecasts have no ground truth. */
export function* replay(samples: ViewSample[]) {
  const linear = createPredictor("linear");
  const motion = createPredictor("motion");
  const predicted = createPredictor();
  const segment = new Uint32Array(samples.length);

  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i];

    if (!(b.time > a.time)) throw Error("Expected increasing sample times");
    segment[i] = segment[i - 1] + Number(discontinuity(a, b));
  }

  const cursor = HORIZONS.map(() => 1);

  for (const [i, now] of samples.entries()) {
    // All strategies see the same prefix. Only the scorer can look ahead.
    const raw = linear(now),
      smoothed = motion(now),
      future = predicted(now);

    for (const [k, ahead] of HORIZONS.entries()) {
      const time = now.time + ahead;

      while (cursor[k] < samples.length && samples[cursor[k]].time < time)
        cursor[k]++;
      const end = cursor[k];

      if (end === samples.length) continue;

      const a = samples[end - 1],
        b = samples[end];

      const t = (time - a.time) / (b.time - a.time);

      const actual =
        segment[i] === segment[end]
          ? {
              eye: position(a).lerp(position(b), t).toArray(),
              rotation: rotation(a).slerp(rotation(b), t).toArray(),
              fov: a.fov + (b.fov - a.fov) * t,
              near: a.near + (b.near - a.near) * t,
              far: a.far + (b.far - a.far) * t,
              aspect: b.aspect,
            }
          : null;

      yield {
        i,
        now,
        ahead,
        actual,
        forecast: {
          hold: now,
          linear: raw[k],
          motion: smoothed[k],
          planned: future[k],
        },
      };
    }
  }
}

type Projection = Pick<ViewSample, "aspect" | "near" | "far">;

type Pages = Map<string, number>;

/** Counterfactual desktop camera demand from the local survey. Same
 * prefix, road exclusions and packed pages as the live loader. No I/O. */
export function projectedTrees(index: TreeIndex, full = 2500, most = 20000) {
  const plan = createTreeViews(index);
  const camera = new PerspectiveCamera();
  const matrix = new Matrix4();
  const frustum = new Frustum();

  const empty = {
    resident: new Map(),
    failed: new Set<string>(),
    failedBackground: new Set<string>(),
    inFlight: new Set<string>(),
  };

  const sun = new Vector3();

  return (pose: Pose, lens: Projection) => {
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

    const demand = plan(empty, {
      eye: camera.position,
      camera: frustum,
      near: null,
      sun,
      focal: 0,
      full,
      most,
      cap: Infinity,
      compare: false,
      inspect: true,
    });

    // Borrowed until the next projection.
    return demand.camera;
  };
}

export function treeDemand(index: TreeIndex) {
  const project = projectedTrees(index);
  const { ranges, bands } = treePages(index);

  return (pose: Pose, lens: Projection) => {
    const pages: Pages = new Map();

    for (const { tile, target } of project(pose, lens)) {
      const packed = ranges.get(tile)?.page;

      if (packed && target) pages.set(packed.path, packed.bytes);

      for (let b = packed ? bands : 0; b < target; b++) {
        const end = bandEnd(tile.count, index.manifest.bands[b]);
        const start = b ? bandEnd(tile.count, index.manifest.bands[b - 1]) : 0;
        pages.set(index.url(tile, b), (end - start) * TREE_BYTES);
      }
    }

    return pages;
  };
}

// Score only pages that aren't already required in the current view.
// A byte can contribute at several origins, so this is a weighted overlap,
// not a forecast of total network traffic.
export function overlap(now: Pages, actual: Pages, forecast: Pages) {
  let needed = 0,
    proposed = 0,
    useful = 0;

  for (const [key, bytes] of actual) if (!now.has(key)) needed += bytes;

  for (const [key, bytes] of forecast) {
    if (now.has(key)) continue;
    proposed += bytes;

    if (actual.has(key)) useful += bytes;
  }

  return { needed, proposed, useful };
}

export function poseError(actual: Pose, predicted: Pose) {
  return {
    metres: position(actual).distanceTo(position(predicted)),
    degrees: (rotation(actual).angleTo(rotation(predicted)) * 180) / Math.PI,
    fov: Math.abs(actual.fov - predicted.fov),
  };
}
