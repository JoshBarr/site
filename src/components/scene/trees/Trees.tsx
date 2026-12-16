import { useTerrainHorizon } from "../terrain/horizon";
import { useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Box3,
  BufferAttribute,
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
import { focalPixels } from "../landmarks/common";
import { NEAR_SHADOW_LAYER, sunDirection } from "../environment";
import { castsNearShadow, nearShadowFrustum } from "../landmarks/nearShadow";
import { canMultiDraw, DrawList, RangePool } from "../multiDraw";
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
import { cardRange, corners, indices, QUAD, shadowCards } from "./cards";
import { joinBands, TreeRecords } from "./treeRecords";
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
  bandEnd,
  clearRoads,
  loadTreeIndex,
  TREE_BYTES,
  TreeIndex,
  TreeTile,
} from "./manifest";
import {
  DESKTOP_FULL_DISTANCE,
  drawnShare,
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
  nearDistance: 200,
};

export const TREES_MOBILE: TreesQuality = {
  fullDistance: 2500,
  maxDistance: 12_000,
  shadows: false,
  maxTrees: 1_250_000,
  nearDistance: 100,
};

/** Thinned crowns grow up to this much, so tile bounds allow for it, m. */
const BOUNDS_MARGIN = 30;

// The opening view needs hundreds of small bands. Overlap more round
// trips while the camera is still, then keep panning responsive.
const FIRST_VIEW_IN_FLIGHT = 24;
const STREAMING_IN_FLIGHT = 6;

/** Among what's arrived, trees go in last (../arrivals.ts). */
const ARRIVAL_RANK = 2;

const OCT = octOption();
const testCards = OCT.hex || OCT.triangle;

const nearFirst = !(
  typeof location !== "undefined" && switchedOff("treefront")
);

interface Resident {
  /** Trees loaded so far, in the tile's order. */
  data: Uint16Array;
  /** Bands loaded. */
  bands: number;
  /** Its own mesh, drawn tile by tile. */
  mesh?: Mesh<InstancedBufferGeometry>;
  /** Its first slot and slots in the shared buffer, drawn as one. */
  start?: number;
  slots?: number;
  lastUsed: number;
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

function setBox(tile: TreeTile) {
  const scale = VERTICAL_SCALE;
  box.min.set(
    tile.minX - BOUNDS_MARGIN,
    tile.minGround * scale - BOUNDS_MARGIN,
    tile.minZ - BOUNDS_MARGIN
  );
  box.max.set(
    tile.minX + tile.size + BOUNDS_MARGIN,
    tile.maxGround * scale + tile.maxHeight * 1.5,
    tile.minZ + tile.size + BOUNDS_MARGIN
  );

  return box;
}

function TreeTiles({
  index,
  quality,
}: {
  index: TreeIndex;
  quality: TreesQuality;
}) {
  const camera = useThree((state) => state.camera);
  const renderer = useRenderer();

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
          index.tiles.length,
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
      index.manifest
    );

    group.add(near.group);

    const cards =
      SPLIT && !WORLD && quality.shadows && canMultiDraw(renderer)
        ? new CardTiles()
        : null;

    if (cards) material.userData.staticTreeShadow = true;

