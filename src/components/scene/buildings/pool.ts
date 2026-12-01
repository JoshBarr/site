import {
  BufferAttribute,
  Group,
  InstancedBufferGeometry,
  Material,
  Mesh,
} from "three/webgpu";
import {
  MID_SHADOW_LAYER,
  NEAR_SHADOW_LAYER,
  REFLECTION_LAYER,
} from "../environment";
import { DrawList, POOLED_ORDER, RangePool } from "../multiDraw";

// Every building tile as one object a pass, not one a tile: each tile's
// vertices and indices kept in their own ranges of shared buffers, and a
// list of indirect draws made each frame, one per tile shown (see
// ../multiDraw.ts, as the trees do). A tile's vertices are in world space
// (see tiles.ts), so a draw needs nothing of its tile but where its
// indices are. three spends 7–9 µs of the main thread on each object it
// draws on an M1; the city view drew 34 tiles in the view alone, more in
// the sea's mirror and the near shadow map.

/** A tile's buildings as decoded: world-space vertices, and indices. */
export interface BuildingData {
  /** x, y, z a vertex, m. */
  position: Float32Array;
  /** Height above the ground and seed a vertex, 0..65535 (see ABOVE_GROUND). */
  extra: Uint16Array;
  index: Uint16Array | Uint32Array;
}

/** Where a tile's buildings are in the shared buffers. */
export interface PoolRange {
  vertex: number;
  vertices: number;
  index: number;
  indices: number;
}

/** Where a tile's drawn this frame (see PooledBuildings.draw). */
export interface TileDraw {
  seen: boolean;
  mirrored: boolean;
  near: boolean;
  mid: boolean;
}

/** Vertices and indices the buffers start with; each doubles as it fills. */
const FIRST_VERTICES = 1 << 19;
const FIRST_INDICES = 1 << 21;

/** Tiles drawn a frame, at most, in any one pass. */
const MAX_DRAWS = 1024;

/** One pass's object: its mesh, on its layer, and its draws. */
interface View {
  mesh: Mesh<InstancedBufferGeometry>;
  list: DrawList;
}

export class PooledBuildings {
  readonly object = new Group();
  private readonly views: View[] = [];
  private readonly main: View;
  private readonly mirror?: View;
  private readonly shadow: View;
  private readonly midShadow: View;
  private readonly vertices = new RangePool(0);
  private readonly indices = new RangePool(0);
  private positions = new Float32Array(0);
  private extras = new Uint16Array(0);
  private indexArray = new Uint32Array(0);
  private positionAttribute = new BufferAttribute(this.positions, 3);
  private extraAttribute = new BufferAttribute(this.extras, 2, true);
  private indexAttribute = new BufferAttribute(this.indexArray, 1);
  private full = false;

  /** `mirrored`: a mesh for the sea's mirror too. */
  constructor(material: Material, mirrored: boolean) {
    this.object.matrixAutoUpdate = false;
    this.object.name = "pooled buildings";
    this.main = this.createView(material, 0);
    this.main.mesh.receiveShadow = true;
    this.shadow = this.createView(material, NEAR_SHADOW_LAYER);
    this.shadow.mesh.castShadow = true;
    this.shadow.mesh.receiveShadow = true;
    this.midShadow = this.createView(material, MID_SHADOW_LAYER);
    this.midShadow.mesh.castShadow = true;
    this.mirror = mirrored
      ? this.createView(material, REFLECTION_LAYER)
      : undefined;
    this.views.push(this.main, this.shadow, this.midShadow);

    if (this.mirror) this.views.push(this.mirror);
    this.resize(FIRST_VERTICES, FIRST_INDICES);
  }

  private createView(material: Material, layer: number): View {
    const mesh = new Mesh(new InstancedBufferGeometry(), material);
    mesh.layers.set(layer);
    mesh.matrixAutoUpdate = false;
    // Culled a tile at a time by the selection; the buffers' bounds would
    // be the whole city's.
    mesh.frustumCulled = false;
    mesh.renderOrder = POOLED_ORDER;
    mesh.visible = false;
    this.object.add(mesh);

    return { mesh, list: new DrawList(MAX_DRAWS) };
  }

