import { VISIBILITY_PRIORITY } from "../frameOrder";
import { castersFor } from "../landmarks/liveShadow";
import { useTerrainHorizon } from "../terrain/horizon";
import {
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Box3,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Material,
  Matrix4,
  Mesh,
  Object3D,
  StorageBufferAttribute,
  StorageInstancedBufferAttribute,
  Vector3,
  Vector4,
} from "three/webgpu";
import { WorldCards } from "../vsm/worldCards";
import { SPLIT, WORLD } from "../vsm/pages";
import { VIRTUAL } from "../vsm/receiver";
import { CardTiles } from "../vsm/trees";
import { storage } from "three/tsl";
import { arrivals } from "../arrivals";
import { Layer } from "../world/residency";
import { admissionFor, STREAM_SLOTS } from "../world/admission";
import type { TileStorage } from "../world/memory";
import { focalPixels } from "../landmarks/common";
import { NEAR_SHADOW_LAYER } from "../environment";
import { castsNearShadow, casterFrustum } from "../landmarks/nearShadow";
import { canMultiDraw, InstanceRuns, RangePool } from "../multiDraw";
import { useRenderer } from "../renderer";
import { exposeForCost } from "../cost";
import { switchedOff } from "../stats";
import { drawnAssets } from "../sceneInfo";
import {
  addLoadingSource,
  countLoaded,
  hasFirstViewLoaded,
  track,
} from "../loading";
import { cardGeometry, cardRange, QUAD } from "./cards";
import { sendRange } from "../upload";
import { treeReader } from "./pages";
import {
  drawPatches,
  patchCapacity,
  patchTrees,
  type TreePatches,
} from "./patches";
import {
  createTreeViews,
  treeBounds,
  treeCasters,
  type TreePlan,
  type TreeSelection,
} from "./views";
import { WorldQuery } from "../world/sources";
import { ForecastConsumers, type PrepareView } from "../world/forecast";
import { watchView } from "../frame/viewHistory";
import { getMapView } from "../mapView";
import { createTreeAhead, type TreeRead } from "./ahead";
import { scheduleFor } from "../stagger";
import { joinBands, TreeRecords } from "./treeRecords";
import { treeDistances } from "./lod";
import { NearSpecies } from "./nearSpecies";
import { loadBakedAtlas } from "./bakedAtlas";
import {
  createAtlas,
  createLeafyMaterial,
  createOctMaterial,
  octOption,
  setAtlas,
  type TreePool,
} from "./octMaterial";
import { TileIndex } from "../terrain/manifest";
import { surroundings } from "../traffic/skyline";
import { VERTICAL_SCALE } from "../terrain/scale";
import {
  groundOf,
  clearRoads,
  TREE_BYTES,
  loadTreeIndex,
  TreeIndex,
  TreeTile,
} from "./manifest";
import {
  DESKTOP_FULL_DISTANCE,
  DESKTOP_NEAR_DISTANCE,
  treeFullDistance,
  treeMaxDistance,
  treeNearDistance,
  treeViewer,
} from "./material";

export interface TreesQuality {
  /** Every tree is drawn this close, m; further out, fewer. */
  fullDistance: number;
  /** None beyond, m. */
  maxDistance: number;
  /** Cast into the near shadow map. */
  shadows: boolean;
  /** Trees kept loaded, drawn or not. */
  maxTrees: number;
  /** Trees closer than this distance in metres use 3D models. */
  nearDistance: number;
}

export const TREES_DESKTOP: TreesQuality = {
  fullDistance: DESKTOP_FULL_DISTANCE,
  maxDistance: 20_000,
  shadows: true,
  maxTrees: 2_500_000,
  nearDistance: DESKTOP_NEAR_DISTANCE,
};

export const TREES_MOBILE: TreesQuality = {
  fullDistance: 2500,
  maxDistance: 12_000,
  shadows: false,
  maxTrees: 1_250_000,
  nearDistance: 100,
};

// The opening view needs hundreds of small bands. Overlap more round
// trips while the camera is still, then keep panning responsive.
const FIRST_VIEW_IN_FLIGHT = 24;
const STREAMING_IN_FLIGHT = STREAM_SLOTS.trees;

const options = octOption();

const spacing = new URLSearchParams(globalThis.location?.search).get(
  "treepatches"
);

const patchSide = spacing === "256" ? 4 : 2;

const patches = options.copies === 1 && !VIRTUAL && !SPLIT && spacing !== null;

const OCT = { ...options, patches };
const testCards = OCT.hex || OCT.triangle;

const nearFirst = !(
  typeof location !== "undefined" && switchedOff("treefront")
);

interface Resident {
  /** The loaded prefix, optionally grouped into spatial ranges. */
  data: Uint16Array;
  patches?: TreePatches;
  /** Bands loaded. */
  bands: number;
  /** One standalone mesh per contiguous range. */
  meshes?: Mesh<InstancedBufferGeometry>[];
  /** Its first slot and slots in the shared buffer, drawn as one. */
  start?: number;
  slots?: number;
  lastUsed: number;
}

/** A pooled entry borrows its record storage. Standalone meshes and
 * filtered WebGL prefixes can retain the entire original buffer. */
