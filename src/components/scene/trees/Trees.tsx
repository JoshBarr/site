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
  Texture,
  Vector3,
  Vector4,
} from "three/webgpu";
import { storage } from "three/tsl";
import { arrivals } from "../arrivals";
import { NEAR_SHADOW_LAYER } from "../environment";
import { castsNearShadow, nearShadowFrustum } from "../landmarks/nearShadow";
import { canMultiDraw, DrawList, RangePool } from "../multiDraw";
import { useRenderer } from "../renderer";
import { exposeForCost } from "../cost";
import { switchedOff } from "../stats";
import { addLoadingSource, countLoaded, track } from "../loading";
import { NearSpecies } from "./nearSpecies";
import { loadBakedAtlas } from "./bakedAtlas";
import { LEAFY } from "./models";
import {
  atlasFromLevels,
  createAtlas,
  createLeafyMaterial,
  createOctMaterial,
  createSpeciesMaterial,
  octOption,
  setAtlas,
  type TreePool,
} from "./octMaterial";
import { TileIndex } from "../terrain/manifest";
import { VERTICAL_SCALE } from "../terrain/scale";
import { windVector } from "../weather";
import { FAR_RANGES, treeAttributes } from "./geometry";
import {
  bandEnd,
  groundOf,
  loadTreeIndex,
  TREE_BYTES,
  type TreeEncoding,
  TreeIndex,
  TreeTile,
} from "./manifest";
import {
  createTreeMaterial,
  drawnShare,
  treeFullDistance,
  treeMaxDistance,
  treeNearDistance,
  treeViewer,
  treeWind,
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
  /** Closer than this, m, trees get lobed crowns. Inside fullDistance. */
  nearDistance: number;
  /**
   * As models close by and octahedral impostors past them (octMaterial.ts),
   * which is how they're drawn: every tree this far, m, none past
   * `maxDistance`, and this many kept loaded. The distances above are the
   * lobed trees' (?off=treeoct). Beyond `fullDistance` fewer trees are drawn.
   */
  models: {
    fullDistance: number;
    maxDistance: number;
    maxTrees: number;
  };
}

export const TREES_DESKTOP: TreesQuality = {
  fullDistance: 1100,
  maxDistance: 8000,
  shadows: true,
  maxTrees: 800_000,
  nearDistance: 200,
  // 78,741 trees in the overview thinned from 3.5 km: about a millisecond
  // of an M1's frame at 2880 by 1800 (?treefull=1e6 draws every one, for
  // three).
  models: {
    fullDistance: 3500,
    maxDistance: 20_000,
    maxTrees: 2_500_000,
  },
};

export const TREES_MOBILE: TreesQuality = {
  fullDistance: 500,
  maxDistance: 4000,
  shadows: false,
  maxTrees: 250_000,
  nearDistance: 100,
  // Not as far: about half the desktop's trees in the same view (42,812 in
  // the overview at a desktop's shape, 15,962 at a phone's upright).
  models: {
    fullDistance: 2500,
    maxDistance: 12_000,
    maxTrees: 1_250_000,
  },
};

/** Thinned crowns grow up to this much, so tile bounds allow for it, m. */
const BOUNDS_MARGIN = 30;
const MAX_IN_FLIGHT = 6;

/** Among what's arrived, trees go in last (../arrivals.ts). */
const ARRIVAL_RANK = 2;

/**
 * Near trees are gathered this far past the near distance, and again once
 * the camera has moved half of it: the shader picks each frame which of
 * them are close enough, m.
 */
const NEAR_SLACK = 40;

/** Tiles further than this draw their trees' lobes as octahedra, m. */
const DISTANT = 700;

/**
 * The trees as models of three kinds close by and as octahedral impostors
 * past them (octMaterial.ts), many more of them than the lobed trees were
 * (the quality's `models`). ?off=treeoct draws the lobed trees.
 */
const OCT = octOption();

