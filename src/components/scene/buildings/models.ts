import type { Bounds } from "../assets/packed";

// The buildings modelled by hand, as the city's tiles have them: each tile at
// each level has a file of those that stand in it beside its own, in place of
// the ones it leaves out (scripts/cities/wellington/buildings.ts). What there
// is of them up close, with the rooms behind their glass, is a file more.

/** How much of a mesh a building is. They're one after another in each. */
export type Count = [indices: number, corners: number];

export interface ModelPart {
  /** m from the tile's north-west corner, at sea level. */
  bounds: Bounds;
  /** Gone from this far off, m a pixel. */
  limit: number;
  /**
   * Its panes are solid from this far off, m a pixel, and clear from half as
   * far. None if there's no glass or nothing to see behind it.
   */
  open?: number;
  shell: Count;
  panes: Count;
  /** Which it is of the buildings in the tile above, if it's there too. */
  above?: number;
  /** Of what's in the file for up close, if it has any there. */
  whole?: { shell: Count; rooms: Count; panes: Count };
}

/** A tile's hand-made buildings, as the manifest has them. */
export interface ModelEntry {
  /** What they were made from, for the bake to know them by. */
  source: string;
  /** The file's, for its address, and that of what's for up close. */
  hash: string;
  closeUp?: string;
  /** In the scene. */
  bounds: Bounds;
  triangles: number;
}

export interface ModelsManifest {
  origin: [number, number];
  rootSize: number;
  /** By the tile they're in. */
  tiles: Record<string, ModelEntry>;
}

/** Each level's buildings are plainer than the last's, from the finest up. */
export const FINEST = 7;
const FROM = [0, 1.2, 2];

/**
 * How far off a level's buildings will do, m a pixel: by then the narrowest
 * faces they leave out are a quarter of a pixel wide.
 */
export const willDo = (level: number) => FROM[FINEST - level];

/** The names of the meshes in a tile's file, and in the one for up close. */
export const SHELL = "shell";
export const PANES = "panes";
export const ROOMS = "rooms";
