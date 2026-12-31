import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Camera,
  Frustum,
  Group,
  Material,
  Matrix4,
  Mesh,
  Object3D,
  Sprite,
  SpriteNodeMaterial,
  Vector3,
} from "three/webgpu";
import { arrivals } from "../arrivals";
import { countLoaded } from "../loading";
import { type ReadAdmission, STREAM_SLOTS, unpaced } from "../world/admission";
import type { TileStorage } from "../world/memory";
import { switchedOff } from "../stats";
import { VERTICAL_SCALE } from "../terrain/scale";
import { byDemand, type Claim, Demand, Layer } from "../world/residency";
import {
  type BuildingData,
  type CloseUpRequest,
  type Decoded,
  EXTRA_SIZE,
  fetchModels,
  fetchTile,
  type TileAnswer,
  type TileFrame,
  type TileRequest,
} from "./decode";
import { createLights, type LightRange, type PooledLights } from "./lights";
import { BuildingIndex, BuildingTile } from "./manifest";
import type { ModelTile, ModelTiles } from "./modelTiles";
import type { WindowAtlas } from "./windowAtlas";
import { PooledBuildings, PoolRange } from "./pool";

/** Workers decoding tiles: the cache has four on their way at most. */
const WORKERS = 2;

/** Background arrivals go behind anything in view. */
const PRELOAD_PRIORITY = 1e9;

/**
 * Fetches and decodes tiles in workers (./tileWorker.ts), or here on the
 * main thread where there are none to be had, or with ?off=buildingworker.
 */
class TileDecoder {
  private workers: Worker[] = [];
  private next = 0;
  private readonly pages = new Map<string, Promise<ArrayBuffer>>();
  private readonly requested = new Set<number>();
  pageBytes = 0;
  private nextId = 0;
  private waiting = new Map<
    number,
    { resolve: (decoded: Decoded) => void; reject: (error: Error) => void }
  >();

  constructor() {
    if (
      typeof Worker === "undefined" ||
      typeof location === "undefined" ||
      switchedOff("buildingworker")
    ) {
      return;
    }

    for (let i = 0; i < WORKERS; i++) {
      const worker = new Worker(new URL("./tileWorker.ts", import.meta.url));

      worker.onmessage = ({ data }: MessageEvent<TileAnswer>) => {
        const asked = this.waiting.get(data.id);

        this.waiting.delete(data.id);

        if ("error" in data) asked?.reject(new Error(data.error));
        else asked?.resolve(data);
      };

      this.workers.push(worker);
    }
  }

  decode(
    url: string | undefined,
    tile: TileFrame,
    trace: boolean
  ): Promise<Decoded> {
    const slice = tile.page;

    if (slice && !this.requested.has(slice.page)) {
      this.requested.add(slice.page);
      this.pageBytes += slice.bytes;
    }

    if (!this.workers.length) return fetchTile(url, tile, trace, this.pages);

    return this.ask(
      { url: url && new URL(url, location.href).href, tile, trace },
      slice?.page
    );
  }

  /** What there is of a tile's models up close. */
  async closeUp(url: string) {
    const closeUp = new URL(url, location.href).href;

    const { models } = this.workers.length
      ? await this.ask({ closeUp })
      : { models: await fetchModels(closeUp) };

    return models!.meshes;
  }

  private ask(
    asked: Omit<TileRequest, "id"> | Omit<CloseUpRequest, "id">,
    page?: number
  ): Promise<Decoded> {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.waiting.set(id, { resolve, reject });
      // Keep every slice of a shared file on the same worker.
      const shared = page !== undefined;
      const worker = shared ? page % this.workers.length : this.next;
      this.workers[worker].postMessage({ ...asked, id });

      if (!shared) this.next = (this.next + 1) % this.workers.length;
    });
  }

  dispose() {
    for (const worker of this.workers) worker.terminate();
    this.workers.length = 0;
    this.waiting.clear();
    this.pages.clear();
    this.requested.clear();
    this.pageBytes = 0;
  }
}

