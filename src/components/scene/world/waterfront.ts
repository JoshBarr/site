import {
  WebGPURenderer,
  Box3,
  type Camera,
  type Scene,
  Vector3,
} from "three/webgpu";
import { type BuildingTile } from "../buildings/manifest";
import { tileBounds } from "../buildings/tiles";
import {
  lightsFor,
  REFLECTION_LAYER,
  NEAR_SHADOW_LAYER,
  seaLevel,
} from "../environment";
import { pixelAngle } from "../landmarks/common";
import { precompiling } from "../pipelines";
import { nztmToWorld, type TileIndex } from "../terrain/manifest";
import { STREET_RANGE } from "../traffic/streets";
import { bandEnd, TREE_BYTES } from "../trees/manifest";
import { treePages } from "../trees/pages";
import { wetlandGrass } from "../vegetation/wetlandGrass";
import type { VegetationLayer } from "../vegetation/layer";
import { type Contribution, queryCell } from "./query";
import type { Sources } from "./sources";

type Pass = "camera" | "shadow" | "mirror";

const layers = {
  camera: 0,
  shadow: NEAR_SHADOW_LAYER,
  mirror: REFLECTION_LAYER,
};

const atlas = wetlandGrass.name + "/atlas";

/** Waitangi Park, Te Papa's eastern edge and the water to the north. */
function waterfront(index: TileIndex) {
  const [x, z] = nztmToWorld(index.manifest, 1749280, 5427744);
  const size = index.tileSize(7);

  return new Box3(
    new Vector3(x, -100, z),
    new Vector3(x + size, 300, z + size)
  );
}

