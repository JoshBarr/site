import type { TileIndex } from "../terrain/manifest";

// Mirrors the published manifest from scripts/buildings/bake.mjs.

// Tiles can be served from elsewhere (e.g. Vercel Blob) without code changes.
const BUILDINGS_URL =
  process.env.NEXT_PUBLIC_BUILDINGS_URL ?? "/buildings-baked";

interface EncodedRange {
  min: number;
  range: number;
}

export interface LandmarkMap {
  x0: number;
  z0: number;
  width: number;
  height: number;
  texel: number;
  /** World-aligned, nonempty runs of [first, end, packed RGBA]. */
  runs: number[];
  /** Landmark IDs by level/x/y, for the detailed material selection. */
  tiles: Record<string, string[]>;
}

interface BuildingPage {
  file: string;
  kind: "shell" | "lights";
  hash: number;
  bytes: number;
  ranges: [key: string, offset: number, length: number][];
}

interface Slice {
  page: number;
  offset: number;
  length: number;
  bytes: number;
}

export interface BuildingsManifest {
  pages?: BuildingPage[];
  landmarks?: LandmarkMap;
  attribution: string;
  /** Same world frame as the terrain. */
  origin: [number, number];
  rootSize: number;
  encoding: { rel: EncodedRange; ground: EncodedRange };
  levels: {
    level: number;
    /** Roof simplification tolerance, metres. */
    error: number;
    /**
     * [x, y, minX, minZ, maxX, maxZ, minGround, maxGround, maxRel,
     * triangles, bytes, lights, windowWall, hash, optional windows hash]
     */
    tiles: number[][];
  }[];
}

/**
 * One tile of buildings, or a placeholder where a coarse level kept none of
 * the buildings its children have.
 */
export interface BuildingTile {
  key: string;
  level: number;
  x: number;
  y: number;
  /** World x/z of what this tile draws; quantised positions span it. */
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  /** DEM heights under its buildings, metres, unscaled. */
  minGround: number;
  maxGround: number;
  /** Tallest building above its ground. */
  maxRel: number;
  triangles: number;
  /** File size for independent tiles, or decoded bytes before skyline grouping. */
  bytes: number;
  /** Buildings drawn as a point of light: the ones this level leaves out. */
  lights: number;
  /** Wall with windows on buildings under the tile, m². */
  windowWall: number;
  /**
   * Content hash for independent tile URLs and matching window layouts.
   * A shared page has its own hash.
   */
  hash: number;
  windows?: number;
  /** Shared skyline shell or a light-only tile. */
  page?: Slice;
  /** Additional point lights for a skyline tile with geometry. */
  night?: Slice;
  /** Extent of this tile and everything under it, for culling and LOD. */
  bounds: {
    minX: number;
    minZ: number;
    maxX: number;
    maxZ: number;
    minGround: number;
    maxGround: number;
    maxRel: number;
  };
  children: BuildingTile[];
}

export class BuildingIndex {
  readonly manifest: BuildingsManifest;
  /** Coarsest level's tiles. */
  readonly roots: BuildingTile[];
  readonly maxLevel: number;

  constructor(
    manifest: BuildingsManifest,
    /** Tiles to have from TRIAL_URL instead, by key (?realfronts). */
    private readonly trial: ReadonlySet<string> = new Set()
  ) {
    this.manifest = manifest;
    const levels = [...manifest.levels].sort((a, b) => a.level - b.level);
    this.maxLevel = levels[levels.length - 1].level;

    const byLevel = levels.map(
      ({ level, tiles }) =>
        new Map(
          tiles.map((entry) => {
            const tile = createTile(level, entry);

            return [tile.key, tile];
          })
        )
    );

    // Pages only address the coarsest level. Empty parents can contain
    // just lights, in which case the ordinary daylight skip still applies.
    manifest.pages?.forEach(({ kind, ranges, bytes }, page) => {
      for (const [key, offset, length] of ranges) {
        const tile = byLevel[0].get(key);

        if (!tile || offset < 0 || length <= 0 || offset + length > bytes)
          throw Error("Bad skyline range " + key);
        const slice = { page, offset, length, bytes };

        if (kind === "lights" && tile.triangles) tile.night = slice;
        else tile.page = slice;
      }
    });

    // Link each level to the one above, adding placeholders where the
    // coarser level has nothing.
    for (let i = levels.length - 1; i > 0; i--) {
      const shift = levels[i].level - levels[i - 1].level;
      const parents = byLevel[i - 1];

      for (const tile of byLevel[i].values()) {
        const x = tile.x >> shift;
        const y = tile.y >> shift;
        const key = `${levels[i - 1].level}/${x}/${y}`;
        let parent = parents.get(key);

        if (!parent) {
          parent = createPlaceholder(levels[i - 1].level, x, y, tile);
          parents.set(key, parent);
        }

        parent.children.push(tile);
      }
    }

    this.roots = [...byLevel[0].values()];
    this.roots.forEach(growBounds);
  }

