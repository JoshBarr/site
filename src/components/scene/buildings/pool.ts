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
import { longFrames } from "../longFrames";
import { DrawList, POOLED_ORDER, RangePool } from "../multiDraw";
import { type BuildingData, EXTRA_SIZE } from "./decode";

// Every building tile as one object a pass, not one a tile: each tile's
// vertices and indices kept in their own ranges of shared buffers, and a
// list of indirect draws made each frame, one per tile shown (see
// ../multiDraw.ts, as the trees do). A tile's vertices are in world space
// (see decode.ts), so a draw needs nothing of its tile but where its
// indices are. three spends 7–9 µs of the main thread on each object it
// draws on an M1; the city view drew 34 tiles in the view alone, more in
// the sea's mirror and the near shadow map.
//
// The buffers come in chunks of a fixed size, a new one made when a tile
// fits in none: one set of buffers that doubled as it filled was sent to
// the GPU whole each time it grew, in one frame, and by the 3.1M triangles
// a turn over the suburbs loads that was 150 MB of them. A new chunk is
// 9.5 MB of nothing, and what's loaded stays where it is. So it's an object
// a pass for each chunk with a tile in that pass, not one.

/** Where a tile's buildings are in the shared buffers. */
export interface PoolRange {
  /** Which chunk of them. */
  chunk: number;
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

/**
 * Vertices and indices a chunk holds: about 350,000 triangles, as the tiles
 * run (0.74 vertices a triangle), in 5 MB of vertices and 4 MB of indices.
 * Making one is a long frame, as three sends a new buffer whole: at twice
 * this size, 133 ms of a main thread slowed four times (an M1's missed a
 * refresh at most), so they're no bigger; and the smaller they are, the
 * more objects a view's tiles are spread over.
 */
const CHUNK_VERTICES = 1 << 18;
const CHUNK_INDICES = 1 << 20;

/** Tiles drawn a frame, at most, from one chunk in any one pass. */
const MAX_DRAWS = 1024;

/** One pass's object for one chunk: its mesh, on its layer, and its draws. */
interface View {
  mesh: Mesh<InstancedBufferGeometry>;
  list: DrawList;
}

/** A pass: its layer, and how its meshes take shadows. */
interface Pass {
  layer: number;
  castShadow: boolean;
  receiveShadow: boolean;
}

const MAIN = 0;
const SHADOW = 1;
const MID_SHADOW = 2;
const MIRROR = 3;

/** One set of buffers, and the objects drawn from it, one a pass. */
interface Chunk {
  vertices: RangePool;
  indices: RangePool;
  positions: Float32Array;
  extras: Uint16Array;
  indexArray: Uint32Array;
  position: BufferAttribute;
  extra: BufferAttribute;
  index: BufferAttribute;
  /** As the pool's passes run. */
  views: View[];
  /** Whether its buffers have gone to the GPU: it's been drawn. */
  sent: boolean;
}

/** What a chunk's buffers come to, MB. */
const megabytes = ({ positions, extras, indexArray }: Chunk) =>
  (
    (positions.byteLength + extras.byteLength + indexArray.byteLength) /
    2 ** 20
  ).toFixed(1);

export class PooledBuildings {
  readonly object = new Group();
  private readonly passes: Pass[];
  private readonly chunks: Chunk[] = [];

  /** `mirrored`: a mesh for the sea's mirror too. */
  constructor(
    private readonly material: Material,
    mirrored: boolean
  ) {
    this.object.matrixAutoUpdate = false;
    this.object.name = "pooled buildings";
    this.passes = [
      { layer: 0, castShadow: false, receiveShadow: true },
      { layer: NEAR_SHADOW_LAYER, castShadow: true, receiveShadow: true },
      { layer: MID_SHADOW_LAYER, castShadow: true, receiveShadow: false },
    ];

    if (mirrored) {
      this.passes[MIRROR] = {
        layer: REFLECTION_LAYER,
        castShadow: false,
        receiveShadow: false,
      };
    }

    this.addChunk(CHUNK_VERTICES, CHUNK_INDICES);
  }