function standaloneBytes(entry: Resident) {
  let bytes = entry.start === undefined ? entry.data.buffer.byteLength : 0;

  if (entry.patches) bytes += entry.patches.order.byteLength;

  if (entry.meshes && (OCT.copies > 1 || patches)) {
    for (const { geometry } of entry.meshes) {
      const { tree, treeOrder } = geometry.attributes;

      if (tree.array.buffer !== entry.data.buffer)
        bytes += tree.array.byteLength;

      if (treeOrder && !entry.patches) bytes += treeOrder.array.byteLength;
    }
  }

  return bytes;
}

/**
 * Trees found in the lidar (see scripts/trees/build_trees.py): every
 * street tree, back-yard tree and the town belt's pines, streamed in tiles
 * around the camera. Distant tiles fetch and draw only a share of theirs,
 * the bigger trees first.
 */
export function Trees({
  terrain,
  quality,
}: {
  terrain: TileIndex;
  quality: TreesQuality;
}) {
  const [index, setIndex] = useState<TreeIndex | null>(null);

  useEffect(() => {
    track(loadTreeIndex()).then(
      (index) => {
        const { origin, rootSize } = terrain.manifest;
        const [e, n] = index.manifest.origin;

        if (
          e !== origin[0] ||
          n !== origin[1] ||
          index.manifest.rootSize !== rootSize
        ) {
          throw new Error("trees were built for a different terrain frame");
        }

        setIndex(index);
      },
      (e) => console.error(e)
    );
  }, [terrain]);

  return index && <TreeTiles index={index} quality={quality} />;
}

const box = new Box3();
const frustum = new Frustum();
const shadowFrustum = new Frustum();
const projScreen = new Matrix4();
const cameraPosition = new Vector3();