/** A tile's own mesh of its buildings, where they're not pooled. */
function createTileMesh(
  { position, extra, index }: BuildingData,
  material: Material
) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("extra", new BufferAttribute(extra, EXTRA_SIZE, true));
  geometry.setIndex(new BufferAttribute(index, 1));

  const mesh = new Mesh(geometry, material);
  // In world space: placed where it is.
  mesh.matrixAutoUpdate = false;
  // Culled per tile by the selection.
  mesh.frustumCulled = false;

  return mesh;
}

/**
 * A loaded tile: its buildings and lights, either of which may be missing;
 * its buildings a mesh of its own, or where they are in the pool.
 */
export interface TileObjects {
  windows?: ReturnType<WindowAtlas["add"]>;
  buildingCount: number;
  /** Only standalone meshes and lights need a scene object per tile. */
  object?: Object3D;
  mesh?: Mesh;
  range?: PoolRange;
  lights?: Sprite;
  lightRange?: LightRange;
  /** Those in it that are modelled by hand. */
  models?: ModelTile;
}

interface Resident extends TileObjects {
  standalone: number;
  installed: number;
  level: number;
  triangles: number;
  lastUsed: number;
}

/** What there is of a tile in the pool before it's placed. */
interface Started {
  windows?: TileObjects["windows"];
  range?: PoolRange;
  models?: ModelTile;
  /** Bytes of its buildings there. */
  sent: number;
}

/**
 * Streams building tiles into meshes under one group. Callers say which
 * tiles they want each frame; the cache fetches the most important ones and
 * drops the least recently used past a triangle budget. Keep the preloaded
 * tiles for the distant city's lights when the camera pans back.
 */
export class BuildingCache {
  readonly group = new Group();
  /** Readiness can change on installation, failure or eviction. */
  version = 0;

  private index: BuildingIndex;
  private material: Material;
  private lightsMaterial: SpriteNodeMaterial;
  private setup: (objects: TileObjects) => void;
  private maxTriangles: number;
  private maxInFlight: number;

  private resident = new Map<string, Resident>();
  private residentTriangles = 0;
  private standalone = 0;
  private wanted = new Map<string, Claim & { tile: BuildingTile }>();
  private readonly preload: BuildingTile[] = [];
  private readonly lightPreload: BuildingTile[] = [];
  private readonly preloadLevel: number;
  /** The first daytime view needs geometry only. */
  loadLights = true;
  /** Branches already refined through an empty daytime parent must stay
   * refined when the clock jumps to night and its lights are still loading. */
  private readonly skippedLights = new Set<BuildingTile>();
  /** Also used by a queued upload if a cut changes its priority. */
  private inFlight = new Map<string, Claim>();
  /** For the view, asked for last frame but not started. */
  private waiting = 0;
  private failed = new Set<string>();
  private readonly failedLights = new Set<string>();
  private frame = 0;
  private disposed = false;
  /** ?off=tiledetach: hidden tiles stay in the group (see show). */
  private readonly keepHidden: boolean;
  private readonly pool?: PooledBuildings;
  private readonly lightPool?: PooledLights;
  private readonly atlas?: WindowAtlas;
  private readonly models?: ModelTiles;
  private readonly decoder = new TileDecoder();

  constructor(
    index: BuildingIndex,
    material: Material,
    lightsMaterial: SpriteNodeMaterial,
    {
      maxTriangles,
      maxInFlight = STREAM_SLOTS.buildings,
      preloadLevel = -1,
      setup = () => {},
      atlas,
      pool,
      lightPool,
      models,
    }: {
      maxTriangles: number;
      atlas?: WindowAtlas;
      maxInFlight?: number;
      preloadLevel?: number;
      /** Called on each new tile, e.g. to set layers and shadows. */
      setup?: (objects: TileObjects) => void;
      /** Where the tiles' buildings go, drawn as one; else a mesh a tile. */
      pool?: PooledBuildings;
      lightPool?: PooledLights;
      /** Where those modelled by hand go. */
      models?: ModelTiles;
    }
  ) {
    this.index = index;
    this.atlas = atlas;
    this.material = material;
    this.lightsMaterial = lightsMaterial;
    this.maxTriangles = maxTriangles;
    this.maxInFlight = maxInFlight;
    // Walk in breadth-first order once. Coarse tiles stay resident, so
    // each can leave the preload queue as soon as its request starts.
    this.preloadLevel = preloadLevel;

    // Light-only parents can still have children with buildings.
    const pending = index.roots.slice();

    for (const tile of pending) {
      if (tile.level > preloadLevel) continue;

      if (tile.triangles) this.preload.push(tile);
      else if (tile.lights) this.lightPreload.push(tile);

      if (tile.level < preloadLevel) pending.push(...tile.children);
    }

    this.preload.reverse();
    this.lightPreload.reverse();

    this.setup = setup;
    this.pool = pool;
    this.lightPool = lightPool;
    this.models = models;
    this.group.matrixAutoUpdate = false;

    if (pool) this.group.add(pool.object);

    if (lightPool) this.group.add(lightPool.object);

    if (models) this.group.add(models.object);
    this.keepHidden =
      typeof location !== "undefined" && switchedOff("tiledetach");
  }

