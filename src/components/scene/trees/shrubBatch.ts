import {
  type BufferAttribute,
  type BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  type Texture,
  type Vector3,
} from "three/webgpu";
import { NEAR_SHADOW_LAYER } from "../environment";
import { castsNearShadow } from "../landmarks/nearShadow";
import { precompileHidden } from "../pipelines";
import { holdStill } from "../still";
import { send } from "../upload";
import { plantCards, type PlantViews } from "../vegetation/cards";
import { createModel } from "../vegetation/layer";
import { type PlantPose, writeCardPose } from "../vegetation/pose";
import { SHRUB_FRAME, shrubs } from "../vegetation/shrubs";
import { CLUMP_FRAME, undergrowth } from "../vegetation/undergrowth";
import type { Species } from "../vegetation/planting";

/** What a plant's `kind` counts through: surveyed shrubs, then clumps. */
export const kinds = [...shrubs, ...undergrowth];

/** A chunk's plants of one kind, as the cards' attributes hold them. Dense
 * bush has a quarter of a million in reach, so there's no object to each. */
export interface ShrubPatch {
  kind: number;
  sites: Float32Array;
  shapes: Float32Array;
  /** How far off each is still drawn, m, furthest first. */
  reach: Float32Array;
}

export type ShrubPose = PlantPose & { reach: number };

export function packShrubs(kind: number, plants: ShrubPose[]): ShrubPatch {
  const sorted = plants.toSorted((a, b) => b.reach - a.reach);
  const count = sorted.length;

  const patch: ShrubPatch = {
    kind,
    sites: new Float32Array(count * 4),
    shapes: new Float32Array(count * 4),
    reach: Float32Array.from(sorted, (p) => p.reach),
  };

  sorted.forEach((p, i) => writeCardPose(p, i, patch.sites, patch.shapes));

  return patch;
}

/** How many of a patch are drawn from `distance`. */
export function reaching({ reach }: ShrubPatch, distance: number) {
  let low = 0;
  let high = reach.length;

  // Near enough for the whole patch, as most are.
  if (high && reach[high - 1] > distance) return high;

  while (low < high) {
    const middle = (low + high) >> 1;

    if (reach[middle] > distance) low = middle + 1;
    else high = middle;
  }

  return low;
}

/** Cards' attributes as the matrix and tint of the mesh that stands there:
 * what writeMeshPose makes of the same pose, without the trigonometry. */
function placeMesh(
  { sites, shapes }: ShrubPatch,
  from: number,
  mesh: InstancedMesh,
  to: number
) {
  const matrix = mesh.instanceMatrix.array;
  const colour = mesh.instanceColor!.array;
  const [s, m] = [from * 4, to * 16];
  const width = sites[s + 3];
  const c = shapes[s + 1] * width;
  const d = shapes[s + 2] * width;
  matrix[m] = matrix[m + 10] = c;
  matrix[m + 2] = d;
  matrix[m + 8] = -d;
  matrix[m + 5] = shapes[s];
  matrix[m + 12] = sites[s];
  matrix[m + 13] = sites[s + 1];
  matrix[m + 14] = sites[s + 2];
  matrix[m + 15] = 1;
  colour[to * 3] = colour[to * 3 + 1] = colour[to * 3 + 2] = shapes[s + 3];
}

/** Copy `count` items of `size` from one attribute's array to another's. */
function copy(
  from: Float32Array,
  first: number,
  count: number,
  to: BufferAttribute,
  at: number
) {
  const size = to.itemSize;
  const whole = count * size === from.length;
  to.array.set(
    whole ? from : from.subarray(first * size, (first + count) * size),
    at * size
  );
}

// Runs of plants from the chunks' patches, in the order drawn. Keep the
// previous ones so a stationary camera doesn't upload again. The shadow pass
// reads just the prefix of cards inside the shadow volume.
class Runs {
  private patches: ShrubPatch[] = [];
  private spans: number[] = [];
  private runs = 0;
  private keptRuns = 0;
  private kept = 0;
  count = 0;