function TreeTiles({
  index,
  quality,
}: {
  index: TreeIndex;
  quality: TreesQuality;
}) {
  const camera = useThree((state) => state.camera);
  const reads = admissionFor(camera);
  const renderer = useRenderer();
  const query = useContext(WorldQuery);
  const schedule = scheduleFor(camera);
  const casters = castersFor(renderer);
  const { sunDirection, nearShadowLight } = casters;

  const { group, material, near, atlas, draws, cards, world } = useMemo(() => {
    const group = new Group();
    // Tiles are placed in the shader; their matrices never change.
    group.matrixAutoUpdate = false;

    const atlas = createAtlas();

    // One draw for all the tiles, unless each tree's drawn more than once
    // (?off=treepool, a mesh a tile).
    const pool =
      OCT.copies === 1 && canMultiDraw(renderer) && !switchedOff("treepool")
        ? createPoolTable(index, quality.maxTrees)
        : null;

    const material = createOctMaterial(index.manifest, atlas, OCT, pool?.node);

    // The benchmark swaps just the pooled camera material on a settled view.
    if (
      pool &&
      new URLSearchParams(location.search).has("cost") &&
      !testCards
    ) {
      exposeForCost({
        fitCard: (fit) =>
          createOctMaterial(index.manifest, atlas, { ...OCT, fit }, pool.node),
      });
    }

    const world =
      WORLD && VIRTUAL && pool && quality.shadows
        ? new WorldCards(index.manifest.encoding, pool.node.size)
        : null;

    const draws: TileDraws = pool
      ? new PooledTiles(
          material,
          pool,
          patches
            ? index.tiles.reduce(
                (n, tile) => n + patchCapacity(tile.count, patchSide),
                0
              )
            : index.tiles.length,
          world,
          (trees, ids) =>
            createOctMaterial(index.manifest, atlas, OCT, pool.node, {
              trees,
              ids,
            })
        )
      : new TileMeshes(material);

    group.add(draws.object);

    const near = new NearSpecies(
      createLeafyMaterial(index.manifest),
      index.manifest,
      casters
    );

    group.add(near.group);

    const cards =
      SPLIT && !WORLD && quality.shadows && canMultiDraw(renderer)
        ? new CardTiles()
        : null;

    if (cards) material.userData.staticTreeShadow = true;

    return { group, material, near, atlas, draws, cards, world };
  }, [index, renderer, quality, casters]);

  useEffect(() => world?.mount(), [world]);

  useEffect(() => {
    let live = true;

    track(loadBakedAtlas(renderer)).then(
      (map) => {
        if (live) {
          setAtlas(atlas, map);
          cards?.invalidate();
          world?.invalidate();
        } else map.dispose();
      },
      (error) => {
        if (live)
          console.error("[trees] Could not load the baked atlas", error);
      }
    );

    return () => {
      live = false;
      atlas.value.dispose();
    };
  }, [atlas, renderer, cards, world]);

  // ?treefull=, ?treemax=, ?treenear= try other distances, m,
  // and ?treecap= another count kept loaded.
  const limits = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const given = (name: string) => Number(params.get(name)) || undefined;

    return {
      ...treeDistances(params, quality),
      independent: params.has("treeviews"),
      most: given("treemax") ?? quality.maxDistance,
      cap: given("treecap") ?? quality.maxTrees,
    };
  }, [quality]);

  useEffect(() => {
    treeFullDistance.value = limits.full;
    exposeForCost({ trees: { full: treeFullDistance } });
    treeMaxDistance.value = limits.most;
    treeNearDistance.value = limits.near;
    near.shadows(quality.shadows && !world);
  }, [quality, limits, near, world]);

  const state = useMemo(
    () => ({
      read: treeReader(index),
      plan: createTreeViews(index),
      background: new Set<string>(),
      failedBackground: new Set<string>(),
      resident: new Map<string, Resident>(),
      loadedTrees: 0,
      standalone: 0,
      inFlight: new Set<string>(),
      failed: new Set<string>(),
      /** Bands wanted last frame but not started. */
      queued: 0,
      frame: 0,
      disposed: false,
    }),
    [index]
  );

  const store = useMemo(() => {
    const { resident, inFlight } = state;

    function drop(key: string, entry: Resident) {
      state.loadedTrees -= entry.data.length / 4;
      state.standalone -= standaloneBytes(entry);
      draws.remove(entry);
      near.invalidate(key);
      resident.delete(key);
    }

    return {
      drop,
      get retainedBytes() {
        return (
          (draws.retainedBytes ?? 0) + state.standalone + state.read.pageBytes()
        );
      },
      trim(bytes: number, count: number) {
        // The normal selector has advanced the frame. A settled view
        // keeps its last selection's stamps, even if it skipped traversal.
        const active = (key: string) =>
          inFlight.has(key) ||
          (resident.get(key)?.lastUsed ?? -Infinity) >= state.frame - 1;

        // A requested prefix waiting for a slot might have no resident
        // records yet. Keep packed pages until the camera catches up.
        let removed = 0;

        if (!state.queued) {
          const before = state.read.pageBytes();
          removed = state.read.trim(bytes, count, (tile) => active(tile.key));
          bytes -= before - state.read.pageBytes();
        }

        if (!state.standalone || removed === count || bytes <= 0)
          return removed;

        const idle = [...resident].filter(
          ([key, entry]) =>
            !active(key) &&
            entry.start === undefined &&
            standaloneBytes(entry) > 0
        );

        idle.sort(([, a], [, b]) => a.lastUsed - b.lastUsed);

        for (const [key, entry] of idle) {
          if (removed === count || bytes <= 0) break;
          bytes -= standaloneBytes(entry);
          drop(key, entry);
          removed++;
        }

        return removed;
      },
    };
  }, [state, draws, near]);

  useEffect(
    () =>
      reads.memory?.watch(
        Layer.Trees,
        (storage) => {
          storage.tiles = state.resident.size;
          storage.pages = state.read.pageBytes();
          let pooled = 0;

          for (const entry of state.resident.values()) {
            // Pooled records are views of the shared instance buffer. An
            // unplaced prefix can still be retained for CPU queries.
            if (entry.start !== undefined) pooled += entry.data.length / 4;
            else storage.retain(entry.data, false);

            if (entry.patches) storage.retain(entry.patches.order, false);

            for (const mesh of entry.meshes ?? []) {
              const { tree, treeOrder } = mesh.geometry.attributes;
              storage.retain(tree.array);

              if (treeOrder) storage.retain(treeOrder.array);
            }
          }

          draws.measureStorage?.(storage, pooled);
        },
        store
      ),
    [reads, state, draws, store]
  );

  useEffect(() => {
    const { encoding } = index.manifest;
    surroundings.trees = (probe) => {
      for (const tile of index.tiles) {
        if (
          tile.minX > probe.x + 140 ||
          tile.minX + tile.size < probe.x - 140 ||
          tile.minZ > probe.z + 140 ||
          tile.minZ + tile.size < probe.z - 140
        )
          continue;
        const data = state.resident.get(tile.key)?.data;

        if (!data) continue;
        const unit = tile.size / 65535;

        for (let i = 0; i < data.length; i += 4) {
          const x = tile.minX + data[i] * unit,
            z = tile.minZ + data[i + 1] * unit;

          if ((x - probe.x) ** 2 + (z - probe.z) ** 2 > 140 ** 2) continue;
          const height = (data[i + 3] >> 8) * encoding.heightStep;
          const radius = (data[i + 3] & 255) * encoding.radiusStep;
          probe.tree(
            x,
            groundOf(data[i + 2], encoding) * VERTICAL_SCALE + height,
            z,
            radius
          );
        }
      }
    };

    return () => {
      delete surroundings.trees;
    };
  }, [state, index]);

  useEffect(
    () =>
      addLoadingSource(
        () => state.inFlight.size - state.background.size,
        () => state.queued,
        "paint"
      ),
    [state]
  );

  useEffect(
    () => () => {
      state.disposed = true;

      cards?.invalidate();
      draws.dispose();

      state.resident.clear();
      state.loadedTrees = 0;
      group.clear();
      material.dispose();
      near.dispose();
    },
    [state, group, material, near, draws, cards]
  );

  // Reuse the draw lists only after all requests and evictions settle.
  // The shadow camera can move independently of the viewer.
  const horizon = useTerrainHorizon();
  const forecasts = useContext(ForecastConsumers);

  const ahead = useMemo(
    () =>
      forecasts && {
        view: watchView(camera),
        stream: createTreeAhead(index, state, limits, STREAMING_IN_FLIGHT),
      },
    [forecasts, camera, index, state, limits]
  );

  const lastPlan = useRef<TreePlan | null>(null);

  useEffect(() => {
    exposeForCost({
      treeStream: {
        state,
        store,
        reads,
        index,
        limits,
        arrivals,
        ahead: ahead?.stream,
        lastPlan,
        slots: STREAMING_IN_FLIGHT,
        rank: Layer.Trees,
      },
    });

    return () => exposeForCost({ treeStream: undefined });
  }, [state, index, limits, ahead, store, reads]);

  const last = useMemo(
    () => ({
      settled: false,
      horizonVersion: -1,
      focal: 0,
      projection: new Matrix4(),
      eye: new Vector3(),
      shadow: new Frustum(),
      sun: new Vector3(),
      independent: false,
      casters: treeCasters(),
      full: 0,
      most: 0,
    }),
    [draws, limits, quality]
  );

  const updateNear = () =>
    near.update(
      index.tiles,
      (tile) => state.resident.get(tile.key)?.data,
      (tile) => treeBounds(tile, box).distanceToPoint(cameraPosition),
      cameraPosition,
      treeNearDistance.value,
      frustum
    );

  // The rig publishes the final pose after this layer has served the
  // current camera and shadows. No speculative work gates first paint.
  const prepare = useEffectEvent<PrepareView>((future, now) => {
    if (!ahead || !hasFirstViewLoaded() || state.disposed) return;

    if (future && (!reads.canPreload || !arrivals.canPreload)) return;
    const read = ahead.stream.prepare(future, now);

    if (!read) return;
    reads.offer({
      layer: Layer.Trees,
      claim: read.claim,
      start: () => {
        ahead.view.accept();
        last.settled = false;
        load(read, true);
      },
      decline: () => ahead.stream.finish(read),
    });
  });

  useEffect(() => {
    if (!forecasts) return;
    const listener: PrepareView = (future, now) => prepare(future, now);
    forecasts.add(listener);

    return () => {
      forecasts.delete(listener);
    };
  }, [forecasts]);

  function publish(plan: TreePlan, independent: boolean) {
    if (query) {
      query.trees = {
        index,
        plan,
        independent,
        patchSide: patches ? patchSide : 1,
        draws,
        state,
        count(key, shadow) {
          const entry = state.resident.get(key);

          return entry ? draws.count(entry, shadow) : 0;
        },
      };
    }
  }

  useFrame((frame) => {
    const { resident, inFlight } = state;
    reads.occupy(Layer.Trees, inFlight.size);
    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    treeViewer.value.copy(cameraPosition);
    projScreen.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    frustum.setFromProjectionMatrix(projScreen, camera.coordinateSystem);

    // Only tiles inside the near shadow map cast into it; the rest would
    // be drawn into it only to be clipped.
    casterFrustum(nearShadowLight, shadowFrustum);

    const focal = focalPixels(frame);
    const ready = hasFirstViewLoaded();

    const compare =
      (!!query || limits.independent) &&
      quality.shadows &&
      !VIRTUAL &&
      !SPLIT &&
      !switchedOff("nearshadow") &&
      !switchedOff("landmarks");

    const independent = compare && limits.independent && ready;
    const trackCasters = independent || (patches && quality.shadows);

    if (
      last.settled &&
      lastPlan.current &&
      last.independent === independent &&
      (!trackCasters || last.sun.equals(sunDirection.value)) &&
      last.horizonVersion === (horizon?.version ?? 0) &&
      last.focal === focal &&
      last.full === treeFullDistance.value &&
      last.most === treeMaxDistance.value &&
      last.eye.equals(cameraPosition) &&
      last.projection.equals(projScreen) &&
      shadowFrustum.planes.every((p, i) => p.equals(last.shadow.planes[i]))
    ) {
      publish(lastPlan.current, independent);
      // Near visibility also depends on the sun direction.
      updateNear();

      return;
    }

    const plan = state.plan(state, {
      eye: cameraPosition,
      camera: frustum,
      near: quality.shadows ? shadowFrustum : null,
      sun: sunDirection.value,
      focal,
      full: treeFullDistance.value,
      most: treeMaxDistance.value,
      cap: limits.cap,
      inspect: !!query,
      compare,
      independent,
    });

    lastPlan.current = plan;
    publish(plan, independent);

    const patchView = {
      eye: cameraPosition,
      camera: frustum,
      near: shadowFrustum,
      sun: sunDirection.value,
      horizon,
    };

    const wanted: TreeSelection[] = [];
    let visibleTrees = 0;
    draws.begin();

    const submit = (part: TreeSelection) => {
      const { tile, distance, loaded } = part;
      const background = !part.camera;

      if (background && !part.target) return;

      if (!background && (!ahead || ahead.stream.foreground(part)))
        state.background.delete(tile.key);

      if (part.request) wanted.push(part);

      const entry = resident.get(tile.key);

      if (!entry) return;
      entry.lastUsed = state.frame;

      if (
        !part.near &&
        horizon?.hidesBox(treeBounds(tile, box), cameraPosition)
      )
        return;

      const count = Math.min(part.camera, loaded);
      const shadow = Math.min(part.near, loaded);

      if (!count && !shadow) return;

      // Use the centre for ordering. The distance to the padded box
      // used for loading and thinning can tie at tile edges.
      const dx = tile.minX + tile.size / 2 - cameraPosition.x;
      const dz = tile.minZ + tile.size / 2 - cameraPosition.z;

      const pixels = testCards
        ? (tile.maxHeight * focal) / Math.max(distance, 1)
        : 0;

      const distanceSquared = dx * dx + dz * dz;
      const drawable = entry.meshes || entry.start !== undefined;

      if (entry.patches && drawable) {
        visibleTrees += drawPatches(
          entry.patches,
          patchView,
          count,
          shadow,
          (index, first, camera, near) =>
            draws.draw(
              entry,
              camera,
              near,
              pixels,
              distanceSquared,
              index,
              first
            )
        );
        const mask = entry.patches.shadowMask;

        if (trackCasters && mask) last.casters.add(tile, entry.bands, mask);

        return;
      }

      if (drawable) {
        visibleTrees += count;

        if (trackCasters && shadow) last.casters.add(tile, entry.bands);
      }

      if (cards && shadow)
        cards.add(tile.key, entry.data, count, treeBounds(tile, box));
      draws.draw(entry, count, shadow, pixels, distanceSquared);
    };

    plan.camera.forEach(submit);

    if (independent) plan.offscreen.forEach(submit);

    if (
      trackCasters &&
      last.casters.changed() &&
      !nearShadowLight.shadow.needsUpdate
    )
      schedule.invalidate("near");

    draws.end();
    drawnAssets.Trees = visibleTrees;
    cards?.end();

    wanted.sort((a, b) => a.priority - b.priority);

    const limit = ready ? STREAMING_IN_FLIGHT : FIRST_VIEW_IN_FLIGHT;

    state.queued = 0;
    let offered = inFlight.size;

    for (const part of wanted) {
      reads.trace?.want(Layer.Trees, part.tile.key, part);
      const background = !part.camera;

      if (!background) state.queued++;

      // No extra network activity. A packed prefix already in memory can
      // use spare capacity even when all six regular reads are busy.
      const cached = offered >= limit;

      if (background && offered >= limit - 1) continue;

      if (
        cached &&
        (!reads.canBorrow(offered) ||
          part.bands ||
          !state.read.cached(part.tile))
      )
        continue;

      offered++;
      reads.offer({
        layer: Layer.Trees,
        claim: part,
        cached,
        start: () => {
          if (!background) state.queued--;
          load({ tile: part.tile, bands: part.bands, claim: part }, background);
        },
      });
    }

    // Over budget: drop the tiles unused longest, whole.
    if (state.loadedTrees > limits.cap) {
      const idle = [...resident].filter(
        ([key, entry]) => entry.lastUsed < state.frame && !inFlight.has(key)
      );

      idle.sort(([, a], [, b]) => a.lastUsed - b.lastUsed);

      for (const [key, entry] of idle) {
        if (state.loadedTrees <= limits.cap) break;
        store.drop(key, entry);
      }
    }

    updateNear();

    state.frame++;
    last.settled =
      !inFlight.size && !wanted.length && state.loadedTrees <= limits.cap;

    if (last.settled) {
      last.horizonVersion = horizon?.version ?? 0;
      last.focal = focal;
      last.independent = independent;
      last.sun.copy(sunDirection.value);
      last.projection.copy(projScreen);
      last.shadow.copy(shadowFrustum);
      last.eye.copy(cameraPosition);
      last.full = treeFullDistance.value;
      last.most = treeMaxDistance.value;
    }
  }, VISIBILITY_PRIORITY);

  async function load(part: TreeRead, background: boolean) {
    const { tile, bands: band } = part;
    const sample = reads.trace?.start(Layer.Trees, tile.key, part.claim);
    const { resident, inFlight, failed } = state;
    inFlight.add(tile.key);

    if (background) state.background.add(tile.key);

    const landed = () => {
      ahead?.stream.finish(part);
      inFlight.delete(tile.key);

      if (!state.background.delete(tile.key)) countLoaded();
    };

    const fail = (why: string) => {
      console.warn(`trees ${tile.key}/${band}: ${why}`);

      if (state.background.has(tile.key)) state.failedBackground.add(tile.key);
      else failed.add(tile.key);
    };

    /** The band into the scene, after the tile's bands so far. */
    const place = (added: Uint16Array, bandsLoaded: number) => {
      if (state.disposed) return;
      state.failedBackground.delete(tile.key);

      const previous = resident.get(tile.key);

      if (previous && !added.length) {
        previous.bands = bandsLoaded;
        previous.lastUsed = state.frame;

        return;
      }

      const grouped =
        patches &&
        bandsLoaded === index.manifest.bands.length &&
        patchTrees(
          tile,
          index.manifest.encoding,
          added,
          patchSide,
          previous?.data
        );

      if (previous) {
        state.standalone -= standaloneBytes(previous);
        draws.remove(previous);
      }

      const entry: Resident = {
        ...(grouped || { data: added }),
        bands: bandsLoaded,
        lastUsed: state.frame,
      };

      if (added.length)
        draws.add(
          tile,
          entry,
          quality.shadows,
          grouped ? undefined : previous?.data
        );
      state.loadedTrees += added.length / 4;
      state.standalone += standaloneBytes(entry);
      near.invalidate(tile.key);
      resident.set(tile.key, entry);
    };

    try {
      const { added, start, bandsLoaded } = await state.read(tile, band);
      sample?.ready();
      const release = reads.memory?.hold(Layer.Trees, added.buffer.byteLength);

      // Fetched, and put in the scene on a frame with room for it: on its
      // way until then (and so not dropped, nor its next band asked for).
      // Budget for a relocation even if the prefix can stay in place.
      arrivals.arrived({
        rank: Layer.Trees,
        // A predicted read can acquire the live tile's claim after decode.
        get claim() {
          return part.claim;
        },
        bytes:
          ((resident.get(tile.key)?.data.byteLength ?? 0) + added.byteLength) *
          (patches ? 1.5 : 1),
        apply: () => {
          release?.();

          try {
            if (
              ahead &&
              !ahead.stream.accept(part, !!ahead.view.change() || getMapView())
            )
              return;
            place(
              clearRoads(
                added,
                start,
                index.manifest.roadExclusions?.[tile.key]
              ),
              bandsLoaded
            );
            sample?.installed();
          } catch (e) {
            fail(String(e));
          } finally {
            landed();
          }
        },
      });
    } catch (e) {
      fail(String(e));
      landed();
    }
  }

  return <primitive object={group} name="trees" />;
}

