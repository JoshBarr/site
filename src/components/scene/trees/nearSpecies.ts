import {
  BufferAttribute,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Material,
  Mesh,
  Sphere,
  Vector3,
} from "three/webgpu";
import type { Casters } from "../landmarks/liveShadow";

import { SWAY_RANGE } from "../landmarks/cascades";
import { NEAR_SHADOW_LAYER } from "../environment";
import { castsNearShadow } from "../landmarks/nearShadow";
import { TREES_ORDER } from "../multiDraw";
import { drawOnce, precompileHidden } from "../pipelines";
import { switchedOff } from "../stats";
import { VERTICAL_SCALE } from "../terrain/scale";
import {
  groundOf,
  kindOf,
  type TreesManifest,
  type TreeTile,
} from "./manifest";
import { sendRange } from "../upload";
import { shaderHash } from "../shaderHash";
import { leafyModels } from "./leafy";
import { treeLOD } from "./lod";
import { SPECIES, type TreeModel, VARIANTS } from "./species";
import { bakedKinds, speciesOf } from "./speciesOf";

// The trees close to the camera as models
// (leafy.ts), copied out of the loaded tiles whenever the camera has moved
// far enough or tiles have come or gone: an instanced mesh for each kind,
// shape and level of detail. Neighbouring levels share a transition band.

/** Trunks start this far underground (octMaterial.ts's), m. */
const SINK = 1.5;

/** Gathered this far past the near distance; again after half of it, m. */
const SLACK = 40;

const DRAWN = treeLOD.meshes;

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

/**
 * Only the models whose trees are in view are drawn (?off=nearcull: every
 * one gathered, behind the camera too). They're gathered all round it, to
 * be there whichever way it turns, and each is a few hundred to a few
 * thousand vertices that the GPU works through whether or not it's in the
 * picture: among Mt Victoria's trees, 356 trees were 311,000 vertices a
 * frame, and the 139 in view 115,000. On an M1 that's about 0.1 ms of GPU
 * a frame, which is as small as the meter reads (scripts/perf/cost.mjs,
 * three rounds each way, 2026-12-12: the models 0.18 to 0.35 ms against
 * 0.32 to 0.39, the frame 13.49 against 13.63).
 */
const IN_VIEW_ONLY = !(
  typeof location !== "undefined" && switchedOff("nearcull")
);

/** A tree out of view is still drawn while its shadow may be in it: so far, m. */
const SHADOW_REACH = 60;

/** A tree sways and flutters this far past its lidar size, m. */
const SWAY = 1.5;

/**
 * The view the trees are tried against may be the frame before's, if the
 * camera's moved after the layers' turn in a frame (not checked): each
 * tree is taken as wider by this much of its distance, a frame's turn at
 * 140° a second.
 */
const TURN = 0.04;

/** Scratch for which of a bucket's trees are in view. */
let seen = new Uint32Array(0);

const sphere = new Sphere();

/** The trees of one model. */
class Bucket {
  sways = false;
  readonly mesh: Mesh<InstancedBufferGeometry>;
  /** Trees gathered. */
  count = 0;
  private capacity = 0;
  /** The trees gathered, in tile order. Only their indices are sorted. */
  private trees = new Uint16Array(0);
  private tiles = new Float32Array(0);
  /** Each tree's squared distance from the camera, as gathered. */
  private far = new Float32Array(0);
  private order = new Uint32Array(0);
  /** A ball round each: its middle, its radius and the tree's height. */
  private bounds = new Float32Array(0);
  /** The ones drawn, as the GPU has them, and which of the gathered they are. */
  private drawnTrees = new Uint16Array(0);
  private drawnTiles = new Float32Array(0);
  private random = new Float32Array(0);
  private drawn = new Uint32Array(0);
  private shown = 0;
  /** A shorter draw leaves the rest of the uploaded records intact. */
  private retained = 0;
  private stale = true;
  private attributes: InstancedBufferAttribute[] = [];
  private model: TreeModel;
  private castsShadows = false;

  private readonly range: (typeof treeLOD.ranges)[number];