  add(patch: ShrubPatch, first: number, count: number) {
    const i = this.runs++;
    this.count += count;

    if (
      i === this.keptRuns &&
      this.patches[i] === patch &&
      this.spans[i * 2] === first &&
      this.spans[i * 2 + 1] === count
    ) {
      this.keptRuns++;
      this.kept += count;

      return;
    }

    this.patches[i] = patch;
    this.spans[i * 2] = first;
    this.spans[i * 2 + 1] = count;
  }

  /** Follow these with another's, and empty it. */
  append(other: Runs) {
    for (let i = 0; i < other.runs; i++)
      this.add(other.patches[i], other.spans[i * 2], other.spans[i * 2 + 1]);
    other.clear();
  }

  finish(
    write: (
      patch: ShrubPatch,
      first: number,
      count: number,
      at: number
    ) => void,
    upload: (count: number, start: number) => void,
    reset = false
  ) {
    const start = reset ? 0 : this.kept;
    let at = start;

    for (let i = reset ? 0 : this.keptRuns; i < this.runs; i++) {
      const count = this.spans[i * 2 + 1];
      write(this.patches[i], this.spans[i * 2], count, at);
      at += count;
    }

    upload(this.count, start);
    this.clear();
  }

  private clear() {
    // Let go of chunks no longer drawn.
    this.patches.length = this.runs;
    this.runs = this.keptRuns = this.kept = this.count = 0;
  }
}

/** Species that share a sheet, in the order of its rows. */
export interface PlantBatch {
  map: Texture;
  species: readonly Species[];
  /** Texels a view. */
  frame: number;
  /** The side of the cell each plant has to itself, m. */
  spacing: number;
}

function pool(
  species: Species,
  shadows: boolean,
  views: PlantViews,
  frame: number,
  spacing: number
) {
  if (!Number.isFinite(species.lod.meshReach))
    throw new RangeError("Pooled plants need a finite mesh distance");

  const model = createModel(species, views, frame);
  const group = new Group();
  group.name = species.name;

  const near = new Runs(),
    mid = new Runs(),
    far = new Runs(),
    rest = new Runs();

  function instanced(geometry: BufferGeometry, reach: number) {
    // One site a cell. Even a full square around the eye fits.
    const side = Math.ceil((reach * 2) / spacing) + 2;
    const mesh = new InstancedMesh(geometry, model.material, side * side);
    mesh.setColorAt(0, new Color());
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;

    if (shadows) castsNearShadow(mesh);
    group.add(mesh);
    precompileHidden(mesh);

    return mesh;
  }

  const { lod } = species;
  const mesh = instanced(model.geometry, lod.levels[0].maxDistance!);
  const middle = model.mid && instanced(model.mid, lod.meshReach);
  holdStill(group);

  function allocate(capacity: number) {
    const cards = plantCards(model.cards.material, capacity);
    const shadow = plantCards(model.cards.material, 0).mesh;
    shadow.geometry.setAttribute("site", cards.sites);
    shadow.geometry.setAttribute("shape", cards.shapes);
    shadow.layers.set(NEAR_SHADOW_LAYER);
    shadow.castShadow = true;
    cards.mesh.receiveShadow = true;
    cards.mesh.frustumCulled = shadow.frustumCulled = false;
    group.add(holdStill(cards.mesh), holdStill(shadow));

    return {
      ...cards,
      shadow,
      dispose() {
        group.remove(cards.mesh, shadow);
        cards.mesh.geometry.dispose();
        shadow.geometry.dispose();
      },
    };
  }

  let cards = allocate(512);
  precompileHidden(cards.mesh);
  let casters = 0;

  type Writer = Parameters<Runs["finish"]>;

  const writer = (mesh: InstancedMesh): [Writer[0], Writer[1]] => [
    (patch, first, count, at) => {
      for (let i = 0; i < count; i++) placeMesh(patch, first + i, mesh, at + i);
    },
    (count, start) => {
      mesh.count = count;
      mesh.visible = count > 0;
      send(mesh.instanceMatrix, count, start);
      send(mesh.instanceColor!, count, start);
    },
  ];

  const nearWriter = writer(mesh);
  const midWriter = middle && writer(middle);

  function writeCards(
    patch: ShrubPatch,
    first: number,
    count: number,
    at: number
  ) {
    copy(patch.sites, first, count, cards.sites, at);
    copy(patch.shapes, first, count, cards.shapes, at);
  }

  function uploadCards(count: number, start: number) {
    cards.mesh.visible = count > 0;
    cards.mesh.geometry.instanceCount = count;
    cards.shadow.visible = casters > 0;
    cards.shadow.geometry.instanceCount = casters;
    send(cards.sites, count, start);
    send(cards.shapes, count, start);
  }

  return {
    group,
    mesh: near,
    mid,
    casters: far,
    cards: rest,
    finish() {
      near.finish(...nearWriter);

      if (midWriter) mid.finish(...midWriter);
      casters = far.count;
      far.append(rest);
      const grow = far.count > cards.sites.count;

      if (grow) {
        const capacity = Math.max(cards.sites.count * 2, far.count);
        cards.dispose();
        cards = allocate(capacity);
      }

      far.finish(writeCards, uploadCards, grow);
    },
    dispose() {
      cards.dispose();
      mesh.dispose();
      middle?.dispose();
      model.dispose();
      group.clear();
    },
  };
}

