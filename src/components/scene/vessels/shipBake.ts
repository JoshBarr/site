import { Matrix4, Quaternion, Vector3 } from "three/webgpu";
import type { Lights, Point } from "./models";

export const FRAME = 128;
export const FRAME_SIZES = [64, FRAME] as const;

export type FrameSize = (typeof FRAME_SIZES)[number];

/** Geometry changes at CSS-pixel thresholds. Textures follow the drawing buffer. */
export function frameSize(
  renderedPixels: number,
  frames: readonly FrameSize[] = FRAME_SIZES
): FrameSize {
  return renderedPixels > 18 ? frames[frames.length - 1] : frames[0];
}

/** Surface and depth/glow, each RGBA. */
export function layerBytes(size: FrameSize) {
  return size * size * 8;
}

const up = new Vector3(0, 1, 0);
const origin = new Vector3();

// The card and its picture use identical ship-local axes, including at the poles.
export function viewAxes(direction: Point) {
  return new Matrix4().lookAt(
    new Vector3(...direction),
    origin,
    direction[1] === 1 ? new Vector3(0, 0, -1) : up
  );
}

// Two adjacent azimuths on each of the two bracketing rings. Reuse
// these arrays in the frame loop, even as the camera crosses north.
export class ViewBlend {
  readonly indices = [0, 0, 0, 0];
  readonly weights = [0, 0, 0, 0];
}

// More views near the horizon where the deck rapidly comes into view.
// At the pole one view can turn with the ship.
function layout(steps: number, elevations: number[]) {
  const directions: Point[] = [];

  const rings = elevations.map((degrees) => {
    const elevation = (degrees * Math.PI) / 180;
    const radius = Math.cos(elevation);
    const count = degrees === 90 ? 1 : 4 * Math.round((steps * radius) / 4);
    const start = directions.length;

    for (let i = 0; i < count; i++) {
      const angle = (2 * Math.PI * i) / count;
      directions.push([
        Math.sin(angle) * radius,
        Math.sin(elevation),
        Math.cos(angle) * radius,
      ]);
    }

    return { start, count, elevation };
  });

  function pair(
    ring: (typeof rings)[number],
    turn: number,
    share: number,
    out: ViewBlend,
    at: number
  ) {
    const position = turn * ring.count;
    const left = Math.floor(position);
    const fraction = position - left;
    out.indices[at] = ring.start + (left % ring.count);
    out.indices[at + 1] = ring.start + ((left + 1) % ring.count);
    out.weights[at] = (1 - fraction) * share;
    out.weights[at + 1] = fraction * share;
  }

  function blend({ x, y, z }: Vector3, out: ViewBlend) {
    const tilt = Math.asin(Math.max(0, Math.min(1, y)));
    let upper = 1;

    while (upper < rings.length - 1 && tilt > rings[upper].elevation) upper++;

    const a = rings[upper - 1],
      b = rings[upper];

    const t = (tilt - a.elevation) / (b.elevation - a.elevation);
    const turn = (Math.atan2(x, z) / (2 * Math.PI) + 1) % 1;
    pair(a, turn, 1 - t, out, 0);
    pair(b, turn, t, out, 2);

    return out;
  }

  const rotations = directions.map((direction) =>
    new Quaternion().setFromRotationMatrix(viewAxes(direction)).invert()
  );

  return { directions, blend, rotations };
}

export const views = {
  64: layout(16, [0, 15, 32, 50, 70, 90]),
  128: layout(24, [0, 10, 22, 35, 50, 68, 90]),
};

export interface ShipFrame {
  centre: Point;
  span: number;
  lights: Lights;
  source: string;
}

// Each end offset points past a block. Block zero is the frame metadata,
// then one independently compressed image per angle. Only inflate the
// selected angle, keeping the other views compressed even on the CPU.
export const HEADER_BYTES = 2048;

type ReadRange = (start: number, end: number) => Promise<ArrayBuffer>;

export async function readPack(read: ReadRange, size: FrameSize) {
  const header = await read(0, HEADER_BYTES);
  const count = views[size].directions.length;
  const ends = new Uint32Array(header, 0, count + 1);

  if (ends[0] > header.byteLength || ends[0] <= ends.byteLength)
    throw new Error("Invalid ship atlas");

  const frame: ShipFrame = JSON.parse(
    new TextDecoder().decode(
      new Uint8Array(header, ends.byteLength, ends[0] - ends.byteLength)
    )
  );

  const chunks = new Map<number, Promise<ArrayBuffer>>();

  async function image(index: number) {
    // Neighbours on the same ring are likely to be needed as the camera turns.
    const first = index - (index % 4);
    let chunk = chunks.get(first);

    if (!chunk) {
      chunk = read(ends[first], ends[Math.min(first + 4, count)]);
      chunks.set(first, chunk);
    }

    const block = new Uint8Array(
      await chunk,
      ends[index] - ends[first],
      ends[index + 1] - ends[index]
    );

    const stream = new Blob([block])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));

    return expandFrame(await new Response(stream).arrayBuffer(), size);
  }

  return { frame, image };
}

// First one pair of x bounds per row, then the two planes in scan order.
function expandFrame(buffer: ArrayBuffer, size: FrameSize) {
  if (buffer.byteLength < 4 * size || buffer.byteLength % 4)
    throw Error("Invalid ship frame");
  const bounds = new Uint16Array(buffer, 0, size * 2);
  const packed = new Uint32Array(buffer);
  const pixels = new Uint32Array(size * size * 2);
  let offset: number = size;

  for (let layer = 0; layer < 2; layer++) {
    for (let y = 0; y < size; y++) {
      const left = bounds[y * 2],
        right = bounds[y * 2 + 1];

      if (right < left || right > size) throw Error("Invalid ship row");

      if (left === right) continue;
      const end = offset + right - left;
      pixels.set(
        packed.subarray(offset, end),
        (layer * size + y) * size + left
      );
      offset = end;
    }
  }

  if (offset !== packed.length) throw Error("Invalid ship frame size");

  return new Uint8Array(pixels.buffer);
}

export function loadPack(url: string, size: FrameSize) {
  // Static hosts without byte ranges may return a complete file instead.
  let whole: ArrayBuffer | undefined;

  return readPack(async (start, end) => {
    if (whole) return whole.slice(start, end);

    const response = await fetch(url, {
      headers: { Range: "bytes=" + start + "-" + (end - 1) },
    });

    if (!response.ok) throw new Error(url + " returned " + response.status);
    const bytes = await response.arrayBuffer();

    if (response.status === 206) return bytes;
    whole = bytes;

    return bytes.slice(start, end);
  }, size);
}