  constructor(
    model: TreeModel,
    material: Material,
    aspect: number,
    detail: number
  ) {
    this.range = treeLOD.ranges[detail];
    this.model = model;
    this.mesh = new Mesh(this.allocate(32), material);
    this.mesh.renderOrder = TREES_ORDER;
    this.mesh.matrixAutoUpdate = false;
    // Placed in the shader: the model's bounds aren't the trees'.
    this.mesh.frustumCulled = false;
    this.mesh.userData.aspect = aspect;
    this.mesh.userData.detail = detail;
    this.mesh.visible = false;
  }

  shadows(on: boolean) {
    this.castsShadows = on;

    if (on) castsNearShadow(this.mesh);
    else this.mesh.receiveShadow = true;
  }

  /**
   * The tree at `i` of a tile's records, `far` squared metres away, inside
   * the ball of `radius` round (x, y, z), `height` tall.
   */
  push(
    data: Uint16Array,
    i: number,
    tile: TreeTile,
    key: number,
    far: number,
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number
  ) {
    if (this.count === this.capacity) {
      this.mesh.geometry.dispose();
      this.mesh.geometry = this.allocate(this.capacity * 2, this.count);

      if (this.castsShadows) castsNearShadow(this.mesh);
    }

    const at = this.count;
    this.order[at] = at;
    this.trees[at * 4] = data[i];
    this.trees[at * 4 + 1] = data[i + 1];
    this.trees[at * 4 + 2] = data[i + 2];
    this.trees[at * 4 + 3] = data[i + 3];
    this.tiles[at * 4] = tile.minX;
    this.tiles[at * 4 + 1] = tile.minZ;
    this.tiles[at * 4 + 2] = tile.size;
    // Near models don't need a tile count. Keep the PCG key beside
    // the tile so it follows the tree through the distance sort.
    this.tiles[at * 4 + 3] = key;
    this.far[at] = far;
    this.bounds[at * 5] = x;
    this.bounds[at * 5 + 1] = y;
    this.bounds[at * 5 + 2] = z;
    this.bounds[at * 5 + 3] = radius;
    this.bounds[at * 5 + 4] = height;
    this.count++;
  }

  /** The gathering's done: in order, and to be drawn afresh. */
  commit() {
    if (NEAREST_FIRST && this.count > 1) {
      const { far } = this;
      this.order.subarray(0, this.count).sort((a, b) => far[a] - far[b]);
    }

    this.stale = true;
  }

  /**
   * Draws the trees gathered that are in `view`, or whose shadows may be:
   * each one's ball is stretched down the light, `shade` its way along the
   * ground for each metre of height (zero for no shadows). Every tree with
   * no `view`. Nothing's sent to the GPU while the same trees are in view.
   */
  show(view: Frustum | null, shade: Vector3, camera: Vector3, limit2: number) {
    const { count, bounds, drawn, range } = this;

    if (seen.length < count) seen = new Uint32Array(this.capacity);

    let shown = 0;
    this.sways = false;
    let same = !this.stale;

    for (let n = 0; n < count; n++) {
      const i = this.order[n];
      const at = i * 5;
      // Recheck the current distance every frame, including between gathers.
      const dx = bounds[at] - camera.x;
      const dy = bounds[at + 1] - bounds[at + 4] * 0.5 - camera.y;
      const dz = bounds[at + 2] - camera.z;

      const distance2 = dx * dx + dy * dy + dz * dz;

      if (!range.admitsSquared(distance2, limit2)) continue;

      if (view) {
        const reach = Math.min(bounds[at + 4] * shade.y, SHADOW_REACH) / 2;

        sphere.center.set(
          bounds[at] + shade.x * reach,
          bounds[at + 1],
          bounds[at + 2] + shade.z * reach
        );
        sphere.radius = bounds[at + 3] + reach;

        if (!view.intersectsSphere(sphere)) continue;
      }

      if (distance2 < SWAY_RANGE * SWAY_RANGE) this.sways = true;

      if (same && (shown >= this.shown || drawn[shown] !== i)) same = false;

      seen[shown++] = i;
    }

    if (same && shown === this.shown) return;

    // Keep the visible IDs in draw order. A turn can drop just the tail,
    // and a new gather can renumber the same trees without moving them.
    let first = shown;
    let end = 0;

    for (let n = 0; n < shown; n++) {
      const from = seen[n];

      if (!this.stale && n < this.shown && drawn[n] === from) continue;

      drawn[n] = from;
      const source = from * 4;
      const start = n * 4;

      // The packed x/z determine the random key, including rotation.
      // The fourth uploaded tile component holds the derived sine.
      if (
        n < this.retained &&
        this.drawnTrees[start] === this.trees[source] &&
        this.drawnTrees[start + 1] === this.trees[source + 1] &&
        this.drawnTrees[start + 2] === this.trees[source + 2] &&
        this.drawnTrees[start + 3] === this.trees[source + 3] &&
        this.drawnTiles[start] === this.tiles[source] &&
        this.drawnTiles[start + 1] === this.tiles[source + 1] &&
        this.drawnTiles[start + 2] === this.tiles[source + 2]
      )
        continue;

      first = Math.min(first, n);
      end = n + 1;

      for (let j = 0; j < 4; j++) {
        this.drawnTrees[start + j] = this.trees[source + j];
      }

      this.drawnTiles[start] = this.tiles[source];
      this.drawnTiles[start + 1] = this.tiles[source + 1];
      this.drawnTiles[start + 2] = this.tiles[source + 2];
      setTreeRandom(
        this.tiles[source + 3],
        this.drawnTiles,
        this.random,
        start
      );
    }

    this.shown = shown;
    this.retained = Math.max(this.retained, shown);
    this.stale = false;
    this.mesh.geometry.instanceCount = shown;
    this.mesh.visible = shown > 0;

    if (end === 0) return;

    for (const attribute of this.attributes)
      sendRange(attribute, first * 4, (end - first) * 4);
  }