  /** Tiles on their way for the view, not in the background. */
  get loading() {
    let count = this.models?.pending ?? 0;

    for (const { demand } of this.inFlight.values()) {
      if (demand < Demand.Secondary) count++;
    }

    return count;
  }

  /** Tiles the view wants but not yet started. */
  get queued() {
    return this.waiting;
  }

  /** Reclaim pages from all views each frame. A late decode after a cut
   * can still warm the cache without holding up the new view's reveal. */
  beginViews() {
    for (const flight of this.inFlight.values()) {
      flight.demand = Demand.Preload;
      flight.priority = PRELOAD_PRIORITY;
    }
  }

  /** A failed download can finish loading without being fit to replace a parent. */
  ready(tile: BuildingTile, acceptFailure = true) {
    return (
      (tile.triangles === 0 &&
        (!tile.lights || !this.loadLights || this.skippedLights.has(tile))) ||
      this.resident.has(tile.key) ||
      (acceptFailure && this.failed.has(tile.key))
    );
  }

  /** Request a tile in view. Lower priority numbers load first. */
  request(
    tile: BuildingTile,
    priority: number,
    demand: Demand = Demand.Coverage
  ) {
    // Loaded but waiting on its siblings to be drawn: don't evict it, or
    // a view over budget would never finish loading.
    const entry = this.resident.get(tile.key);

    if (entry) {
      entry.lastUsed = this.frame;

      // A change of clock can add lights to a resident skyline mesh.
      // Keep it drawable throughout, including after a failed light read.
      if (
        !this.loadLights ||
        !tile.night ||
        entry.lights ||
        entry.lightRange ||
        this.failedLights.has(tile.key)
      )
        return;

      if (demand === Demand.Coverage) demand = Demand.Detail;
    }

    if (this.failed.has(tile.key)) return;

    if (!tile.triangles) {
      if (!tile.lights) return;

      if (!this.loadLights) {
        this.skippedLights.add(tile);

        return;
      }
    }

    const claim = this.inFlight.get(tile.key) ?? this.wanted.get(tile.key);

    if (!claim) {
      this.wanted.set(tile.key, { tile, priority, demand });
    } else if (
      demand < claim.demand ||
      (demand === claim.demand && priority < claim.priority)
    ) {
      claim.demand = demand;
      claim.priority = priority;
    }
  }

  /** The tile's objects, if loaded; marks it as in use this frame. */
  use(tile: BuildingTile) {
    const entry = this.resident.get(tile.key);

    if (entry) entry.lastUsed = this.frame;

    return entry;
  }

  /** Installed since the previous pass lists were built. */
  arrived(entry: Resident) {
    return entry.installed === this.frame;
  }

  /** Read the cache without pinning a page or treating a failure as ready. */
  inspect({ key }: BuildingTile) {
    return {
      objects: this.resident.get(key),
      pending: this.inFlight.has(key),
      failed: this.failed.has(key),
    };
  }

  /**
   * Puts a resident tile's objects in the scene, or takes them out. Hidden
   * tiles are left out of the group, not just hidden: three walks every
   * object in the scene for its world matrices each frame, hidden or not,
   * and a city view keeps some 1,500 tiles' objects resident out of sight,
   * 0.2 ms of the main thread an M1 frame. Their matrices are set once, so
   * nothing's stale when they're back. ?off=tiledetach keeps them in,
   * hidden, as it was.
   */
  show({ object }: TileObjects, shown: boolean) {
    if (!object) return;

    if (this.keepHidden) {
      object.visible = shown;
    } else if (!shown) {
      if (object.parent) this.group.remove(object);
    } else if (object.parent !== this.group) {
      this.group.add(object);
    }
  }

