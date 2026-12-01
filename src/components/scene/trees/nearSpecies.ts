import {
  BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Material,
  Mesh,
  Vector3,
} from "three/webgpu";
import { castsNearShadow } from "../landmarks/nearShadow";
import { switchedOff } from "../stats";
import { VERTICAL_SCALE } from "../terrain/scale";
import {
  groundOf,
  kindOf,
  type TreesManifest,
  type TreeTile,
} from "./manifest";
import { buildTree, SPECIES, TreeModel, VARIANTS } from "./species";
import { bakedKinds, speciesOf } from "./speciesOf";

// The trees close to the camera as models
// (species.ts), copied out of the loaded tiles whenever the camera has moved
// far enough or tiles have come or gone: an instanced mesh for each kind,
// shape and level of detail, each tree in the one it belongs to.

/** Gathered this far past the near distance; again after half of it, m. */
const SLACK = 40;

/** Closer than this, a tree's the finer of its two models, m. */
const CLOSE = 90;

/**
 * Each model's trees drawn nearest first, so the ones behind fail the depth
 * test before they're shaded (?off=nearfront: in the tiles' order). Close
 * among the Mt Victoria trees on an M1, farthest first was 0.4 ms a frame
 * slower than nearest first; the tiles' own order was near enough to
 * nearest first already (2026-12-01).
 */
const NEAREST_FIRST = !(
  typeof location !== "undefined" && switchedOff("nearfront")
);

/** Scratch for sorting a bucket's trees by distance. */
let order = new Uint32Array(0);
let spareTrees = new Uint16Array(0);
let spareTiles = new Float32Array(0);

/** The trees of one model. */
class Bucket {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  count = 0;
  private capacity = 0;
  private trees = new Uint16Array(0);
  private tiles = new Float32Array(0);
  /** Each tree's squared distance from the camera, as gathered. */
  private far = new Float32Array(0);
  private attributes: InstancedBufferAttribute[] = [];
  private model: TreeModel;
  private castsShadows = false;

  constructor(model: TreeModel, material: Material, aspect: number) {
    this.model = model;
    this.mesh = new Mesh(this.allocate(256), material);
    this.mesh.matrixAutoUpdate = false;
    // Placed in the shader: the model's bounds aren't the trees'.
    this.mesh.frustumCulled = false;
    this.mesh.userData.aspect = aspect;
    this.mesh.visible = false;
  }

  shadows(on: boolean) {
    this.castsShadows = on;

    if (on) castsNearShadow(this.mesh);
    else this.mesh.receiveShadow = true;
  }

  /** The tree at `i` of a tile's records, `far` squared metres away. */
  push(data: Uint16Array, i: number, tile: TreeTile, far: number) {
    if (this.count === this.capacity) {
      this.mesh.geometry.dispose();
      this.mesh.geometry = this.allocate(this.capacity * 2, this.count);

      if (this.castsShadows) castsNearShadow(this.mesh);
    }

    this.trees.set(data.subarray(i, i + 4), this.count * 4);
    this.tiles[this.count * 4] = tile.minX;
    this.tiles[this.count * 4 + 1] = tile.minZ;
    this.tiles[this.count * 4 + 2] = tile.size;
    this.tiles[this.count * 4 + 3] = tile.count;
    this.far[this.count] = far;
    this.count++;
  }

