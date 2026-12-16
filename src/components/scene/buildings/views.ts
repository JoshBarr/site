import { Box3, type Camera, type Frustum, Vector3 } from "three/webgpu";
import { coverageQuery, viewFrustum } from "../world/coverage";
import type { BuildingIndex, BuildingTile } from "./manifest";
import { type BuildingCache, type SelectOptions, tileBounds } from "./tiles";

type Tile = BuildingTile;

type Reader = Pick<BuildingCache, "ready" | "request" | "loadLights">;

type Limits = SelectOptions & { maxTriangles: number; preloadLevel: number };

interface Views {
  camera: Camera;
  mirror: Camera | null;
  near: Frustum | null;
  mid: Frustum | null;
}

// Leave the coarse city and every camera page room first. Secondary views
// can only spend the rest. Within each pass prefer coarse coverage, then
// nearer detail. All are ahead of the cache's general background preload.
const SECONDARY = 1e8;

function changed(before: Set<Tile>, after: Set<Tile>) {
  if (before.size !== after.size) return true;

  for (const tile of before) {
    if (!after.has(tile)) return true;
  }

  return false;
}

/** One plan per mounted city. Only page identities survive between frames. */
export function createBuildingViews(index: BuildingIndex, limits: Limits) {
  const mainView = viewFrustum();
  const reflectedView = viewFrustum();
  const eye = new Vector3();
  const bounds = new Box3();
  const main = new Set<Tile>();
  const mirror = new Set<Tile>();
  let near = new Set<Tile>();
  let mid = new Set<Tile>();
  let oldNear = new Set<Tile>();
  let oldMid = new Set<Tile>();
  const demand = new Map<Tile, number>();
  const reserved = new Set<Tile>();
  const all = new Set<Tile>();

  const coarse = index.manifest.levels.reduce(
    (sum, level) =>
      level.level > limits.preloadLevel
        ? sum
        : sum + level.tiles.reduce((total, tile) => total + tile[9], 0),
    0
  );

  return (cache: Reader, views: Views) => {
    views.camera.getWorldPosition(eye);
    [near, oldNear] = [oldNear, near];
    [mid, oldMid] = [oldMid, mid];
    main.clear();
    mirror.clear();
    near.clear();
    mid.clear();
    demand.clear();
    reserved.clear();
    all.clear();
    let triangles = coarse;
    let limited = 0;
    let fallback = 0;
    let missing = 0;
    let cameraMissing = false;

    const distance = (tile: Tile) =>
      tileBounds(tile, bounds).distanceToPoint(eye);

    function select(frustum: Frustum, draws: Set<Tile>, priority: number) {
      const shadow = draws === near || draws === mid;

      function need(tile: Tile) {
        // A shadow never needs a tile consisting entirely of light sprites.
        if (!tile.triangles && (shadow || !tile.lights)) return;

        if (demand.has(tile)) return;
        demand.set(tile, priority + tile.level * 1e6 + distance(tile));
      }

      function ready(tile: Tile) {
        return (shadow && !tile.triangles) || cache.ready(tile, false);
      }

      const visit = coverageQuery<Tile>({
        visible: (tile) => frustum.intersectsBox(tileBounds(tile, bounds)),
        children(tile) {
          if (tile.level >= (limits.maxLevel ?? Infinity)) return;

          if (distance(tile) < index.tileSize(tile.level) * limits.lodFactor)
            return tile.children;
        },
        refine(children) {
          let extra = 0;

          for (const child of children) {
            if (child.level > limits.preloadLevel && !reserved.has(child)) {
              extra += child.triangles;
            }
          }

          // Never split a group across the budget boundary. Pages shared
          // with an earlier pass cost nothing a second time.
          if (priority && extra && triangles + extra > limits.maxTriangles) {
            limited++;

            return false;
          }

          triangles += extra;

          for (const child of children) {
            reserved.add(child);

            // Keep an intermediate level ready even while drawing finer
            // detail. Otherwise eviction can undo the next frame's cut.
            if (ready(child)) need(child);
          }

          return true;
        },
        ready,
        canHold: (tile) =>
          tile.triangles > 0 ||
          (!shadow && tile.lights > 0 && cache.loadLights),
        need,
        select(tile) {
          if (shadow && !tile.triangles) return;
          draws.add(tile);
          all.add(tile);
        },
        hold() {
          fallback++;
        },
        gap() {
          missing++;

          if (draws === main) cameraMissing = true;
        },
      });

      for (const root of index.roots) visit(root);
    }

    // First claimant owns the priority. Each view has its own sibling test.
    select(mainView(views.camera), main, 0);

    if (views.near) select(views.near, near, SECONDARY);

    if (views.mirror)
      select(reflectedView(views.mirror), mirror, SECONDARY * 2);

    if (views.mid) select(views.mid, mid, SECONDARY * 3);

    for (const [tile, priority] of demand) {
      cache.request(tile, priority, priority >= SECONDARY);
    }

    return {
      all,
      main,
      mirror,
      near,
      mid,
      demand,
      triangles,
      limited,
      fallback,
      missing,
      cameraMissing,
      nearChanged: changed(oldNear, near),
      midChanged: changed(oldMid, mid),
    };
  };
}

export type BuildingPlan = ReturnType<ReturnType<typeof createBuildingViews>>;