  /** A geometry for `capacity` trees, keeping the first `keep` gathered. */
  private allocate(capacity: number, keep = 0) {
    const trees = new Uint16Array(capacity * 4);
    const tiles = new Float32Array(capacity * 4);
    const far = new Float32Array(capacity);
    const bounds = new Float32Array(capacity * 5);
    trees.set(this.trees.subarray(0, keep * 4));
    tiles.set(this.tiles.subarray(0, keep * 4));
    far.set(this.far.subarray(0, keep));
    bounds.set(this.bounds.subarray(0, keep * 5));
    this.trees = trees;
    this.tiles = tiles;
    this.far = far;
    // Growth happens during a gather, before the distance sort.
    this.order = new Uint32Array(capacity);

    for (let i = 0; i < keep; i++) this.order[i] = i;

    this.bounds = bounds;
    this.drawnTrees = new Uint16Array(capacity * 4);
    this.drawnTiles = new Float32Array(capacity * 4);
    this.random = new Float32Array(capacity * 4);
    this.drawn = new Uint32Array(capacity);
    this.shown = 0;
    this.retained = 0;
    this.stale = true;
    this.capacity = capacity;

    this.attributes = [
      new InstancedBufferAttribute(this.drawnTrees, 4, true),
      new InstancedBufferAttribute(this.drawnTiles, 4),
      new InstancedBufferAttribute(this.random, 4),
    ];

    return modelGeometry(this.model, this.attributes, 0);
  }
}

function setTreeRandom(
  key: number,
  tiles: Float32Array,
  random: Float32Array,
  start: number
) {
  // Replace the CPU key with the sine in the uploaded tile. Together
  // with the cosine this rotates both positions and normals, including
  // the shadow draw, without trigonometry per vertex.
  const angle = Math.fround(
    shaderHash(Math.fround(key + 3)) * Math.fround(Math.PI * 2)
  );

  tiles[start + 3] = Math.sin(angle);
  random[start] = Math.cos(angle);

  for (let j = 1; j < 4; j++) {
    random[start + j] = shaderHash(Math.fround(key + (3 + j)));
  }
}

function modelGeometry(
  model: TreeModel,
  attributes: InstancedBufferAttribute[],
  count: number
) {
  const { at, facing, paint, skin, index } = model;
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("at", new BufferAttribute(at, 3));
  geometry.setAttribute("facing", new BufferAttribute(facing, 3));
  geometry.setAttribute("paint", new BufferAttribute(paint, 3));
  geometry.setAttribute("skin", new BufferAttribute(skin, 3));
  geometry.setIndex(
    new BufferAttribute(
      at.length / 3 < 65535 ? new Uint16Array(index) : index,
      1
    )
  );
  geometry.setAttribute("tree", attributes[0]);
  geometry.setAttribute("treeTile", attributes[1]);
  geometry.setAttribute("treeRandom", attributes[2]);
  geometry.instanceCount = count;

  return geometry;
}

