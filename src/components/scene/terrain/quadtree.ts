import { Box3, Camera, Frustum, Matrix4, Vector3 } from "three/webgpu";
import { Demand } from "../world/residency";
import { type TerrainManifest, TileIndex, TileInfo } from "./manifest";
import { VERTICAL_SCALE } from "./scale";
import { TileCache } from "./TileCache";

/** One terrain patch to draw, and where its heights come from. */
export interface DrawNode {
  originX: number;
  originZ: number;
  size: number;
  level: number;
  slot: number;
  /** Patch position and scale within the source tile, in 0..1. */
  u0: number;
  v0: number;
  uvScale: number;
}

export interface SelectOptions {
  /** Split when the camera is closer than size * lodFactor. */
  lodFactor: number;
  maxNodes: number;
  /** Quads per patch side. */
  gridSize: number;
  /** Never split below this level. */
  maxLevel?: number;
  /** Skip frustum culling, e.g. when drawing for a mirrored camera. */
  frustumCulled?: boolean;
  /** When false, only draw from tiles already loaded; never fetch. */
  request?: boolean;
  /**
   * Tiles whose ground is all under this height (m, before the vertical
   * scale) are left out, and never fetched: sea floor too deep to show.
   */
  below?: number;
}

const box = new Box3();
const frustum = new Frustum();
const projScreen = new Matrix4();
const cameraPosition = new Vector3();

/** The skirt extends this fraction of a patch's width below its edge. */
export const SKIRT = 0.05;

/**
 * The reflection draws with a different lens and eye from the one that
 * chose the detail levels. Keep the full selection resident across turns,
 * and filter it only when the mirror actually renders.
 */
export function mirrorPatches(
  camera: Camera,
  nodes: readonly DrawNode[],
  { offset, scale }: TerrainManifest["encoding"],
  out: DrawNode[]
) {
  projScreen.multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse
  );
  frustum.setFromProjectionMatrix(projScreen, camera.coordinateSystem);
  out.length = 0;

  // The patch may still be borrowing a coarser tile. Enclose every height
  // its two bytes can encode, with a metre of slack for rounding.
  const bottom = -offset * VERTICAL_SCALE - 1;
  const top = (65535 / scale - offset) * VERTICAL_SCALE + 1;

  for (const node of nodes) {
    const { originX, originZ, size } = node;
    box.min.set(originX, bottom - size * SKIRT, originZ);
    box.max.set(originX + size, top, originZ + size);

    if (frustum.intersectsBox(box)) out.push(node);
  }
}

/**
 * Adds a patch drawn from `data`, or the best loaded ancestor until it
 * arrives.
 */
function pushNode(
  index: TileIndex,
  cache: TileCache,
  level: number,
  x: number,
  y: number,
  data: TileInfo,
  out: DrawNode[]
) {
  let source: TileInfo | undefined = data;
  let slot = cache.use(source);

  while (slot === undefined && source.level > 0) {
    source = index.get(source.level - 1, source.x >> 1, source.y >> 1);

    if (!source) return -1;
    slot = cache.use(source);
  }

  if (slot === undefined) return -1;

  const f = 2 ** (level - source.level);
  // As index.tileOrigin, without an array a patch.
  const size = index.tileSize(level);
  const half = index.manifest.rootSize / 2;
  out.push({
    originX: -half + x * size,
    originZ: -half + y * size,
    size,
    level,
    slot,
    u0: (x - source.x * f) / f,
    v0: (y - source.y * f) / f,
    uvScale: 1 / f,
  });

  return source.level;
}

/**
 * Every tile at one level, regardless of camera: for things that need a
 * fixed view of the whole map, like a shadow map.
 */
export function selectLevel(
  index: TileIndex,
  cache: TileCache,
  level: number,
  out: DrawNode[]
) {
  out.length = 0;

  for (const tile of index.tilesAt(level)) {
    // After everything the camera needs.
    cache.request(tile, 1e9 + level, Demand.Secondary);
    pushNode(index, cache, level, tile.x, tile.y, tile, out);
  }

  return out;
}

