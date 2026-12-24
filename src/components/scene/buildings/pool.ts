import {
  Box3,
  type Frustum,
  BufferAttribute,
  Group,
  InstancedBufferGeometry,
  InstancedBufferAttribute,
  Material,
  Mesh,
} from "three/webgpu";
import {
  MID_SHADOW_LAYER,
  NEAR_SHADOW_LAYER,
  REFLECTION_LAYER,
} from "../environment";
import { standIn } from "../pipelines";
import { sendRange, startsEmpty } from "../upload";
import { longFrames } from "../longFrames";
import type { TileStorage } from "../world/memory";
import { DrawList, POOLED_ORDER, pooledBounds, RangePool } from "../multiDraw";
import { BLOCK_INDICES } from "./peaks";
import { VERTICAL_SCALE } from "../terrain/scale";
import {
  type BuildingData,
  type PackedBuildingData,
  type TileFrame,
  EXTRA_SIZE,
} from "./decode";

// Every building tile as one object a pass, not one a tile: each tile's
// vertices and indices kept in their own ranges of shared buffers, and a
// list of indirect draws made each frame, one per visible run (see
// ../multiDraw.ts, as the trees do). Positions use four normalised u16s.
// Each draw supplies its tile origin and size through firstInstance.
// three spends 7–9 µs of the main thread on each object it
// draws on an M1; the city view drew 34 tiles in the view alone, more in
// the sea's mirror and the near shadow map.
//
// The buffers come in chunks of a fixed size, a new one made when a tile
// fits in none: one set of buffers that doubled as it filled was sent to
// the GPU whole each time it grew, in one frame, and by the 3.1M triangles
// a turn over the suburbs loads that was 150 MB of them. A new chunk is
// 6 MiB of nothing, and what's loaded stays where it is. So it's an object
// a pass for each chunk with a tile in that pass, not one.

/** Where a tile's buildings are in the shared buffers. */
export interface PoolRange {
  /** How high they stand across the tile (./peaks.ts). */
  peaks?: Float32Array;
  blocks?: Float32Array;
  /** Which chunk of them. */
  chunk: number;
  instance: number;
  vertex: number;
  vertices: number;
  index: number;
  indices: number;
}

/** The shaders with only part of what there is to a building (./material.ts). */
const SHADES = ["plain", "daylit", "distant", "bare", "floodlit"] as const;

export type Shade = (typeof SHADES)[number];

/** Where a tile's drawn this frame (see PooledBuildings.draw). */
export interface TileDraw {
  seen: boolean;
  /** The least shader that shows all of it in the view: the full one, if none. */
  shade?: Shade;
  mirrored: boolean;
  near: boolean;
  mid: boolean;
}

/**
 * Vertices and indices a chunk holds: about 350,000 triangles, as the tiles
 * run (0.74 vertices a triangle), in 4 MiB of vertices and 2 MiB of
 * 16-bit indices. Smaller chunks spread the tiles in view over more
 * objects.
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

function drawTile(view: View, { index, indices, vertex, instance }: PoolRange) {
  return view.list.push(index, indices, instance, 1, undefined, vertex);
}

const box = new Box3();

/** Keep adjacent visible blocks in one draw. A small margin covers
 * float32 projection roundoff on a plane shared with the viewport edge. */
function drawVisible(view: View, range: PoolRange, frustum?: Frustum) {
  const { blocks, index, indices, vertex, instance } = range;

  if (!blocks || !frustum) {
    drawTile(view, range);

    return;
  }

  let first = -1;

  for (let i = 0; i < blocks.length; i += 6) {
    box.min.fromArray(blocks, i);
    box.max.fromArray(blocks, i + 3);
    const start = (i / 6) * BLOCK_INDICES;

    if (frustum.intersectsBox(box.expandByScalar(0.05))) {
      if (first < 0) first = start;
    } else if (first >= 0) {
      view.list.push(
        index + first,
        start - first,
        instance,
        1,
        undefined,
        vertex
      );
      first = -1;
    }
  }

  if (first >= 0)
    view.list.push(
      index + first,
      indices - first,
      instance,
      1,
      undefined,
      vertex
    );
}

/** A pass: its layer, and how its meshes take shadows. */
interface Pass {
  material?: Material;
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
  positions: Uint16Array;
  frames: RangePool;
  frame: InstancedBufferAttribute;
  extras: Uint16Array;
  indexArray: BuildingData["index"];
  position: BufferAttribute;
  extra: BufferAttribute;
  index: BufferAttribute;
  /** As the pool's passes run. */
  views: View[];
  /** Whether its buffers have gone to the GPU: it's been drawn. */
  sent: boolean;
}

/** A point of a triangle in the pool's layout, for a stand-in. */
const blankTile = () => ({
  position: new BufferAttribute(new Uint16Array(12), 4, true),
  extra: new BufferAttribute(new Uint16Array(3 * EXTRA_SIZE), EXTRA_SIZE, true),
  buildingFrame: new InstancedBufferAttribute(new Float32Array(4), 4),
});

