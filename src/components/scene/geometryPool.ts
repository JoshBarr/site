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
import { sendRange, startsEmpty } from "./upload";
import { DrawList, POOLED_ORDER, pooledBounds, RangePool } from "./multiDraw";

// Pieces of geometry that share a material (the road's chunks, a set of
// tunnels' portals) drawn in batches, one object per buffer in each pass:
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

/** A set of shared vertex buffers, with one list of draws per view. */
interface Chunk {
  vertices: RangePool;
  attributes: [string, BufferAttribute][];
  views: { mesh: Mesh; list: DrawList }[];
}

/** A piece in the pool, for drawing or taking out. */
export type PoolPiece = {
  first: number;
  count: number;
  /** Its bounds, for culling. */
  box: Box3;
} & (
  | { chunk: Chunk }
  /** Without indirect draws, one mesh per view, made on first draw. */
  | { meshes: (Mesh | null)[]; geometry: BufferGeometry }
);

/** Grow in chunks so adding a road never re-uploads the whole highway. */
const CHUNK_VERTICES = 1 << 16;

/** Pieces drawn a frame, at most, in any one view. */
const MAX_DRAWS = 512;

export class GeometryPool {
  readonly object = new Group();
  private readonly chunks: Chunk[] = [];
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
    private readonly chunkSize = CHUNK_VERTICES
  ) {
    this.object.name = name;
    this.object.matrixAutoUpdate = false;

    if (multiDraw) this.addChunk(chunkSize);
  }

  private addChunk(capacity: number) {
    const attributes = Object.entries(this.layout).map(
      ([name, size]): [string, BufferAttribute] => [
        name,
        startsEmpty(
          new BufferAttribute(new Float32Array(capacity * size), size)
        ),
      ]
    );

    const views = this.views.map((view) => {
      const geometry = new BufferGeometry();

      for (const [name, attribute] of attributes) {
        geometry.setAttribute(name, attribute);
      }

      geometry.boundingSphere = pooledBounds();
      const list = new DrawList(MAX_DRAWS, false);
      list.attach(geometry);
      const mesh = new Mesh(geometry, this.material);
      this.dress(mesh, view);
      mesh.frustumCulled = false;
      mesh.renderOrder = POOLED_ORDER;
      mesh.visible = false;
      this.object.add(mesh);

      return { mesh, list };
    });

    const chunk = { vertices: new RangePool(capacity), attributes, views };
    this.chunks.push(chunk);

    return chunk;
  }

  private dress(mesh: Mesh, { layer, castShadow, receiveShadow }: PoolView) {
    mesh.layers.set(layer);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = castShadow ?? false;
    mesh.receiveShadow = receiveShadow ?? false;
  }

  /** Reuse released space first. A single oversized piece gets room of its own. */
  private allocate(count: number) {
    for (const chunk of this.chunks) {
      const first = chunk.vertices.allocate(count);

      if (first !== null) return { chunk, first };
    }

    const capacity = Math.max(this.chunkSize, count);
    longFrames.note(`${this.object.name} adds a chunk (${capacity} vertices)`);
    const chunk = this.addChunk(capacity);

    return { chunk, first: chunk.vertices.allocate(count)! };
  }

  add(geometry: BufferGeometry): PoolPiece {
    const count = geometry.getAttribute("position").count;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!.clone();

    if (!this.multiDraw) {
      const meshes = this.views.map(() => null);

      return { first: 0, count, box, geometry, meshes };
    }

    const { chunk, first } = this.allocate(count);

    for (const [name, attribute] of chunk.attributes) {
      const start = first * attribute.itemSize;
      attribute.array.set(geometry.getAttribute(name).array, start);
      sendRange(attribute, start, count * attribute.itemSize);
    }

    geometry.dispose();

    return { chunk, first, count, box };
  }

  remove(piece: PoolPiece) {
    if ("meshes" in piece) {
      for (const mesh of piece.meshes) {
        if (mesh) this.object.remove(mesh);
      }

      piece.geometry.dispose();

      return;
    }

    piece.chunk.vertices.release(piece.first, piece.count);
  }

  begin() {
    for (const { views } of this.chunks) {
      for (const { list } of views) list.begin();
    }

    for (const mesh of this.shown) mesh.visible = false;
    this.shown.length = 0;
  }

  /** Draws `piece` this frame in view `view` (its index in the views). */
  draw(piece: PoolPiece, view: number) {
    if ("chunk" in piece) {
      const { list } = piece.chunk.views[view];

      if (!list.push(piece.first, piece.count, 0, 1) && !this.full) {
        console.warn(`${this.object.name}: too many draws`);
        this.full = true;
      }

      return;
    }

    const { meshes } = piece;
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
    for (const { views } of this.chunks) {
      for (const { mesh, list } of views) mesh.visible = list.end() > 0;
    }
  }

  dispose() {
    this.object.traverse((child) => {
      if (child instanceof Mesh) child.geometry.dispose();
    });
    this.chunks.length = 0;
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