    return { group, material, near, atlas, draws, cards, world };
  }, [index, renderer, quality]);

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
      full: given("treefull") ?? quality.fullDistance,
      most: given("treemax") ?? quality.maxDistance,
      near: given("treenear") ?? quality.nearDistance,
      cap: given("treecap") ?? quality.maxTrees,
    };
  }, [quality]);

  useEffect(() => {
    treeFullDistance.value = limits.full;
    exposeForCost({ trees: { full: treeFullDistance } });
    treeMaxDistance.value = limits.most;
    treeNearDistance.value = Math.min(limits.near, limits.full);
    near.shadows(quality.shadows && !world);
  }, [quality, limits, near, world]);

  const state = useMemo(
    () => ({
      resident: new Map<string, Resident>(),
      inFlight: new Set<string>(),
      failed: new Set<string>(),
      /** Bands wanted last frame but not started. */
      queued: 0,
      frame: 0,
      disposed: false,
    }),
    [index]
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

      cards?.invalidate();
      draws.dispose();

      state.resident.clear();
      group.clear();
      material.dispose();
      near.dispose();
    },
    [state, group, material, near, draws, cards]
  );

  // Reuse the draw lists only after all requests and evictions settle.
  // The shadow camera can move independently of the viewer.
  const horizon = useTerrainHorizon();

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
      (tile) => setBox(tile).distanceToPoint(cameraPosition),
      cameraPosition,
      treeNearDistance.value,
      frustum
    );

  useFrame((frame) => {
    const { resident, inFlight, failed } = state;
    const { bands } = index.manifest;
    camera.getWorldPosition(cameraPosition);
    treeViewer.value.copy(cameraPosition);
    projScreen.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    frustum.setFromProjectionMatrix(projScreen, camera.coordinateSystem);

    // Only tiles inside the near shadow map cast into it; the rest would
    // be drawn into it only to be clipped.
    nearShadowFrustum(shadowFrustum);

    const focal = focalPixels(frame);

    if (
      last.settled &&
      last.horizonVersion === (horizon?.version ?? 0) &&
      last.focal === focal &&
      last.full === treeFullDistance.value &&
      last.most === treeMaxDistance.value &&
      last.eye.equals(cameraPosition) &&
      last.projection.equals(projScreen) &&
      shadowFrustum.planes.every((p, i) => p.equals(last.shadow.planes[i]))
    ) {
      // Near visibility also depends on the sun direction.
      updateNear();

      return;
    }

    const wanted: { tile: TreeTile; band: number; priority: number }[] = [];
    let loadedTrees = 0;
    let visibleTrees = 0;
    draws.begin();

    for (const tile of index.tiles) {
      const entry = resident.get(tile.key);

      if (entry) loadedTrees += entry.data.length / 4;
      const distance = setBox(tile).distanceToPoint(cameraPosition);
      const share = drawnShare(distance);
      const inView = share > 0 && frustum.intersectsBox(box);
      const count = inView ? Math.ceil(tile.count * share) : 0;

      if (!count) continue;

      const loaded = entry ? entry.data.length / 4 : 0;
      const bandsLoaded = entry?.bands ?? 0;

      if (
        loaded < count &&
        bandsLoaded < bands.length &&
        !inFlight.has(tile.key) &&
        !failed.has(tile.key)
      ) {
        // Coarse bands first, everywhere; then nearest first.
        wanted.push({
          tile,
          band: bandsLoaded,
          priority: bandsLoaded * 1e6 + distance,
        });
      }

      if (entry) {
        entry.lastUsed = state.frame;

        // Use the centre for ordering. The distance to the padded box
        // above is for loading and thinning, and can tie at tile edges.
        const dx = tile.minX + tile.size / 2 - cameraPosition.x;
        const dz = tile.minZ + tile.size / 2 - cameraPosition.z;

        const casts = quality.shadows && shadowFrustum.intersectsBox(box);

        if (!casts && horizon?.hidesBox(box, cameraPosition)) continue;
        const drawn = Math.min(count, loaded);

        if (entry.mesh || entry.start !== undefined) visibleTrees += drawn;

        if (casts && drawn) cards?.add(tile.key, entry.data, drawn, box);
        draws.draw(
          entry,
          drawn,
          casts
            ? shadowCards(
                tile.count,
                drawn,
                distance,
                focal,
                sunDirection.value.y
              )
            : 0,
          testCards ? (tile.maxHeight * focal) / Math.max(distance, 1) : 0,
          dx * dx + dz * dz
        );
      }
    }

    draws.end();
    drawnAssets.Trees = visibleTrees;
    cards?.end();

    wanted.sort((a, b) => a.priority - b.priority);

    const limit = hasFirstViewLoaded()
      ? STREAMING_IN_FLIGHT
      : FIRST_VIEW_IN_FLIGHT;

    let started = 0;

    for (const { tile, band, priority } of wanted) {
      if (inFlight.size >= limit) break;
      load(tile, band, priority);
      started++;
    }

    state.queued = wanted.length - started;

    // Over budget: drop the tiles unused longest, whole.
    if (loadedTrees > limits.cap) {
      const idle = [...resident].filter(
        ([key, entry]) => entry.lastUsed < state.frame && !inFlight.has(key)
      );

      idle.sort(([, a], [, b]) => a.lastUsed - b.lastUsed);

      for (const [key, entry] of idle) {
        if (loadedTrees <= limits.cap) break;
        loadedTrees -= entry.data.length / 4;
        draws.remove(entry);
        near.invalidate();
        resident.delete(key);
      }
    }

    updateNear();

    state.frame++;
    last.settled =
      !inFlight.size && !wanted.length && loadedTrees <= limits.cap;

    if (last.settled) {
      last.horizonVersion = horizon?.version ?? 0;
      last.focal = focal;
      last.projection.copy(projScreen);
      last.shadow.copy(shadowFrustum);
      last.eye.copy(cameraPosition);
      last.full = treeFullDistance.value;
      last.most = treeMaxDistance.value;
    }
  });

  async function load(tile: TreeTile, band: number, priority: number) {
    const { resident, inFlight, failed } = state;
    const { bands } = index.manifest;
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
    const place = (added: Uint16Array) => {
      if (state.disposed) return;

      const previous = resident.get(tile.key);

      if (previous && !added.length) {
        previous.bands = band + 1;
        previous.lastUsed = state.frame;

        return;
      }

      if (previous) draws.remove(previous);

      const entry: Resident = {
        data: added,
        bands: band + 1,
        lastUsed: state.frame,
      };

      if (added.length) draws.add(tile, entry, quality.shadows, previous?.data);
      near.invalidate();
      resident.set(tile.key, entry);
    };

    try {
      const start = band ? bandEnd(tile.count, bands[band - 1]) : 0;
      const end = bandEnd(tile.count, bands[band]);
      let added = new Uint16Array(0);

      // Small tiles can have an empty band, with no file.
      if (end > start) {
        // The manifest's version hashes the band contents. Reuse even a
        // stale response for that exact version without a round trip.
        const response = await fetch(index.url(tile, band), {
          cache: index.manifest.version ? "force-cache" : "default",
        });

        if (!response.ok) throw new Error(`${response.status}`);
        added = new Uint16Array(await response.arrayBuffer());

        if (added.length * 2 !== (end - start) * TREE_BYTES) {
          throw new Error("unexpected size");
        }
      }

      // Fetched, and put in the scene on a frame with room for it: on its
      // way until then (and so not dropped, nor its next band asked for).
      // Budget for a relocation even if the prefix can stay in place.
      arrivals.arrived({
        rank: ARRIVAL_RANK,
        priority,
        bytes:
          (resident.get(tile.key)?.data.byteLength ?? 0) + added.byteLength,
        apply: () => {
          try {
            place(
              clearRoads(
                added,
                start,
                index.manifest.roadExclusions?.[tile.key]
              )
            );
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
  /** Between `begin` and `end`, a frame's `draw` of each tile in view. */
  begin(): void;
  /** The first `count` of a tile's trees. */
  draw(
    entry: Resident,
    count: number,
    shadowCount: number,
    pixels: number,
    distanceSquared: number
  ): void;
  end(): void;
  dispose(): void;
}

/**
 * One mesh per tile for WebGL and repeated draws (?treeoctx). About 8 µs of the main
 * thread each, on an M1, and a view has 170 or so.
 */
class TileMeshes implements TileDraws {
  readonly object = new Group();
  private material: Material;
  private drawn: Mesh<InstancedBufferGeometry>[] = [];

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
    const mesh = createTileMesh(tile, entry.data, this.material, shadows);

    this.object.add(mesh);
    entry.mesh = mesh;
  }

  remove(entry: Resident) {
    if (!entry.mesh) return;
    this.object.remove(entry.mesh);
    entry.mesh.geometry.dispose();
    entry.mesh = undefined;
  }

  begin() {
    for (const mesh of this.drawn) mesh.visible = false;
    this.drawn.length = 0;
  }

  draw(entry: Resident, count: number, shadowCount: number) {
    const { mesh } = entry;

    if (!mesh) return;
    mesh.visible = true;

    mesh.geometry.instanceCount = count * OCT.copies;

    if (mesh.layers.isEnabled(NEAR_SHADOW_LAYER))
      mesh.castShadow = shadowCount > 0;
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
  const first = Math.min(slots, Math.ceil(((cap || kept) * HEADROOM) / SLOT));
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
 * object: an indirect draw a tile in view, made new each frame, starting at
 * the tile's first tree. The material finds each tree's tile from its slot
 * in the table. The near shadow map gets an object of its own on its layer
 * alone, drawing the tiles that cast into it.
 */
class PooledTiles implements TileDraws {
  readonly object = new Group();
  private readonly mesh: Mesh<InstancedBufferGeometry>;
  private readonly shadowMesh: Mesh<InstancedBufferGeometry, Material>;
  private readonly list: DrawList;
  private readonly shadowList: DrawList;
  private readonly pool = new RangePool(0);
  private readonly table: StorageBufferAttribute;
  private readonly tableArray: Float32Array;
  private readonly maxSlots: number;
  private readonly records = new TreeRecords();
  private treeAttribute?: InstancedBufferAttribute;
  private full = false;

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
    this.list = new DrawList(tiles);
    this.shadowList = new DrawList(tiles);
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

  /** A bigger buffer, the trees in it so far kept where they were. */
  private resize(slots: number) {
    const trees = this.records.resize(slots * SLOT);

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
    this.treeAttribute!.addUpdateRange(first * 4 + kept, count * 4 - kept);
    this.treeAttribute!.needsUpdate = true;

    const table = this.tableArray;

    for (let s = start; s < start + slots; s++) {
      table[s * 4] = tile.minX;
      table[s * 4 + 1] = tile.minZ;
      table[s * 4 + 2] = tile.count;
      table[s * 4 + 3] = first;
    }

    this.table.addUpdateRange(start * 4, slots * 4);
    this.table.needsUpdate = true;
    this.world?.add(
      first,
      count,
      tile.key,
      tile.minX,
      tile.minZ,
      setBox(tile).clone()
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

  begin() {
    this.list.begin();
    this.shadowList.begin();
  }

  draw(
    entry: Resident,
    count: number,
    shadowCount: number,
    pixels: number,
    distanceSquared: number
  ) {
    if (entry.start === undefined) return;
    const first = entry.start * SLOT;
    const range = testCards ? cardRange(pixels, OCT.hex, OCT.triangle) : QUAD;
    // Let opaque foliage reject pixels behind it. Keep the tree order
    // within each tile for distance thinning, and the shadow list separate.
    this.list.push(
      range.first,
      range.count,
      first,
      count,
      nearFirst ? distanceSquared : undefined
    );

    if (!this.world && shadowCount)
      this.shadowList.push(0, QUAD.count, first, shadowCount);
  }

  end() {
    this.mesh.visible = this.list.end() > 0;
    this.shadowMesh.visible = !!this.world || this.shadowList.end() > 0;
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

function cardGeometry(experimental = false) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute(
    "corner",
    new BufferAttribute(experimental ? corners : corners.subarray(0, 8), 2)
  );
  geometry.setIndex(
    new BufferAttribute(
      experimental ? indices : indices.subarray(0, QUAD.count),
      1
    )
  );

  return geometry;
}