  /** Starts the most wanted loads and evicts. Call once per frame. */
  update(preload: boolean, reserveCameraSlot = false, reads = unpaced) {
    let offered = this.inFlight.size;
    reads.occupy(Layer.Buildings, offered);

    // A turn must be able to start a visible load while every background
    // request is stalled. A single-slot cache still has to make progress.
    const backgroundLimit = reserveCameraSlot
      ? Math.max(1, this.maxInFlight - 1)
      : this.maxInFlight;

    // With all workers busy there is no reason to sort a list that
    // the next selection will replace.
    this.waiting = 0;

    for (const item of this.wanted.values()) {
      reads.trace?.want(Layer.Buildings, item.tile.key, item);

      if (item.demand < Demand.Secondary) this.waiting++;
    }

    if (this.wanted.size && this.inFlight.size < this.maxInFlight) {
      const queue = [...this.wanted.values()].sort(byDemand);

      for (const item of queue) {
        if (offered >= this.maxInFlight) break;
        const background = item.demand >= Demand.Secondary;

        if (background && offered >= backgroundLimit) break;
        offered++;
        reads.offer({
          layer: Layer.Buildings,
          claim: item,
          start: () => {
            if (!background) this.waiting--;
            this.load(item.tile, item, reads);
          },
        });
      }
    }

    // After the first view, use only spare slots for the distant city.
    while (
      preload &&
      reads.canPreload &&
      arrivals.canPreload &&
      offered < backgroundLimit
    ) {
      const light = this.loadLights && this.lightPreload.at(-1);

      const queue =
        light && light.level <= (this.preload.at(-1)?.level ?? Infinity)
          ? this.lightPreload
          : this.preload;

      const tile = queue.at(-1);

      if (!tile) break;

      // A same-frame offer has yet to enter inFlight. Keep this preload
      // on the stack until the view has secured its slot.
      if (this.wanted.has(tile.key) && !this.inFlight.has(tile.key)) break;
      queue.pop();

      if (
        !this.resident.has(tile.key) &&
        !this.failed.has(tile.key) &&
        !this.inFlight.has(tile.key)
      ) {
        const claim = {
          demand: Demand.Preload,
          priority: PRELOAD_PRIORITY + tile.level * 1e6,
        };

        offered++;
        reads.offer({
          layer: Layer.Buildings,
          claim,
          start: () => this.load(tile, claim, reads),
          decline: () => queue.push(tile),
        });
      }
    }

    this.wanted.clear();
    this.evict();
    this.frame++;
  }

  private async load(
    tile: BuildingTile,
    claim: Claim,
    { trace, memory }: ReadAdmission
  ) {
    const sample = trace?.start(Layer.Buildings, tile.key, claim);
    this.inFlight.set(tile.key, claim);
    const existing = this.resident.get(tile.key);
    const page = existing ? tile.night : tile.page;

    try {
      const { minX, minZ, maxX, maxZ } = tile;

      const decoded = await this.decoder.decode(
        this.index.hasOwn(tile) ? this.index.url(tile, page) : undefined,
        {
          page,
          minX,
          minZ,
          maxX,
          maxZ,
          encoding: this.index.manifest.encoding,
          pooled: !!this.pool,
          models:
            this.models && tile.models && !existing
              ? new URL(this.index.modelsUrl(tile), location.href).href
              : undefined,
          windows:
            this.atlas && tile.windows
              ? {
                  url: new URL(this.index.windowsUrl(tile), location.href).href,
                  hash: tile.hash,
                }
              : undefined,
        },
        !!sample || !!memory?.diagnostics
      );

      sample?.ready(decoded.times);

      // Decoded, and put in the scene on a frame with room for it: on its
      // way until then, so it's neither asked for again nor counted loaded.
      const bytes = decoded.data ? PooledBuildings.bytes(decoded.data) : 0;
      const layout = decoded.windows;

      const texels = layout?.packed.texels.byteLength ?? 0;

      const layoutBytes = layout
        ? layout.walls.byteLength +
          layout.starts.byteLength +
          layout.boxes.byteLength +
          layout.packed.offsets.byteLength
        : 0;

      const { lights, models } = decoded;

      const modelBytes = Object.values(models?.meshes ?? {}).reduce(
        (sum, { index, attributes }) =>
          sum +
          index.byteLength +
          Object.values(attributes).reduce((n, a) => n + a.byteLength, 0),
        0
      );

      const upload =
        bytes +
        modelBytes +
        texels +
        (lights ? lights.position.byteLength + lights.info.byteLength : 0);

      const release = memory?.hold(
        Layer.Buildings,
        upload + layoutBytes + (decoded.data?.blocks?.byteLength ?? 0),
        decoded.times?.scratch
      );

      const started: Started = { sent: 0 };

      arrivals.arrived({
        rank: Layer.Buildings,
        claim,
        bytes: upload,
        ahead:
          (this.pool && decoded.data) || models
            ? (bytes) => this.send(tile, decoded, started, bytes)
            : undefined,
        apply: () => {
          release?.();
          this.place(tile, decoded, existing, started);
          sample?.installed();
        },
      });
    } catch (e) {
      this.fail(tile, String(e), existing);
      this.landed(tile);
    }
  }