function createTileMesh(
  tile: TreeTile,
  data: Uint16Array,
  material: Material,
  shadows: boolean,
  order?: Float32Array
) {
  const geometry = cardGeometry();
  // WebGPU advances an instance attribute every instance, even with
  // meshPerAttribute set. Only the ?treeoctx stress test needs copies.
  let records = data;

  if (OCT.copies > 1) {
    records = new Uint16Array(data.length * OCT.copies);

    for (let i = 0; i < data.length; i += 4) {
      const tree = data.subarray(i, i + 4);

      for (let j = 0; j < OCT.copies; j++) {
        records.set(tree, i * OCT.copies + j * 4);
      }
    }
  }

  geometry.setAttribute("tree", new InstancedBufferAttribute(records, 4, true));

  if (patches) {
    const ranks =
      order ?? Float32Array.from({ length: data.length / 4 }, (_, i) => i);

    geometry.setAttribute("treeOrder", new InstancedBufferAttribute(ranks, 1));
  }

  geometry.instanceCount = 0;

  const mesh = new Mesh(geometry, material);
  mesh.matrixAutoUpdate = false;
  mesh.userData.tile = new Vector4(tile.minX, tile.minZ, tile.size, tile.count);
  // Culled per tile above; there's no position attribute to bound.
  mesh.frustumCulled = false;
  mesh.visible = false;

  if (shadows) castsNearShadow(mesh);
  else mesh.receiveShadow = true;

  return mesh;
}

