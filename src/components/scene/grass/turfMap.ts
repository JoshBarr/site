import { DataTexture, LinearFilter, RedFormat, Vector2 } from "three/webgpu";
import { uniform } from "three/tsl";
import type { Turf } from "./turf";

// A kilometre of the survey about the camera. The terrain fades its
// detail by 384 m, leaving 128 m to move before the next upload.
export const TURF_SPAN = 1024;

export function createTurfMap() {
  const width = TURF_SPAN / 2;
  const pixels = new Uint8Array(width * width);
  const map = new DataTexture(pixels, width, width, RedFormat);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  const centre = uniform(new Vector2());
  let last: Turf | undefined;

  function update(turf: Turf, x: number, z: number) {
    const at = centre.value;

    if (last === turf && Math.abs(x - at.x) < 128 && Math.abs(z - at.y) < 128)
      return;

    at.set(Math.round(x / 64) * 64, Math.round(z / 64) * 64);
    turf.paint(at.x - TURF_SPAN / 2, at.y - TURF_SPAN / 2, pixels, width);
    map.needsUpdate = true;
    last = turf;
  }

  return { map, centre, update };
}
