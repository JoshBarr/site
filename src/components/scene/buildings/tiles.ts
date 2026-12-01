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
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { countLoaded } from "../loading";
import { switchedOff } from "../stats";
import { verticalScale } from "../terrain/Terrain";
import { createLights } from "./lights";
import { BuildingIndex, BuildingsManifest, BuildingTile } from "./manifest";
import { BuildingData, PooledBuildings, PoolRange } from "./pool";

/** "BLD3": see scripts/buildings/build_tiles.mjs for the format. */
const MAGIC = 0x33444c42;
const HEADER_BYTES = 32;
const VERTEX_BYTES = 12;
const LIGHT_BYTES = 16;

const padded = (bytes: number) => Math.ceil(bytes / 4) * 4;

/**
 * A vertex's height above its building's ground, m, as it's kept: 0..1 of
 * this range. Walls run on below the ground on a slope, and the tallest
 * roofs are 555 m up the encoding's range; 1.2 cm a step.
 */
export const ABOVE_GROUND = { min: -160, range: 800 };

/**
 * Decodes a tile file: its buildings, if it has any, with each vertex in
 * world space (see BuildingData), and lights as world-space floats (see
 * createLights), if it has those. The file's vertices are x and z across
 * the tile, the height of the roof or wall over the ground and how far the
 * ground drops under the building, its ground and its seed, six u16s
 * (scripts/buildings/build_tiles.mjs); the terrain's drawn exaggerated, and
 * the buildings stand on it at their real height.
 */
async function decodeTile(
  buffer: ArrayBuffer,
  tile: BuildingTile,
  { encoding }: BuildingsManifest
) {
  await MeshoptDecoder.ready;

  const [
    magic,
    vertexCount,
    indexCount,
    indexSize,
    vertexBytes,
    indexBytes,
    lightCount,
    lightBytes,
  ] = new Uint32Array(buffer, 0, 8);

  if (magic !== MAGIC) throw new Error("not a building tile");
  const indexStart = HEADER_BYTES + padded(vertexBytes);
  const lightStart = indexStart + padded(indexBytes);

  let lights: Float32Array | null = null;

  if (lightCount) {
    const raw = new Uint16Array(lightCount * (LIGHT_BYTES / 2));
    MeshoptDecoder.decodeVertexBuffer(
      new Uint8Array(raw.buffer),
      lightCount,
      LIGHT_BYTES,
      new Uint8Array(buffer, lightStart, lightBytes)
    );

    const decode = (
      q: number,
      { min, range }: { min: number; range: number }
    ) => (q / 65535) * range + min;

    lights = new Float32Array(lightCount * 8);

    for (let i = 0; i < lightCount; i++) {
      const [x, z, ground, height, seed, wall, top, drawn] = raw.subarray(
        i * 8,
        i * 8 + 8
      );

      lights.set(
        [
          tile.minX + (x / 65535) * (tile.maxX - tile.minX),
          decode(ground, encoding.ground),
          tile.minZ + (z / 65535) * (tile.maxZ - tile.minZ),
          decode(height, encoding.rel),
          seed,
          wall,
          decode(top, encoding.rel),
          drawn,
        ],
        i * 8
      );
    }
  }

  if (!indexCount) return { data: null, lights };

  const vertices = new Uint16Array(vertexCount * (VERTEX_BYTES / 2));
  MeshoptDecoder.decodeVertexBuffer(
    new Uint8Array(vertices.buffer),
    vertexCount,
    VERTEX_BYTES,
    new Uint8Array(buffer, HEADER_BYTES, vertexBytes)
  );

  const indices =
    indexSize === 4 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);

  MeshoptDecoder.decodeIndexBuffer(
    new Uint8Array(indices.buffer),
    indexCount,
    indexSize,
    new Uint8Array(buffer, indexStart, indexBytes)
  );

  const scale = verticalScale.value;
  const across = (tile.maxX - tile.minX) / 65535;
  const down = (tile.maxZ - tile.minZ) / 65535;
  const rel = encoding.rel.range / 65535;
  const ground = encoding.ground.range / 65535;
  const above = 65535 / ABOVE_GROUND.range;
  const position = new Float32Array(vertexCount * 3);
  const extra = new Uint16Array(vertexCount * 2);

  for (let v = 0; v < vertexCount; v++) {
    const q = v * 6;
    const height = vertices[q + 2] * rel + encoding.rel.min;
    const drop = vertices[q + 3] * rel + encoding.rel.min;
    position[v * 3] = tile.minX + vertices[q] * across;
    position[v * 3 + 1] =
      (vertices[q + 4] * ground + encoding.ground.min) * scale + height;
    position[v * 3 + 2] = tile.minZ + vertices[q + 1] * down;

    const lift = Math.round((height - drop * scale - ABOVE_GROUND.min) * above);

    extra[v * 2] = Math.min(Math.max(lift, 0), 65535);
    extra[v * 2 + 1] = vertices[q + 5];
  }

  const data: BuildingData = { position, extra, index: indices };

  return { data, lights };
}

