// Generates the buildings' tiling weathering noise off the main thread.
// Request: { size, cells }
// Response: { data: Uint8Array (size³, one byte a texel: 0.5 + noise / 2) }

import { perlin } from "../noise";

/**
 * perlin()'s gradients are spread through a cube; mx_noise_float's, which
 * the walls were shaded with, lie along a cube's edges and so are longer.
 * Times this, the two have the same spread (measured: rms 0.191 and 0.266).
 */
const AS_MATERIALX = 1.39;

function generate(size: number, cells: number) {
  const data = new Uint8Array(size * size * size);
  const scale = cells / size;

  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // A texel's value is its centre's, as the GPU reads it.
        const noise =
          perlin(
            (x + 0.5) * scale,
            (y + 0.5) * scale,
            (z + 0.5) * scale,
            cells,
            71
          ) * AS_MATERIALX;

        data[(z * size + y) * size + x] = Math.round(
          Math.min(Math.max(noise * 0.5 + 0.5, 0), 1) * 255
        );
      }
    }
  }

  return data;
}

self.onmessage = (event: MessageEvent<{ size: number; cells: number }>) => {
  const data = generate(event.data.size, event.data.cells);
  self.postMessage({ data }, { transfer: [data.buffer] });
};