/** One packed tree at the origin for the model browser. Use the same
 * per-instance random values, geometry and object uniforms as a tile. */
export function treeSample<T extends Material>(
  material: T,
  data: Uint16Array,
  encoding: TreesManifest["encoding"]
) {
  const height = (data[3] >> 8) * encoding.heightStep;
  const radius = (data[3] & 255) * encoding.radiusStep;

  const kind = kindOf(data[2], encoding);

  if (kind === null) throw new Error("Tree preview requires a species");
  const { variant, key } = speciesOf(data[0], data[1], height, radius, kind);

  const tile = new Float32Array(4);
  const random = new Float32Array(4);
  setTreeRandom(key, tile, random, 0);

  return leafyModels(kind, variant, DRAWN).map((model, detail) => {
    const geometry = modelGeometry(
      model,
      [
        new InstancedBufferAttribute(data, 4, true),
        new InstancedBufferAttribute(tile, 4),
        new InstancedBufferAttribute(random, 4),
      ],
      1
    );

    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.userData.aspect = SPECIES[kind].aspect;
    mesh.userData.detail = detail;

    return mesh;
  });
}

export class NearSpecies {
  readonly group = new Group();
  private material: Material;
  /** By kind, shape, then detail: DRAWN's order. */
  private buckets: Bucket[] = [];
  private gatheredDistance = -1;
  private gatheredAt = new Vector3(Infinity, 0, 0);
  private gatheredTiles = new Set<string>();
  private stale = true;
  private encoding: TreesManifest["encoding"];
  private castsShadows = false;
  private warm: Mesh | null = null;
  /** Which way a shadow lies along the ground, and how long a metre casts. */
  private shade = new Vector3();
  private lastShade = new Vector3();
  private lastEye = new Vector3();
  private lastView = new Frustum();

  constructor(
    material: Material,
    { encoding }: TreesManifest,
    private readonly casters: Pick<Casters, "nearActivity" | "sunDirection">
  ) {
    this.material = material;
    this.encoding = encoding;
    this.group.matrixAutoUpdate = false;
    this.group.name = "near trees";

    SPECIES.forEach(({ aspect }, kind) => {
      for (let variant = 0; variant < VARIANTS; variant++) {
        const models = leafyModels(kind, variant, DRAWN);

        for (const [detail, model] of models.entries()) {
          const bucket = new Bucket(model, material, aspect, detail);

          this.buckets.push(bucket);
          this.group.add(bucket.mesh);
        }
      }
    });

    // All species share one material. Warm it with a low-detail model.
    precompileHidden(this.buckets[DRAWN.length - 1].mesh);
  }

  shadows(on: boolean) {
    this.castsShadows = on;

    for (const bucket of this.buckets) bucket.shadows(on);

    if (!on || this.warm) return;

    // Nothing, drawn into the near map once, for its shader to be there
    // before the first tree's near: the slowest to build of the shadows',
    // 3.5 ms of a frame on an M1.
    const [model] = leafyModels(0, 0, DRAWN).slice(-1);
    const bucket = new Bucket(model, this.material, 1, DRAWN.length - 1);
    const { mesh } = bucket;
    bucket.shadows(true);
    mesh.name = "near trees' shadow stand-in";
    mesh.layers.set(NEAR_SHADOW_LAYER);
    mesh.geometry.setDrawRange(0, 0);
    mesh.geometry.instanceCount = 1;
    this.warm = drawOnce(mesh);
    this.group.add(mesh);
  }

  invalidate(key?: string) {
    if (key === undefined || this.gatheredTiles.has(key)) this.stale = true;
  }