/** How the tiles' trees get to the GPU and are drawn. */
interface TileDraws {
  readonly retainedBytes?: number;
  measureStorage?(storage: TileStorage, records: number): void;
  /** In the scene for the whole time. */
  readonly object: Object3D;
  /** Join the new band in entry.data to the previous, just released prefix. */
  add(
    tile: TreeTile,
    entry: Resident,
    shadows: boolean,
    previous?: Uint16Array
  ): void;
  remove(entry: Resident): void;
  cameraDraws: number;
  shadowDraws: number;
  /** Read actual list membership for ?worldQuery. */
  count(entry: Resident, shadow: boolean): number;
  /** Between `begin` and `end`, a frame's `draw` of each tile in view. */
  begin(): void;
  /** Prefix lengths within the tile or the given spatial range. */
  draw(
    entry: Resident,
    count: number,
    shadowCount: number,
    pixels: number,
    distanceSquared: number,
    patch?: number,
    offset?: number
  ): void;
  end(): void;
  dispose(): void;
}

/**
 * One mesh per range for WebGL and repeated draws (?treeoctx). About 8 µs of the main
 * thread each, on an M1, and a view has 170 or so.
 */
class TileMeshes implements TileDraws {
  readonly object = new Group();
  private material: Material;
  private drawn: Mesh<InstancedBufferGeometry>[] = [];
  cameraDraws = 0;
  shadowDraws = 0;

