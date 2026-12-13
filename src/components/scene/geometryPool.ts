import {
  type Box3,
  BufferAttribute,
  BufferGeometry,
  type Camera,
  type Frustum,
  Group,
  type Material,
  Matrix4,
  Mesh,
} from "three/webgpu";
import { longFrames } from "./longFrames";
import { DrawList, POOLED_ORDER, pooledBounds, RangePool } from "./multiDraw";

// Pieces of geometry that share a material (the road's chunks, a set of
// tunnels' portals) drawn as one object a pass, not one a piece:
// each piece's vertices kept in their own range of shared buffers, and a
// list of indirect draws made each frame, one per piece the layer shows
// (see ./multiDraw.ts). three spends 7–9 µs of the main thread on each
// object it draws on an M1, and it no longer culls the pieces one by one:
// the layer does, choosing what it draws. Drawn first of the opaque objects
// (see POOLED_ORDER). Without indirect draws (the WebGL fallback), a mesh a
// piece and a pass, shown or hidden. The railway's track was pooled too and
// cost 0.2 ms more of the GPU at the city view, drawn first or not, for
// about 0.05 ms of the main thread: it's a mesh a chunk.

/** A pass the pieces are drawn in: its layer, and how they take shadows. */
export interface PoolView {
  layer: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/** A piece in the pool, for drawing or taking out. */
export interface PoolPiece {
  first: number;
  count: number;
  /** Its bounds, for culling. */
  box: Box3;
  /** Without indirect draws: its mesh in each view, made as it's first drawn. */
  meshes?: (Mesh | null)[];
  geometry?: BufferGeometry;
}

/** Vertices the buffers start with; they double as they fill. */
const FIRST_VERTICES = 1 << 16;

/** Pieces drawn a frame, at most, in any one view. */
const MAX_DRAWS = 512;

export class GeometryPool {
  readonly object = new Group();
  private readonly lists: DrawList[] = [];
  private readonly meshes: Mesh[] = [];
  private readonly vertices = new RangePool(0);
  private readonly arrays = new Map<string, Float32Array>();
  /** Without indirect draws, the meshes shown this frame. */
  private readonly shown: Mesh[] = [];
  private full = false;

  /**
   * `layout`, each attribute's name and size: every piece has these, as
   * floats, and no index. `multiDraw`, whether the renderer can draw
   * indirect (see canMultiDraw).
   */
  constructor(
    private readonly material: Material,
    private readonly layout: Record<string, number>,
    private readonly views: PoolView[],
    private readonly multiDraw: boolean,
    name: string,
    initialVertices = FIRST_VERTICES
  ) {
    this.object.name = name;
    this.object.matrixAutoUpdate = false;

    if (!multiDraw) return;

    for (const view of views) {
      const mesh = new Mesh(new BufferGeometry(), material);
      this.dress(mesh, view);
      // Culled a piece at a time by the layer; the buffers' bounds would be
      // all of them.
      mesh.frustumCulled = false;
      mesh.renderOrder = POOLED_ORDER;
      mesh.visible = false;
      this.object.add(mesh);
      this.meshes.push(mesh);
      this.lists.push(new DrawList(MAX_DRAWS, false));
    }

    this.resize(initialVertices);
  }

  private dress(mesh: Mesh, { layer, castShadow, receiveShadow }: PoolView) {
    mesh.layers.set(layer);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = castShadow ?? false;
    mesh.receiveShadow = receiveShadow ?? false;
  }