/** The trees close to the camera, however they're drawn. */
interface Near {
  shadows(on: boolean): void;
  invalidate(): void;
  update(
    tiles: TreeTile[],
    resident: Map<string, Resident>,
    camera: Vector3,
    nearDistance: number,
    /** What the camera sees. */
    view: Frustum
  ): void;
  dispose(): void;
}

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
  wind,
}: {
  terrain: TileIndex;
  quality: TreesQuality;
  wind: { speed: number; direction: number };
}) {
  const [index, setIndex] = useState<TreeIndex | null>(null);

  useEffect(() => {
    const [x, z] = windVector(wind.speed, wind.direction);
    treeWind.value.set(x, z);
  }, [wind]);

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

  const { group, material, near, atlas, draws } = useMemo(() => {
    const group = new Group();
    // Tiles are placed in the shader; their matrices never change.
    group.matrixAutoUpdate = false;

    if (OCT) {
      const atlas = createAtlas();

      // One draw for all the tiles, unless each tree's drawn more than once
      // (?off=treepool, a mesh a tile).
      const pool =
        OCT.copies === 1 && canMultiDraw(renderer) && !switchedOff("treepool")
          ? createPoolTable(index, quality.models.maxTrees)
          : null;

      const material = createOctMaterial(
        index.manifest,
        atlas,
        OCT,
        pool?.node
      );

      const draws: TileDraws = pool
        ? new PooledTiles(material, pool, index.tiles.length)
        : new TileMeshes(material);

      group.add(draws.object);

      const species = new NearSpecies(
        LEAFY
          ? createLeafyMaterial(index.manifest)
          : createSpeciesMaterial(index.manifest),
        index.manifest
      );

      group.add(species.group);

      const near: Near = {
        shadows: (on) => species.shadows(on),
        invalidate: () => species.invalidate(),
        update: (tiles, resident, camera, nearDistance, view) =>
          species.update(
            tiles,
            (tile) => resident.get(tile.key)?.data,
            (tile) => setBox(tile).distanceToPoint(camera),
            camera,
            nearDistance,
            view
          ),
        dispose: () => species.dispose(),
      };

      return { group, material, near, atlas, draws };
    }

    const lobed = new NearTrees(createTreeMaterial(index.manifest, "near"));
    lobed.groundEncoding = index.manifest.encoding;
    group.add(lobed.mesh);
    const near: Near = lobed;
    const material = createTreeMaterial(index.manifest, "far");
    const draws = new TileMeshes(material);
    group.add(draws.object);

    return { group, material, near, atlas: null, draws };
  }, [index, renderer, quality]);

  // The baked atlas matches the default leafy models. Draw the other
  // crowns in a worker, also used if the bake fails or with ?off=atlasbake.
  useEffect(() => {
    if (!atlas) return;

    let live = true;
    let worker: Worker | null = null;

    const drawn = () =>
      new Promise<Texture>((resolve) => {
        worker = new Worker(new URL("./impostorWorker.ts", import.meta.url));

        worker.onmessage = ({ data }) => {
          worker?.terminate();
          resolve(atlasFromLevels(data.levels));
        };

        worker.postMessage({ leafy: LEAFY });
      });

    const map =
      !LEAFY || switchedOff("atlasbake")
        ? drawn()
        : loadBakedAtlas(renderer).catch((error) => {
            console.warn("[trees] the baked atlas:", error);

            return drawn();
          });

    track(
      map.then((map) => {
        if (live) setAtlas(atlas, map);
        else map.dispose();
      })
    );

    return () => {
      live = false;
      worker?.terminate();
      atlas.value.dispose();
    };
  }, [atlas, renderer]);

  // ?treefull=, ?treemax=, ?treenear= try other distances, m,
  // and ?treecap= another count kept loaded.
  const limits = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const given = (name: string) => Number(params.get(name)) || undefined;
    const { models } = quality;

    const full = OCT ? models.fullDistance : quality.fullDistance;

    return {
      full: given("treefull") ?? full,
      most: given("treemax") ?? (OCT ? models : quality).maxDistance,
      near: given("treenear") ?? quality.nearDistance,
      cap: given("treecap") ?? (OCT ? models : quality).maxTrees,
    };
  }, [quality]);

  useEffect(() => {
    treeFullDistance.value = limits.full;
    exposeForCost({ trees: { full: treeFullDistance } });
    treeMaxDistance.value = limits.most;
    treeNearDistance.value = Math.min(limits.near, limits.full);
    near.shadows(quality.shadows);
  }, [quality, limits, near]);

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

  useEffect(
    () =>
      addLoadingSource(
        () => state.inFlight.size,
        () => state.queued
      ),
    [state]
  );

  useEffect(
    () => () => {
      state.disposed = true;

      draws.dispose();

      state.resident.clear();
      group.clear();
      material.dispose();
      near.dispose();
    },
    [state, group, material, near, draws]
  );

  // Reuse the draw lists only after all requests and evictions settle.
  // The shadow camera can move independently of the viewer.
  const last = useMemo(
    () => ({
      settled: false,
      projection: new Matrix4(),
      eye: new Vector3(),
      shadow: new Frustum(),
      full: 0,
      most: 0,
    }),
    [draws, limits, quality]
  );

  useFrame(() => {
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

    if (
      last.settled &&
      last.full === treeFullDistance.value &&
      last.most === treeMaxDistance.value &&
      last.eye.equals(cameraPosition) &&
      last.projection.equals(projScreen) &&
      shadowFrustum.planes.every((p, i) => p.equals(last.shadow.planes[i]))
    ) {
      // Near visibility also depends on the sun direction.
      near.update(
        index.tiles,
        resident,
        cameraPosition,
        treeNearDistance.value,
        frustum
      );

      return;
    }

    const wanted: { tile: TreeTile; band: number; priority: number }[] = [];
    let loadedTrees = 0;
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

        draws.draw(
          entry,
          Math.min(count, loaded),
          distance > DISTANT,
          quality.shadows && shadowFrustum.intersectsBox(box)
        );
      }
    }

    draws.end();

    wanted.sort((a, b) => a.priority - b.priority);

    let started = 0;

    for (const { tile, band, priority } of wanted) {
      if (inFlight.size >= MAX_IN_FLIGHT) break;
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
        remove(entry);
        near.invalidate();
        resident.delete(key);
      }
    }

    near.update(
      index.tiles,
      resident,
      cameraPosition,
      treeNearDistance.value,
      frustum
    );

    state.frame++;
    last.settled =
      !inFlight.size && !wanted.length && loadedTrees <= limits.cap;

    if (last.settled) {
      last.projection.copy(projScreen);
      last.shadow.copy(shadowFrustum);
      last.eye.copy(cameraPosition);
      last.full = treeFullDistance.value;
      last.most = treeMaxDistance.value;
    }
  });

  function remove(entry: Resident) {
    draws.remove(entry);
  }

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
      let data = added;

      if (previous) {
        data = new Uint16Array(previous.data.length + added.length);
        data.set(previous.data);
        data.set(added, previous.data.length);
      }

      if (previous) remove(previous);

      const entry: Resident = {
        data,
        bands: band + 1,
        lastUsed: state.frame,
      };

      if (data.length) draws.add(tile, entry, quality.shadows);
      near.invalidate();
      resident.set(tile.key, entry);
    };

    try {
      const start = band ? bandEnd(tile.count, bands[band - 1]) : 0;
      const end = bandEnd(tile.count, bands[band]);
      let added = new Uint16Array(0);

      // Small tiles can have an empty band, with no file.
      if (end > start) {
        const response = await fetch(index.url(tile, band));

        if (!response.ok) throw new Error(`${response.status}`);
        added = new Uint16Array(await response.arrayBuffer());

        if (added.length * 2 !== (end - start) * TREE_BYTES) {
          throw new Error("unexpected size");
        }
      }

      // Fetched, and put in the scene on a frame with room for it: on its
      // way until then (and so not dropped, nor its next band asked for).
      // The tile's trees are all sent again, in a new place.
      arrivals.arrived({
        rank: ARRIVAL_RANK,
        priority,
        bytes:
          (resident.get(tile.key)?.data.byteLength ?? 0) + added.byteLength,
        apply: () => {
          try {
            place(added);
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
  const geometry = new InstancedBufferGeometry();
  const { lobe, index } = treeAttributes("far");
  geometry.setAttribute("lobe", lobe);
  geometry.setIndex(index);
  geometry.setAttribute("tree", new InstancedBufferAttribute(data, 4, true));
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
  /** A tile's trees as loaded (`entry.data`), to be drawn. */
  add(tile: TreeTile, entry: Resident, shadows: boolean): void;
  remove(entry: Resident): void;
  /** Between `begin` and `end`, a frame's `draw` of each tile in view. */
  begin(): void;
  /** The first `count` of a tile's trees. `far`: octahedral lobes. */
  draw(entry: Resident, count: number, far: boolean, castShadow: boolean): void;
  end(): void;
  dispose(): void;
}

/**
 * A mesh a tile, each its own draw: three's WebGL fallback, the lobed trees
 * (?off=treeoct) and trees drawn over (?treeoctx). About 8 µs of the main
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

  add(tile: TreeTile, entry: Resident, shadows: boolean) {
    const mesh = OCT
      ? createOctMesh(tile, entry, this.material, OCT.copies, shadows)
      : createTileMesh(tile, entry.data, this.material, shadows);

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

  draw(entry: Resident, count: number, far: boolean, castShadow: boolean) {
    const { mesh } = entry;

    if (!mesh) return;
    mesh.visible = true;

    if (OCT) {
      mesh.geometry.instanceCount = count * OCT.copies;
    } else {
      mesh.geometry.instanceCount = count;
      const { start, count: indices } = FAR_RANGES[far ? 1 : 0];
      mesh.geometry.setDrawRange(start, indices);
    }

    if (mesh.layers.isEnabled(NEAR_SHADOW_LAYER)) mesh.castShadow = castShadow;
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
  const most = Math.max(cap || 0, TREES_DESKTOP.models.maxTrees);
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
  private readonly shadowMesh: Mesh<InstancedBufferGeometry>;
  private readonly list: DrawList;
  private readonly shadowList: DrawList;
  private readonly pool = new RangePool(0);
  private readonly table: StorageBufferAttribute;
  private readonly tableArray: Float32Array;
  private readonly maxSlots: number;
  private trees = new Uint16Array(0);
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
    tiles: number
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
    const trees = new Uint16Array(slots * SLOT * 4);
    trees.set(this.trees);
    this.trees = trees;
    this.treeAttribute = new InstancedBufferAttribute(trees, 4, true);

    for (const [mesh, list] of [
      [this.mesh, this.list],
      [this.shadowMesh, this.shadowList],
    ] as const) {
      // Disposing a geometry frees its attributes' buffers: the old ones
      // go with the old geometries, and each new one has its own corners.
      const old = mesh.geometry;
      const geometry = new InstancedBufferGeometry();
      geometry.setAttribute("corner", new BufferAttribute(CARD, 2));
      geometry.setIndex(new BufferAttribute(CARD_INDEX, 1));
      geometry.setAttribute("tree", this.treeAttribute);
      list.attach(geometry);
      mesh.geometry = geometry;
      old.dispose();
    }

    this.pool.grow(slots);
  }

  add(tile: TreeTile, entry: Resident) {
    const count = entry.data.length / 4;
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

      return;
    }

    const first = start * SLOT;
    this.trees.set(entry.data, first * 4);
    this.treeAttribute!.addUpdateRange(first * 4, count * 4);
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
    entry.start = start;
    entry.slots = slots;
  }

  remove(entry: Resident) {
    if (entry.start === undefined) return;
    this.pool.release(entry.start, entry.slots!);
    entry.start = undefined;
  }

  begin() {
    this.list.begin();
    this.shadowList.begin();
  }

  draw(entry: Resident, count: number, _far: boolean, castShadow: boolean) {
    if (entry.start === undefined) return;
    const first = entry.start * SLOT;
    this.list.push(0, CARD_INDEX.length, first, count);

    if (castShadow) this.shadowList.push(0, CARD_INDEX.length, first, count);
  }

  end() {
    this.mesh.visible = this.list.end() > 0;
    this.shadowMesh.visible = this.shadowList.end() > 0;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.shadowMesh.geometry.dispose();
    this.object.clear();
  }
}

/** The corners of an impostor's card, and its two triangles. */
const CARD = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]);
const CARD_INDEX = new Uint16Array([0, 1, 2, 0, 2, 3]);

/**
 * A tile's trees as octahedral impostors, a card
 * each (`copies` of them under ?treeoctx). The same cards as plain
 * triangles, a tree's record on each corner, drew no faster.
 */
function createOctMesh(
  tile: TreeTile,
  { data }: Resident,
  material: Material,
  copies: number,
  shadows: boolean
) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("corner", new BufferAttribute(CARD, 2));
  geometry.setIndex(new BufferAttribute(CARD_INDEX, 1));
  geometry.setAttribute(
    "tree",
    new InstancedBufferAttribute(data, 4, true, copies)
  );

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

/**
 * The trees close to the camera, drawn with lobed crowns: copied out of the
 * resident tiles into one instanced mesh whenever the camera has moved far
 * enough or tiles have come or gone.
 */
class NearTrees implements Near {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  private material: Material;
  private capacity = 0;
  private trees = new Uint16Array(0);
  private tiles = new Float32Array(0);
  private attributes: InstancedBufferAttribute[] = [];
  private gatheredAt = new Vector3(Infinity, 0, 0);
  private stale = true;
  private castsShadows = false;

  constructor(material: Material) {
    this.material = material;
    this.mesh = new Mesh(this.allocate(4096), material);
    this.mesh.matrixAutoUpdate = false;
    // Placed in the shader; there's no position attribute to bound.
    this.mesh.frustumCulled = false;
    this.mesh.name = "near trees";
  }

  shadows(on: boolean) {
    this.castsShadows = on;

    if (on) castsNearShadow(this.mesh);
    else this.mesh.receiveShadow = true;
  }

  invalidate() {
    this.stale = true;
  }

  update(
    tiles: TreeTile[],
    resident: Map<string, Resident>,
    camera: Vector3,
    nearDistance: number
  ) {
    if (
      !this.stale &&
      camera.distanceToSquared(this.gatheredAt) < (NEAR_SLACK / 2) ** 2
    ) {
      return;
    }

    this.stale = false;
    this.gatheredAt.copy(camera);
    const reach = nearDistance + NEAR_SLACK;
    const scale = VERTICAL_SCALE;
    let count = 0;

    for (const tile of tiles) {
      const entry = resident.get(tile.key);

      if (!entry || setBox(tile).distanceToPoint(camera) > reach) continue;
      const { data } = entry;
      const { minX, minZ, size } = tile;
      const unit = size / 65535;

      for (let i = 0; i < data.length; i += 4) {
        const dx = minX + data[i] * unit - camera.x;
        const dz = minZ + data[i + 1] * unit - camera.z;

        const dy =
          groundOf(data[i + 2], this.groundEncoding) * scale - camera.y;

        if (dx * dx + dy * dy + dz * dz > reach * reach) continue;

        if (count === this.capacity) {
          this.mesh.geometry.dispose();
          this.mesh.geometry = this.allocate(this.capacity * 2, count);
        }

        this.trees.set(data.subarray(i, i + 4), count * 4);
        this.tiles[count * 4] = minX;
        this.tiles[count * 4 + 1] = minZ;
        this.tiles[count * 4 + 2] = size;
        this.tiles[count * 4 + 3] = tile.count;
        count++;
      }
    }

    const geometry = this.mesh.geometry;
    geometry.instanceCount = count;
    this.mesh.visible = count > 0;

    for (const attribute of this.attributes) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * 4);
      attribute.needsUpdate = true;
    }
  }

  /** Set by the owner from the manifest. */
  groundEncoding: TreeEncoding = {
    ground: { scale: 1, offset: 0 },
    heightStep: 1,
    radiusStep: 1,
  };

  /** A geometry for `capacity` trees, keeping the first `keep` of the old. */
  private allocate(capacity: number, keep = 0) {
    const trees = new Uint16Array(capacity * 4);
    const tiles = new Float32Array(capacity * 4);
    trees.set(this.trees.subarray(0, keep * 4));
    tiles.set(this.tiles.subarray(0, keep * 4));
    this.trees = trees;
    this.tiles = tiles;
    this.capacity = capacity;

    const geometry = new InstancedBufferGeometry();
    const { lobe, index } = treeAttributes("near");
    geometry.setAttribute("lobe", lobe);
    geometry.setIndex(index);
    this.attributes = [
      new InstancedBufferAttribute(trees, 4, true),
      new InstancedBufferAttribute(tiles, 4),
    ];
    geometry.setAttribute("tree", this.attributes[0]);
    geometry.setAttribute("treeTile", this.attributes[1]);
    geometry.instanceCount = 0;

    if (this.mesh) {
      this.mesh.geometry = geometry;

      if (this.castsShadows) castsNearShadow(this.mesh);
    }

    return geometry;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