/**
 * Walks the tile quadtree from the root, picking a patch per area based on
 * camera distance. Patches use the best loaded ancestor's heights until their
 * own tile arrives, so the terrain refines progressively instead of popping in.
 */
export function selectNodes(
  index: TileIndex,
  cache: TileCache,
  camera: Camera,
  {
    lodFactor,
    maxNodes,
    gridSize,
    maxLevel = Infinity,
    frustumCulled = true,
    request = true,
    below = -Infinity,
  }: SelectOptions,
  out: DrawNode[]
) {
  out.length = 0;
  camera.getWorldPosition(cameraPosition);
  projScreen.multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse
  );
  frustum.setFromProjectionMatrix(projScreen, camera.coordinateSystem);

  const half = index.manifest.rootSize / 2;

  const setBox = (level: number, x: number, y: number, data: TileInfo) => {
    // As index.tileOrigin, without an array a tile.
    const size = index.tileSize(level);
    const ox = -half + x * size;
    const oz = -half + y * size;
    box.min.set(ox, data.minHeight * VERTICAL_SCALE, oz);
    box.max.set(
      ox + size,
      Math.max(data.maxHeight, 0) * VERTICAL_SCALE,
      oz + size
    );
  };

  const draw = (level: number, x: number, y: number, data: TileInfo) => {
    return out.length < maxNodes
      ? pushNode(index, cache, level, x, y, data, out)
      : Infinity;
  };

  // Patches keep splitting past the finest data until their vertices are as
  // dense as its samples, so coastlines follow the data, not the patch grid.
  const extraLevels = Math.log2(index.manifest.tileCells / gridSize);

  /**
   * `borrowed` is set when the patch has no tile of its own and is drawn from
   * an ancestor's data. Return the coarsest source actually drawn below
   * here (-1 for a hole, Infinity for a culled branch). Only request a
   * fallback while it can improve a patch. Otherwise an evicted parent
   * would be fetched again even with every visible child resident.
   */
  const visit = (
    level: number,
    x: number,
    y: number,
    borrowed?: TileInfo
  ): number => {
    const tile = borrowed ?? index.get(level, x, y);

    if (!tile || tile.maxHeight < below) return Infinity;

    setBox(level, x, y, tile);

    if (frustumCulled && !frustum.intersectsBox(box)) return Infinity;

    const distance = box.distanceToPoint(cameraPosition);

    const source =
      level >= maxLevel || distance > index.tileSize(level) * lodFactor
        ? draw(level, x, y, tile)
        : split(level, x, y, tile, !!borrowed);

    if (request && !borrowed && source < level) {
      cache.request(
        tile,
        level * 1e6 + distance,
        source < 0 ? Demand.Coverage : Demand.Detail
      );
    }

    return source;
  };

  const split = (
    level: number,
    x: number,
    y: number,
    tile: TileInfo,
    borrowed: boolean
  ) => {
    const next = level + 1;
    // The four children, k = 0..3: x * 2 + (k & 1), y * 2 + (k >> 1).
    let finerData = false;

    if (!borrowed && next <= index.maxLevel) {
      for (let k = 0; k < 4 && !finerData; k++) {
        finerData = index.inRange(next, x * 2 + (k & 1), y * 2 + (k >> 1));
      }
    }

    if (!finerData && level >= tile.level + extraLevels) {
      return draw(level, x, y, tile);
    }

    let source = Infinity;

    for (let k = 0; k < 4; k++) {
      const cx = x * 2 + (k & 1);
      const cy = y * 2 + (k >> 1);

      // A missing tile inside the generated range is all sea.
      const parent =
        !finerData || !index.inRange(next, cx, cy) ? tile : undefined;

      source = Math.min(source, visit(next, cx, cy, parent));
    }

    return source;
  };

  visit(0, 0, 0);

  return out;
}
