import {
  Color,
  Frustum,
  Sphere,
  type Camera,
  type Mesh,
  InstancedMesh,
  Matrix4,
  Vector3,
  DoubleSide,
  MeshStandardNodeMaterial,
  Group,
} from "three/webgpu";
import {
  attribute,
  texture,
  varying,
  positionGeometry,
  positionLocal,
} from "three/tsl";
import { foliageMap } from "../trees/octMaterial";
import { SHADE_SCALE } from "../trees/foliage";
import { send } from "../upload";
import { random } from "../random";
import { cardMaterial, plantCards } from "./cards";
import type { PlantSite, Species } from "./planting";
import { bend, MAX_WIND } from "./wind";

interface Planting {
  species: Species;
  sites: readonly PlantSite[];
  /** Local x,z to scene coordinates. */
  origin: Vector3;
  ground: (x: number, z: number) => number;
  /** Height of any paving or planting bed above the sampled ground. */
  lift?: number;
}

interface Patch {
  bounds: Sphere;
  matrices: Float32Array;
  colours: Float32Array;
  plants: Float32Array;
  shapes: Float32Array;
  count: number;
}

// Group the static transforms once. The original site index still seeds
// each plant, so changing detail never changes its position or bearing.
function patches({ ground, sites, species, lift = 0 }: Planting) {
  const top = Math.max(species.root, species.height - species.root);
  const cells = new Map<string, number[]>();
  sites.forEach(([x, z], i) => {
    const key = `${Math.floor(x / 6)},${Math.floor(z / 6)}`;
    const cell = cells.get(key);

    if (cell) cell.push(i);
    else cells.set(key, [i]);
  });

  const matrix = new Matrix4(),
    color = new Color(),
    scale = new Vector3();

  return Array.from(cells.values(), (indices) => {
    const matrices = new Float32Array(16 * indices.length);
    const colours = new Float32Array(3 * indices.length);
    const plants = new Float32Array(4 * indices.length);
    const shapes = new Float32Array(4 * indices.length);
    const bounds = new Sphere();
    const position = new Vector3();
    let extent = 0;
    indices.forEach((i, j) => {
      const [x, z, h] = sites[i];
      position.set(x, ground(x, z) + lift, z);
      bounds.expandByPoint(position);
      const size = 0.95 + random(i + 308) * 0.55;
      extent = Math.max(extent, size * Math.hypot(species.radius, h * top));
      const turn = random(i) * Math.PI * 2;
      matrix.makeRotationY(turn);
      matrix.scale(scale.set(size, h * size, size));
      matrix.setPosition(position);
      matrix.toArray(matrices, 16 * j);
      color.setScalar(0.45 + random(2 * i) * 0.63).toArray(colours, 3 * j);
      position.toArray(plants, j * 4);
      plants[j * 4 + 3] = size;
      // Tree cards rotate in the x,z plane, opposite to makeRotationY.
      shapes.set([h * size, Math.cos(turn), -Math.sin(turn), color.r], j * 4);
    });
    bounds.radius += extent + species.sway * MAX_WIND * Math.SQRT2;

    return { bounds, matrices, colours, plants, shapes, count: indices.length };
  });
}

// One draw per detail. Only upload the suffix after the first patch
// that changed, including when a patch moves between the two batches.
function batch(
  mesh: Mesh,
  write: (patch: Patch, start: number) => void,
  upload: (count: number, retained: number) => void
) {
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const previous: Patch[] = [];

  let index = 0,
    count = 0,
    retained = 0;

  return {
    add(patch: Patch) {
      if (count === retained && previous[index] === patch) {
        retained += patch.count;
      } else {
        write(patch, count);
        previous[index] = patch;
      }

      index++;
      count += patch.count;
    },
    finish() {
      mesh.visible = count > 0;
      upload(count, retained);
      previous.length = index;
      index = 0;
      retained = count = 0;
    },
  };
}