/** The surveyed shrubs' sheet, and the bush floor's, for PooledPlants. */
export const shrubBatches = (scrub: Texture, clumps: Texture): PlantBatch[] => [
  { map: scrub, species: shrubs, frame: SHRUB_FRAME, spacing: 4 },
  { map: clumps, species: undergrowth, frame: CLUMP_FRAME, spacing: 4 },
];

// All visible chunks share one model and one impostor draw per form,
// including the WebGL fallback. Use the same pose on both sides of the cut.
export class PooledPlants {
  readonly object = new Group();
  private readonly species: Species[];
  private readonly pools: ReturnType<typeof pool>[];

  /** A patch's `kind` counts through the batches' species in order. */
  constructor(shadows: boolean, batches: readonly PlantBatch[]) {
    this.species = batches.flatMap((batch) => batch.species);
    this.pools = batches.flatMap(({ map, species, frame, spacing }) =>
      species.map((s, row) =>
        pool(s, shadows, { map, row, rows: species.length }, frame, spacing)
      )
    );

    for (const batch of this.pools) this.object.add(batch.group);
    holdStill(this.object);
  }

  /** The first `count` of a patch: see `reaching`. */
  draw(
    patch: ShrubPatch,
    count: number,
    eye: Vector3,
    pixelAngle: number,
    cast: boolean,
    chunkDistance = 0
  ) {
    const { mesh, mid, casters, cards } = this.pools[patch.kind];
    const flat = cast ? casters : cards;
    const { lod } = this.species[patch.kind];

    if (chunkDistance >= lod.meshReach) {
      flat.add(patch, 0, count);

      return;
    }

    const { sites, shapes } = patch;
    let first = 0;
    let level = flat;

    for (let i = 0; i <= count; i++) {
      let next = flat;

      if (i < count) {
        const id = lod.selectSquared(
          (sites[i * 4] - eye.x) ** 2 +
            (sites[i * 4 + 1] - eye.y) ** 2 +
            (sites[i * 4 + 2] - eye.z) ** 2,
          pixelAngle,
          shapes[i * 4]
        );

        if (id === "mesh") next = mesh;
        else if (id === "mid") next = mid;

        if (next === level) continue;
      }

      if (i > first) level.add(patch, first, i - first);
      first = i;
      level = next;
    }
  }
  end() {
    for (const batch of this.pools) batch.finish();
  }
  dispose() {
    for (const batch of this.pools) batch.dispose();
    this.object.clear();
  }
}