  /** Bigger buffers, what's in them so far kept where it was. */
  private resize(vertices: number, indices: number) {
    if (vertices > this.vertices.capacity) {
      const positions = new Float32Array(vertices * 3);
      positions.set(this.positions);
      this.positions = positions;
      const extras = new Uint16Array(vertices * 2);
      extras.set(this.extras);
      this.extras = extras;
      this.vertices.grow(vertices);
    }

    if (indices > this.indices.capacity) {
      const index = new Uint32Array(indices);
      index.set(this.indexArray);
      this.indexArray = index;
      this.indices.grow(indices);
    }

    this.positionAttribute = new BufferAttribute(this.positions, 3);
    this.extraAttribute = new BufferAttribute(this.extras, 2, true);
    this.indexAttribute = new BufferAttribute(this.indexArray, 1);

    for (const view of this.views) {
      // Disposing a geometry frees its attributes' buffers: the old ones go
      // with the old geometries, all of them replaced here.
      const old = view.mesh.geometry;
      const geometry = new InstancedBufferGeometry();
      geometry.setAttribute("position", this.positionAttribute);
      geometry.setAttribute("extra", this.extraAttribute);
      geometry.setIndex(this.indexAttribute);
      view.list.attach(geometry);
      view.mesh.geometry = geometry;
      old.dispose();
    }
  }

  /** Takes a run of `size` from `pool`, growing it (and the buffers) to fit. */
  private take(pool: RangePool, size: number, grow: (to: number) => void) {
    let start = pool.allocate(size);

    if (start === null) {
      grow(Math.max(pool.capacity * 2, pool.used + size));
      start = pool.allocate(size);
    }

    return start;
  }

  /** Puts a tile's buildings in the buffers; where, or null if they won't go. */
  add({ position, extra, index }: BuildingData): PoolRange | null {
    const vertices = position.length / 3;
    const indices = index.length;

    const vertex = this.take(this.vertices, vertices, (to) =>
      this.resize(to, this.indices.capacity)
    );

    const first =
      vertex === null
        ? null
        : this.take(this.indices, indices, (to) =>
            this.resize(this.vertices.capacity, to)
          );

    if (vertex === null || first === null) {
      if (vertex !== null) this.vertices.release(vertex, vertices);

      if (!this.full) console.warn("buildings: shared buffers full");
      this.full = true;

      return null;
    }

    this.positions.set(position, vertex * 3);
    this.positionAttribute.addUpdateRange(vertex * 3, vertices * 3);
    this.positionAttribute.needsUpdate = true;
    this.extras.set(extra, vertex * 2);
    this.extraAttribute.addUpdateRange(vertex * 2, vertices * 2);
    this.extraAttribute.needsUpdate = true;

    // Each tile's indices count from its own first vertex.
    const out = this.indexArray;

    for (let i = 0; i < indices; i++) out[first + i] = index[i] + vertex;

    this.indexAttribute.addUpdateRange(first, indices);
    this.indexAttribute.needsUpdate = true;

    return { vertex, vertices, index: first, indices };
  }

  remove({ vertex, vertices, index, indices }: PoolRange) {
    this.vertices.release(vertex, vertices);
    this.indices.release(index, indices);
  }

  begin() {
    for (const { list } of this.views) list.begin();
  }

  /**
   * A tile this frame: in the view if `seen` (not only past the view's
   * sides, for the mirror), in the mirror if `mirrored`, and in the near
   * and mid shadow maps if they take it in.
   */
  draw({ index, indices }: PoolRange, { seen, mirrored, near, mid }: TileDraw) {
    if (seen) this.main.list.push(index, indices, 0, 1);

    if (near) this.shadow.list.push(index, indices, 0, 1);

    if (mid) this.midShadow.list.push(index, indices, 0, 1);

    if (mirrored) this.mirror?.list.push(index, indices, 0, 1);
  }

  end() {
    for (const { mesh, list } of this.views) mesh.visible = list.end() > 0;
  }

  dispose() {
    for (const { mesh } of this.views) mesh.geometry.dispose();
    this.object.clear();
  }
}
