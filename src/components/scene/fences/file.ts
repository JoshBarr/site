// public/details/fences, as scripts/details/build_fences.mjs writes it: the
// fences, walls, hedges, retaining walls and guard rails OpenStreetMap has
// round the city, and the fences between homes that aerial photos show, as
// lines of points on the ground, in chunks, in tiles fetched as the camera
// comes near (fences.json lists them). With them are the decks, pools and
// trampolines the photos show in the yards: four points, the corners of the
// square each is, or fills.

const DETAILS_URL = process.env.NEXT_PUBLIC_DETAILS_URL ?? "/details";

const MAGIC = 0x31434e46; // "FNC1"

/** What a line is, as the build numbers them. */
export const KIND = {
  paling: 0,
  wire: 1,
  chain: 2,
  railing: 3,
  wall: 4,
  retaining: 5,
  hedge: 6,
  guard: 7,
  /** Between homes, off the photos. */
  yard: 8,
  deck: 9,
  /** Square, sunk or not. */
  pool: 10,
  /** Round, and stood on the ground. */
  tub: 11,
  trampoline: 12,
} as const;

export type Kind = (typeof KIND)[keyof typeof KIND];

export interface FenceLine {
  kind: Kind;
  /** Above the ground, m; a retaining wall's is its step, a deck's or a
   * pool's is over its highest corner. */
  height: number;
  /** World x, ground height (m, not exaggerated), z, per point. */
  points: Float32Array;
}

export interface FenceChunk {
  /** Its cell: world x and z over `size`. */
  cx: number;
  cz: number;
  lines: FenceLine[];
}

/** Drawn whole, unlike chain-link and a trampoline's net: what's between
 * homes and in their yards. */
const solid = ({ kind }: FenceLine) =>
  kind >= KIND.yard && kind !== KIND.trampoline;

/** Whether all of a chunk is, once it's been through splitYards. */
export const isSolid = ({ lines }: FenceChunk) => lines.every(solid);

/** What's between homes and in their yards apart from the rest: there's far
 * more of it, and it needn't be drawn from as far. */
export function splitYards({ cx, cz, lines }: FenceChunk): FenceChunk[] {
  const yard = lines.filter(solid);
  const rest = lines.filter((line) => !solid(line));

  return [yard, rest].flatMap((part) =>
    part.length ? [{ cx, cz, lines: part }] : []
  );
}

export interface FencesFile {
  /** Chunks' size, m. */
  size: number;
  chunks: FenceChunk[];
}

/** Reads the file; `encoding` is the terrain's height encoding. */
export function parseFences(
  buffer: ArrayBuffer,
  encoding: { offset: number; scale: number }
): FencesFile {
  const view = new DataView(buffer);

  if (view.getUint32(0, true) !== MAGIC) throw new Error("fences: not FNC1");
  const size = view.getFloat32(4, true);
  const chunkCount = view.getUint32(8, true);
  const lineCount = view.getUint32(12, true);
  const pad = view.getFloat32(20, true);
  const span = size + 2 * pad;
  const linesAt = 24 + chunkCount * 12;
  const pointsAt = linesAt + lineCount * 8;
  const chunks: FenceChunk[] = [];

  for (let c = 0; c < chunkCount; c++) {
    const at = 24 + c * 12;
    const cx = view.getInt16(at, true);
    const cz = view.getInt16(at + 2, true);
    const first = view.getUint32(at + 4, true);
    const count = view.getUint32(at + 8, true);
    const [x0, z0] = [cx * size - pad, cz * size - pad];
    const lines: FenceLine[] = [];

    for (let l = first; l < first + count; l++) {
      const lineAt = linesAt + l * 8;
      const firstPoint = view.getUint32(lineAt, true);
      const pointCount = view.getUint16(lineAt + 4, true);
      const points = new Float32Array(pointCount * 3);

      for (let p = 0; p < pointCount; p++) {
        const pointAt = pointsAt + (firstPoint + p) * 6;
        points[p * 3] = x0 + (view.getUint16(pointAt, true) / 65535) * span;
        points[p * 3 + 1] =
          view.getUint16(pointAt + 4, true) / encoding.scale - encoding.offset;
        points[p * 3 + 2] =
          z0 + (view.getUint16(pointAt + 2, true) / 65535) * span;
      }

      lines.push({
        // SAFETY: the build writes only KIND's values here; an unknown one
        // would draw as nothing (geometry.ts has no style for it).
        kind: view.getUint8(lineAt + 6) as Kind,
        height: view.getUint8(lineAt + 7) / 10,
        points,
      });
    }

    chunks.push({ cx, cz, lines });
  }

  return { size, chunks };
}

export interface FencesManifest {
  /** Chunks' and tiles' sizes, m. */
  chunk: number;
  tile: number;
  /** Each tile there is: world x and z over `tile`, and its content's hash. */
  tiles: [number, number, string][];
}

export async function loadFencesManifest(): Promise<FencesManifest> {
  const response = await fetch(`${DETAILS_URL}/fences.json`);

  if (!response.ok) throw new Error(`fences: ${response.status}`);

  return response.json();
}

/** A tile's chunks; `encoding` is the terrain's height encoding. */
export async function loadFenceTile(
  [tx, tz, hash]: [number, number, string],
  encoding: { offset: number; scale: number }
): Promise<FencesFile> {
  // The hash in the address: a rebuilt tile isn't read from a stale cache.
  const response = await fetch(
    `${DETAILS_URL}/fences/${tx}_${tz}.bin?v=${hash}`
  );

  if (!response.ok) throw new Error(`fences ${tx},${tz}: ${response.status}`);

  return parseFences(await response.arrayBuffer(), encoding);
}
