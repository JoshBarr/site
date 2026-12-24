import { shaderHash } from "../shaderHash";
import type { TreeEncoding } from "./manifest";
import {
  BROAD_UNDER,
  MAHOE,
  PINE,
  PINE_FROM,
  POHUTUKAWA,
  VARIANTS,
} from "./species";
import { switchedOff } from "../stats";

const f32 = Math.fround;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Whether the trees are the kinds the build decided (build_species.py): when
 * their tiles carry them, and not under `?off=treespecies`, which goes back
 * to every tree's kind from its proportions alone.
 */
export function bakedKinds(encoding: TreeEncoding) {
  return (
    !!encoding.kindBits &&
    !(typeof location !== "undefined" && switchedOff("treespecies"))
  );
}

/** `?treekind=3` makes every tree that kind, to look at one. */
export const FORCED_KIND = (() => {
  if (typeof location === "undefined") return null;
  const value = new URLSearchParams(location.search).get("treekind");

  return value === null ? null : Number(value);
})();

/**
 * The kind and shape of the tree whose record has `xq` and `zq` (its place
 * in its tile as stored, 0..65535), `height` m tall with a crown of `radius`
 * m: `baked` if the build decided it, else from its proportions, as the
 * impostors' shader works it out (octMaterial.ts) and the build's fallback
 * does.
 */
export function speciesOf(
  xq: number,
  zq: number,
  height: number,
  radius: number,
  baked: number | null = null
) {
  const seed = shaderHash(f32(xq + f32(shaderHash(zq) * 1e6)));
  const key = f32(seed * 1e6);
  const random = (n: number) => shaderHash(f32(key + n));
  let kind = FORCED_KIND ?? baked;

  if (kind === null) {
    const slim =
      (height / Math.max(radius * 2, 0.5)) * mix(0.8, 1.25, random(1));

    kind = slim > PINE_FROM ? PINE : slim < BROAD_UNDER ? POHUTUKAWA : MAHOE;
  }

  const variant = Math.min(Math.floor(random(9) * VARIANTS), VARIANTS - 1);

  return { kind, variant, key };
}
