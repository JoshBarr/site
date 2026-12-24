// Dyadic grid with a one-sample apron. Predict the new samples at each
// refinement from the already reconstructed corners. Even at tile boundaries
// the predictions only use points on the shared edge. Store each sub-grid
// together so the WebP encoder can exploit neighbouring residuals.
export function terrainGrid(
  width: number,
  step: number,
  visit: (pixel: number, packed: number, predicted: number) => number
) {
  const h = new Uint16Array(width * width);
  const cells = width - 3;
  let cursor = 0;
  const coarse = cells >= 4 ? 4 : 1;

  for (let y = 1; y < width - 1; y += coarse) {
    for (let x = 1; x < width - 1; x += coarse) {
      const k = y * width + x;
      const row = width * coarse;

      const prediction =
        (x > 1 ? h[k - coarse] : 0) +
        (y > 1 ? h[k - row] : 0) -
        (x > 1 && y > 1 ? h[k - row - coarse] : 0);

      // Coarse points can have different precision on opposite sides of
      // a road. Align the predictor so shared boundaries still round alike.
      h[k] = visit(k, cursor++, Math.floor(prediction / step) * step);
    }
  }

  for (let step = coarse >> 1; step; step >>= 1) {
    for (let band = 1; band <= 3; band++) {
      const dx = (band & 1) * step,
        dy = (band >> 1) * step;

      for (let y = 1 + dy; y < width - 1; y += 2 * step) {
        for (let x = 1 + dx; x < width - 1; x += 2 * step) {
          const k = y * width + x;

          const up = k - dy * width,
            down = k + dy * width;

          const prediction =
            (h[up - dx] + h[up + dx] + h[down - dx] + h[down + dx] + 2) >> 2;

          h[k] = visit(k, cursor++, prediction);
        }
      }
    }
  }

  for (let y = 0; y < width; y++) {
    const near = Math.max(1, Math.min(width - 2, y));

    for (let x = 0; x < width; x += y === near ? width - 1 : 1) {
      const k = y * width + x;
      h[k] = visit(
        k,
        cursor++,
        h[near * width + Math.max(1, Math.min(width - 2, x))]
      );
    }
  }
}

// Codes below 144 cover the street and the first two metres past the kerb.
export function heightStep(step: number, road: number) {
  return road < 144 ? Math.min(step, 4) : step;
}

// Workers read RGBA from a canvas, the offline check reads a single channel.
export function decodeTerrain(
  pixels: Uint8Array | Uint8ClampedArray,
  width: number,
  stride: number,
  buffer?: ArrayBuffer
) {
  const count = width * width;
  const plane = count * stride;

  const header = width * stride;
  const size = pixels.length - header;

  const step = pixels[0],
    spacing = pixels[stride];

  if (
    width < 3 ||
    (width > 3 && (width - 3) % 4) ||
    (size !== plane * 3 && size !== plane * 4) ||
    !step ||
    ![1, 2, 4, 8].includes(spacing) ||
    (width - 3) % spacing ||
    pixels[2 * stride] !== 73
  )
    throw Error("Invalid terrain planes");
  const bytes = count * 5;
  const data = buffer?.byteLength === bytes ? buffer : new ArrayBuffer(bytes);
  const heights = new Uint8Array(data, 0, count * 2);
  const ground = new Uint8Array(data, count * 2, count * 2);
  const roads = new Uint8Array(data, count * 4, count);

  terrainGrid(width, step, (i, k, prediction) => {
    const road =
      size === plane * 4 ? pixels[header + plane * 3 + i * stride] : 255;

    roads[i] = road;
    const j = header + k * stride;
    const z = pixels[j] | (pixels[j + plane] << 8);

    const h =
      (prediction + ((z >>> 1) ^ -(z & 1)) * heightStep(step, road)) & 65535;

    heights[2 * i] = h >>> 8;
    heights[2 * i + 1] = h;

    return h;
  });
  const mask = header + plane * 2;
  const columns = (width - 3) / spacing + 1;

  for (let y = 0; y < width; y++) {
    const v = Math.max(0, Math.min(width - 3, y - 1)) / spacing;

    const top = Math.floor(v) * columns,
      bottom = Math.ceil(v) * columns;

    const b = v - Math.floor(v);

    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const u = Math.max(0, Math.min(width - 3, x - 1)) / spacing;

      const left = Math.floor(u),
        right = Math.ceil(u),
        a = u - left;

      const north =
        (pixels[mask + (top + left) * stride] & 254) * (1 - a) +
        (pixels[mask + (top + right) * stride] & 254) * a;

      const south =
        (pixels[mask + (bottom + left) * stride] & 254) * (1 - a) +
        (pixels[mask + (bottom + right) * stride] & 254) * a;

      ground[2 * i] = Math.round(north * (1 - b) + south * b);
      ground[2 * i + 1] = (pixels[mask + i * stride] & 1) * 255;
    }
  }

  return { heights, ground, roads };
}