function sample(
  pass: Pass,
  camera: Camera,
  eye: Camera,
  cell: Box3,
  sources: Sources,
  plants: VegetationLayer
) {
  const query = queryCell(cell, camera);
  const existing = new Map<string, string>();
  const resident = new Set<string>();
  const pending = new Set<string>();
  const failed = new Set<string>();
  const unavailable: string[] = [];
  const reasons = new Map<string, string>();
  const { buildings, traffic, sea } = sources;

  // Inspect every level, even those the eye rejected. The near map can
  // need an offscreen caster and the mirror has its own oblique clipping.
  if (buildings) {
    const { index, options, cache, mirrored, beside, pool, selected } =
      buildings;

    function branch(tile: BuildingTile): Contribution[] {
      const bounds = tileBounds(tile, new Box3());

      if (!cell.intersectsBox(bounds)) return [];
      const id = "building/" + tile.key;
      const { objects, pending: loading, failed: error } = cache.inspect(tile);
      const range = objects?.range;
      const batch = range ? "chunk/" + range.chunk : id;
      const layer = layers[pass];

      const drawn = range
        ? pool?.selected(range, layer)
        : objects?.object?.parent &&
          objects.object.visible &&
          objects.mesh?.layers.isEnabled(layer);

      if (drawn) existing.set(id, batch);

      if (objects) resident.add(id);

      if (loading) pending.add(id);

      if (error) failed.add(id);

      if (beside.has(tile)) reasons.set(id, "mirror selection only");
      else if (!selected.includes(tile))
        reasons.set(id, "outside production camera selection");
      else if (pass === "camera" && !drawn)
        reasons.set(id, "selected tile omitted by horizon or batch");

      const refine =
        tile.level < (options.maxLevel ?? Infinity) &&
        bounds.distanceToPoint(eye.position) <
          index.tileSize(tile.level) * options.lodFactor;

      const children = tile.children.flatMap(branch);

      // Placeholders and light-only pages have no daytime mesh to compare.
      if (!tile.triangles) return children;

      return [
        {
          id,
          bounds,
          page: id,
          batch,
          resident: !!objects,
          children: refine ? children : undefined,
        },
      ];
    }

    for (const root of index.roots) {
      for (const part of branch(root)) {
        if (pass !== "mirror" || mirrored) query.visit(part);
      }
    }
  } else unavailable.push("buildings");

  if (traffic?.streets) {
    for (const tile of traffic.streets.inspect(cell)) {
      const id = "street/" + tile.key;

      if (tile.mesh) resident.add(id);

      if (tile.pending) pending.add(id);

      if (tile.retry && !tile.mesh && !tile.pending) failed.add(id);

      // Only elevated deck geometry participates in the near map.
      if (pass === "mirror" || (pass === "shadow" && !tile.shadow)) continue;
      const mesh = pass === "shadow" ? tile.shadow : tile.mesh;

      if (mesh?.visible) existing.set(id, id);

      if (
        pass === "shadow" ||
        tile.box.distanceToPoint(eye.position) < STREET_RANGE
      )
        query.visit({
          id,
          batch: id,
          page: id,
          resident: !!mesh,
          bounds: tile.box,
        });
    }
  } else unavailable.push("streets");

  let cars: number | null = null;

  if (pass === "camera" && traffic) {
    const { places, first, end } = traffic;
    cars = 0;
    const point = new Vector3();

    for (let i = first; i < end; i++) {
      if (cell.containsPoint(point.fromArray(places, i * 4))) cars++;
    }
  }

  if (pass === "camera") {
    let bed = false;

    if (sources.wetland === "pending") pending.add(atlas);

    if (sources.wetland === "failed") failed.add(atlas);

    for (const area of plants.inspect()) {
      const meshes = new Set(area.meshes);
      const cards = new Set(area.cards);

      area.cells.forEach((patch, i) => {
        if (!cell.intersectsSphere(patch.bounds)) return;
        bed = true;
        const id = area.species.name + "/" + i;
        const batch = (kind: string) => area.species.name + "/" + kind;
        const page = area.species.name + "/atlas";
        resident.add(page);

        if (area.group.visible) {
          if (meshes.has(patch)) existing.set(id, batch("mesh"));

          if (cards.has(patch)) existing.set(id, batch("card"));
        }

        const level = area.species.lod.select(
          eye.position.distanceTo(patch.bounds.center),
          pixelAngle.value
        );

        if (level !== "hidden") {
          query.visit({
            id,
            batch: batch(level),
            page,
            resident: true,
            bounds: patch.bounds,
          });
        }
      });
    }

    if (!bed) unavailable.push("planting");

    if (sea === undefined) unavailable.push("sea");
    else {
      const bounds = cell.clone();
      bounds.min.y = bounds.max.y = seaLevel.value;

      if (sea) existing.set("sea", "sea");
      query.visit({ id: "sea", batch: "sea", resident: true, bounds });
    }
  }

  const candidate = new Map<string, string>();

  for (const [id, part] of query.selected) candidate.set(id, part.batch);

  const differences: { id: string; reason: string; side: string }[] = [];

  function skipped(id: string) {
    if (id === "sea") return "global ocean mesh";

    if (query.replaced.has(id)) return "replaced by resident children";

    if (query.held.has(id)) return "covered by fallback " + query.held.get(id);

    return "outside clipped bounds or distance cutoff";
  }

  for (const [id, batch] of existing) {
    if (!candidate.has(id))
      differences.push({ id, side: "existing", reason: skipped(id) });
    else if (candidate.get(id) !== batch)
      differences.push({ id, side: "both", reason: "detail changed" });
  }

  for (const id of candidate.keys()) {
    if (!existing.has(id))
      differences.push({
        id,
        side: "candidate",
        reason: query.fallback.has(id)
          ? "waiting for " + query.fallback.get(id)!.join(", ")
          : (reasons.get(id) ?? "inside final view, absent from family list"),
      });
  }

  // Keep individual tile keys and collapse the many patches into two draws.
  function summary(list: Map<string, string>) {
    const batches = new Map<string, number>();
    const tiles: string[] = [];

    for (const [id, batch] of list) {
      if (id.startsWith("building/") || id.startsWith("street/"))
        tiles.push(id);
      batches.set(batch, (batches.get(batch) ?? 0) + 1);
    }

    return { tiles, batches: Object.fromEntries(batches) };
  }

  return {
    resident,
    pending,
    failed,
    report: {
      existing: summary(existing),
      candidate: summary(candidate),
      differences,
      fallback: Object.fromEntries(query.fallback),
      uncovered: [...query.uncovered],
      boxOnly: [...query.loose],
      needed: [...query.needed],
      unavailable,
      cars,
    },
  };
}

type View = ReturnType<typeof sample>["report"] & {
  treeCasters?: Record<string, number>;
  frame: number;
  viewport: number[] | null;
};

interface Pages {
  requested: string[];
  pending: string[];
  failed: string[];
  resident: string[];
  needed: string[];
  spare: string[];
  missing: string[];
}

/** Whole-city plan, converted to keys only when the inspector asks for it. */
function buildingReport(source: Sources["buildings"]) {
  const plan = source?.plan;

  if (!plan) return null;

  const keys = (tiles: Iterable<BuildingTile>) =>
    Array.from(tiles, (tile) => tile.key);

  return {
    camera: keys(plan.main),
    near: keys(plan.near),
    mid: keys(plan.mid),
    mirror: keys(plan.mirror),
    wanted: keys(plan.demand.keys()),
    triangles: plan.triangles,
    limited: plan.limited,
    fallback: plan.fallback,
    missing: plan.missing,
  };
}

