// The kinds are the trees Wellington's hills and streets are mostly made of,
// by the council's and the Botanical Society's accounts, not by a count:
// māhoe, which the regenerating bush is; the pines and macrocarpa planted
// over the Town Belt; and pōhutukawa, down the streets and round the coast.
// The lidar doesn't say which tree is which. The build decides
// (scripts/trees/build_species.py): from the land cover, kānuka over
// mānuka/kānuka and scrub land and tree ferns among native forest's small
// trees, and from OpenStreetMap's tagged trees, Norfolk Island pines and
// the rest by name. Some are traced by hand: scripts/trees/traced.json. The
// palms all are, as nothing the build reads has them. Otherwise a tree's the
// kind its proportions fit: tall and narrow a pine, wider than it's tall a
// pōhutukawa, the rest māhoe.

export type Detail = "close" | "mid" | "far" | "bake";

export interface TreeModel {
  /** Position and normal, three components per vertex. */
  at: Float32Array;
  facing: Float32Array;
  /** Shaded albedo, sway and flutter. */
  paint: Float32Array;
  /** Texture coordinates and bark or leaf layer in foliage.ts. */
  skin: Float32Array;
  index: Uint32Array;
  /** Number of stem indices before the double-sided leaf cards. */
  solid: number;
}

export interface Species {
  name: string;
  /** Crown radius of a tree one unit tall. */
  aspect: number;
  /** Nothing on the tree is further from its axis, units. */
  girth: number;
}

export const MAHOE = 0;
export const PINE = 1;
export const POHUTUKAWA = 2;
export const KANUKA = 3;
export const FERN = 4;
export const NORFOLK = 5;
export const RADIATA = 6;
export const MACROCARPA = 7;
export const RIMU = 8;
export const POPLAR = 9;
export const DATE_PALM = 10;
export const NIKAU = 11;

/** In the order the build numbers them (build_species.py). */
export const SPECIES: Species[] = [
  { name: "māhoe", aspect: 0.4, girth: 0.46 },
  { name: "pine", aspect: 0.22, girth: 0.26 },
  { name: "pōhutukawa", aspect: 0.75, girth: 0.85 },
  { name: "kānuka", aspect: 0.32, girth: 0.36 },
  { name: "tree fern", aspect: 0.42, girth: 0.5 },
  { name: "Norfolk Island pine", aspect: 0.28, girth: 0.32 },
  { name: "mature radiata", aspect: 0.24, girth: 0.28 },
  { name: "macrocarpa", aspect: 0.49, girth: 0.56 },
  { name: "rimu", aspect: 0.29, girth: 0.34 },
  { name: "poplar", aspect: 0.16, girth: 0.19 },
  { name: "date palm", aspect: 0.46, girth: 0.53 },
  { name: "nīkau", aspect: 0.27, girth: 0.31 },
];

/** Distinct shapes per species. */
export const VARIANTS = 2;

/**
 * A tree is a pine when it's this many times taller than its crown is wide
 * (with each tree's own leeway), and a pōhutukawa under the other.
 */
export const PINE_FROM = 1.95;
export const BROAD_UNDER = 0.9;

/** Stems start this far under the ground, units. */
export const STEM_ROOT = 0.06;