  windowsUrl({ key, windows }: BuildingTile) {
    return this.root(key) + "/" + key + ".win?v=" + windows!.toString(36);
  }

  private root(key: string) {
    return this.trial.has(key) ? TRIAL_URL : BUILDINGS_URL;
  }

  tileSize(level: number) {
    return this.manifest.rootSize / 2 ** level;
  }

  /**
   * Versioned by what the manifest says of the tile: tiles are cached for
   * an hour and served stale for a day after (next.config.ts), so a
   * rebuilt one needs a new URL to be seen. Unchanged tiles keep theirs.
   */
  url(tile: BuildingTile, slice = tile.page) {
    if (slice) {
      const page = this.manifest.pages![slice.page];

      return BUILDINGS_URL + "/" + page.file + "?v=" + page.hash.toString(36);
    }

    const { level, x, y, triangles, bytes, lights, hash } = tile;

    return `${this.root(tile.key)}/${level}/${x}/${y}.bin?v=${triangles}.${bytes}.${lights}.${hash.toString(36)}`;
  }
}

function createTile(level: number, entry: number[]): BuildingTile {
  const [
    x,
    y,
    minX,
    minZ,
    maxX,
    maxZ,
    minGround,
    maxGround,
    maxRel,
    triangles,
    bytes = 0,
    lights = 0,
    windowWall = 0,
    hash = 0,
    windows,
  ] = entry;

  const own = { minX, minZ, maxX, maxZ, minGround, maxGround, maxRel };

  return {
    key: `${level}/${x}/${y}`,
    level,
    x,
    y,
    ...own,
    triangles,
    bytes,
    lights,
    windowWall,
    hash,
    windows,
    bounds: { ...own },
    children: [],
  };
}

function createPlaceholder(
  level: number,
  x: number,
  y: number,
  child: BuildingTile
): BuildingTile {
  const tile = createTile(level, [x, y, 0, 0, 0, 0, 0, 0, 0, 0]);
  tile.bounds = { ...child.bounds };

  return tile;
}

/** Widens each tile's bounds to cover its descendants. */
function growBounds(tile: BuildingTile) {
  for (const child of tile.children) {
    growBounds(child);
    const b = tile.bounds;
    const c = child.bounds;
    b.minX = Math.min(b.minX, c.minX);
    b.minZ = Math.min(b.minZ, c.minZ);
    b.maxX = Math.max(b.maxX, c.maxX);
    b.maxZ = Math.max(b.maxZ, c.maxZ);
    b.minGround = Math.min(b.minGround, c.minGround);
    b.maxGround = Math.max(b.maxGround, c.maxGround);
    b.maxRel = Math.max(b.maxRel, c.maxRel);
  }
}

// Birds and buildings mount at different stages of the same scene.
const surveys = new WeakMap<TileIndex, Promise<BuildingIndex>>();

export function loadBuildingIndex(terrain: TileIndex) {
  let pending = surveys.get(terrain);

  if (!pending) {
    pending = readIndex().catch((error) => {
      surveys.delete(terrain);
      throw error;
    });
    surveys.set(terrain, pending);
  }

  return pending;
}

async function readIndex(): Promise<BuildingIndex> {
  const response = await fetch(`${BUILDINGS_URL}/manifest.json`);

  if (!response.ok) {
    throw new Error(`buildings manifest: ${response.status}`);
  }

  const manifest = await response.json();

  if (manifest.format !== "BLD4" || manifest.compression !== "br")
    throw Error(
      "Expected prepared buildings. Publish the output of npm run bake:buildings."
    );

  if (new URLSearchParams(location.search).has("realfronts"))
    return withTrial(manifest);

  return new BuildingIndex(manifest);
}

/**
 * A trial (?realfronts): Wellington City with the windows, doors, garages and
 * verandahs its walls really have (scripts/buildings/fronts/bake.mjs), in
 * place of the same finest tiles. It began in Newtown.
 */
const TRIAL_URL = "/buildings-newtown";

async function withTrial(manifest: BuildingsManifest) {
  const response = await fetch(TRIAL_URL + "/tiles.json");

  if (!response.ok) throw Error("trial tiles: " + response.status);
  const rows: number[][] = await response.json();
  const own = new Map(rows.map((row) => [`7/${row[0]}/${row[1]}`, row]));

  const levels = manifest.levels.map((l) => ({
    ...l,
    tiles: l.tiles.map(
      (row) => own.get(`${l.level}/${row[0]}/${row[1]}`) ?? row
    ),
  }));

  return new BuildingIndex({ ...manifest, levels }, new Set(own.keys()));
}