/** A tile's own mesh of its buildings, where they're not pooled. */
function createTileMesh(
  { position, extra, index }: BuildingData,
  material: Material
) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("extra", new BufferAttribute(extra, 2, true));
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
  object: Object3D;
  mesh?: Mesh;
  range?: PoolRange;
  lights?: Sprite;
}

interface Resident extends TileObjects {
  level: number;
  triangles: number;
  lastUsed: number;
}

/**
 * Streams building tiles into meshes under one group. Callers say which
 * tiles they want each frame; the cache fetches the most important ones and
 * drops the least recently used past a triangle budget. Tiles coarser than
 * the finest are few and hold the distant city's lights; they're never
 * dropped, so a view panned back to is never dark.
 */
export class BuildingCache {
  readonly group = new Group();
  /** Bumped whenever a tile finishes loading. */
  version = 0;

  private index: BuildingIndex;
  private material: Material;
  private lightsMaterial: SpriteNodeMaterial;
  private setup: (objects: TileObjects) => void;
  private maxTriangles: number;
  private maxInFlight: number;

  private resident = new Map<string, Resident>();
  private residentTriangles = 0;
  private wanted = new Map<
    string,
    { tile: BuildingTile; priority: number; background: boolean }
  >();
  /** Keys on their way, and whether each is a background load. */
  private inFlight = new Map<string, boolean>();
  /** For the view, asked for last frame but not started. */
  private waiting = 0;
  private failed = new Set<string>();
  private frame = 0;
  private disposed = false;
  /** ?off=tiledetach: hidden tiles stay in the group (see show). */
  private readonly keepHidden: boolean;
  private readonly pool?: PooledBuildings;

  constructor(
    index: BuildingIndex,
    material: Material,
    lightsMaterial: SpriteNodeMaterial,
    {
      maxTriangles,
      maxInFlight = 4,
      setup = () => {},
      pool,
    }: {
      maxTriangles: number;
      maxInFlight?: number;
      /** Called on each new tile, e.g. to set layers and shadows. */
      setup?: (objects: TileObjects) => void;
      /** Where the tiles' buildings go, drawn as one; else a mesh a tile. */
      pool?: PooledBuildings;
    }
  ) {
    this.index = index;
    this.material = material;
    this.lightsMaterial = lightsMaterial;
    this.maxTriangles = maxTriangles;
    this.maxInFlight = maxInFlight;
    this.setup = setup;
    this.pool = pool;
    this.group.matrixAutoUpdate = false;

    if (pool) this.group.add(pool.object);
    this.keepHidden =
      typeof location !== "undefined" && switchedOff("tiledetach");
  }

  /** Tiles on their way for the view, not in the background. */
  get loading() {
    let count = 0;

    for (const background of this.inFlight.values()) {
      if (!background) count++;
    }

    return count;
  }

  /** Tiles the view wants but not yet started. */
  get queued() {
    return this.waiting;
  }

  /** True when the tile can be drawn: loaded, empty, or given up on. */
  ready(tile: BuildingTile) {
    return (
      (tile.triangles === 0 && tile.lights === 0) ||
      this.resident.has(tile.key) ||
      this.failed.has(tile.key)
    );
  }

  /**
   * Lower priority loads first. A `background` load is for later, out of
   * view, so isn't counted as `loading`.
   */
  request(tile: BuildingTile, priority: number, background = false) {
    // Loaded but waiting on its siblings to be drawn: don't evict it, or
    // a view over budget would never finish loading.
    const entry = this.resident.get(tile.key);

    if (entry) entry.lastUsed = this.frame;

    if (this.ready(tile)) return;

    // Loading in the background, and now the view's waiting on it too.
    if (this.inFlight.has(tile.key)) {
      if (!background) this.inFlight.set(tile.key, false);

      return;
    }

    const pending = this.wanted.get(tile.key);

    if (!pending || priority < pending.priority) {
      this.wanted.set(tile.key, {
        tile,
        priority,
        background: background && (pending?.background ?? true),
      });
    } else if (!background) {
      pending.background = false;
    }
  }

  /** The tile's objects, if loaded; marks it as in use this frame. */
  use(tile: BuildingTile): TileObjects | undefined {
    const entry = this.resident.get(tile.key);

    if (entry) entry.lastUsed = this.frame;

    return entry;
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
    if (this.keepHidden) {
      object.visible = shown;
    } else if (!shown) {
      if (object.parent) this.group.remove(object);
    } else if (object.parent !== this.group) {
      this.group.add(object);
    }
  }