  private fail(tile: BuildingTile, why: string, existing?: Resident) {
    console.warn(`buildings ${tile.key}: ${why}`);
    (existing ? this.failedLights : this.failed).add(tile.key);
    this.version++;
  }

  /** No longer on its way, whether it worked or not. */
  private landed(tile: BuildingTile) {
    if (this.inFlight.get(tile.key)!.demand < Demand.Secondary) countLoaded();
    this.inFlight.delete(tile.key);
    this.skippedLights.delete(tile);
  }

  /**
   * Some of a decoded tile's windows and buildings to the pool, about `bytes`
   * of them from where it's got to, and how many it was: its models once those
   * are in. Nothing draws them until it's placed.
   */
  private send(
    tile: BuildingTile,
    decoded: Decoded,
    started: Started,
    bytes = Infinity
  ) {
    if (this.disposed) return 0;
    const sent = this.sendCity(decoded, started, bytes);
    const { models } = decoded;

    if (!models || !this.models || sent >= bytes) return sent;

    if (!started.models) {
      const { level, x, y } = tile;
      const size = this.index.tileSize(level);
      const half = this.index.manifest.rootSize / 2;
      const above = `${level - 1}/${x >> 1}/${y >> 1}`;

      started.models = this.models.add(models, {
        level,
        x: x * size - half,
        z: y * size - half,
        above: () => this.resident.get(above)?.models,
        fetch: tile.models?.closeUp
          ? () => this.decoder.closeUp(this.index.modelsUrl(tile, true))
          : undefined,
      });
    }

    return sent + this.models.fill(started.models, bytes - sent);
  }

  private sendCity(
    { data, windows }: Decoded,
    started: Started,
    bytes: number
  ) {
    if (!this.pool || !data || !("frame" in data)) return 0;
    let sent = 0;

    // The windows write to the buildings' corners, so they're first.
    if (!started.range) {
      if (windows && this.atlas) {
        started.windows = this.atlas.add(data, windows);
        sent = windows.packed.texels.byteLength;
      }

      started.range = this.pool.reserve(data);
    }

    const filled = this.pool.fill(
      started.range,
      data,
      started.sent,
      bytes - sent
    );

    started.sent += filled;

    return sent + filled;
  }

