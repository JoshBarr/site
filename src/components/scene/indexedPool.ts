import {
  BufferAttribute,
  BufferGeometry,
  Group,
  type Material,
  Mesh,
  type Vector3Like,
} from "three/webgpu";
import type { PackedMesh } from "./assets/packed";
import type { PoolView } from "./geometryPool";
import { longFrames } from "./longFrames";
import { DrawList, POOLED_ORDER, pooledBounds, RangePool } from "./multiDraw";
import type { TileStorage } from "./world/memory";
import { sendRange, startsEmpty } from "./upload";

// Meshes with an index that share a material, in shared buffers: one object a
// pass for each chunk of them, with a list of draws made each frame. As
// ./geometryPool.ts, but any part of a mesh can be drawn, meshes can go in over
// several frames, attributes keep their types, and a pass can have a material
// of its own. Without indirect draws (the WebGL fallback), a mesh a piece and
// a pass, with a group for each part of it that's drawn.

/** One of the attributes, for its type: its array's never read. */
type Layout = Record<string, BufferAttribute>;

type Attributes = [name: string, attribute: BufferAttribute][];

/** A pass, and what's its own in it. */
export interface IndexedView extends PoolView {
  material?: Material;
  /** See POOLED_ORDER, which it is otherwise. */
  order?: number;
}

interface Chunk {
  corners: RangePool;
  indices: RangePool;
  attributes: Attributes;
  index: BufferAttribute;
  views: { mesh: Mesh; list: DrawList }[];
}

/** Some of a mesh: so many of its indices and corners, from the first of each. */
export interface Stretch {
  index: number;
  indices: number;
  corner: number;
  corners: number;
}

/** Where a mesh, or some of one, is in the pool. */
export interface IndexedPiece {
  /** None without indirect draws: it has buffers and meshes of its own. */
  readonly chunk?: Chunk;
  readonly meshes?: (Mesh | undefined)[];
  /** Let go of once it's all in. */
  source?: PackedMesh;
  readonly from: Stretch;
  readonly at: Vector3Like;
  /** Its first index and corner in the chunk. */
  readonly index: number;
  readonly corner: number;
  /** What it sends to the GPU in all, and what it has so far. */
  readonly bytes: number;
  sent: number;
}

interface Options {
  /** What a chunk holds. A bigger mesh gets one of its own size. */
  corners: number;
  indices: number;
  /** Most draws a frame, in any one view of a chunk. */
  draws: number;
  /** Whether the renderer can draw indirect: see canMultiDraw. */
  multiDraw: boolean;
}

export class IndexedPool {
  readonly object = new Group();
  private readonly chunks: Chunk[] = [];
  /** Without indirect draws, the meshes shown this frame. */
  private readonly shown: Mesh[] = [];
  private readonly stride: number;

  constructor(
    private readonly material: Material,
    private readonly layout: Layout,
    private readonly views: IndexedView[],
    name: string,
    private readonly options: Options
  ) {
    this.object.name = name;
    this.object.matrixAutoUpdate = false;
    this.stride = Object.values(layout).reduce(
      (sum, { array, itemSize }) => sum + array.BYTES_PER_ELEMENT * itemSize,
      0
    );
  }

  /** Buffers with room for so many. */
  private buffers(corners: number, indices: number) {
    const attributes = Object.entries(this.layout).map(
      ([name, { array, itemSize, normalized }]): Attributes[number] => {
        // SAFETY: a BufferAttribute's array is always a typed one.
        const Numbers = array.constructor as new (size: number) => typeof array;

        return [
          name,
          startsEmpty(
            new BufferAttribute(
              new Numbers(corners * itemSize),
              itemSize,
              normalized
            )
          ),
        ];
      }
    );

    const index = startsEmpty(new BufferAttribute(new Uint32Array(indices), 1));

    return { attributes, index };
  }

  /** A mesh of some buffers for a pass. */
  private meshFor(
    view: IndexedView,
    attributes: Attributes,
    index: BufferAttribute
  ) {
    const geometry = new BufferGeometry();

    for (const [name, attribute] of attributes)
      geometry.setAttribute(name, attribute);
    geometry.setIndex(index);
    geometry.boundingSphere = pooledBounds();
    const mesh = new Mesh(geometry, view.material ?? this.material);
    mesh.name = this.object.name;
    mesh.layers.set(view.layer);
    mesh.castShadow = view.castShadow ?? false;
    mesh.receiveShadow = view.receiveShadow ?? false;
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = view.order ?? POOLED_ORDER;
    mesh.visible = false;
    this.object.add(mesh);

    return mesh;
  }

  private addChunk(corners: number, indices: number) {
    const { attributes, index } = this.buffers(corners, indices);

    const views = this.views.map((view) => {
      const mesh = this.meshFor(view, attributes, index);
      const list = new DrawList(this.options.draws);
      list.attach(mesh.geometry);

      return { mesh, list };
    });

    const chunk: Chunk = {
      corners: new RangePool(corners),
      indices: new RangePool(indices),
      attributes,
      index,
      views,
    };

    this.chunks.push(chunk);
    longFrames.note(`${this.object.name} adds a chunk (${corners} corners)`);

    return chunk;
  }

