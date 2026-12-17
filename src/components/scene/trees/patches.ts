import { Box3, type Frustum, type Vector3 } from "three/webgpu";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { TerrainHorizon } from "../terrain/horizon";
import { groundOf, type TreeEncoding, type TreeTile } from "./manifest";
import { reachesCamera } from "./views";

// The survey's 1,024 m tile is still the unit of streaming and eviction.
// At most sixteen contiguous draw ranges per dense tile. Small prefixes
// keep the original single draw, including most of the distant forest.
const MIN_TREES = 1024;

export function patchCapacity(count: number, side: 2 | 4) {
  return count >= MIN_TREES ? side * side : 1;
}

interface Patch {
  first: number;
  end: number;
  box: Box3;
}

export interface TreePatches {
  order: Float32Array;
  cells: Patch[];
  shadowMask: number;
}

/**
 * Stable counting sort when the last band is installed, after road
 * exclusions. Each cell keeps the original order for both prefix cuts.
 */
export function patchTrees(
  tile: TreeTile,
  encoding: TreeEncoding,
  added: Uint16Array,
  side: 2 | 4,
  previous?: Uint16Array
) {
  const before = (previous?.length ?? 0) / 4;
  const count = before + added.length / 4;

  if (count < MIN_TREES) return;

  const shift = side === 4 ? 14 : 15;

  const cell = (records: Uint16Array, i: number) =>
    (records[i] >> shift) + side * (records[i + 1] >> shift);

  const offsets = new Uint32Array(side * side);
  const data = new Uint16Array(count * 4);
  const order = new Float32Array(count);
  const cells: Patch[] = [];
  const boxes: Box3[] = [];

  function measure(records: Uint16Array) {
    for (let i = 0; i < records.length; i += 4) offsets[cell(records, i)]++;
  }

  if (previous) measure(previous);
  measure(added);
  let first = 0;

  for (let i = 0; i < offsets.length; i++) {
    const n = offsets[i];

    if (!n) continue;
    const box = new Box3();
    boxes[i] = box;
    cells.push({ first, end: first + n, box });
    offsets[i] = first;
    first += n;
  }

  function place(records: Uint16Array, base: number) {
    const unit = tile.size / 65535;

    for (let i = 0; i < records.length; i += 4) {
      const key = cell(records, i);
      const at = offsets[key]++;
      order[at] = base + i / 4;
      const word = at * 4;
      data[word] = records[i];
      data[word + 1] = records[i + 1];
      data[word + 2] = records[i + 2];
      data[word + 3] = records[i + 3];

      const x = tile.minX + records[i] * unit;
      const z = tile.minZ + records[i + 1] * unit;
      const y = groundOf(records[i + 2], encoding) * VERTICAL_SCALE;
      const height = (records[i + 3] >> 8) * encoding.heightStep;
      const radius = (records[i + 3] & 255) * encoding.radiusStep;
      // Allow for a thinned crown's enlargement, the card's tilt, the
      // shift towards the eye and wind. Keep the actual slope per patch.
      const pad = Math.max(30, radius * 5 + height * 0.5);
      const { min, max } = boxes[key];
      min.x = Math.min(min.x, x - pad);
      min.y = Math.min(min.y, y - pad);
      min.z = Math.min(min.z, z - pad);
      max.x = Math.max(max.x, x + pad);
      max.y = Math.max(max.y, y + height * 1.6 + pad);
      max.z = Math.max(max.z, z + pad);
    }
  }

  if (previous) place(previous, 0);
  place(added, before);

  return { data, patches: { order, cells, shadowMask: 0 } };
}

// The prefix can end at any tree, including between two band boundaries.
function prefix(order: Float32Array, { first, end }: Patch, count: number) {
  if (order[first] >= count) return 0;

  if (order[end - 1] < count) return end - first;
  let lo = first;
  let hi = end;

  while (lo < hi) {
    const mid = (lo + hi) >>> 1;

    if (order[mid] < count) lo = mid + 1;
    else hi = mid;
  }

  return lo - first;
}

interface PatchView {
  eye: Vector3;
  camera: Frustum;
  near: Frustum;
  sun: Vector3;
  horizon: Pick<TerrainHorizon, "hidesBox"> | null;
}

type Submit = (
  index: number,
  first: number,
  camera: number,
  shadow: number
) => void;

export function drawPatches(
  patches: TreePatches,
  view: PatchView,
  camera: number,
  shadow: number,
  submit: Submit
) {
  const { order, cells } = patches;
  let visible = 0;
  let mask = 0;

  for (let i = 0; i < cells.length; i++) {
    const patch = cells[i];
    const { box } = patch;
    const seen = view.camera.intersectsBox(box);

    const count =
      camera && seen && !view.horizon?.hidesBox(box, view.eye)
        ? prefix(order, patch, camera)
        : 0;

    const cast =
      shadow &&
      view.near.intersectsBox(box) &&
      (seen || reachesCamera(box, view))
        ? prefix(order, patch, shadow)
        : 0;

    if (!count && !cast) continue;

    if (cast) mask |= 1 << i;
    visible += count;
    submit(i, patch.first, count, cast);
  }

  patches.shadowMask = mask;

  return visible;
}