  commit() {
    if (NEAREST_FIRST && this.count > 1) this.sort();

    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;

    for (const attribute of this.attributes) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * 4);
      attribute.needsUpdate = true;
    }
  }

  /** The trees in order of distance, nearest first. */
  private sort() {
    const { count, far } = this;

    if (order.length < count) {
      order = new Uint32Array(this.capacity);
      spareTrees = new Uint16Array(this.capacity * 4);
      spareTiles = new Float32Array(this.capacity * 4);
    }

    const by = order.subarray(0, count);

    for (let i = 0; i < count; i++) by[i] = i;
    by.sort((a, b) => far[a] - far[b]);

    for (let i = 0; i < count; i++) {
      const from = by[i];
      spareTrees.set(this.trees.subarray(from * 4, from * 4 + 4), i * 4);
      spareTiles.set(this.tiles.subarray(from * 4, from * 4 + 4), i * 4);
    }

    this.trees.set(spareTrees.subarray(0, count * 4));
    this.tiles.set(spareTiles.subarray(0, count * 4));
  }

  /** A geometry for `capacity` trees, keeping the first `keep` of the old. */
  private allocate(capacity: number, keep = 0) {
    const trees = new Uint16Array(capacity * 4);
    const tiles = new Float32Array(capacity * 4);
    const far = new Float32Array(capacity);
    trees.set(this.trees.subarray(0, keep * 4));
    tiles.set(this.tiles.subarray(0, keep * 4));
    far.set(this.far.subarray(0, keep));
    this.trees = trees;
    this.tiles = tiles;
    this.far = far;
    this.capacity = capacity;

    const { at, facing, paint, index } = this.model;
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute("at", new BufferAttribute(at, 3));
    geometry.setAttribute("facing", new BufferAttribute(facing, 3));
    geometry.setAttribute("paint", new BufferAttribute(paint, 3));
    geometry.setIndex(new BufferAttribute(index, 1));
    this.attributes = [
      new InstancedBufferAttribute(trees, 4, true),
      new InstancedBufferAttribute(tiles, 4),
    ];
    geometry.setAttribute("tree", this.attributes[0]);
    geometry.setAttribute("treeTile", this.attributes[1]);
    geometry.instanceCount = 0;

    return geometry;
  }
}

export class NearSpecies {
  readonly group = new Group();
  private material: Material;
  /** By kind, shape, then detail: close, mid. */
  private buckets: Bucket[] = [];
  private gatheredAt = new Vector3(Infinity, 0, 0);
  private stale = true;
  private encoding: TreesManifest["encoding"];

  constructor(material: Material, { encoding }: TreesManifest) {
    this.material = material;
    this.encoding = encoding;
    this.group.matrixAutoUpdate = false;
    this.group.name = "near trees";

    SPECIES.forEach(({ aspect }, kind) => {
      for (let variant = 0; variant < VARIANTS; variant++) {
        for (const detail of ["close", "mid"] as const) {
          const bucket = new Bucket(
            buildTree(kind, variant, detail),
            material,
            aspect
          );

          this.buckets.push(bucket);
          this.group.add(bucket.mesh);
        }
      }
    });
  }

  shadows(on: boolean) {
    for (const bucket of this.buckets) bucket.shadows(on);
  }

  invalidate() {
    this.stale = true;
  }

  /**
   * `tiles` with the records loaded for each (`dataOf`) and how far each is
   * from the camera (`distanceTo`).
   */
  update(
    tiles: TreeTile[],
    dataOf: (tile: TreeTile) => Uint16Array | undefined,
    distanceTo: (tile: TreeTile) => number,
    camera: Vector3,
    nearDistance: number
  ) {
    if (
      !this.stale &&
      camera.distanceToSquared(this.gatheredAt) < (SLACK / 2) ** 2
    ) {
      return;
    }

    this.stale = false;
    this.gatheredAt.copy(camera);
    const reach = nearDistance + SLACK;
    const scale = VERTICAL_SCALE;
    const { encoding } = this;
    const { heightStep, radiusStep } = encoding;
    const baked = bakedKinds(encoding);

    for (const bucket of this.buckets) bucket.count = 0;

    for (const tile of tiles) {
      const data = dataOf(tile);

      if (!data || distanceTo(tile) > reach) continue;
      const unit = tile.size / 65535;

      for (let i = 0; i < data.length; i += 4) {
        const dx = tile.minX + data[i] * unit - camera.x;
        const dz = tile.minZ + data[i + 1] * unit - camera.z;

        const dy = groundOf(data[i + 2], encoding) * scale - camera.y;

        const far = dx * dx + dy * dy + dz * dz;

        if (far > reach * reach) continue;

        const { kind, variant } = speciesOf(
          data[i],
          data[i + 1],
          (data[i + 3] >> 8) * heightStep,
          (data[i + 3] & 255) * radiusStep,
          baked ? kindOf(data[i + 2], encoding) : null
        );

        const detail = far < CLOSE * CLOSE ? 0 : 1;
        this.buckets[(kind * VARIANTS + variant) * 2 + detail].push(
          data,
          i,
          tile,
          far
        );
      }
    }

    for (const bucket of this.buckets) bucket.commit();
  }

  dispose() {
    for (const bucket of this.buckets) bucket.mesh.geometry.dispose();
    this.material.dispose();
  }
}