  /** A decoded tile into the scene: its buildings and its lights. */
  private place(
    tile: BuildingTile,
    decoded: Decoded,
    existing: Resident | undefined,
    started: Started
  ) {
    const {
      buildingCount,
      data: buildings,
      lights: data,
      windows: layout,
    } = decoded;

    try {
      if (this.disposed) return;

      // A camera cut may have evicted the geometry while the points were in flight.
      if (existing && this.resident.get(tile.key) !== existing) return;

      if (existing && (buildings || !data))
        throw Error("Invalid skyline lights");

      let mesh: Mesh | undefined;

      if (buildings && this.pool) {
        if (!("frame" in buildings)) throw Error("Missing building tile frame");
      } else if (buildings) {
        if ("frame" in buildings)
          throw Error("Unexpected packed building positions");
        started.windows = layout && this.atlas?.add(buildings, layout);
        mesh = createTileMesh(buildings, this.material);
      }

      this.send(tile, decoded, started);

      if (started.models) this.models!.place(started.models);
      const { windows, range, models } = started;

      const lightRange = data ? this.lightPool?.add(data) : undefined;

      const lights =
        data && !lightRange
          ? createLights(data, this.lightsMaterial)
          : undefined;

      let object = existing?.object;

      if (mesh || lights) {
        object ??= new Group();
        object.matrixAutoUpdate = false;

        if (mesh) object.add(mesh);

        if (lights) object.add(lights);
        this.setup({ object, mesh, lights, buildingCount });

        if (this.keepHidden) {
          object.visible = false;
          this.group.add(object);
        }
      }

      const standalone =
        (range?.blocks?.byteLength ?? 0) +
        (windows?.bytes ?? 0) +
        (mesh && buildings ? PooledBuildings.bytes(buildings) : 0) +
        (lights && data ? data.position.byteLength + data.info.byteLength : 0);

      this.standalone += standalone;

      if (existing) {
        existing.lights = lights;
        existing.lightRange = lightRange;
        existing.object = object;
        existing.standalone += standalone;
        existing.installed = this.frame;
        this.version++;

        return;
      }

      this.resident.set(tile.key, {
        standalone,
        installed: this.frame,
        windows,
        buildingCount,
        object,
        mesh,
        range,
        lights,
        lightRange,
        models,
        level: tile.level,
        triangles: tile.triangles,
        lastUsed: this.frame,
      });
      this.residentTriangles += tile.triangles;
      this.version++;
    } catch (e) {
      started.windows?.release();

      if (started.range) this.pool?.remove(started.range);

      if (started.models) this.models?.remove(started.models);
      this.fail(tile, String(e), existing);
    } finally {
      this.landed(tile);
    }
  }

  get retainedBytes() {
    return (
      this.standalone +
      this.decoder.pageBytes +
      (this.atlas?.map.image.data?.byteLength ?? 0) +
      (this.pool?.retainedBytes ?? 0) +
      (this.lightPool?.retainedBytes ?? 0)
    );
  }

  /** After update advanced the frame. Never trade a pooled-only range,
   * a parent, or a requested sibling for imaginary byte savings. */
  trim(bytes: number, count: number) {
    if (!this.standalone) return 0;

    return this.evict(bytes, count);
  }

  private evict(bytes = 0, count = Infinity) {
    const pressure = bytes > 0;

    if (!pressure && this.residentTriangles <= this.maxTriangles) return 0;
    const frame = this.frame - Number(pressure);

    const idle = [...this.resident].filter(
      ([, entry]) =>
        entry.lastUsed < frame &&
        entry.level > this.preloadLevel &&
        (!pressure || entry.standalone > 0)
    );

    idle.sort(([, a], [, b]) => a.lastUsed - b.lastUsed);

    let removed = 0;

    for (const [key, entry] of idle) {
      if (
        pressure
          ? bytes <= 0 || removed === count
          : this.residentTriangles <= this.maxTriangles
      )
        break;
      this.remove(entry);
      bytes -= entry.standalone;
      this.standalone -= entry.standalone;
      removed++;
      this.resident.delete(key);
      this.version++;
      this.residentTriangles -= entry.triangles;
    }

    return removed;
  }

  measureStorage(storage: TileStorage) {
    storage.tiles = this.resident.size;
    storage.auxiliary += this.decoder.pageBytes;
    this.pool?.measureStorage(storage);
    this.lightPool?.measureStorage(storage);
    this.models?.measureStorage(storage);

    if (this.atlas) storage.retain(this.atlas.map.image.data!);

    for (const { mesh, lights, windows, range } of this.resident.values()) {
      if (range?.blocks) storage.retain(range.blocks, false);

      if (windows) {
        storage.retain(windows.layout.walls, false);
        storage.retain(windows.layout.boxes, false);
        storage.retain(windows.layout.starts, false);

        if (windows.layout.ends) storage.retain(windows.layout.ends, false);
      }

      if (mesh) {
        storage.retain(mesh.geometry.attributes.position.array);
        storage.retain(mesh.geometry.attributes.extra.array);
        storage.retain(mesh.geometry.index!.array);
      }

      if (lights) {
        storage.retain(lights.geometry.attributes.light.array);
        storage.retain(lights.geometry.attributes.lightInfo.array);
      }
    }
  }