  constructor(material: Material) {
    this.material = material;
    this.object.matrixAutoUpdate = false;
  }

  add(
    tile: TreeTile,
    entry: Resident,
    shadows: boolean,
    previous?: Uint16Array
  ) {
    entry.data = joinBands(previous, entry.data);
    const parts = entry.patches;

    const meshes = parts
      ? parts.cells.map(({ first, end }) =>
          createTileMesh(
            tile,
            entry.data.subarray(first * 4, end * 4),
            this.material,
            shadows,
            parts.order.subarray(first, end)
          )
        )
      : [createTileMesh(tile, entry.data, this.material, shadows)];

    for (const mesh of meshes) this.object.add(mesh);
    entry.meshes = meshes;
  }

  remove(entry: Resident) {
    if (!entry.meshes) return;

    for (const mesh of entry.meshes) {
      this.object.remove(mesh);
      mesh.geometry.dispose();
    }

    entry.meshes = undefined;
  }

  count({ meshes }: Resident, shadow: boolean) {
    let count = 0;

    for (const mesh of meshes ?? []) {
      if (!mesh.visible || (shadow && !mesh.castShadow)) continue;

      if (mesh.layers.isEnabled(shadow ? NEAR_SHADOW_LAYER : 0))
        count += mesh.geometry.instanceCount / OCT.copies;
    }

    return count;
  }

  begin() {
    for (const mesh of this.drawn) mesh.visible = false;
    this.drawn.length = 0;
    this.cameraDraws = this.shadowDraws = 0;
  }