  /**
   * `tiles` with the records loaded for each (`dataOf`) and how far each is
   * from the camera (`distanceTo`); `view` is what the camera sees.
   */
  update(
    tiles: TreeTile[],
    dataOf: (tile: TreeTile) => Uint16Array | undefined,
    distanceTo: (tile: TreeTile) => number,
    camera: Vector3,
    nearDistance: number,
    view: Frustum
  ) {
    if (this.castsShadows && this.buckets.some((bucket) => bucket.sways))
      this.casters.nearActivity.request();

    const regather =
      this.stale ||
      this.gatheredDistance !== nearDistance ||
      camera.distanceToSquared(this.gatheredAt) >= (SLACK / 2) ** 2;

    if (regather) {
      this.gather(tiles, dataOf, distanceTo, camera, nearDistance);
    }

    // Down the light from the trees, as the near shadow map's aimed
    // (environment.ts's sunDirection, which is the moon's by night).
    const { shade } = this;
    const toward = this.casters.sunDirection.value;

    if (this.castsShadows && toward.y > 0.02) {
      const level = Math.hypot(toward.x, toward.z) || 1;
      shade.set(-toward.x / level, level / toward.y, -toward.z / level);
    } else {
      shade.set(0, 0, 0);
    }

    // Wind runs in the shader. Visibility only depends on the gathered
    // trees, the eye, the view planes and the direction of the shadows.
    if (
      !regather &&
      this.lastEye.equals(camera) &&
      this.lastShade.equals(shade) &&
      view.planes.every((plane, i) => plane.equals(this.lastView.planes[i]))
    ) {
      return;
    }

    this.lastEye.copy(camera);
    this.lastShade.copy(shade);
    this.lastView.copy(view);
    const limit2 = (nearDistance + 1) ** 2;

    for (const bucket of this.buckets) {
      bucket.show(IN_VIEW_ONLY ? view : null, shade, camera, limit2);
    }
  }

  private gather(
    tiles: TreeTile[],
    dataOf: (tile: TreeTile) => Uint16Array | undefined,
    distanceTo: (tile: TreeTile) => number,
    camera: Vector3,
    nearDistance: number
  ) {
    this.stale = false;
    this.gatheredDistance = nearDistance;
    this.gatheredAt.copy(camera);
    const reach = nearDistance + SLACK;
    const scale = VERTICAL_SCALE;
    const { encoding } = this;
    const { heightStep, radiusStep } = encoding;
    const baked = bakedKinds(encoding);

    for (const bucket of this.buckets) bucket.count = 0;

    // Include pending tiles inside the margin. An arrival or eviction
    // outside it cannot change a model until the camera gathers again.
    this.gatheredTiles.clear();

    for (const tile of tiles) {
      if (distanceTo(tile) > reach) continue;
      this.gatheredTiles.add(tile.key);
      const data = dataOf(tile);

      if (!data) continue;
      const unit = tile.size / 65535;

      for (let i = 0; i < data.length; i += 4) {
        const dx = tile.minX + data[i] * unit - camera.x;
        const dz = tile.minZ + data[i + 1] * unit - camera.z;

        const dy = groundOf(data[i + 2], encoding) * scale - camera.y;

        const far = dx * dx + dy * dy + dz * dz;

        if (far > reach * reach) continue;

        const height = (data[i + 3] >> 8) * heightStep;
        const radius = (data[i + 3] & 255) * radiusStep;

        const { kind, variant, key } = speciesOf(
          data[i],
          data[i + 1],
          height,
          radius,
          baked ? kindOf(data[i + 2], encoding) : null
        );

        const { aspect, girth } = SPECIES[kind];
        const distance = Math.sqrt(far);

        // Cover the trunk and crown, including sway and one frame's turn.
        const bound =
          Math.hypot(height / 2 + SINK, (radius * girth) / aspect) +
          SWAY +
          distance * TURN;

        // Until the next gather the eye can move half the slack. Keep
        // every model it could need on the CPU. show() narrows this to
        // the current overlap before uploading instances.
        for (let detail = 0; detail < DRAWN.length; detail++) {
          const { start, end } = treeLOD.ranges[detail];

          if (distance + SLACK / 2 < start || distance - SLACK / 2 >= end)
            continue;
          this.buckets[
            (kind * VARIANTS + variant) * DRAWN.length + detail
          ].push(
            data,
            i,
            tile,
            key,
            far,
            dx + camera.x,
            dy + camera.y + height / 2,
            dz + camera.z,
            bound,
            height
          );
        }
      }
    }

    for (const bucket of this.buckets) bucket.commit();
  }

  dispose() {
    for (const bucket of this.buckets) bucket.mesh.geometry.dispose();
    this.warm?.geometry.dispose();
    this.material.dispose();
  }
}
