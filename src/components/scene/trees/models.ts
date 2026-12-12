import { leafyTree } from "./leafy";
import { type Detail, lumpyTree, type TreeModel } from "./species";

// The default models and the compressed atlas both use leafy trees.
// Keep the older crowns available for comparisons. This module also runs
// in the atlas worker and offline baker, so avoid importing the scene UI.
export const LEAFY =
  typeof location === "undefined" ||
  !new URLSearchParams(location.search)
    .get("off")
    ?.split(",")
    .includes("leafy");

/** The details the scene draws of either, nearest first. */
export function drawnDetails(leafy: boolean): Detail[] {
  return leafy ? ["close", "mid", "far"] : ["close", "mid"];
}

/** The tree of a kind and shape at a detail, a unit tall on the origin. */
export function buildTree(
  kind: number,
  variant: number,
  detail: Detail,
  leafy: boolean
): TreeModel {
  return leafy
    ? leafyTree(kind, variant, detail)
    : lumpyTree(kind, variant, detail);
}