  draw(
    entry: Resident,
    count: number,
    shadowCount: number,
    _pixels: number,
    _distance: number,
    patch = 0
  ) {
    const mesh = entry.meshes?.[patch];

    if (!mesh) return;
    mesh.visible = true;

    // A shadow-only mesh can become visible after a turn.
    if (count) mesh.layers.enable(0);
    else mesh.layers.disable(0);
    mesh.geometry.instanceCount = Math.max(count, shadowCount) * OCT.copies;

    if (mesh.layers.isEnabled(NEAR_SHADOW_LAYER))
      mesh.castShadow = shadowCount > 0;

    if (count) this.cameraDraws++;

    if (shadowCount) this.shadowDraws++;
    this.drawn.push(mesh);
  }

  end() {}

  dispose() {
    for (const child of this.object.children) {
      if (child instanceof Mesh) child.geometry.dispose();
    }

    this.object.clear();
  }
}

/** Trees a slot of the shared buffer: tiles are given whole slots. */
const SLOT_SHIFT = 8;
const SLOT = 1 << SLOT_SHIFT;

/**
 * The shared buffer starts with room for the trees kept loaded here
 * (`kept`, or ?treecap=) and this much over, for the ends of tiles' last
 * slots and what's mid-load past the cap: 25 MB on a desktop, 12.5 MB on a
 * phone. It was a quarter of the table and doubled as it filled, and each
 * time it grew all of it was sent to the GPU again, in one frame.
 */
const HEADROOM = 1.25;

/**
 * The shared buffer's table of slots, as many as twice the most trees kept
 * loaded fill (?treecap= or the desktop's), for what's mid-load past the cap
 * and the ends of tiles' last slots. Fixed, as the material reads it.
 */
function createPoolTable(index: TreeIndex, kept: number) {
  const cap = Number(new URLSearchParams(location.search).get("treecap"));
  const most = Math.max(cap || 0, TREES_DESKTOP.maxTrees);
  const slots = Math.ceil((most * 2) / SLOT);
  // Keep the initial byte budget including the optional four-byte rank.
  const initial = ((cap || kept) * HEADROOM) / (patches ? 1.5 : 1);
  const first = Math.min(slots, Math.ceil(initial / SLOT));
  const array = new Float32Array(slots * 4);
  const attribute = new StorageBufferAttribute(array, 4);

  const node: TreePool = {
    table: storage(attribute, "vec4", slots).toReadOnly(),
    slotShift: SLOT_SHIFT,
    size: index.tiles[0]?.size ?? 1,
  };

  return { attribute, array, slots, first, node };
}

/**
 * Every tile's trees in one buffer, a tile to a run of slots, drawn as one
 * object. Adjacent patch ranges with the same order share an indirect
 * command. The lists are rebuilt when visibility changes. The material finds each tree's tile from its slot
 * in the table. The near shadow map gets an object of its own on its layer
 * alone, drawing the tiles that cast into it.
 */
class PooledTiles implements TileDraws {
  readonly object = new Group();
  private readonly mesh: Mesh<InstancedBufferGeometry>;
  private readonly shadowMesh: Mesh<InstancedBufferGeometry, Material>;
  private readonly list: InstanceRuns;
  private readonly shadowList: InstanceRuns;
  private readonly pool = new RangePool(0);
  private readonly table: StorageBufferAttribute;
  private readonly tableArray: Float32Array;
  private readonly maxSlots: number;
  private readonly records = new TreeRecords();
  private treeAttribute?: InstancedBufferAttribute;
  private ranks?: InstancedBufferAttribute;
  private full = false;
  cameraDraws = 0;
  shadowDraws = 0;

  constructor(
    material: Material,
    {
      attribute,
      array,
      slots,
      first,
    }: {
      attribute: StorageBufferAttribute;
      array: Float32Array;
      slots: number;
      /** Slots the buffer starts with. */
      first: number;
    },
    tiles: number,
    private world: WorldCards | null,
    private shadowMaterial: (
      trees: StorageInstancedBufferAttribute,
      ids: StorageBufferAttribute
    ) => Material
  ) {
    this.table = attribute;
    this.tableArray = array;
    this.maxSlots = slots;
    this.list = new InstanceRuns(tiles);
    this.shadowList = new InstanceRuns(tiles);
    this.object.matrixAutoUpdate = false;
    this.mesh = this.createMesh(material);
    this.mesh.receiveShadow = true;
    this.shadowMesh = this.createMesh(material);
    this.shadowMesh.layers.set(NEAR_SHADOW_LAYER);
    this.shadowMesh.castShadow = true;
    this.shadowMesh.receiveShadow = true;
    // It doubles if it fills all the same, up to the table's size.
    this.resize(first);
  }

  private createMesh(material: Material) {
    const mesh = new Mesh(new InstancedBufferGeometry(), material);
    mesh.matrixAutoUpdate = false;
    // Culled per tile; there's no position attribute to bound.
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.object.add(mesh);

    return mesh;
  }

  get retainedBytes() {
    return (
      (this.treeAttribute?.array.byteLength ?? 0) +
      (this.ranks?.array.byteLength ?? 0) +
      this.tableArray.byteLength +
      this.list.attribute.array.byteLength +
      this.shadowList.attribute.array.byteLength
    );
  }

  measureStorage(storage: TileStorage, records: number) {
    const stride =
      TREE_BYTES + (this.ranks ? Float32Array.BYTES_PER_ELEMENT : 0);

    storage.pool(
      "records",
      this.pool.capacity * SLOT * stride,
      this.pool.used * SLOT * stride,
      records * stride
    );
    storage.auxiliary +=
      this.tableArray.byteLength +
      this.list.attribute.array.byteLength +
      this.shadowList.attribute.array.byteLength;
  }