/** What's waiting to go into a chunk's buffers, MB. */
const megabytes = ({ position, extra, index }: Chunk) =>
  (
    [position, extra, index].reduce(
      (sum, { array, updateRanges }) =>
        updateRanges.reduce((n, { count }) => n + count, 0) *
          array.BYTES_PER_ELEMENT +
        sum,
      0
    ) /
    2 ** 20
  ).toFixed(1);

export class PooledBuildings {
  retainedBytes = 0;
  readonly object = new Group();
  private readonly passes: Pass[];
  private readonly chunks: Chunk[] = [];
  /** The camera's passes other than the main one. */
  private readonly shades: Partial<Record<Shade, number>> = {};

  /** `mirrored`: a mesh for the sea's mirror too. */
  constructor(
    private readonly material: Material,
    private readonly mirrored: boolean,
    shades: Partial<Record<Shade, Material>> = {}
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

    const { bare } = shades;

    // Every camera list points at the same tile buffers. The shadow
    // override only needs opacity, which is constant for all of them.
    if (bare)
      this.passes[SHADOW].material = this.passes[MID_SHADOW].material = bare;

    const camera = (material: Material) =>
      this.passes.push({
        layer: 0,
        castShadow: false,
        receiveShadow: true,
        material,
      }) - 1;

    for (const shade of SHADES) {
      const material = shades[shade];

      if (material) this.shades[shade] = camera(material);
    }

    this.addChunk(CHUNK_VERTICES, CHUNK_INDICES);

    // Some shades have no tile until dusk, or until the camera's somewhere
    // else, and the whole one's none until it's close to a building. Not a
    // chunk's own mesh, as three would send its buffers while they're empty.
    for (const each of [material, ...SHADES.map((shade) => shades[shade])]) {
      if (each) this.object.add(standIn(each, blankTile()));
    }
  }