  /** Starts the most wanted loads and evicts. Call once per frame. */
  update() {
    const queue = [...this.wanted.values()].sort(
      (a, b) => a.priority - b.priority
    );

    this.waiting = 0;

    for (const { tile, background } of queue) {
      if (this.inFlight.size < this.maxInFlight) this.load(tile, background);
      else if (!background) this.waiting++;
    }

    this.wanted.clear();
    this.evict();
    this.frame++;
  }

  private async load(tile: BuildingTile, background: boolean) {
    this.inFlight.set(tile.key, background);

    try {
      const response = await fetch(this.index.url(tile));

      if (!response.ok) throw new Error(`${response.status}`);

      const { data: buildings, lights: data } = await decodeTile(
        await response.arrayBuffer(),
        tile,
        this.index.manifest
      );

      if (this.disposed) return;

      const object = new Group();
      let mesh: Mesh | undefined;
      let range: PoolRange | undefined;

      if (buildings && this.pool) {
        range = this.pool.add(buildings) ?? undefined;
      } else if (buildings) {
        mesh = createTileMesh(buildings, this.material);
        object.add(mesh);
      }

      const lights = data ? createLights(data, this.lightsMaterial) : undefined;

      if (lights) {
        lights.matrixAutoUpdate = false;
        object.add(lights);
      }

      object.matrixAutoUpdate = false;
      this.setup({ object, mesh, lights });

      // In the group only while shown (see show), unless kept in hidden.
      if (this.keepHidden) {
        object.visible = false;
        this.group.add(object);
      }

      this.resident.set(tile.key, {
        object,
        mesh,
        range,
        lights,
        level: tile.level,
        triangles: tile.triangles,
        lastUsed: this.frame,
      });
      this.residentTriangles += tile.triangles;
      this.version++;
    } catch (e) {
      console.warn(`buildings ${tile.key}: ${e}`);
      this.failed.add(tile.key);
    } finally {
      if (!this.inFlight.get(tile.key)) countLoaded();
      this.inFlight.delete(tile.key);
    }
  }

  private evict() {
    if (this.residentTriangles <= this.maxTriangles) return;

    const idle = [...this.resident].filter(
      ([, entry]) =>
        entry.lastUsed < this.frame && entry.level >= this.index.maxLevel
    );

    idle.sort(([, a], [, b]) => a.lastUsed - b.lastUsed);

    for (const [key, entry] of idle) {
      if (this.residentTriangles <= this.maxTriangles) break;
      this.remove(entry);
      this.resident.delete(key);
      this.residentTriangles -= entry.triangles;
    }
  }

  private remove({ object, mesh, range, lights }: TileObjects) {
    this.group.remove(object);
    mesh?.geometry.dispose();
    lights?.geometry.dispose();

    if (range) this.pool?.remove(range);
  }

  dispose() {
    this.disposed = true;

    for (const entry of this.resident.values()) this.remove(entry);
    this.resident.clear();
    this.pool?.dispose();
  }
}

export interface SelectOptions {
  /** Refine a tile when the camera is closer than its size times this. */
  lodFactor: number;
  /** Never refine past this level. */
  maxLevel?: number;
  /** Terrain height multiplier, for bounding boxes. */
  verticalScale: number;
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

function setBox(tile: BuildingTile, verticalScale: number) {
  const b = tile.bounds;
  box.min.set(b.minX, b.minGround * verticalScale - 50, b.minZ);
  box.max.set(b.maxX, b.maxGround * verticalScale + b.maxRel, b.maxZ);

  return box;
}

/**
 * Walks the tile tree from the coarsest level, choosing tiles to draw by
 * camera distance. A tile stays drawn until all of its children in view
 * have loaded, so buildings refine in place instead of blinking out.
 */
export function selectTiles(
  index: BuildingIndex,
  cache: BuildingCache,
  camera: Camera,
  { lodFactor, maxLevel = Infinity, verticalScale, wide = 1 }: SelectOptions,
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

  const inView = (tile: BuildingTile) =>
    frustum.intersectsBox(setBox(tile, verticalScale));

  const visit = (tile: BuildingTile) => {
    const distance = setBox(tile, verticalScale).distanceToPoint(
      cameraPosition
    );

    if (
      tile.children.length &&
      tile.level < maxLevel &&
      distance < index.tileSize(tile.level) * lodFactor
    ) {
      const children = tile.children.filter(inView);

      for (const child of children) {
        const d = setBox(child, verticalScale).distanceToPoint(cameraPosition);
        cache.request(child, child.level * 1e6 + d);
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
      if (!narrow.intersectsBox(setBox(tile, verticalScale))) beside.add(tile);
    }
  }

  return out;
}
