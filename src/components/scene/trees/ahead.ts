import { Frustum, Matrix4, PerspectiveCamera, Vector3 } from "three/webgpu";
import type { Pose, ViewSample } from "../world/prediction";
import { type Claim, Demand } from "../world/residency";
import { bandEnd, type TreeIndex, type TreeTile } from "./manifest";
import { PACKED_BANDS } from "./pages";
import {
  createTreeViews,
  type TreeSelection,
  type TreeViewCache,
} from "./views";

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
    failedBackground: new Set<string>(),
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

interface Stream extends TreeViewCache {
  loadedTrees: number;
  queued: number;
  background: ReadonlySet<string>;
}

interface Limits {
  full: number;
  most: number;
  cap: number;
}

export interface TreeRead {
  tile: TreeTile;
  bands: number;
  claim: Claim;
}

/** One speculative band through the ordinary reader and arrival queue.
 * Account for the whole packed first page range for this tile, even if
 * some of its records will be excluded where roads have been cut. */
export function createTreeAhead(
  index: TreeIndex,
  state: Stream,
  limits: Limits,
  slots: number
) {
  const { bands, version } = index.manifest;
  const packed = version && bands.length >= PACKED_BANDS;
  const tiles = new Map(index.tiles.map((tile) => [tile.key, tile]));
  const project = projectedTrees(index, limits.full, limits.most);
  let pending: TreeRead | null = null;
  let withdrawn = false;

  function additional(tile: TreeTile) {
    const band = state.resident.get(tile.key)?.bands ?? 0;
    const next = !band && packed ? PACKED_BANDS : band + 1;
    const start = band ? bandEnd(tile.count, bands[band - 1]) : 0;

    return bandEnd(tile.count, bands[next - 1]) - start;
  }

  // Keep the last fifth of the cache for the current view. Recheck on
  // arrival as foreground demand can grow while the file is in flight.
  function room() {
    let left = limits.cap * 0.8 - state.loadedTrees;

    for (const key of state.inFlight) left -= additional(tiles.get(key)!);

    return left;
  }

  return {
    prepare(future: Pose | null, lens: Projection) {
      if (!future) {
        withdrawn = true;

        return null;
      }

      if (
        pending ||
        state.queued ||
        state.background.size ||
        state.inFlight.size >= slots - 1
      )
        return null;
      const available = room();

      if (available <= 0) return null;

      let best: TreeSelection | undefined;

      for (const part of project(future, lens, state)) {
        if (!part.request || state.failedBackground.has(part.tile.key))
          continue;

        if (best && best.priority <= part.priority) continue;

        if (additional(part.tile) <= available) best = part;
      }

      if (!best) return null;
      withdrawn = false;
      pending = {
        tile: best.tile,
        bands: best.bands,
        claim: { demand: Demand.Preload, priority: 1e9 + best.priority },
      };

      return pending;
    },

    // A tile can already be visible at a lower density. Promote only
    // when the camera actually needs the next band. The arrival reads
    // this priority again when sorting, even after the fetch resolves.
    foreground(part: TreeSelection) {
      if (pending?.tile !== part.tile) return true;

      if (part.camera <= part.loaded) return false;
      pending.claim = part;
      pending = null;

      return true;
    },

    accept(read: TreeRead, interrupted: boolean) {
      return read !== pending || (!interrupted && !withdrawn && room() >= 0);
    },

    finish(read: TreeRead) {
      if (pending === read) pending = null;
    },
  };
}
