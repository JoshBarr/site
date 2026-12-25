import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
} from "three/webgpu";
import { random } from "../random";

/** A few neighbouring tufts seen side on. Keep the roots below ground so
 * the card meets the hill even on the coarser height grid. */
export function clumpTexture() {
  const width = 128;
  const height = 64;
  const data = new Uint8Array(width * height * 4);

  // Mipmaps average colour independently of coverage. Leave grass tone
  // in the gaps so the thin tips don't acquire dark outlines.
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 164;
    data[i + 1] = data[i + 2] = 128;
  }

  let seed = 0;
  const next = () => random(seed++);

  // Short blades fill the gaps between tufts without closing up the tips.
  const tall = 50;
  const short = 32;

  for (let i = 0; i < tall + short; i++) {
    const low = i >= tall;

    const root = low
      ? 0.5 + (next() - 0.5) * 0.62
      : 0.5 + ((i % 3) - 1) * 0.14 + (next() - 0.5) * 0.16;

    const lean = (next() - 0.5) * (low ? 0.34 : 0.52);

    const top =
      height *
      (low
        ? 0.36 + next() * 0.27
        : 0.58 + next() * 0.4 - 0.45 * Math.abs(lean));

    const tone = 0.56 + 0.44 * next();
    // The blade's tilt about the normal of the hill.
    const east = next() * 255;
    const south = next() * 255;
    const thickness = 0.83 + 0.55 * next();

    for (let y = 0; y < top; y++) {
      const t = y / top;
      const x = (root + lean * t * t) * width;
      const radius = thickness * (1 - t * t) * Math.min(1, t * 2.5);

      for (let j = Math.ceil(x - radius); j <= x + radius; j++) {
        const at = (y * width + j) * 4;

        if (low && data[at + 3]) continue;

        data[at] = 255 * tone * (0.36 + 0.64 * t);
        data[at + 1] = east;
        data[at + 2] = south;
        data[at + 3] = 255;
      }
    }
  }

  const map = new DataTexture(data, width, height);
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;

  return map;
}