  /** A new chunk of buffers, empty, and its object in each pass. */
  private addChunk(vertices: number, indices: number, wide = false) {
    const positions = new Uint16Array(vertices * 4);

    const frame = startsEmpty(
      new InstancedBufferAttribute(new Float32Array(MAX_DRAWS * 4), 4)
    );

    const extras = new Uint16Array(vertices * EXTRA_SIZE);

    const indexArray = wide
      ? new Uint32Array(indices)
      : new Uint16Array(indices);

    const position = startsEmpty(new BufferAttribute(positions, 4, true));
    const extra = startsEmpty(new BufferAttribute(extras, EXTRA_SIZE, true));
    const index = startsEmpty(new BufferAttribute(indexArray, 1));

    const views = this.passes.map(
      ({ layer, castShadow, receiveShadow, material }) => {
        const geometry = new InstancedBufferGeometry();
        geometry.setAttribute("position", position);
        geometry.setAttribute("buildingFrame", frame);
        geometry.setAttribute("extra", extra);
        geometry.setIndex(index);
        geometry.boundingSphere = pooledBounds();

        const mesh = new Mesh(geometry, material ?? this.material);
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

        // Each additional run requires at least one skipped block.
        const extraDraws =
          layer === 0 ? Math.ceil(indices / (2 * BLOCK_INDICES)) : 0;

        const list = new DrawList(MAX_DRAWS + extraDraws);
        list.attach(geometry);

        return { mesh, list };
      }
    );

    const chunk: Chunk = {
      vertices: new RangePool(vertices),
      frames: new RangePool(MAX_DRAWS),
      frame,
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

    this.retainedBytes +=
      frame.array.byteLength +
      positions.byteLength +
      extras.byteLength +
      indexArray.byteLength;

    for (const { list } of views)
      this.retainedBytes += list.attribute.array.byteLength;
    this.chunks.push(chunk);

    return chunk;
  }

  /** Runs of `vertices` and `indices` in a chunk, if it has them free. */
  private take(chunk: Chunk, vertices: number, indices: number) {
    if (chunk.frames.used === MAX_DRAWS) return null;
    const vertex = chunk.vertices.allocate(vertices);

    if (vertex === null) return null;

    const index = chunk.indices.allocate(indices);

    if (index === null) {
      chunk.vertices.release(vertex, vertices);

      return null;
    }

    return { vertex, index, instance: chunk.frames.allocate(1)! };
  }

  /**
   * Puts a tile's buildings in the buffers, and says where: in the first
   * chunk with room, or a new one (as big as the tile, should one ever be
   * bigger than a chunk).
   */
  add({
    position,
    extra,
    index,
    peaks,
    blocks,
    frame,
  }: PackedBuildingData): PoolRange {
    const vertices = position.length / 4;
    const indices = index.length;
    let at = 0;
    let taken: ReturnType<PooledBuildings["take"]> = null;

    const indexBytes = index.BYTES_PER_ELEMENT;

    for (; at < this.chunks.length; at++) {
      const chunk = this.chunks[at];

      if (chunk.indexArray.BYTES_PER_ELEMENT !== indexBytes) continue;
      taken = this.take(chunk, vertices, indices);

      if (taken) break;
    }

    if (!taken) {
      const chunk = this.addChunk(
        Math.max(CHUNK_VERTICES, vertices),
        Math.max(CHUNK_INDICES, indices),
        indexBytes === Uint32Array.BYTES_PER_ELEMENT
      );

      taken = this.take(chunk, vertices, indices)!;
    }

    const chunk = this.chunks[at];
    const { vertex, index: first, instance } = taken;

    chunk.frame.array.set(frame, instance * 4);
    chunk.positions.set(position, vertex * 4);
    chunk.extras.set(extra, vertex * EXTRA_SIZE);

    // Keep the tile's local indices. The draw adds its base vertex, so even
    // a tile high in a quarter-million-vertex chunk can use 16-bit indices.
    chunk.indexArray.set(index, first);

    sendRange(chunk.frame, instance * 4, 4);
    sendRange(chunk.position, vertex * 4, vertices * 4);
    sendRange(chunk.extra, vertex * EXTRA_SIZE, vertices * EXTRA_SIZE);
    sendRange(chunk.index, first, indices);

    return {
      chunk: at,
      instance,
      vertex,
      vertices,
      index: first,
      indices,
      peaks,
      blocks,
    };
  }

  /** What `add` sends to the GPU for a tile, bytes. */
  static bytes({ position, extra, index }: BuildingData | PackedBuildingData) {
    return position.byteLength + extra.byteLength + index.byteLength;
  }

  // A few nearby tiles also serve contact probes, recessed panes and
  // local light spill. Only those consumers need CPU coordinates.
  // `world` is for one that's done with them at once, to use again.
  worldPositions(
    range: PoolRange,
    encoding: TileFrame["encoding"],
    world = new Float32Array(range.vertices * 3)
  ) {
    const { positions, frame } = this.chunks[range.chunk];

    const k = range.instance * 4,
      f = frame.array;

    for (let i = 0; i < range.vertices; i++) {
      const j = (range.vertex + i) * 4;
      world[3 * i] = f[k] + (positions[j] / 65535) * f[k + 2];
      world[3 * i + 1] =
        ((positions[j + 3] / 65535) * encoding.ground.range +
          encoding.ground.min) *
          VERTICAL_SCALE +
        (positions[j + 1] / 65535) * encoding.rel.range +
        encoding.rel.min;
      world[3 * i + 2] = f[k + 1] + (positions[j + 2] / 65535) * f[k + 3];
    }

    return world;
  }
  shadowBuffers(range: PoolRange) {
    return this.chunks[range.chunk];
  }

  measureStorage(storage: TileStorage) {
    for (const {
      vertices,
      indices,
      positions,
      extras,
      indexArray,
      frame,
      views,
    } of this.chunks) {
      storage.auxiliary += frame.array.byteLength;
      const bytes = positions.byteLength + extras.byteLength;
      storage.pool(
        "vertices",
        bytes,
        vertices.used * (bytes / vertices.capacity)
      );
      storage.pool(
        "indices",
        indexArray.byteLength,
        indices.used * indexArray.BYTES_PER_ELEMENT
      );

      for (const { list } of views)
        storage.auxiliary += list.attribute.array.byteLength;
    }
  }

  /** Each range has a unique first index in the chunk. */
  selected({ chunk, index, indices }: PoolRange, layer: number) {
    return this.chunks[chunk].views.some(
      ({ mesh, list }) =>
        mesh.visible &&
        mesh.layers.isEnabled(layer) &&
        list.hasFirst(index, indices)
    );
  }

  remove({ chunk, vertex, vertices, index, indices, instance }: PoolRange) {
    this.chunks[chunk].frames.release(instance, 1);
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
  draw(range: PoolRange, tile: TileDraw, frustum?: Frustum) {
    const { seen, shade, mirrored, near, mid } = tile;
    const { views } = this.chunks[range.chunk];

    if (seen)
      drawVisible(views[(shade && this.shades[shade]) ?? MAIN], range, frustum);

    if (near) drawTile(views[SHADOW], range);

    if (mirrored && this.mirrored) drawTile(views[MIRROR], range);

    // Never mark an extra tile as cached if its list was already full.
    return !mid || drawTile(views[MID_SHADOW], range);
  }

  end() {
    for (const chunk of this.chunks) {
      let shown = false;

      for (const { mesh, list } of chunk.views) {
        mesh.visible = list.end() > 0;
        shown ||= mesh.visible;
      }

      // The frame its buffers are made on the GPU (?longframes).
      if (shown && !chunk.sent) {
        chunk.sent = true;
        longFrames.note(`chunk first drawn (${megabytes(chunk)} MB of tiles)`);
      }
    }
  }

  dispose() {
    for (const { views } of this.chunks) {
      for (const { mesh } of views) mesh.geometry.dispose();
    }

    // What's left are the stand-ins.
    for (const child of this.object.children) {
      if (child instanceof Mesh) child.geometry.dispose();
    }

    this.chunks.length = 0;
    this.retainedBytes = 0;
    this.object.clear();
  }
}
