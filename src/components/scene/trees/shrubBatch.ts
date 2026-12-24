import {
  type BufferAttribute,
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
import {
  PLANT_BYTES,
  PLANT_FRAME_SIZE,
  plantCards,
  type PlantViews,
} from "../vegetation/cards";
import { createModel } from "../vegetation/layer";
import {
  type PlantPose,
  writeCardPose,
  writeMeshPose,
} from "../vegetation/pose";
import { shrubs } from "../vegetation/shrubs";
import { CLUMP_FRAME, undergrowth } from "../vegetation/undergrowth";
import type { Species } from "../vegetation/planting";

/** What a plant's `kind` counts through: surveyed shrubs, then clumps. */
export const kinds = [...shrubs, ...undergrowth];

const meshReach = Math.max(...kinds.map((s) => s.lod.meshReach));

if (!Number.isFinite(meshReach))
  throw new RangeError("Pooled shrubs need a finite mesh distance");

/** A chunk's plants of one kind, as the cards' attributes hold them. Dense
 * bush has a quarter of a million in reach, so there's no object to each. */
export interface ShrubPatch {
  kind: number;
  sites: Float32Array;
  shapes: Float32Array;
  leans?: Float32Array;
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
    leans: kinds[kind].leans ? new Float32Array(count * 2) : undefined,
    reach: Float32Array.from(sorted, (p) => p.reach),
  };

  sorted.forEach((p, i) =>
    writeCardPose(p, i, patch.sites, patch.shapes, patch.leans)
  );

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

const pose: PlantPose & { lean?: [number, number] } = {
  x: 0,
  y: 0,
  z: 0,
  width: 0,
  height: 0,
  turn: 0,
  tone: 0,
};

/** Read one back, for its mesh. The same object each time. */
function poseOf({ sites, shapes, leans }: ShrubPatch, i: number) {
  pose.x = sites[i * 4];
  pose.y = sites[i * 4 + 1];
  pose.z = sites[i * 4 + 2];
  pose.width = sites[i * 4 + 3];
  pose.height = shapes[i * 4];
  pose.turn = Math.atan2(-shapes[i * 4 + 2], shapes[i * 4 + 1]);
  pose.tone = shapes[i * 4 + 3];
  pose.lean = leans && [leans[i * 2], leans[i * 2 + 1]];

  return pose;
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

function pool(
  species: Species,
  shadows: boolean,
  views: PlantViews,
  frame: number
) {
  const model = createModel(species, views, frame);
  const group = new Group();
  group.name = species.name;

  const near = new Runs(),
    far = new Runs(),
    rest = new Runs();

  // One site per 4 m cell. Even a full square around the eye fits.
  const side = Math.ceil((species.lod.meshReach * 2) / 4) + 2;
  const mesh = new InstancedMesh(model.geometry, model.material, side * side);
  mesh.setColorAt(0, new Color());
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;

  if (shadows) castsNearShadow(mesh);
  group.add(mesh);
  holdStill(group);
  precompileHidden(mesh);

  function allocate(capacity: number) {
    const cards = plantCards(model.cards.material, capacity, species.leans);
    const shadow = plantCards(model.cards.material, 0).mesh;
    shadow.geometry.setAttribute("site", cards.sites);
    shadow.geometry.setAttribute("shape", cards.shapes);

    if (cards.leans) shadow.geometry.setAttribute("lean", cards.leans);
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

  function writeMesh(
    patch: ShrubPatch,
    first: number,
    count: number,
    at: number
  ) {
    for (let i = 0; i < count; i++)
      writeMeshPose(
        poseOf(patch, first + i),
        at + i,
        mesh.instanceMatrix.array,
        mesh.instanceColor!.array
      );
  }

  function uploadMesh(count: number, start: number) {
    mesh.count = count;
    mesh.visible = count > 0;
    send(mesh.instanceMatrix, count, start);
    send(mesh.instanceColor!, count, start);
  }

  function writeCards(
    patch: ShrubPatch,
    first: number,
    count: number,
    at: number
  ) {
    copy(patch.sites, first, count, cards.sites, at);
    copy(patch.shapes, first, count, cards.shapes, at);

    if (patch.leans) copy(patch.leans, first, count, cards.leans!, at);
  }

  function uploadCards(count: number, start: number) {
    cards.mesh.visible = count > 0;
    cards.mesh.geometry.instanceCount = count;
    cards.shadow.visible = casters > 0;
    cards.shadow.geometry.instanceCount = casters;
    send(cards.sites, count, start);
    send(cards.shapes, count, start);

    if (cards.leans) send(cards.leans, count, start);
  }

  return {
    group,
    mesh: near,
    casters: far,
    cards: rest,
    finish() {
      near.finish(writeMesh, uploadMesh);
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
      model.dispose();
      group.clear();
    },
  };
}

// All visible chunks share one model and one impostor draw per form,
// including the WebGL fallback. Use the same pose on both sides of the cut.
export class PooledShrubs {
  readonly object = new Group();
  private readonly pools: ReturnType<typeof pool>[];

  /** Without a sheet of clumps there can't be any plants of those kinds. */
  constructor(shadows: boolean, atlas: Uint8Array, clumps?: Texture) {
    this.pools = shrubs.map((s, i) =>
      pool(
        s,
        shadows,
        atlas.subarray(i * PLANT_BYTES, (i + 1) * PLANT_BYTES),
        PLANT_FRAME_SIZE
      )
    );

    if (clumps) {
      const rows = undergrowth.length;

      for (const [row, s] of undergrowth.entries())
        this.pools.push(
          pool(s, shadows, { map: clumps, row, rows }, CLUMP_FRAME)
        );
    }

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
    const { mesh, casters, cards } = this.pools[patch.kind];
    const flat = cast ? casters : cards;

    if (chunkDistance >= meshReach) {
      flat.add(patch, 0, count);

      return;
    }

    const { lod } = kinds[patch.kind];
    const { sites, shapes } = patch;
    let first = 0;
    let modelled = false;

    for (let i = 0; i <= count; i++) {
      const next =
        i < count &&
        lod.selectSquared(
          (sites[i * 4] - eye.x) ** 2 +
            (sites[i * 4 + 1] - eye.y) ** 2 +
            (sites[i * 4 + 2] - eye.z) ** 2,
          pixelAngle,
          shapes[i * 4]
        ) === "mesh";

      if (i < count && next === modelled) continue;

      if (i > first) (modelled ? mesh : flat).add(patch, first, i - first);
      first = i;
      modelled = next;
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
