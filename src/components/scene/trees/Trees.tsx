import { VISIBILITY_PRIORITY } from "../frameOrder";
import { castersFor } from "../landmarks/liveShadow";
import { useTerrainHorizon } from "../terrain/horizon";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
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
  Vector3,
  Vector4,
} from "three/webgpu";
import { storage } from "three/tsl";
import { arrivals } from "../arrivals";
import { Layer } from "../world/residency";
import { admissionFor, STREAM_SLOTS } from "../world/admission";
import type { TileStorage } from "../world/memory";
import { focalPixels } from "../landmarks/common";
import { NEAR_SHADOW_LAYER } from "../environment";
import { castsNearShadow, casterFrustum } from "../landmarks/nearShadow";
import {
  canMultiDraw,
  InstanceRuns,
  RangePool,
  TREES_ORDER,
} from "../multiDraw";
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
import { cardGeometry, QUAD } from "./cards";
import { sendRange } from "../upload";
import { treeReader } from "./pages";
import {
  createTreeViews,
  treeBounds,
  type TreePlan,
  type TreeSelection,
} from "./views";
import { WorldQuery } from "../world/sources";
import { joinBands, TreeRecords } from "./treeRecords";
import { treeDistances } from "./lod";
import { NearSpecies } from "./nearSpecies";
import { loadTreeAtlas } from "./bakedAtlas";
import { FRAME, SMALL_FRAME, treeAtlas } from "./impostor";
import {
  createAtlas,
  createLeafyMaterial,
  createOctMaterial,
  setAtlas,
  type TreePool,
} from "./octMaterial";
import { TileIndex } from "../terrain/manifest";
import { surroundings } from "../traffic/skyline";
import { VERTICAL_SCALE } from "../terrain/scale";
import {
  groundOf,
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
  /** Past that, pictures at half the size: a third of the download. */
  smallAtlas?: boolean;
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
  smallAtlas: true,
};

// The opening view needs hundreds of small bands. Overlap more round
// trips while the camera is still, then keep panning responsive.
const FIRST_VIEW_IN_FLIGHT = 24;
const STREAMING_IN_FLIGHT = STREAM_SLOTS.trees;

const nearFirst = !(
  typeof location !== "undefined" && switchedOff("treefront")
);

interface Resident {
  /** Records for the loaded bands in rank order. */
  data: Uint16Array;
  /** Bands loaded. */
  bands: number;
  /** Standalone mesh for tiles outside the shared buffer. */
  mesh?: Mesh<InstancedBufferGeometry>;
  /** Its first slot and slots in the shared buffer, drawn as one. */
  start?: number;
  slots?: number;
  lastUsed: number;
}

/** A pooled entry borrows its record storage. Standalone meshes and
 * filtered WebGL prefixes can retain the entire original buffer. */
