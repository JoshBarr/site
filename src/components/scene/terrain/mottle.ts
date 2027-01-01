import { RedFormat, type Texture } from "three/webgpu";
import { texture } from "three/tsl";

/**
 * The ground's blotches at `at`, 0..1: from the map of them alone, or from the
 * detail map's alpha, which is the same. The aerodrome's ground reads the
 * second, since it has no texture to spare for the first.
 */
export function mottle(map: Texture, at): any {
  const seen = texture(map, at);

  return map.format === RedFormat ? seen.r : seen.a;
}
