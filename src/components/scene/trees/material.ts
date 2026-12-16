import { type Node, Vector2, Vector3 } from "three/webgpu";
import {
  clamp,
  float,
  floor,
  hash,
  max,
  min,
  mix,
  pow,
  select,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import { VERTICAL_SCALE } from "../terrain/scale";
import { treeLOD } from "./lod";
import type { TreesManifest } from "./manifest";

/** Where the camera is; the LOD follows it in the shadow pass too. */
export const treeViewer = uniform(new Vector3());

/**
 * Every tree is drawn this close; further out, a share falling with the
 * square of distance (so trees per pixel stay steady), out to the far limit.
 */
export const DESKTOP_FULL_DISTANCE = 2500;
export const treeFullDistance = uniform(DESKTOP_FULL_DISTANCE);
export const treeMaxDistance = uniform(20_000);

/** The 3D models finish fading into the impostors at this distance. */
export const DESKTOP_NEAR_DISTANCE = 200;
export const treeNearDistance = uniform(DESKTOP_NEAR_DISTANCE);

/** Wind, m/s, x east and z south. */
export const treeWind = uniform(new Vector2());

/** How far thinned crowns grow to fill in for the trees they stand for. */
const FILL_MAX = 1.6;

/** Share of a tile's trees drawn at a distance, for the CPU's counts. */
export function drawnShare(distance: number) {
  if (distance >= treeMaxDistance.value) return 0;
  const ratio = treeFullDistance.value / Math.max(distance, 1);

  return Math.min(ratio * ratio, 1);
}

/** Model browser draws have a local eye and a virtual projection.
 * The live scene always uses the camera's distance to the packed root. */
export interface TreeInspection {
  eye: Node<"vec3">;
  sun: Node<"vec3">;
  distance: Node<"float">;
  mipDistance: Node<"float">;
  share: Node<"float">;
  forced: boolean;
}

/**
 * One tree from its packed record: where it stands, how big, its random
 * numbers and its crown's proportions. `tile` is (minX, minZ, size, count)
 * with the sine of the rotation in place of count for near models;
 * `rank` its place in the tile's order, 0..1, or 0 to keep it whatever the
 * distance (near trees are all inside the full distance).
 */
export function decodeTree(
  { encoding }: Pick<TreesManifest, "encoding">,
  tile: any,
  tree: any,
  rank: any,
  near: boolean,
  fixed = false,
  inspection?: TreeInspection
) {
  const x = tile.x.add(tree.x.mul(tile.z));
  const z = tile.y.add(tree.y.mul(tile.z));

  // The ground word: the tree's kind in its top bits, if the build stored
  // one (manifest.ts groundOf, kindOf), the ground's height under them.
  const word = tree.z.mul(65535).add(0.5).floor();
  const below = 2 ** (16 - (encoding.kindBits ?? 0));
  const kind = floor(word.div(below));

  const ground = word
    .sub(kind.mul(below))
    .div(encoding.ground.scale)
    .sub(encoding.ground.offset);

  const packed = tree.w.mul(65535).add(0.5).floor();
  const high = floor(packed.div(256));
  let height: any = high.mul(encoding.heightStep);
  let radius: any = packed.sub(high.mul(256)).mul(encoding.radiusStep);

  // To the whole numbers they're stored as: the hash cuts a seed down to
  // one, and a little under would be the number before. crown.ts works the
  // same tree out from these, for what sits on it.
  const xq = tree.x.mul(65535).add(0.5).floor();
  const zq = tree.y.mul(65535).add(0.5).floor();
  const seed = hash(xq.add(hash(zq).mul(1e6)));
  const random = (k: number) => hash(seed.mul(1e6).add(k));

  // Thin out with distance: this tree's rank in its tile's order against the
  // share drawn where it stands; the last of them shrink away, not pop.
  const base = vec3(x, ground.mul(VERTICAL_SCALE), z);
  const distance = inspection?.distance ?? base.sub(treeViewer).length();
  const ratio = treeFullDistance.div(max(distance, 1));
  const density = ratio.mul(ratio);

  const drawn = min(density, 1).mul(
    smoothstep(treeMaxDistance, treeMaxDistance.mul(0.8), distance)
  );

  // Keep both representations at their true size during the handover.
  // Fully hidden cards collapse before rasterisation. The CPU culls
  // the models beyond the far end of the overlap.
  const cardShare =
    inspection?.share ?? treeLOD.cardShare(distance, treeNearDistance);

  // Where every tree's drawn, none of them shrink: the edge they shrink
  // under is past the last of them by the time the thinning's a little way
  // off, so a tile's last trees don't stand small until they're models.
  const edge = drawn.mul(clamp(density, 1, 1.25));
  const kept = smoothstep(edge, edge.mul(0.8), rank);

  // Enlarge the remaining trees slightly as the forest thins.
  const fill = clamp(pow(max(drawn, 1e-3), -0.2), 1, FILL_MAX).mul(kept);

  // The world shadow cache gives a resident tree one silhouette
  // regardless of the current camera representation or thinning rank.
  if (!fixed && !inspection) {
    const size = near ? fill : select(cardShare.greaterThan(0), fill, float(0));
    radius = radius.mul(size);
    height = height.mul(size);
  }

  // Fallback species selection uses the crown proportions.
  const slender = height.div(max(radius.mul(2), 0.5));
  const slim = slender.mul(mix(0.8, 1.25, random(1)));
  const turn = random(3).mul(Math.PI * 2);

  return {
    base,
    distance,
    cardShare,
    height,
    radius,
    kind,
    slim,
    seed,
    random,
    turn,
  };
}