  /** Bigger buffers, what's in them so far kept where it was. */
  private resize(vertices: number) {
    // All of it goes to the GPU again (see buildings/pool.ts).
    if (this.vertices.capacity > 0) {
      longFrames.note(`pool grows (${vertices} vertices)`);
    }

    for (const [name, size] of Object.entries(this.layout)) {
      const array = new Float32Array(vertices * size);
      const old = this.arrays.get(name);

      if (old) array.set(old);
      this.arrays.set(name, array);
    }

    this.vertices.grow(vertices);

    const attributes = Object.entries(this.layout).map(
      ([name, size]) =>
        [name, new BufferAttribute(this.arrays.get(name)!, size)] as const
    );

    this.meshes.forEach((mesh, v) => {
      // Disposing a geometry frees its attributes' buffers: the old ones go
      // with the old geometries, all of them replaced here.
      const old = mesh.geometry;
      const geometry = new BufferGeometry();

      for (const [name, attribute] of attributes) {
        geometry.setAttribute(name, attribute);
      }

      geometry.boundingSphere = pooledBounds();
      this.lists[v].attach(geometry);
      mesh.geometry = geometry;
      old.dispose();
    });
  }

  /**
   * Puts `geometry` in the pool, which keeps it (and with indirect draws
   * copies it and lets it go); where it is, or null if it won't fit.
   */
  add(geometry: BufferGeometry): PoolPiece | null {
    const count = geometry.getAttribute("position").count;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!.clone();

    if (!this.multiDraw) {
      const meshes = this.views.map(() => null);

      return { first: 0, count, box, geometry, meshes };
    }

    let first = this.vertices.allocate(count);

    if (first === null) {
      this.resize(
        Math.max(this.vertices.capacity * 2, this.vertices.used + count)
      );
      first = this.vertices.allocate(count);
    }

    if (first === null) {
      if (!this.full) console.warn(`${this.object.name}: buffers full`);
      this.full = true;
      geometry.dispose();

      return null;
    }

    const attributes = this.meshes[0].geometry.attributes;

    for (const [name, size] of Object.entries(this.layout)) {
      const values = geometry.getAttribute(name).array;
      this.arrays.get(name)!.set(values, first * size);
      const attribute = attributes[name];

      if (attribute instanceof BufferAttribute) {
        attribute.addUpdateRange(first * size, count * size);
        attribute.needsUpdate = true;
      }
    }

    geometry.dispose();

    return { first, count, box };
  }

  remove(piece: PoolPiece) {
    if (!this.multiDraw) {
      for (const mesh of piece.meshes ?? []) {
        if (mesh) this.object.remove(mesh);
      }

      piece.geometry?.dispose();

      return;
    }

    this.vertices.release(piece.first, piece.count);
  }

  begin() {
    for (const list of this.lists) list.begin();

    for (const mesh of this.shown) mesh.visible = false;
    this.shown.length = 0;
  }

  /** Draws `piece` this frame in view `view` (its index in the views). */
  draw(piece: PoolPiece, view: number) {
    if (this.multiDraw) {
      if (
        !this.lists[view].push(piece.first, piece.count, 0, 1) &&
        !this.full
      ) {
        console.warn(`${this.object.name}: too many draws`);
        this.full = true;
      }

      return;
    }

    const meshes = piece.meshes!;
    let mesh = meshes[view];

    if (!mesh) {
      mesh = new Mesh(piece.geometry, this.material);
      this.dress(mesh, this.views[view]);
      this.object.add(mesh);
      meshes[view] = mesh;
    }

    mesh.visible = true;
    this.shown.push(mesh);
  }

  end() {
    this.lists.forEach((list, v) => {
      this.meshes[v].visible = list.end() > 0;
    });
  }

  dispose() {
    for (const mesh of this.meshes) mesh.geometry.dispose();

    this.object.traverse((child) => {
      if (child instanceof Mesh && !this.meshes.includes(child)) {
        child.geometry.dispose();
      }
    });
    this.object.clear();
  }
}

const viewProjection = new Matrix4();

/** `camera`'s view as it last moved, into `out`, for culling pieces. */
export function viewFrustum(camera: Camera, out: Frustum) {
  viewProjection.multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse
  );

  return out.setFromProjectionMatrix(viewProjection, camera.coordinateSystem);
}
