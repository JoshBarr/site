// scripts/terrain/build_turf.py writes only occupied 64 m squares. Each
// contains two one-bit masks sampled every two metres, lawns then what's hard.
// A square in both is a lawn with something hard over part of it: the ground's
// painted as the lawn it is, but no tuft grows there, to come up through it.
const SIDE = 64;
const MASK = 128;
const RECORD = 4 + MASK * 2;

const key = (x: number, z: number) =>
  Math.floor(x / SIDE) * 65536 + Math.floor(z / SIDE);

export class Turf {
  private readonly offsets = new Map<number, number>();

  constructor(private readonly data: Uint8Array) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

    for (let i = 0; i + RECORD <= data.length; i += RECORD) {
      const x = view.getInt16(i, true);
      const z = view.getInt16(i + 2, true);
      this.offsets.set(x * 65536 + z, i + 4);
    }
  }

  /** Grass chunks divide a square exactly. */
  has(x: number, z: number) {
    return this.offsets.has(key(x, z));
  }

  /** Unpack whole squares for the terrain, one byte per two metres. */
  paint(west: number, north: number, pixels: Uint8Array, width: number) {
    pixels.fill(0);

    for (let row = 0; row < width; row += 32)
      for (let col = 0; col < width; col += 32) {
        const offset = this.offsets.get(key(west + col * 2, north + row * 2));

        if (offset === undefined) continue;

        for (let i = 0; i < MASK; i++) {
          const bits = this.data[offset + i];

          if (!bits) continue;
          const start = (row + (i >> 2)) * width + col + (i & 3) * 8;

          for (let bit = 0; bit < 8; bit++)
            if (bits & (1 << bit)) pixels[start + bit] = 255;
        }
      }
  }

  /** 1 for mown turf, -1 where there's anything hard, 0 elsewhere. */
  at(x: number, z: number) {
    const offset = this.offsets.get(key(x, z));

    if (offset === undefined) return 0;
    const bit = ((z & 63) >> 1) * 32 + ((x & 63) >> 1);
    const byte = offset + (bit >> 3);
    const mask = 1 << (bit & 7);

    if (this.data[byte + MASK] & mask) return -1;

    return this.data[byte] & mask ? 1 : 0;
  }

  /** The same for a corner between them, which is hard if any at it is: a tuft's
   * as free as the corners round it, and would grow in over the edge. */
  corner(x: number, z: number) {
    const touching = [this.at(x - 1, z), this.at(x, z - 1)];
    touching.push(this.at(x - 1, z - 1));

    return touching.includes(-1) ? -1 : this.at(x, z);
  }
}