  private remove({
    object,
    mesh,
    range,
    lights,
    lightRange,
    windows,
    models,
  }: TileObjects) {
    windows?.release();

    if (object) this.group.remove(object);
    mesh?.geometry.dispose();
    lights?.geometry.dispose();

    if (range) this.pool?.remove(range);

    if (lightRange) this.lightPool?.remove(lightRange);

    if (models) this.models?.remove(models);
  }

  dispose() {
    this.disposed = true;

    for (const entry of this.resident.values()) this.remove(entry);
    this.resident.clear();
    this.standalone = 0;
    this.pool?.dispose();
    this.lightPool?.dispose();
    this.models?.dispose();
    this.atlas?.map.dispose();
    this.decoder.dispose();
  }
}

export interface SelectOptions {
  /** Refine a tile when the camera is closer than its size times this. */
  lodFactor: number;
  /** Never refine past this level. */
  maxLevel?: number;
  /**
   * The sea's kept mirror (../ocean/keptMirror.ts): tiles this much past
   * the view's sides are taken too, for the sea's kept mirror, which is
   * that much wider than the view.
   */
  wide?: number;
}

const box = new Box3();
const frustum = new Frustum();
const narrow = new Frustum();
const projScreen = new Matrix4();
const widened = new Matrix4();
const cameraPosition = new Vector3();

/** A tile's buildings' bounds, ground to roofs, into `out`. */
export function tileBounds(tile: BuildingTile, out: Box3) {
  const b = tile.bounds;
  out.min.set(b.minX, b.minGround * VERTICAL_SCALE - 50, b.minZ);
  out.max.set(b.maxX, b.maxGround * VERTICAL_SCALE + b.maxRel, b.maxZ);

  return out;
}

const setBox = (tile: BuildingTile) => tileBounds(tile, box);

/**
 * Walks the tile tree from the coarsest level, choosing tiles to draw by
 * camera distance. A tile stays drawn until all of its children in view
 * have loaded, so buildings refine in place instead of blinking out.
 */
export function selectTiles(
  index: BuildingIndex,
  cache: BuildingCache,
  camera: Camera,
  { lodFactor, maxLevel = Infinity, wide = 1 }: SelectOptions,
  out: BuildingTile[],
  /** Filled with the tiles taken that are past the view's sides. */
  beside?: Set<BuildingTile>
) {
  out.length = 0;
  beside?.clear();
  camera.getWorldPosition(cameraPosition);
  widened.copy(camera.projectionMatrix);

  for (const i of [0, 5, 8, 9]) widened.elements[i] /= wide;

  projScreen.multiplyMatrices(widened, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projScreen, camera.coordinateSystem);

  const inView = (tile: BuildingTile) => frustum.intersectsBox(setBox(tile));

  const visit = (tile: BuildingTile) => {
    const distance = setBox(tile).distanceToPoint(cameraPosition);

    if (
      tile.children.length &&
      tile.level < maxLevel &&
      distance < index.tileSize(tile.level) * lodFactor
    ) {
      const children = tile.children.filter(inView);
      const need = cache.ready(tile, false) ? Demand.Detail : Demand.Coverage;

      for (const child of children) {
        const d = setBox(child).distanceToPoint(cameraPosition);
        cache.request(child, child.level * 1e6 + d, need);
      }

      if (children.every((child) => cache.ready(child))) {
        children.forEach(visit);

        return;
      }
    }

    // Coarse levels first, then nearest first.
    cache.request(tile, tile.level * 1e6 + distance);

    if (cache.ready(tile)) out.push(tile);
  };

  for (const root of index.roots) {
    if (inView(root)) visit(root);
  }

  if (beside && wide > 1) {
    projScreen.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    narrow.setFromProjectionMatrix(projScreen, camera.coordinateSystem);

    for (const tile of out) {
      if (!narrow.intersectsBox(setBox(tile))) beside.add(tile);
    }
  }

  return out;
}