export function createModel(species: Species, baked: Uint8Array) {
  const geometry = species.geometry();

  const material = new MeshStandardNodeMaterial({
    vertexColors: true,
    side: DoubleSide,
    roughness: 0.93,
  });

  material.positionNode = bend(positionLocal, positionGeometry.y, species);

  if (geometry.hasAttribute("skin")) {
    const skin = varying(attribute("skin", "vec3"));
    const picture = texture(foliageMap(), skin.xy).depth(skin.z);
    material.colorNode = picture.rrr.mul(SHADE_SCALE);
    material.opacityNode = picture.g;
    material.alphaTest = 0.3;
    material.maskShadowNode = picture.g.greaterThan(0.3);
  }

  const cards = cardMaterial(species, baked);

  return {
    geometry,
    material,
    cards,
    users: 0,
    dispose() {
      geometry.dispose();
      material.dispose();
      cards.dispose();
    },
  };
}

function createPlanting(plan: Planting, model: ReturnType<typeof createModel>) {
  const { species, sites, origin } = plan;
  const cells = patches(plan);
  const bounds = new Sphere();

  for (const cell of cells) {
    cell.bounds.center.add(origin);
    bounds.union(cell.bounds);
  }

  const mesh = new InstancedMesh(model.geometry, model.material, sites.length);
  mesh.name = species.name + " mesh";
  mesh.setColorAt(0, new Color());
  const cards = plantCards(model.cards.material, sites.length);
  cards.mesh.name = species.name + " impostors";
  const group = new Group();
  group.name = species.name;
  group.position.copy(origin);
  group.visible = false;
  group.add(mesh, cards.mesh);

  const near = batch(
    mesh,
    (patch, start) => {
      mesh.instanceMatrix.array.set(patch.matrices, start * 16);
      mesh.instanceColor!.array.set(patch.colours, start * 3);
    },
    (count, retained) => {
      mesh.count = count;
      send(mesh.instanceMatrix, count, retained);
      send(mesh.instanceColor!, count, retained);
    }
  );

  const mid = batch(
    cards.mesh,
    (patch, start) => {
      cards.sites.array.set(patch.plants, start * 4);
      cards.shapes.array.set(patch.shapes, start * 4);
    },
    (count, retained) => {
      cards.mesh.geometry.instanceCount = count;
      send(cards.sites, count, retained);
      send(cards.shapes, count, retained);
    }
  );

  return {
    group,
    update(view: Frustum, eye: Vector3, pixelAngle: number) {
      // Keep the previous instance buffers while the whole area is hidden.
      if (
        !view.intersectsSphere(bounds) ||
        bounds.distanceToPoint(eye) * pixelAngle >= species.cardPixel
      ) {
        group.visible = false;

        return;
      }

      for (const cell of cells) {
        if (!view.intersectsSphere(cell.bounds)) continue;
        const distance = eye.distanceTo(cell.bounds.center);
        const metres = distance * pixelAngle;

        if (metres < species.meshPixel && distance < species.meshDistance)
          near.add(cell);
        else if (metres < species.cardPixel) mid.add(cell);
      }

      near.finish();
      mid.finish();
      group.visible = mesh.visible || cards.mesh.visible;
    },
    dispose() {
      mesh.dispose();
      cards.mesh.geometry.dispose();
    },
  };
}

// Register once the source area's terrain is ready. All beds in one plan
// share a pair of draws, regardless of how many patches intersect the view.
export class VegetationLayer {
  readonly group = new Group();
  private readonly view = new Frustum();
  private readonly matrix = new Matrix4();
  private readonly models = new Map<Species, ReturnType<typeof createModel>>();
  private readonly areas = new Set<ReturnType<typeof createPlanting>>();

  constructor() {
    this.group.name = "Vegetation";
  }

  plant(plan: Planting, baked: Uint8Array) {
    if (!plan.sites.length) return () => {};

    const { species } = plan;
    const model = this.models.get(species) ?? createModel(species, baked);
    const area = createPlanting(plan, model);
    this.models.set(species, model);
    model.users++;
    this.areas.add(area);
    this.group.add(area.group);

    return () => {
      if (!this.areas.delete(area)) return;
      this.group.remove(area.group);
      area.dispose();

      if (--model.users === 0) {
        this.models.delete(species);
        model.dispose();
      }
    };
  }

  update(camera: Camera, pixelAngle: number) {
    if (!this.areas.size) return;
    this.matrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    this.view.setFromProjectionMatrix(this.matrix, camera.coordinateSystem);

    for (const area of this.areas)
      area.update(this.view, camera.position, pixelAngle);
  }
}
