import { Box3, type Frustum, type Vector3 } from "three/webgpu";
import { VERTICAL_SCALE } from "../terrain/scale";
import { type Claim, Demand } from "../world/residency";
import { shadowCards } from "./cards";
import { bandEnd, type TreeIndex, type TreeTile } from "./manifest";
import { PACKED_BANDS } from "./pages";

interface Views {
  eye: Vector3;
  camera: Frustum;
  near: Frustum | null;
  sun: Vector3;
  focal: number;
  full: number;
  most: number;
  cap: number;
  /** Also plan the demand outside the main view, without doing any I/O. */
  compare: boolean;
  /** Only real shadow requests can promote a queued band. */
  independent?: boolean;
  /** Include camera reservations even when this quality has no shadows. */
  inspect?: boolean;
}

export interface TreeViewCache {
  resident: ReadonlyMap<string, { data: Uint16Array; bands: number }>;
  inFlight: ReadonlySet<string>;
  failed: ReadonlySet<string>;
  failedBackground: ReadonlySet<string>;
}

// Bounds include the wind and enlargement of thinned crowns.
export function treeBounds(tile: TreeTile, box: Box3) {
  const margin = 30;
  box.min.set(
    tile.minX - margin,
    tile.minGround * VERTICAL_SCALE - margin,
    tile.minZ - margin
  );
  box.max.set(
    tile.minX + tile.size + margin,
    tile.maxGround * VERTICAL_SCALE + tile.maxHeight * 1.5,
    tile.minZ + tile.size + margin
  );

  return box;
}

// A light-space square can cover whole suburbs behind the camera. Sweep
// each offscreen box down the light to sea level before asking for it.
const swept = new Box3();

export function reachesCamera(
  bounds: Box3,
  { sun, camera }: Pick<Views, "sun" | "camera">
) {
  if (sun.y <= 0) return false;
  const box = swept.copy(bounds);
  const reach = Math.max(0, box.max.y) / sun.y;
  const dx = -reach * sun.x;
  const dz = -reach * sun.z;
  box.min.x += Math.min(dx, 0);
  box.max.x += Math.max(dx, 0);
  box.min.z += Math.min(dz, 0);
  box.max.z += Math.max(dz, 0);
  box.min.y = Math.min(box.min.y, 0);

  return camera.intersectsBox(box);
}

export interface TreeSelection extends Claim {
  tile: TreeTile;
  distance: number;
  camera: number;
  near: number;
  loaded: number;
  bands: number;
  target: number;
  request: boolean;
}

function part(tile: TreeTile): TreeSelection {
  return {
    tile,
    distance: 0,
    camera: 0,
    near: 0,
    loaded: 0,
    bands: 0,
    target: 0,
    demand: Demand.Preload,
    priority: 0,
    request: false,
  };
}

/**
 * One prefix of a tile satisfies both views. Keep the camera's original
 * density and request order. Only whole bands can be reserved, and a
 * larger resident prefix cannot be evicted in pieces. Results are borrowed
 * until the next call. A request always advances just one file at a time.
 */
export function createTreeViews(index: TreeIndex) {
  const { bands, version, roadExclusions } = index.manifest;
  const packed = version && bands.length >= PACKED_BANDS;
  const parts = index.tiles.map(part);
  const bounds = new Box3();
  const camera: TreeSelection[] = [];
  const offscreen: TreeSelection[] = [];

  function reserve(p: TreeSelection, count: number, room: number) {
    const { tile } = p;
    const removed = roadExclusions?.[tile.key];
    let records = p.loaded;
    let target = p.bands;

    while (records < count && target < bands.length) {
      const next = !target && packed ? PACKED_BANDS : target + 1;
      const end = bandEnd(tile.count, bands[next - 1]);

      let kept = end;

      if (removed) {
        for (const i of removed) {
          if (i >= end) break;
          kept--;
        }
      }

      if (kept > room) break;
      records = kept;
      target = next;
    }

    p.target = target;

    return records;
  }

  return (cache: TreeViewCache, view: Views) => {
    camera.length = offscreen.length = 0;
    let reserved = 0;
    let limited = 0;
    let rejected = 0;

    for (const p of parts) {
      // The queue borrows this row until installation. A tile outside
      // the new frustum or already dense enough loses its camera claim.
      p.demand = Demand.Preload;
      const { tile } = p;
      const distance = treeBounds(tile, bounds).distanceToPoint(view.eye);

      if (distance >= view.most) continue;
      const ratio = view.full / Math.max(distance, 1);
      const count = Math.ceil(tile.count * Math.min(1, ratio * ratio));

      if (!count) continue;
      const visible = view.camera.intersectsBox(bounds);

      if (!visible && !view.compare) continue;
      const casts = view.near?.intersectsBox(bounds);

      if (!visible && !casts) continue;

      if (!visible && !reachesCamera(bounds, view)) {
        rejected++;
        continue;
      }

      const entry = cache.resident.get(tile.key);
      p.loaded = entry ? entry.data.length / 4 : 0;
      p.bands = entry?.bands ?? 0;
      p.target = 0;
      p.distance = distance;
      p.camera = visible ? count : 0;
      p.near = casts
        ? shadowCards(tile.count, count, distance, view.focal, view.sun.y)
        : 0;
      p.priority = p.bands * 1e6 + distance + (visible ? 0 : 1e8);

      const failed =
        cache.failed.has(tile.key) ||
        (!visible && cache.failedBackground.has(tile.key));

      p.request =
        p.loaded < Math.max(p.camera, p.near) &&
        p.bands < bands.length &&
        !cache.inFlight.has(tile.key) &&
        !failed;

      if (visible) {
        if (p.loaded < count)
          p.demand = p.loaded ? Demand.Detail : Demand.Coverage;
        camera.push(p);

        if (view.compare || view.inspect)
          reserved += reserve(p, failed ? p.loaded : count, Infinity);
      } else offscreen.push(p);
    }

    const cameraRecords = reserved;
    offscreen.sort((a, b) => a.distance - b.distance);

    for (const p of offscreen) {
      const room = view.cap - reserved;

      const failed =
        cache.failed.has(p.tile.key) || cache.failedBackground.has(p.tile.key);

      const records = reserve(p, failed ? p.loaded : p.near, room);

      if (records > room) p.target = 0;
      else reserved += records;

      if (
        records > room ||
        (!failed && records < p.near && p.target < bands.length)
      )
        limited++;
      p.request &&= p.target > p.bands;

      if (view.independent && p.target > p.bands) p.demand = Demand.Secondary;
    }

    return { camera, offscreen, cameraRecords, reserved, rejected, limited };
  };
}

export type TreePlan = ReturnType<ReturnType<typeof createTreeViews>>;

// Track the identity and installed prefix of actual shadow casters. Tiny
// changes to distance thinning stay on the existing motion timer.
export function treeCasters() {
  let last = new Map<TreeTile, number>();
  let next = new Map<TreeTile, number>();

  return {
    add(tile: TreeTile, bands: number, mask = 1) {
      // Up to sixteen patches per tile. A turn can admit new casters
      // without changing the installed bands or the tile identities.
      next.set(tile, bands * 65536 + mask);
    },
    changed() {
      let dirty = last.size !== next.size;

      if (!dirty) {
        for (const [tile, bands] of next) {
          if (last.get(tile) !== bands) {
            dirty = true;
            break;
          }
        }
      }

      [last, next] = [next, last];
      next.clear();

      return dirty;
    },
  };
}
