import { shaderHash } from "./crown";
import {
  BROAD_UNDER,
  MAHOE,
  PINE,
  PINE_FROM,
  POHUTUKAWA,
  VARIANTS,
} from "./species";

const f32 = Math.fround;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The kind and shape of the tree whose record has `xq` and `zq` (its place
 * in its tile as stored, 0..65535), `height` m tall with a crown of `radius`
 * m: as the impostors' shader works it out (octMaterial.ts).
 */
export function speciesOf(
  xq: number,
  zq: number,
  height: number,
  radius: number
) {
  const seed = shaderHash(f32(xq + f32(shaderHash(zq) * 1e6)));
  const random = (n: number) => shaderHash(f32(f32(seed * 1e6) + n));
  const slim = (height / Math.max(radius * 2, 0.5)) * mix(0.8, 1.25, random(1));

  const kind =
    slim > PINE_FROM ? PINE : slim < BROAD_UNDER ? POHUTUKAWA : MAHOE;

  const variant = Math.min(Math.floor(random(9) * VARIANTS), VARIANTS - 1);

  return { kind, variant };
}