  /** A bigger buffer, the trees in it so far kept where they were. */
  private resize(slots: number) {
    const trees = this.records.resize(slots * SLOT);

    if (patches) {
      const order = new Float32Array(slots * SLOT);

      if (this.ranks) order.set(this.ranks.array);
      this.ranks = new InstancedBufferAttribute(order, 1);
    }

    if (this.world) {
      const input = new StorageInstancedBufferAttribute(trees, 4);
      input.normalized = true;
      this.treeAttribute = input;
      this.world.resize(input);

      if (this.shadowMesh.material !== this.mesh.material)
        this.shadowMesh.material.dispose();
      this.shadowMesh.material = this.shadowMaterial(input, this.world.ids);
      this.shadowMesh.userData.worldTree = true;
    } else this.treeAttribute = new InstancedBufferAttribute(trees, 4, true);

    for (const [mesh, list] of [
      [this.mesh, this.list],
      [this.shadowMesh, this.shadowList],
    ] as const) {
      // Disposing a geometry frees its attributes' buffers: the old ones
      // go with the old geometries, and each new one has its own corners.
      const old = mesh.geometry;
      const geometry = cardGeometry(mesh === this.mesh && testCards);

      if (this.world && mesh === this.shadowMesh) {
        geometry.setIndirect(this.world.args);
        geometry.instanceCount = 1;
      } else {
        geometry.setAttribute("tree", this.treeAttribute);

        if (this.ranks) geometry.setAttribute("treeOrder", this.ranks);
        list.attach(geometry);
      }

      mesh.geometry = geometry;
      old.dispose();
    }

    this.pool.grow(slots);
  }

  add(
    tile: TreeTile,
    entry: Resident,
    _shadows: boolean,
    previous?: Uint16Array
  ) {
    const count = (entry.data.length + (previous?.length ?? 0)) / 4;
    const slots = Math.ceil(count / SLOT);
    let start = this.pool.allocate(slots);

    if (start === null) {
      const wanted = Math.max(this.pool.capacity * 2, this.pool.used + slots);
      const size = Math.min(wanted, this.maxSlots);

      if (size > this.pool.capacity) {
        this.resize(size);
        start = this.pool.allocate(slots);
      }
    }

    if (start === null) {
      // Past twice the cap: the tile waits to be loaded again.
      if (!this.full) console.warn("trees: shared buffer full");
      this.full = true;
      entry.data = joinBands(previous, entry.data);

      return;
    }

    const first = start * SLOT;
    const kept = this.records.place(entry, first, previous);
    sendRange(this.treeAttribute!, first * 4 + kept, count * 4 - kept);

    if (this.ranks) {
      if (entry.patches) this.ranks.array.set(entry.patches.order, first);
      else {
        for (let i = 0; i < count; i++) this.ranks.array[first + i] = i;
      }

      sendRange(this.ranks, first, count);
    }

    const table = this.tableArray;

    for (let s = start; s < start + slots; s++) {
      table[s * 4] = tile.minX;
      table[s * 4 + 1] = tile.minZ;
      table[s * 4 + 2] = tile.count;
      table[s * 4 + 3] = first;
    }

    sendRange(this.table, start * 4, slots * 4);
    this.world?.add(
      first,
      count,
      tile.key,
      tile.minX,
      tile.minZ,
      treeBounds(tile, box).clone()
    );
    entry.start = start;
    entry.slots = slots;
  }

  remove(entry: Resident) {
    if (entry.start === undefined) return;
    this.records.remove(entry);
    this.world?.remove(entry.start * SLOT);
    this.pool.release(entry.start, entry.slots!);
    entry.start = undefined;
  }

  count({ start, data }: Resident, shadow: boolean) {
    if (start === undefined) return 0;

    return (shadow ? this.shadowList : this.list).instancesIn(
      start * SLOT,
      data.length / 4
    );
  }

  begin() {
    this.list.begin();
    this.shadowList.begin();
  }

  draw(
    entry: Resident,
    count: number,
    shadowCount: number,
    pixels: number,
    distanceSquared: number,
    _patch = 0,
    offset = 0
  ) {
    if (entry.start === undefined) return;
    const first = entry.start * SLOT + offset;
    const range = testCards ? cardRange(pixels, OCT.hex, OCT.triangle) : QUAD;

    // Let opaque foliage reject pixels behind it. Keep the tree order
    // within each tile for distance thinning, and the shadow list separate.
    const distance = nearFirst ? distanceSquared : undefined;

    if (patches) {
      this.list.append(range.first, range.count, first, count, distance);
      this.shadowList.append(0, QUAD.count, first, shadowCount);
    } else {
      this.list.push(range.first, range.count, first, count, distance);

      if (!this.world && shadowCount)
        this.shadowList.push(0, QUAD.count, first, shadowCount);
    }
  }

  end() {
    this.cameraDraws = this.list.end();
    this.shadowDraws = this.world ? 0 : this.shadowList.end();
    this.mesh.visible = this.cameraDraws > 0;
    this.shadowMesh.visible = !!this.world || this.shadowDraws > 0;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.shadowMesh.geometry.dispose();

    if (this.world) {
      this.shadowMesh.material.dispose();
      this.world.dispose();
    }

    this.object.clear();
  }
}
