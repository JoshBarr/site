import { pilotAsset } from "../streetPilot";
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
  /** Indices in the original band order, from traffic/clearance.mjs. */
  roadExclusions?: Record<string, number[]>;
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

  /**
   * Versioned by the tile's tree count and the build's version: tiles are
   * cached for an hour and served stale for a day after (next.config.ts),
   * so a rebuilt one needs a new URL to be seen.
   */
  url({ x, y, count }: TreeTile, band: number) {
    const { version } = this.manifest;

    return `${TREES_URL}/${band}/${x}/${y}.bin?v=${count}${version ? `.${version}` : ""}`;
  }
}

export async function loadTreeIndex(): Promise<TreeIndex> {
  const response = await fetch(pilotAsset(`${TREES_URL}/manifest.json`));

  if (!response.ok) throw new Error(`trees manifest: ${response.status}`);

  return new TreeIndex(await response.json());
}

/** Filter after validating the original band length, before either
 * the close models or impostors see these records. */
export function clearRoads(
  data: Uint16Array<ArrayBuffer>,
  start: number,
  indices?: number[]
) {
  if (!indices?.length) return data;

  let write = 0,
    read = 0;

  for (const n of indices) {
    const offset = (n - start) * 4;

    if (offset < 0) continue;

    if (offset >= data.length) break;
    data.copyWithin(write, read, offset);
    write += offset - read;
    read = offset + 4;
  }

  data.copyWithin(write, read);

  return data.subarray(0, write + data.length - read);
}