  /** A new chunk of buffers, empty, and its object in each pass. */
  private addChunk(vertices: number, indices: number) {
    const positions = new Float32Array(vertices * 3);
    const extras = new Uint16Array(vertices * EXTRA_SIZE);
    const indexArray = new Uint32Array(indices);
    const position = new BufferAttribute(positions, 3);
    const extra = new BufferAttribute(extras, EXTRA_SIZE, true);
    const index = new BufferAttribute(indexArray, 1);

    const views = this.passes.map(({ layer, castShadow, receiveShadow }) => {
      const geometry = new InstancedBufferGeometry();
      geometry.setAttribute("position", position);
      geometry.setAttribute("extra", extra);
      geometry.setIndex(index);

      const mesh = new Mesh(geometry, this.material);
      mesh.layers.set(layer);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      // Culled a tile at a time by the selection; the buffers' bounds would
      // be the whole city's.
      mesh.frustumCulled = false;
      mesh.renderOrder = POOLED_ORDER;
      mesh.visible = false;
      this.object.add(mesh);

      const list = new DrawList(MAX_DRAWS);
      list.attach(geometry);

      return { mesh, list };
    });

    const chunk: Chunk = {
      vertices: new RangePool(vertices),
      indices: new RangePool(indices),
      positions,
      extras,
      indexArray,
      position,
      extra,
      index,
      views,
      sent: false,
    };

    this.chunks.push(chunk);

    return chunk;
  }

  /** Runs of `vertices` and `indices` in a chunk, if it has them free. */
  private take(chunk: Chunk, vertices: number, indices: number) {
    const vertex = chunk.vertices.allocate(vertices);

    if (vertex === null) return null;

    const index = chunk.indices.allocate(indices);

    if (index === null) {
      chunk.vertices.release(vertex, vertices);

      return null;
    }

    return { vertex, index };
  }

  /**
   * Puts a tile's buildings in the buffers, and says where: in the first
   * chunk with room, or a new one (as big as the tile, should one ever be
   * bigger than a chunk).
   */
  add({ position, extra, index }: BuildingData): PoolRange {
    const vertices = position.length / 3;
    const indices = index.length;
    let at = 0;
    let taken: ReturnType<PooledBuildings["take"]> = null;

    for (; at < this.chunks.length && !taken; at++) {
      taken = this.take(this.chunks[at], vertices, indices);
    }

    if (taken) {
      at--;
    } else {
      const chunk = this.addChunk(
        Math.max(CHUNK_VERTICES, vertices),
        Math.max(CHUNK_INDICES, indices)
      );

      taken = this.take(chunk, vertices, indices)!;
    }

    const chunk = this.chunks[at];
    const { vertex, index: first } = taken;

    chunk.positions.set(position, vertex * 3);
    chunk.position.addUpdateRange(vertex * 3, vertices * 3);
    chunk.position.needsUpdate = true;
    chunk.extras.set(extra, vertex * EXTRA_SIZE);
    chunk.extra.addUpdateRange(vertex * EXTRA_SIZE, vertices * EXTRA_SIZE);
    chunk.extra.needsUpdate = true;

    // Each tile's indices count from its own first vertex.
    const out = chunk.indexArray;

    for (let i = 0; i < indices; i++) out[first + i] = index[i] + vertex;

    chunk.index.addUpdateRange(first, indices);
    chunk.index.needsUpdate = true;

    return { chunk: at, vertex, vertices, index: first, indices };
  }

  /** What `add` sends to the GPU for a tile, bytes. */
  static bytes({ position, extra, index }: BuildingData) {
    return position.byteLength + extra.byteLength + index.length * 4;
  }

  remove({ chunk, vertex, vertices, index, indices }: PoolRange) {
    this.chunks[chunk].vertices.release(vertex, vertices);
    this.chunks[chunk].indices.release(index, indices);
  }

  begin() {
    for (const { views } of this.chunks) {
      for (const { list } of views) list.begin();
    }
  }

  /**
   * A tile this frame: in the view if `seen` (not only past the view's
   * sides, for the mirror), in the mirror if `mirrored`, and in the near
   * and mid shadow maps if they take it in.
   */
  draw(
    { chunk, index, indices }: PoolRange,
    { seen, mirrored, near, mid }: TileDraw
  ) {
    const { views } = this.chunks[chunk];

    if (seen) views[MAIN].list.push(index, indices, 0, 1);

    if (near) views[SHADOW].list.push(index, indices, 0, 1);

    if (mid) views[MID_SHADOW].list.push(index, indices, 0, 1);

    if (mirrored) views[MIRROR]?.list.push(index, indices, 0, 1);
  }

  end() {
    for (const chunk of this.chunks) {
      let shown = false;

      for (const { mesh, list } of chunk.views) {
        mesh.visible = list.end() > 0;
        shown ||= mesh.visible;
      }

      // The frame its buffers go to the GPU, all of them (?longframes).
      if (shown && !chunk.sent) {
        chunk.sent = true;
        longFrames.note(`chunk first drawn (${megabytes(chunk)} MB)`);
      }
    }
  }

  dispose() {
    for (const { views } of this.chunks) {
      for (const { mesh } of views) mesh.geometry.dispose();
    }

    this.chunks.length = 0;
    this.object.clear();
  }
}
