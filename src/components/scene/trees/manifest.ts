import type { TileIndex } from "../terrain/manifest";

// Mirrors the manifest written by scripts/trees/build_trees.py.

// Tiles can be served from elsewhere (e.g. Vercel Blob) without code changes.
export const TREES_URL = process.env.NEXT_PUBLIC_TREES_URL ?? "/trees";

/**
 * Bytes per tree: x, z, ground, height << 8 | radius, as u16s. The ground
 * word holds the tree's kind (species.ts) in its top `kindBits`, where the
 * build's decided it (scripts/trees/build_species.py).
 */
export const TREE_BYTES = 8;

export interface TreesManifest {
  attribution: string;
  /** Same world frame as the terrain. */
  origin: [number, number];
  rootSize: number;
  /** Terrain level the tiles are cut at. */
  level: number;
  /**
   * Cumulative fractions of each tile's trees per file. Trees are stored in
   * a weighted random order, so any prefix is an even thinning of the tile.
   */
  bands: number[];
  encoding: TreeEncoding;
  /** The kinds the build named, in species.ts's order. */
  kinds?: string[];
  /** Changes whenever the tiles are written, for their URLs. */
  version?: string;
  /** Cumulative record counts for tiles that lost records during preparation. */
  counts?: Record<string, number[]>;
  /** [x, y, count, minGround, maxGround, maxHeight] */
  tiles: [number, number, number, number, number, number][];
}

export interface TreeEncoding {
  /** metres = q / scale - offset, q the ground word's low bits. */
  ground: { offset: number; scale: number };
  heightStep: number;
  radiusStep: number;
  /** Top bits of the ground word holding the tree's kind; none if absent. */
  kindBits?: number;
}

/** The ground under a tree, metres, from its ground word. */
export function groundOf(word: number, encoding: TreeEncoding) {
  const q = word & (0xffff >> (encoding.kindBits ?? 0));

  return q / encoding.ground.scale - encoding.ground.offset;
}

/** A tree's kind as the build decided it, or null if it didn't. */
export function kindOf(word: number, encoding: TreeEncoding) {
  const bits = encoding.kindBits ?? 0;

  return bits ? word >> (16 - bits) : null;
}

export interface TreeTile {
  key: string;
  x: number;
  y: number;
  /** World x/z of the tile's north-west corner, and its side. */
  minX: number;
  minZ: number;
  size: number;
  count: number;
  /** DEM heights under its trees, metres, unscaled. */
  minGround: number;
  maxGround: number;
  maxHeight: number;
}

/** Index after a band's last tree. Must match band_end in the build. */
export function bandEnd(count: number, fraction: number) {
  return Math.min(count, Math.ceil(count * fraction));
}

export class TreeIndex {
  readonly manifest: TreesManifest;
  readonly tiles: TreeTile[];

  constructor(manifest: TreesManifest) {
    this.manifest = manifest;
    const size = manifest.rootSize / 2 ** manifest.level;
    const half = manifest.rootSize / 2;
    this.tiles = manifest.tiles.map(
      ([x, y, count, minGround, maxGround, maxHeight]) => ({
        key: `${x}/${y}`,
        x,
        y,
        minX: x * size - half,
        minZ: y * size - half,
        size,
        count,
        minGround,
        maxGround,
        maxHeight,
      })
    );
  }

  end(tile: TreeTile, band: number) {
    if (band < 0) return 0;

    return (
      this.manifest.counts?.[tile.key]?.[band] ??
      bandEnd(tile.count, this.manifest.bands[band])
    );
  }

  url({ key }: TreeTile, band: number) {
    const { version } = this.manifest;

    return `${TREES_URL}/pages/${version}/${band}/${key}.bin`;
  }
}

// Birds can mount after the first tree pages have already arrived.
const surveys = new WeakMap<TileIndex, Promise<TreeIndex>>();

export function loadTreeIndex(terrain: TileIndex) {
  let survey = surveys.get(terrain);

  if (!survey) {
    survey = fetchIndex().catch((error) => {
      surveys.delete(terrain);
      throw error;
    });
    surveys.set(terrain, survey);
  }

  return survey;
}

async function fetchIndex(): Promise<TreeIndex> {
  const response = await fetch(`${TREES_URL}/pages/manifest.json`);

  if (!response.ok) throw new Error(`trees manifest: ${response.status}`);

  return new TreeIndex(await response.json());
}