  /** Room for `from` of a mesh that stands at `at`. It's empty until filled. */
  reserve(source: PackedMesh, from: Stretch, at: Vector3Like): IndexedPiece {
    const { corners, indices } = from;
    const bytes = corners * this.stride + indices * 4;

    if (!this.options.multiDraw)
      return {
        meshes: [],
        source,
        from,
        at,
        index: 0,
        corner: 0,
        bytes,
        sent: 0,
      };

    const take = (chunk: Chunk) => {
      const corner = chunk.corners.allocate(corners);

      if (corner === null) return null;
      const index = chunk.indices.allocate(indices);

      if (index === null) {
        chunk.corners.release(corner, corners);

        return null;
      }

      return { chunk, source, from, at, index, corner, bytes, sent: 0 };
    };

    for (const chunk of this.chunks) {
      const piece = take(chunk);

      if (piece) return piece;
    }

    return take(
      this.addChunk(
        Math.max(this.options.corners, corners),
        Math.max(this.options.indices, indices)
      )
    )!;
  }

  /** Copies in about `bytes` more of it, and says how many: none once it's in. */
  fill(piece: IndexedPiece, bytes = Infinity) {
    const { chunk, source, from } = piece;

    if (!source) return 0;

    if (!chunk) {
      const { attributes, index } = this.buffers(from.corners, from.indices);
      this.copy(piece, source, attributes, index, Infinity);
      this.views.forEach((view, i) => {
        piece.meshes![i] = this.meshFor(view, attributes, index);
      });
    }

    const sent = chunk
      ? this.copy(piece, source, chunk.attributes, chunk.index, bytes)
      : piece.bytes;

    if (piece.sent === piece.bytes) piece.source = undefined;

    return sent;
  }

  private copy(
    piece: IndexedPiece,
    source: PackedMesh,
    attributes: Attributes,
    index: BufferAttribute,
    bytes: number
  ) {
    const { from, at } = piece;
    const before = piece.sent;
    let left = Math.min(bytes, piece.bytes - before);
    const inCorners = from.corners * this.stride;

    if (piece.sent < inCorners && left > 0) {
      // Whole corners, and at least one.
      const first = piece.sent / this.stride;

      const count = Math.min(
        from.corners - first,
        Math.max(1, Math.floor(left / this.stride))
      );

      for (const [name, attribute] of attributes) {
        const { itemSize, array } = attribute;
        const start = (from.corner + first) * itemSize;
        const to = (piece.corner + first) * itemSize;
        array.set(
          source.attributes[name].subarray(start, start + count * itemSize),
          to
        );

        if (name === "position")
          for (let i = to; i < to + count * itemSize; i += 3) {
            array[i] += at.x;
            array[i + 1] += at.y;
            array[i + 2] += at.z;
          }

        sendRange(attribute, to, count * itemSize);
      }

      piece.sent += count * this.stride;
      left -= count * this.stride;
    }

    if (piece.sent >= inCorners && left > 0) {
      const first = (piece.sent - inCorners) / 4;
      const count = Math.min(from.indices - first, Math.ceil(left / 4));
      const { array } = index;

      // By its own corners: each draw says where those start.
      for (let i = 0; i < count; i++)
        array[piece.index + first + i] =
          source.index[from.index + first + i] - from.corner;

      sendRange(index, piece.index + first, count);
      piece.sent += count * 4;
    }

    return piece.sent - before;
  }

  remove({ chunk, meshes, index, corner, from }: IndexedPiece) {
    for (const mesh of meshes ?? []) {
      mesh?.removeFromParent();
      mesh?.geometry.dispose();
    }

    if (!chunk) return;
    chunk.indices.release(index, from.indices);
    chunk.corners.release(corner, from.corners);
  }

  begin() {
    for (const { views } of this.chunks)
      for (const { list } of views) list.begin();

    for (const mesh of this.shown) mesh.visible = false;
    this.shown.length = 0;
  }

  /**
   * Draws `count` of a piece's indices from `first` in view `view` (its index
   * in the views), those with the least `distance` first.
   */
  draw(
    { chunk, meshes, index, corner }: IndexedPiece,
    view: number,
    first: number,
    count: number,
    distance: number
  ) {
    if (!chunk) {
      const mesh = meshes?.[view];

      if (!mesh) return false;

      if (!mesh.visible) {
        mesh.visible = true;
        mesh.geometry.clearGroups();
        // Groups are only looked at for a mesh with a list of materials.
        mesh.material = [mesh.material].flat();
        this.shown.push(mesh);
      }

      mesh.geometry.addGroup(first, count, 0);

      return true;
    }

    const { list } = chunk.views[view];

    return list.push(index + first, count, 0, 1, distance, corner);
  }

  end() {
    for (const { views } of this.chunks)
      for (const { mesh, list } of views) mesh.visible = list.end() > 0;
  }

  measureStorage(storage: TileStorage) {
    for (const { corners, indices, index, views } of this.chunks) {
      storage.pool(
        "vertices",
        corners.capacity * this.stride,
        corners.used * this.stride
      );
      storage.pool("indices", index.array.byteLength, indices.used * 4);

      for (const { list } of views)
        storage.auxiliary += list.attribute.array.byteLength;
    }
  }

  dispose() {
    for (const child of this.object.children)
      if (child instanceof Mesh) child.geometry.dispose();
    this.chunks.length = 0;
    this.shown.length = 0;
    this.object.clear();
  }
}