// Estimate the extra transfer from cold, once per shared page. Installed
// records below count individual tile prefixes after road exclusions.
function treeReport(source: Sources["trees"]) {
  if (!source) return null;
  const { index, plan, state, independent, count } = source;
  const { ranges, bands } = treePages(index);
  const pages = new Set<string>();
  const camera: string[] = [];
  const near: string[] = [];
  let cameraTrees = 0;
  let nearTrees = 0;
  let extraBytes = 0;

  function inspect(key: string) {
    const drawn = count(key, false);
    const cast = count(key, true);

    if (drawn) camera.push(key);

    if (cast) near.push(key);
    cameraTrees += drawn;
    nearTrees += cast;

    return cast;
  }

  for (const p of plan.camera) {
    const page = ranges.get(p.tile)?.page;

    if (page) pages.add(page.path);

    inspect(p.tile.key);
  }

  const offscreen = plan.offscreen.map((p) => {
    const { tile, target } = p;
    const page = ranges.get(tile)?.page;

    if (target) {
      const end = bandEnd(tile.count, index.manifest.bands[target - 1]);
      extraBytes += end * TREE_BYTES;

      if (page && target >= bands) {
        extraBytes -=
          bandEnd(tile.count, index.manifest.bands[bands - 1]) * TREE_BYTES;

        if (!pages.has(page.path)) extraBytes += page.bytes;
        pages.add(page.path);
      }
    }

    return {
      key: tile.key,
      requested: p.near,
      targetBands: target,
      residentBands: p.bands,
      loaded: p.loaded,
      cast: inspect(tile.key),
    };
  });

  return {
    independent,
    patchSize:
      index.manifest.rootSize / 2 ** index.manifest.level / source.patchSide,
    cameraDraws: source.draws.cameraDraws,
    shadowDraws: source.draws.shadowDraws,
    camera,
    near,
    cameraTrees,
    nearTrees,
    offscreen,
    extraBytes,
    cameraRecords: plan.cameraRecords,
    reserved: plan.reserved,
    limited: plan.limited,
    rejected: plan.rejected,
    resident: state.loadedTrees,
    pending: [...state.inFlight],
    failed: [...state.failed, ...state.failedBackground],
  };
}

declare global {
  var __worldQuery:
    | (() => {
        cell: number[];
        camera: View | null;
        shadow: View | null;
        mirror: View | null;
        pages: Pages | null;
        buildings: ReturnType<typeof buildingReport>;
        trees: ReturnType<typeof treeReport>;
      })
    | undefined;
}

/** Observe the camera actually passed to Three, including the widened
 * mirror on a cache refresh. The sky-only reprojection is a different layer.
 * Each nested pass completes before the main scene's onAfterRender. */
export function observeWaterfront(
  scene: Scene,
  eye: Camera,
  index: TileIndex,
  plants: VegetationLayer,
  sources: Sources
) {
  const cell = waterfront(index);

  const views: Record<Pass, View | null> = {
    camera: null,
    shadow: null,
    mirror: null,
  };

  const requested = new Set<string>();
  let pages: Pages | null = null;
  let buildings: Sources["buildings"];
  let trees: Sources["trees"];
  let frame = 1;
  const previous = scene.onAfterRender;

  const after: Scene["onAfterRender"] = function (...args) {
    previous.call(scene, ...args);

    const [renderer, , camera] = args;

    if (!(renderer instanceof WebGPURenderer) || precompiling(renderer)) return;

    const pass =
      camera === eye
        ? "camera"
        : camera === lightsFor(renderer).nearShadowLight.shadow.camera
          ? "shadow"
          : camera.layers.mask === 1 << REFLECTION_LAYER
            ? "mirror"
            : null;

    if (!pass) return;
    const target = renderer.getRenderTarget();

    const { report, resident, pending, failed } = sample(
      pass,
      camera,
      eye,
      cell,
      sources,
      plants
    );

    views[pass] = {
      frame,
      viewport: target ? [target.width, target.height] : null,
      ...report,
    };

    if (pass === "shadow" && sources.trees) {
      const { plan, count } = sources.trees;
      const casters: Record<string, number> = {};

      for (const part of [...plan.camera, ...plan.offscreen]) {
        const n = count(part.tile.key, true);

        if (n) casters[part.tile.key] = n;
      }

      views[pass].treeCasters = casters;
    }

    if (pass !== "camera") return;

    for (const id of pending) requested.add(id);

    if (sources.wetland) requested.add(atlas);

    const needed = new Set(
      Object.values(views).flatMap((view) => view?.needed ?? [])
    );

    pages = {
      requested: [...requested],
      pending: [...pending],
      failed: [...failed],
      resident: [...resident],
      needed: [...needed],
      spare: [...resident].filter((id) => !needed.has(id)),
      missing: [...needed].filter((id) => !resident.has(id)),
    };
    frame++;
    trees = sources.trees;
    sources.trees = undefined;
    buildings = sources.buildings;
    sources.buildings = sources.traffic = sources.sea = undefined;
  };

  const read = () => ({
    cell: [cell.min.x, cell.min.z, cell.max.x, cell.max.z],
    ...views,
    pages,
    buildings: buildingReport(buildings),
    trees: treeReport(trees),
  });

  scene.onAfterRender = after;
  globalThis.__worldQuery = read;

  return () => {
    if (scene.onAfterRender === after) scene.onAfterRender = previous;

    if (globalThis.__worldQuery === read) delete globalThis.__worldQuery;
  };
}
