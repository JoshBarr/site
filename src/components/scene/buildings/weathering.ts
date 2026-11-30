import {
  Data3DTexture,
  LinearFilter,
  RedFormat,
  RepeatWrapping,
} from "three/webgpu";
import { float, texture3D } from "three/tsl";

// The walls' weathering is gradient noise in the world, read three times a
// pixel at three scales. Worked out in the shader (mx_noise_float: eight
// hashed corners each) those three were 1.2 ms of a city view's frame on an
// M1, most of what the buildings cost; read from a map of the same noise
// that repeats, they're three samples.

/** Texels a side, and cells of noise across it: it repeats every CELLS. */
const WEATHERING_SIZE = 64;
const WEATHERING_CELLS = 16;

function createMap() {
  // Mid grey is no weathering, until the worker's filled it.
  const data = new Uint8Array(WEATHERING_SIZE ** 3).fill(128);

  const map = new Data3DTexture(
    data,
    WEATHERING_SIZE,
    WEATHERING_SIZE,
    WEATHERING_SIZE
  );

  map.format = RedFormat;
  map.wrapS = map.wrapT = map.wrapR = RepeatWrapping;
  map.minFilter = map.magFilter = LinearFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;

  return { map, data };
}

const weathering = createMap();

let filling: Promise<void> | null = null;

/**
 * Fills the map off the main thread, once. It's a tenth of a second's
 * work, done long before the first building's drawn.
 */
export function fillWeathering() {
  filling ??= new Promise<void>((resolve, reject) => {
    const worker = new Worker(
      new URL("./weatheringWorker.ts", import.meta.url)
    );

    worker.onmessage = ({ data }: MessageEvent<{ data: Uint8Array }>) => {
      weathering.data.set(data.data);
      weathering.map.needsUpdate = true;
      worker.terminate();
      resolve();
    };

    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message));
    };

    worker.postMessage({ size: WEATHERING_SIZE, cells: WEATHERING_CELLS });
  });

  return filling;
}

/**
 * Gradient noise at `p`, about -1..1, a cell to each 1 of p: what
 * mx_noise_float(p) gives, but for which noise it is, and that it repeats
 * every WEATHERING_CELLS.
 */
export const weathered = (p) =>
  texture3D(weathering.map, p.div(WEATHERING_CELLS))
    // The map has the one level: asked for by name, it can be read inside
    // a branch, and the GPU needn't work out which.
    .level(float(0))
    .r.mul(2)
    .sub(1);
