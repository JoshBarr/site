import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGFormat,
  UnsignedByteType,
  type Node,
} from "three/webgpu";
import { log2, texture } from "three/tsl";
import { random } from "../random";

// The noise a road's seal is made of, as a tile that repeats: two gradient
// noises that have nothing to do with each other. Read from a texture it costs
// a fraction of the same noise worked out at each pixel, and its mips fade it
// out as it gets too fine to see.

/** Cells of the noise along a side of the tile, and texels to each. */
const TILE = 64;
const TEXELS = 4;
export const NOISE_SIZE = TILE * TEXELS;

/** Brings the noise to about -1..1, as three's mx_noise has it. */
const SCALE = 0.6616;

/** Its gradients: eight ways, none along an axis. */
const GRADIENTS = [
  [1, 2],
  [-1, 2],
  [1, -2],
  [-1, -2],
  [2, 1],
  [-2, 1],
  [2, -1],
  [-2, -1],
];

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** The two noises at each texel, -1..1 as bytes about 127.5. */
export function noiseTexels() {
  const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 2);

  for (let which = 0; which < 2; which++) {
    const lattice = Array.from(
      { length: TILE * TILE },
      (_, i) => GRADIENTS[Math.floor(random(i * 2 + which) * 8)]
    );

    for (let y = 0; y < NOISE_SIZE; y++) {
      const row = Math.floor(y / TEXELS);
      const below = ((row + 1) % TILE) * TILE;
      const fy = ((y % TEXELS) + 0.5) / TEXELS;
      const v = ease(fy);

      for (let x = 0; x < NOISE_SIZE; x++) {
        const column = Math.floor(x / TEXELS);
        const next = (column + 1) % TILE;
        const fx = ((x % TEXELS) + 0.5) / TEXELS;
        const u = ease(fx);
        const a = lattice[row * TILE + column];
        const b = lattice[row * TILE + next];
        const c = lattice[below + column];
        const d = lattice[below + next];

        const top =
          (a[0] * fx + a[1] * fy) * (1 - u) + (b[0] * (fx - 1) + b[1] * fy) * u;

        const bottom =
          (c[0] * fx + c[1] * (fy - 1)) * (1 - u) +
          (d[0] * (fx - 1) + d[1] * (fy - 1)) * u;

        const value = (top * (1 - v) + bottom * v) * SCALE;

        data[(y * NOISE_SIZE + x) * 2 + which] = Math.min(
          255,
          Math.max(0, Math.round(127.5 + 127.5 * value))
        );
      }
    }
  }

  return data;
}

let made: DataTexture | null = null;

/** Shared by the roads and nearby buildings. */
function noiseTile() {
  if (made) return made;

  made = new DataTexture(
    noiseTexels(),
    NOISE_SIZE,
    NOISE_SIZE,
    RGFormat,
    UnsignedByteType
  );

  made.name = "road seal";
  made.wrapS = made.wrapT = RepeatWrapping;
  made.magFilter = LinearFilter;
  made.minFilter = LinearMipmapLinearFilter;
  made.generateMipmaps = true;
  made.needsUpdate = true;

  return made;
}

/** Two noises, -1..1, at `at` m across the ground: `scale` cells to the metre. */
export const sealNoise = (at: Node<"vec2">, scale: number) =>
  texture(noiseTile(), at.mul(scale / TILE))
    .rg.mul(2)
    .sub(1);

/** Inside a distance branch, give the position and pixel width in cells. */
export const filteredNoise = (at: Node<"vec2">, pixel: Node<"float">) =>
  texture(noiseTile(), at.div(TILE))
    .level(log2(pixel.mul(TEXELS)))
    .rg.mul(2)
    .sub(1);