function standaloneBytes(entry: Resident) {
  return entry.start === undefined ? entry.data.buffer.byteLength : 0;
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
    track(loadTreeIndex(terrain)).then(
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
  const casters = castersFor(renderer);
  const { sunDirection, nearShadowLight } = casters;

  const { group, material, near, atlas, draws } = useMemo(() => {
    const group = new Group();
    // Tiles are placed in the shader; their matrices never change.
    group.matrixAutoUpdate = false;

    const atlas = createAtlas();

    // WebGL uses a mesh per tile. WebGPU can draw all tiles together.
    const pool =
      canMultiDraw(renderer) && !switchedOff("treepool")
        ? createPoolTable(index, quality.maxTrees)
        : null;

    const material = createOctMaterial(
      index.manifest,
      atlas,
      pool?.node,
      undefined,
      treeAtlas(quality.smallAtlas ? SMALL_FRAME : FRAME)
    );

    if (pool && new URLSearchParams(location.search).has("cost")) {
      exposeForCost({
        treeLayout: {
          slots: pool.array,
          shift: pool.node.slotShift,
          size: pool.node.size,
          encoding: index.manifest.encoding,
          vertical: VERTICAL_SCALE,
        },
      });
    }

    const draws: TileDraws = pool
      ? new PooledTiles(material, pool, index.tiles.length)
      : new TileMeshes(material);

    group.add(draws.object);

    const near = new NearSpecies(
      createLeafyMaterial(index.manifest),
      index.manifest,
      casters
    );

    group.add(near.group);

    return { group, material, near, atlas, draws };
  }, [index, renderer, quality, casters]);

  useEffect(() => {
    let live = true;

    track(loadTreeAtlas(renderer, quality.smallAtlas)).then(
      (map) => {
        if (live) {
          setAtlas(atlas, map);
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
  }, [atlas, renderer, quality]);

  // ?treefull=, ?treemax=, ?treenear= try other distances, m,
  // and ?treecap= another count kept loaded.
  const limits = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const given = (name: string) => Number(params.get(name)) || undefined;

    return {
      ...treeDistances(params, quality),
      most: given("treemax") ?? quality.maxDistance,
      cap: given("treecap") ?? quality.maxTrees,
    };
  }, [quality]);

  useEffect(() => {
    treeFullDistance.value = limits.full;
    exposeForCost({ trees: { full: treeFullDistance } });
    treeMaxDistance.value = limits.most;
    treeNearDistance.value = limits.near;
    near.shadows(quality.shadows);
  }, [quality, limits, near]);

  const state = useMemo(
    () => ({
      read: treeReader(index),
      plan: createTreeViews(index),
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

            if (entry.mesh)
              storage.retain(entry.mesh.geometry.attributes.tree.array);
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
        () => state.inFlight.size,
        () => state.queued,
        "paint"
      ),
    [state]
  );

  useEffect(
    () => () => {
      state.disposed = true;

      draws.dispose();

      state.resident.clear();
      state.loadedTrees = 0;
      group.clear();
      material.dispose();
      near.dispose();
    },
    [state, group, material, near, draws]
  );

  // Reuse the draw lists only after all requests and evictions settle.
  // The shadow camera can move independently of the viewer.
  const horizon = useTerrainHorizon();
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
        lastPlan,
        slots: STREAMING_IN_FLIGHT,
        rank: Layer.Trees,
      },
    });

    return () => exposeForCost({ treeStream: undefined });
  }, [state, index, limits, store, reads]);

  const last = useMemo(
    () => ({
      settled: false,
      horizonVersion: -1,
      focal: 0,
      projection: new Matrix4(),
      eye: new Vector3(),
      shadow: new Frustum(),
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
  function publish(plan: TreePlan) {
    if (query) {
      query.trees = {
        index,
        plan,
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
      !!query &&
      quality.shadows &&
      !switchedOff("nearshadow") &&
      !switchedOff("landmarks");

    if (
      last.settled &&
      lastPlan.current &&
      last.horizonVersion === (horizon?.version ?? 0) &&
      last.focal === focal &&
      last.full === treeFullDistance.value &&
      last.most === treeMaxDistance.value &&
      last.eye.equals(cameraPosition) &&
      last.projection.equals(projScreen) &&
      shadowFrustum.planes.every((p, i) => p.equals(last.shadow.planes[i]))
    ) {
      publish(lastPlan.current);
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
    });

    lastPlan.current = plan;
    publish(plan);

    const wanted: TreeSelection[] = [];
    let visibleTrees = 0;
    draws.begin();

    const submit = (part: TreeSelection) => {
      const { tile, loaded } = part;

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

      const distanceSquared = dx * dx + dz * dz;
      const drawable = entry.mesh || entry.start !== undefined;

      if (drawable) visibleTrees += count;
      draws.draw(entry, count, shadow, distanceSquared);
    };

    plan.camera.forEach(submit);

    draws.end();
    drawnAssets.Trees = visibleTrees;

    wanted.sort((a, b) => a.priority - b.priority);

    const limit = ready ? STREAMING_IN_FLIGHT : FIRST_VIEW_IN_FLIGHT;

    state.queued = 0;
    let offered = inFlight.size;

    for (const part of wanted) {
      reads.trace?.want(Layer.Trees, part.tile.key, part);
      state.queued++;

      // No extra network activity. A shared page already in memory can
      // use spare capacity even when all six regular reads are busy.
      const cached = offered >= limit;

      if (
        cached &&
        (!reads.canBorrow(offered) || !state.read.cached(part.tile, part.bands))
      )
        continue;

      offered++;
      reads.offer({
        layer: Layer.Trees,
        claim: part,
        cached,
        start: () => {
          state.queued--;
          load(part);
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
      last.projection.copy(projScreen);
      last.shadow.copy(shadowFrustum);
      last.eye.copy(cameraPosition);
      last.full = treeFullDistance.value;
      last.most = treeMaxDistance.value;
    }
  }, VISIBILITY_PRIORITY);

  async function load(part: TreeSelection) {
    const { tile, bands: band } = part;
    const sample = reads.trace?.start(Layer.Trees, tile.key, part);
    const { resident, inFlight, failed } = state;
    inFlight.add(tile.key);

    const landed = () => {
      inFlight.delete(tile.key);

      countLoaded();
    };

    const fail = (why: string) => {
      console.warn(`trees ${tile.key}/${band}: ${why}`);

      failed.add(tile.key);
    };

    /** The band into the scene, after the tile's bands so far. */
    const place = (added: Uint16Array, bandsLoaded: number) => {
      if (state.disposed) return;

      const previous = resident.get(tile.key);

      if (previous && !added.length) {
        previous.bands = bandsLoaded;
        previous.lastUsed = state.frame;

        return;
      }

      if (previous) {
        state.standalone -= standaloneBytes(previous);
        draws.remove(previous);
      }

      const entry: Resident = {
        data: added,
        bands: bandsLoaded,
        lastUsed: state.frame,
      };

      if (added.length) draws.add(tile, entry, quality.shadows, previous?.data);
      state.loadedTrees += added.length / 4;
      state.standalone += standaloneBytes(entry);
      near.invalidate(tile.key);
      resident.set(tile.key, entry);
    };

    try {
      const { added, bandsLoaded } = await state.read(tile, band);
      sample?.ready();
      const release = reads.memory?.hold(Layer.Trees, added.buffer.byteLength);

      // Fetched, and put in the scene on a frame with room for it: on its
      // way until then (and so not dropped, nor its next band asked for).
      // Budget for a relocation even if the prefix can stay in place.
      arrivals.arrived({
        rank: Layer.Trees,
        claim: part,
        bytes:
          (resident.get(tile.key)?.data.byteLength ?? 0) + added.byteLength,
        apply: () => {
          release?.();

          try {
            place(added, bandsLoaded);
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
  shadows: boolean
) {
  const geometry = cardGeometry();
  geometry.setAttribute("tree", new InstancedBufferAttribute(data, 4, true));
  geometry.instanceCount = 0;

  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = TREES_ORDER;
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
  /** Prefix lengths within the tile. */
  draw(
    entry: Resident,
    count: number,
    shadowCount: number,
    distanceSquared: number
  ): void;
  end(): void;
  dispose(): void;
}

/**
 * One mesh per tile for WebGL. About 8 µs of the main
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
    entry.mesh = createTileMesh(tile, entry.data, this.material, shadows);
    this.object.add(entry.mesh);
  }

  remove(entry: Resident) {
    if (!entry.mesh) return;
    this.object.remove(entry.mesh);
    entry.mesh.geometry.dispose();
    entry.mesh = undefined;
  }

  count({ mesh }: Resident, shadow: boolean) {
    if (!mesh?.visible || (shadow && !mesh.castShadow)) return 0;

    return mesh.layers.isEnabled(shadow ? NEAR_SHADOW_LAYER : 0)
      ? mesh.geometry.instanceCount
      : 0;
  }

  begin() {
    for (const mesh of this.drawn) mesh.visible = false;
    this.drawn.length = 0;
    this.cameraDraws = this.shadowDraws = 0;
  }

  draw(entry: Resident, count: number, shadowCount: number) {
    const mesh = entry.mesh;

    if (!mesh) return;
    mesh.visible = true;

    // A shadow-only mesh can become visible after a turn.
    if (count) mesh.layers.enable(0);
    else mesh.layers.disable(0);
    mesh.geometry.instanceCount = Math.max(count, shadowCount);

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
  const initial = (cap || kept) * HEADROOM;
  const first = Math.min(slots, Math.ceil(initial / SLOT));
  const array = new Float32Array(slots * 4);
  const attribute = new StorageBufferAttribute(array, 4);

  const node: TreePool = {
    table: storage(attribute, "vec4").toReadOnly(),
    slotShift: SLOT_SHIFT,
    size: index.tiles[0]?.size ?? 1,
  };

  return { attribute, array, slots, first, node };
}

/**
 * Every tile's trees in one buffer, a tile to a run of slots, drawn as one
 * object. The lists are rebuilt when visibility changes. The material finds each tree's tile from its slot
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
    tiles: number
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
    mesh.renderOrder = TREES_ORDER;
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
      this.tableArray.byteLength +
      this.list.attribute.array.byteLength +
      this.shadowList.attribute.array.byteLength
    );
  }

  measureStorage(storage: TileStorage, records: number) {
    const stride = TREE_BYTES;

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

    this.treeAttribute = new InstancedBufferAttribute(trees, 4, true);

    for (const [mesh, list] of [
      [this.mesh, this.list],
      [this.shadowMesh, this.shadowList],
    ] as const) {
      // Disposing a geometry frees its attributes' buffers: the old ones
      // go with the old geometries, and each new one has its own corners.
      const old = mesh.geometry;
      const geometry = cardGeometry();

      geometry.setAttribute("tree", this.treeAttribute);

      list.attach(geometry);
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

    const table = this.tableArray;

    for (let s = start; s < start + slots; s++) {
      table[s * 4] = tile.minX;
      table[s * 4 + 1] = tile.minZ;
      table[s * 4 + 2] = tile.count;
      table[s * 4 + 3] = first;
    }

    sendRange(this.table, start * 4, slots * 4);
    entry.start = start;
    entry.slots = slots;
  }

  remove(entry: Resident) {
    if (entry.start === undefined) return;
    this.records.remove(entry);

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
    distanceSquared: number
  ) {
    if (entry.start === undefined) return;
    const first = entry.start * SLOT;

    // Let opaque foliage reject pixels behind it. Keep the tree order
    // within each tile for distance thinning, and the shadow list separate.
    const distance = nearFirst ? distanceSquared : undefined;

    this.list.push(QUAD.first, QUAD.count, first, count, distance);

    if (shadowCount) this.shadowList.push(0, QUAD.count, first, shadowCount);
  }

  end() {
    this.cameraDraws = this.list.end();
    this.shadowDraws = this.shadowList.end();
    this.mesh.visible = this.cameraDraws > 0;
    this.shadowMesh.visible = this.shadowDraws > 0;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.shadowMesh.geometry.dispose();

    this.object.clear();
  }
}
