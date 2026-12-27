import { Box3, type Camera, Frustum, Vector3 } from "three/webgpu";
import { coverageQuery, viewFrustum } from "../world/coverage";
import { Demand } from "../world/residency";
import type { BuildingIndex, BuildingTile } from "./manifest";
import { type BuildingCache, type SelectOptions, tileBounds } from "./tiles";

type Tile = BuildingTile;

type Reader = Pick<BuildingCache, "ready" | "request" | "loadLights"> & {
  version?: number;
};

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

function gained(before: Set<Tile>, after: Set<Tile>) {
  for (const tile of after) {
    if (!before.has(tile)) return true;
  }

  return false;
}

function changed(before: Set<Tile>, after: Set<Tile>) {
  return before.size !== after.size || gained(before, after);
}

/**
 * How far out of view a shadow can fall and still be in the near map, m: the
 * map's kept for a tenth of a second or so, and a turn mustn't outrun it.
 */
const TURN_ROOM = 100;

// Shadow and mirror cameras are mutated in place. Compare the actual
// clipping planes, including the transition to or from an inactive view.
function rememberView() {
  const saved = new Frustum();
  let active = false;

  return (view: Frustum | null) => {
    const same =
      active === !!view &&
      (!view || view.planes.every((plane, i) => plane.equals(saved.planes[i])));

    if (!same && view) saved.copy(view);
    active = !!view;

    return same;
  };
}

// A square shadow map extends behind the viewer. For each receiver plane,
// find when the caster box, translated away from the sun, could be inside.
// Disjoint intervals prove that even an infinitely long shadow misses the view.
// Keep a margin for filtering and small offsets in the prepared geometry.
export function reachesView(box: Box3, sun: Vector3, view: Frustum, room = 5) {
  let enter = 0,
    exit = Infinity;

  for (const plane of view.planes) {
    const n = plane.normal;

    const distance =
      plane.constant +
      room +
      n.x * (n.x >= 0 ? box.max.x : box.min.x) +
      n.y * (n.y >= 0 ? box.max.y : box.min.y) +
      n.z * (n.z >= 0 ? box.max.z : box.min.z);

    const rate = n.dot(sun);

    if (rate > 0) exit = Math.min(exit, distance / rate);
    else if (rate < 0) enter = Math.max(enter, distance / rate);
    else if (distance < 0) return false;

    if (exit < enter) return false;
  }

  return true;
}

/** One plan per mounted city. Draw sets are borrowed until the next walk. */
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
  const covered = new Set<Tile>();
  const reserved = new Set<Tile>();
  const all = new Set<Tile>();
  const previousEye = new Vector3();
  const sameMain = rememberView();
  const sameMirror = rememberView();
  const sameNear = rememberView();
  const sameMid = rememberView();
  let previousCache: Reader | undefined;
  let version: number | undefined;
  let loadLights = false;
  let previous: ReturnType<typeof walk> | undefined;

  const coarse = index.manifest.levels.reduce(
    (sum, level) =>
      level.level > limits.preloadLevel
        ? sum
        : sum + level.tiles.reduce((total, tile) => total + tile[9], 0),
    0
  );

  function walk(
    cache: Reader,
    views: Views,
    camera: Frustum,
    reflection: Frustum | null
  ) {
    [near, oldNear] = [oldNear, near];
    [mid, oldMid] = [oldMid, mid];
    main.clear();
    mirror.clear();
    near.clear();
    mid.clear();
    demand.clear();
    covered.clear();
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
        visible(tile) {
          if (!frustum.intersectsBox(tileBounds(tile, bounds))) return false;

          if (draws !== mid) return true;
          // The orthographic far plane points back towards the light. Use
          // the actual cached shadow fit, including when sun updates pause.
          const sun = frustum.planes[4].normal;

          return (
            reachesView(bounds, sun, camera) ||
            (!!reflection && reachesView(bounds, sun, reflection))
          );
        },
        children(tile) {
          if (tile.level >= (limits.maxLevel ?? Infinity)) return;

          // Roof detail matters to the eye and near sun. The blurred reflection
          // and mid shadow can cover a much larger area than the visible city.
          // Keep house-sized blocks there and refine only close groups.
          const fine = tile.level === index.maxLevel - 1;

          const factor =
            draws === mid
              ? fine
                ? 0.45
                : 1
              : draws === mirror
                ? fine
                  ? 0.8
                  : 1.4
                : limits.lodFactor;

          const reach =
            index.tileSize(tile.level) * Math.min(limits.lodFactor, factor);

          if (distance(tile) < reach) return tile.children;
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

          // Behind the camera it's kept to hand, but most of what's there
          // casts nothing that's seen: over a city, half of what the map
          // would draw, and that's what costs (an M1's 3 ms at the most).
          if (
            draws === near &&
            !reachesView(
              tileBounds(tile, bounds),
              frustum.planes[4].normal,
              camera,
              TURN_ROOM
            )
          )
            return;

          draws.add(tile);
          all.add(tile);
        },
        hold(_parent, children) {
          fallback++;

          if (draws === main) {
            for (const child of children) covered.add(child);
          }
        },
        gap() {
          missing++;

          if (draws === main) cameraMissing = true;
        },
      });

      for (const root of index.roots) visit(root);
    }

    // First claimant owns the priority. Each view has its own sibling test.
    select(camera, main, 0);

    if (views.near) select(views.near, near, SECONDARY);

    if (reflection) select(reflection, mirror, SECONDARY * 2);

    if (views.mid) select(views.mid, mid, SECONDARY * 3);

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
      nearChanged: gained(oldNear, near),
      midChanged: changed(oldMid, mid),
    };
  }

  return (cache: Reader, views: Views) => {
    views.camera.getWorldPosition(eye);
    const camera = mainView(views.camera);
    const reflection = views.mirror && reflectedView(views.mirror);

    // Take all four snapshots even when the first view moved.
    const mainStable = sameMain(camera);
    const mirrorStable = sameMirror(reflection);
    const nearStable = sameNear(views.near);
    const midStable = sameMid(views.mid);

    const reuse =
      mainStable &&
      mirrorStable &&
      nearStable &&
      midStable &&
      previousEye.equals(eye) &&
      cache === previousCache &&
      version !== undefined &&
      version === cache.version &&
      loadLights === cache.loadLights;

    if (previous && reuse) {
      previous.nearChanged = previous.midChanged = false;
    } else {
      previousEye.copy(eye);
      previousCache = cache;
      version = cache.version;
      loadLights = cache.loadLights;
      previous = walk(cache, views, camera, reflection);
    }

    // Even a reused plan must promote in-flight pages, touch retained
    // parents and requeue any requests that did not get a slot last frame.
    for (const [tile, priority] of demand) {
      const need =
        priority >= SECONDARY
          ? Demand.Secondary
          : covered.has(tile)
            ? Demand.Detail
            : Demand.Coverage;

      cache.request(tile, priority, need);
    }

    return previous;
  };
}

export type BuildingPlan = ReturnType<ReturnType<typeof createBuildingViews>>;
