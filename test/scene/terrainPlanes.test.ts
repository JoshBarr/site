import { expect, it } from "vitest";
import { encodeTerrain } from "../../scripts/terrain/planes";
import { decodeTerrain } from "../../src/components/scene/terrain/planes";

it("preserves heights, cover and kerbs across row and 16-bit boundaries", () => {
  const heights = [65535, 0, 32768, 1, 65534, 32767, 65535, 0, 42];
  const shades = [0, 1, 4, 7, 128, 198, 251, 254, 255];
  const roads = [255, 0, 1, 2, 3, 4, 125, 127, 250];

  const rgb = Uint8Array.from(
    heights.flatMap((h, i) => [h >> 8, h & 255, shades[i]])
  );

  const planes = encodeTerrain(
    Uint8Array.from([...rgb, ...roads.flatMap((d) => [d, 0, 0])]),
    3
  );

  const canvas = new Uint8ClampedArray(planes.length * 4);
  planes.forEach((v, i) => {
    canvas[4 * i] = v;
  });
  const buffer = new ArrayBuffer(45);
  const out = decodeTerrain(canvas, 3, 4, buffer);
  expect([...out.roads]).toEqual(roads);
  heights.forEach((h, i) => {
    expect((out.heights[i * 2] << 8) | out.heights[i * 2 + 1]).toBe(h);
    expect(out.ground[i * 2 + 1]).toBe((shades[i] & 1) * 255);
    // The apron repeats the boundary relief. This tile has one interior sample.
    expect(out.ground[i * 2]).toBe(shades[4]);
  });

  const bare = decodeTerrain(encodeTerrain(rgb, 3), 3, 1, buffer);

  expect(bare.heights.buffer).toBe(out.heights.buffer);
  expect([...bare.roads]).toEqual(Array(9).fill(255));
});

it("rejects partial terrain planes", () => {
  expect(() => encodeTerrain(new Uint8Array(26), 3)).toThrow(
    "Bad terrain raster"
  );
  expect(() => decodeTerrain(new Uint8Array(35), 3, 1)).toThrow(
    "Invalid terrain planes"
  );
});

it("keeps shared edges aligned and bounds drops more tightly beside roads", () => {
  const width = 11,
    n = width * width;

  function tile(offset: number) {
    const data = new Uint8Array(6 * n);

    for (let i = 0; i < n; i++) {
      const x = offset + (i % width),
        y = Math.floor(i / width);

      const h = 32000 + x * x + 7 * y + 3 * x * y;
      data.set([h >> 8, h & 255, 8 * x + 4 * y + (x & 1)], 3 * i);
      data[(n + i) * 3] = (x + y) % 3 ? 255 : 143;
    }

    const decoded = decodeTerrain(encodeTerrain(data, width, 16, 2), width, 1);
    const values = new DataView(decoded.heights.buffer);

    for (let i = 0; i < n; i++) {
      const drop =
        (data[3 * i] << 8) + data[3 * i + 1] - values.getUint16(2 * i);

      expect(drop).toBeGreaterThanOrEqual(0);
      expect(drop).toBeLessThan(data[3 * (n + i)] < 144 ? 4 : 16);
      expect(decoded.ground[2 * i + 1]).toBe((data[3 * i + 2] & 1) * 255);

      if (i % width > 0 && i % width < width - 1 && i >= width && i < n - width)
        expect(
          Math.abs(decoded.ground[2 * i] - (data[3 * i + 2] & 254))
        ).toBeLessThanOrEqual(4);
    }

    return decoded;
  }

  const west = tile(0),
    east = tile(width - 3);

  for (let y = 1; y < width - 1; y++) {
    const a = (y * width + width - 2) * 2,
      b = (y * width + 1) * 2;

    expect(west.heights.slice(a, a + 2)).toEqual(east.heights.slice(b, b + 2));
    expect(west.ground.slice(a, a + 2)).toEqual(east.ground.slice(b, b + 2));
  }
});
