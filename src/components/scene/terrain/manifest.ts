// Mirrors the manifest written by scripts/terrain/build_tiles.py.

// Tiles can be served from elsewhere (e.g. Vercel Blob) without code changes.
export const TERRAIN_URL =
  process.env.NEXT_PUBLIC_TERRAIN_URL ?? "/terrain-baked";

// The sun uses the whole level, independent of the camera.
export const CASTER_LEVEL = 3;

interface TerrainPage {
  version: string;
  ranges: Record<string, [number, number]>;
}

export interface TerrainManifest {
  casterPages?: TerrainPage[];
  crs: string;
  /** Per-tile content hashes for the packed height and surface planes. */
  versions?: Record<string, string>;
  /** Ramp underpasses in the street bake. World x, z, unscaled level and half-width. */
  roadCuts?: [number, number, number, number][];
  origin: [number, number];
  rootSize: number;
  tileCells: number;
  apron: number;
  encoding: { offset: number; scale: number };
  levels: {
    level: number;
    resolution: number;
    /** [x0, x1, y0, y1], end-exclusive */
    range: [number, number, number, number];
    /** [x, y, minHeight, maxHeight] */
    tiles: [number, number, number, number][];
  }[];
  /** water.png: depth over the root in 8 bits; "sqrt" stores sqrt(depth / maxDepth). */
  water?: { size: number; maxDepth: number; encoding?: "linear" | "sqrt" };
  /**
   * landcover.png: fractions of forest, scrub and urban cover (R, G, B) over
   * NZTM bounds [west, south, east, north]. Row 0 is the north edge.
   */
  landcover?: {
    bounds: [number, number, number, number];
    size: [number, number];
  };
  /**
   * shore.png: signed distance to the shore, positive out to sea, around the
   * harbour: (v - 128) * unit metres. Sample (i, j) is `resolution` * i east
   * and * j south of `origin`, an NZTM easting and northing.
   */
  shore?: {
    origin: [number, number];
    resolution: number;
    size: [number, number];
    unit: number;
  };
}

export interface TileInfo {
  level: number;
  x: number;
  y: number;
  minHeight: number;
  maxHeight: number;
}

/**
 * A tile's key, as a number: Maps hash numbers without building a string,
 * and the terrain's walked by key a few thousand times a frame. Exact for
 * x and y under 2¹² (tiles 16 m across, the terrain's root being 65 km) and
 * levels under 2⁶, which keeps every key under 2³⁰: V8 holds those as they
 * are, where a bigger number's a new object on the heap for each lookup.
 */
export function tileKey(level: number, x: number, y: number) {
  return (level * 2 ** 12 + x) * 2 ** 12 + y;
}

/**
 * Lookup structure over the manifest. World frame: x = east, z = south,
 * metres from the manifest origin.
 */
export class TileIndex {
  readonly manifest: TerrainManifest;
  readonly maxLevel: number;
  readonly samples: number;
  private pages = new Map<
    string,
    { page: number; start: number; end: number }
  >();
  private tiles = new Map<number, TileInfo>();
  /** Each level's generated range, [x0, x1, y0, y1], by level. */
  private ranges: ([number, number, number, number] | undefined)[] = [];

  constructor(manifest: TerrainManifest) {
    this.manifest = manifest;
    manifest.casterPages?.forEach(({ ranges }, page) => {
      for (const [key, [start, end]] of Object.entries(ranges))
        this.pages.set(key, { page, start, end });
    });
    this.maxLevel = Math.max(...manifest.levels.map((l) => l.level));
    this.samples = manifest.tileCells + 1 + 2 * manifest.apron;

    for (const { level, tiles, range } of manifest.levels) {
      this.ranges[level] = range;

      for (const [x, y, minHeight, maxHeight] of tiles) {
        this.tiles.set(tileKey(level, x, y), {
          level,
          x,
          y,
          minHeight,
          maxHeight,
        });
      }
    }
  }

  get(level: number, x: number, y: number) {
    return this.tiles.get(tileKey(level, x, y));
  }

  tilesAt(level: number): TileInfo[] {
    const entry = this.manifest.levels.find((l) => l.level === level);

    return entry
      ? entry.tiles.flatMap(([x, y]) => this.get(level, x, y) ?? [])
      : [];
  }

  /** True when the level was generated over this tile's area. */
  inRange(level: number, x: number, y: number) {
    const range = this.ranges[level];

    if (!range) return false;
    const [x0, x1, y0, y1] = range;

    return x >= x0 && x < x1 && y >= y0 && y < y1;
  }

  tileSize(level: number) {
    return this.manifest.rootSize / 2 ** level;
  }

  /** World-space west/north corner of a tile. */
  tileOrigin(level: number, x: number, y: number): [number, number] {
    const size = this.tileSize(level);
    const half = this.manifest.rootSize / 2;

    return [-half + x * size, -half + y * size];
  }

  source(level: number, x: number, y: number) {
    const range = this.pages.get([level, x, y].join("/"));

    if (range)
      return {
        url:
          TERRAIN_URL +
          "/caster-" +
          range.page +
          ".bin?v=" +
          this.manifest.casterPages![range.page].version,
        range,
      };

    return { url: this.url(level, x, y) };
  }

  url(level: number, x: number, y: number) {
    const key = [level, x, y].join("/");

    return `${TERRAIN_URL}/${key}.webp?v=${this.manifest.versions?.[key] ?? "planes"}`;
  }
}

/** NZTM2000 easting/northing to world x/z. */
export function nztmToWorld(
  manifest: TerrainManifest,
  easting: number,
  northing: number
): [number, number] {
  return [easting - manifest.origin[0], -(northing - manifest.origin[1])];
}

export async function loadManifest(): Promise<TileIndex> {
  const response = await fetch(`${TERRAIN_URL}/manifest.json`);

  if (!response.ok) {
    throw new Error(`terrain manifest: ${response.status}`);
  }

  return new TileIndex(await response.json());
}

// The survey occasionally leaves a bridge in the bare-earth raster.
// Clear its footprint below the lower road before the CPU and GPU share
// these height samples. Include the apron so adjacent tiles agree.
export function clearUnderpasses(
  index: TileIndex,
  tile: TileInfo,
  heights: Uint8Array
) {
  const { roadCuts, apron, tileCells, encoding } = index.manifest;

  if (!roadCuts?.length) return;

  const size = index.tileSize(tile.level),
    step = size / tileCells;

  if (step > 4) return;
  const [west, north] = index.tileOrigin(tile.level, tile.x, tile.y);

  for (const [x, z, height, half] of roadCuts) {
    const reach = half + step + 1;

    if (
      x + reach < west - step ||
      x - reach > west + size + step ||
      z + reach < north - step ||
      z - reach > north + size + step
    )
      continue;

    const u = (x - west) / step + apron,
      v = (z - north) / step + apron;

    const radius = reach / step;

    const limit = Math.round(
      (height + encoding.offset - 0.15) * encoding.scale
    );

    for (
      let i = Math.max(0, Math.ceil(v - radius));
      i <= Math.min(index.samples - 1, v + radius);
      i++
    ) {
      for (
        let j = Math.max(0, Math.ceil(u - radius));
        j <= Math.min(index.samples - 1, u + radius);
        j++
      ) {
        if ((i - v) ** 2 + (j - u) ** 2 > radius * radius) continue;
        const k = 2 * (i * index.samples + j);

        if (((heights[k] << 8) | heights[k + 1]) <= limit) continue;
        heights[k] = limit >> 8;
        heights[k + 1] = limit & 255;
      }
    }
  }
}
