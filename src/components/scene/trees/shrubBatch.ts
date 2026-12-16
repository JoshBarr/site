import { Color, Group, InstancedMesh, type Vector3 } from "three/webgpu";
import { NEAR_SHADOW_LAYER } from "../environment";
import { castsNearShadow } from "../landmarks/nearShadow";
import { precompileHidden } from "../pipelines";
import { send } from "../upload";
import { plantCards, PLANT_BYTES } from "../vegetation/cards";
import { createModel } from "../vegetation/layer";
import {
  type PlantPose,
  writeCardPose,
  writeMeshPose,
} from "../vegetation/pose";
import { shrubs } from "../vegetation/shrubs";
import type { Species } from "../vegetation/planting";

const meshReach = Math.max(...shrubs.map((s) => s.lod.meshReach));

if (!Number.isFinite(meshReach))
  throw new RangeError("Pooled shrubs need a finite mesh distance");

export interface Shrub extends PlantPose {
  kind: number;
}

// Keep the previous order so a stationary camera doesn't upload again.
// The shadow pass reads just the prefix of cards inside the shadow volume.
class Instances {
  private previous: Shrub[] = [];
  private count = 0;
  private retained = 0;

  add(plant: Shrub) {
    if (this.count === this.retained && this.previous[this.count] === plant)
      this.retained++;
    else this.previous[this.count] = plant;
    this.count++;
  }

  finish(
    write: (plant: Shrub, i: number) => void,
    upload: (count: number, start: number) => void,
    reset = false
  ) {
    const start = reset ? 0 : this.retained;

    for (let i = start; i < this.count; i++) write(this.previous[i], i);
    upload(this.count, start);
    this.previous.length = this.count;
    this.count = this.retained = 0;
  }
}

function pool(species: Species, shadows: boolean, baked: Uint8Array) {
  const model = createModel(species, baked);
  const group = new Group();
  group.name = species.name;

  const near = new Instances(),
    far = new Instances();

  const rest: Shrub[] = [];

  // One site per 4 m cell. Even a full square around the eye fits.
  const side = Math.ceil((species.lod.meshReach * 2) / 4) + 2;
  const mesh = new InstancedMesh(model.geometry, model.material, side * side);
  mesh.setColorAt(0, new Color());
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;

  if (shadows) castsNearShadow(mesh);
  group.add(mesh);
  precompileHidden(mesh);

  function allocate(capacity: number) {
    const cards = plantCards(model.cards.material, capacity);
    const shadow = plantCards(model.cards.material, 0).mesh;
    shadow.geometry.setAttribute("site", cards.sites);
    shadow.geometry.setAttribute("shape", cards.shapes);
    shadow.layers.set(NEAR_SHADOW_LAYER);
    shadow.castShadow = true;
    cards.mesh.receiveShadow = true;
    cards.mesh.frustumCulled = shadow.frustumCulled = false;
    group.add(cards.mesh, shadow);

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

  function writeMesh(p: Shrub, i: number) {
    writeMeshPose(p, i, mesh.instanceMatrix.array, mesh.instanceColor!.array);
  }

  function uploadMesh(count: number, start: number) {
    mesh.count = count;
    mesh.visible = count > 0;
    send(mesh.instanceMatrix, count, start);
    send(mesh.instanceColor!, count, start);
  }

  function writeCard(p: Shrub, i: number) {
    writeCardPose(p, i, cards.sites.array, cards.shapes.array);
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
    add(plant: Shrub, close: boolean, cast: boolean) {
      if (close) near.add(plant);
      else if (cast) {
        far.add(plant);
        casters++;
      } else rest.push(plant);
    },
    finish() {
      near.finish(writeMesh, uploadMesh);

      const total = casters + rest.length;
      const grow = total > cards.sites.count;

      if (grow) {
        const capacity = Math.max(cards.sites.count * 2, total);
        cards.dispose();
        cards = allocate(capacity);
      }

      for (const plant of rest) far.add(plant);
      far.finish(writeCard, uploadCards, grow);
      casters = rest.length = 0;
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

  constructor(shadows: boolean, atlas: Uint8Array) {
    this.pools = shrubs.map((species, i) =>
      pool(
        species,
        shadows,
        atlas.subarray(i * PLANT_BYTES, (i + 1) * PLANT_BYTES)
      )
    );

    for (const batch of this.pools) this.object.add(batch.group);
  }

  draw(
    plants: Shrub[],
    count: number,
    eye: Vector3,
    pixelAngle: number,
    cast: boolean,
    chunkDistance = 0
  ) {
    if (chunkDistance >= meshReach) {
      for (let i = 0; i < count; i++) {
        const p = plants[i];
        this.pools[p.kind].add(p, false, cast);
      }

      return;
    }

    for (let i = 0; i < count; i++) {
      const p = plants[i];

      const distanceSquared =
        (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2;

      const level = shrubs[p.kind].lod.selectSquared(
        distanceSquared,
        pixelAngle,
        p.height
      );

      this.pools[p.kind].add(p, level === "mesh", cast);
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
