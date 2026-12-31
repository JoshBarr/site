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
import { drawOnce, standIn } from "../pipelines";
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
// 12 MiB of nothing, and what's loaded stays where it is. So it's an object
// a pass for each chunk with a tile in that pass, not one.

/** Where a tile's buildings are in the shared buffers. */
export interface PoolRange {
  /** How high they stand across the tile (./peaks.ts). */
  peaks?: Float32Array;
  blocks?: Float32Array;
  /** What each of those has on it (./plainFirst.ts). */
  marks?: Uint8Array;
  /** Which of its blocks a landmark's lights are on (./floodlights.ts). */
  floods?: Uint8Array;
  /** Which chunk of them. */
  chunk: number;
  instance: number;
  vertex: number;
  vertices: number;
  index: number;
  indices: number;
  /** Those before its eaves (./trimLast.ts). */
  core: number;
  /** The first of those for far off, and how many (./farIndex.ts). */
  far: number;
  fars: number;
}

/** The shaders with only part of what there is to a building (./material.ts). */
const SHADES = [
  "plain",
  "lamplit",
  "daylit",
  "distant",
  "moonlit",
  "bare",
  "floodlit",
] as const;

export type Shade = (typeof SHADES)[number];

/** Where a tile's drawn this frame (see PooledBuildings.draw). */
export interface TileDraw {
  seen: boolean;
  /**
   * The least shader that shows all of it, in the view and so in the sea,
   * which is further off: the full one, if none.
   */
  shade?: Shade;
  /**
   * The same for one of its blocks, where they differ. A tile's 500 m across,
   * and one near house or floodlit landmark would have the rest of it, mostly
   * roofs, drawn with a shader for what only that shows.
   */
  shadeOf?: (
    range: PoolRange,
    block: number,
    whole?: Shade
  ) => Shade | undefined;
  /** Too far off for its eaves' boards to show. */
  bare?: boolean;
  mirrored: boolean;
  /** Too far off for those to show in the sea. */
  mirrorBare?: boolean;
  near: boolean;
  /**
   * So close that the near map has its roofs as they are: a plain one's up to
   * 0.4 m out (./farIndex.ts), about a texel of it.
   */
  castWhole?: boolean;
  mid: boolean;
}

/**
 * Vertices and indices a chunk holds: about 700,000 triangles, as the tiles
 * run, in 8 MiB of vertices and 4 MiB of 16-bit indices. Smaller chunks
 * spread the tiles in view over more objects, and those are drawn one after
 * the other, however near each one's tiles are.
 */
const CHUNK_VERTICES = 1 << 19;
const CHUNK_INDICES = 1 << 21;

/** Bytes of a corner's position, and of the rest of it. */
const CORNER = 8;

/** Tiles drawn a frame, at most, from one chunk in any one pass. */
const MAX_DRAWS = 1024;

/** One pass's object for one chunk: its mesh, on its layer, and its draws. */
interface View {
  mesh: Mesh<InstancedBufferGeometry>;
  list: DrawList;
  /** Whether it has a tile this frame. */
  begun: boolean;
}

/** Draws a tile's indices between two of them. */
function drawTile(
  view: View,
  { index, vertex, instance }: PoolRange,
  [from, to]: [number, number]
) {
  return view.list.push(
    index + from,
    to - from,
    instance,
    1,
    undefined,
    vertex
  );
}

const box = new Box3();

/** All a tile's indices, for near and far. */
const lengthOf = ({ indices, far, fars }: PoolRange) =>
  far ? far + fars : indices;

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
  /** Objects with a tile in the camera's view so far this frame. */
  private begun = 0;
  /** The camera's passes other than the main one. */
  private readonly shades: Partial<Record<Shade, number>> = {};
  /** The mirror's pass for the tiles that are "bare". */
  private readonly bareMirror: number = MIRROR;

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

    // By day most of what the sea mirrors is too far off for windows.
    if (mirrored && bare)
      this.bareMirror =
        this.passes.push({
          layer: REFLECTION_LAYER,
          castShadow: false,
          receiveShadow: false,
          material: bare,
        }) - 1;

    this.addChunk(CHUNK_VERTICES, CHUNK_INDICES);

    // Some shades have no tile until dusk, or until the camera's somewhere
    // else, and the whole one's none until it's close to a building. Not a
    // chunk's own mesh, as three would send its buffers while they're empty.
    for (const each of [material, ...SHADES.map((shade) => shades[shade])]) {
      if (each) this.object.add(standIn(each, blankTile()));
    }

    // Built as the first tile came to be mirrored, the whole one held up its
    // frame for 20 ms.
    for (const each of mirrored ? [material, bare] : []) {
      if (!each) continue;
      const mirror = drawOnce(standIn(each, blankTile()));
      mirror.receiveShadow = false;
      mirror.layers.set(REFLECTION_LAYER);
      this.object.add(mirror);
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

        return { mesh, list, begun: false };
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

  /** Puts a tile's buildings in the buffers, and says where. */
  add(data: PackedBuildingData): PoolRange {
    const range = this.reserve(data);
    this.fill(range, data);

    return range;
  }

  /**
   * Where a tile's buildings are to go: in the first chunk with room, or a
   * new one (as big as the tile, should one ever be bigger than a chunk).
   * There's nothing there until it's filled.
   */
  reserve({
    position,
    index,
    near: indices = index.length,
    core = indices,
    far = 0,
    peaks,
    blocks,
    marks,
    frame,
  }: PackedBuildingData): PoolRange {
    const vertices = position.length / 4;
    const length = index.length;
    let at = 0;
    let taken: ReturnType<PooledBuildings["take"]> = null;

    const indexBytes = index.BYTES_PER_ELEMENT;

    for (; at < this.chunks.length; at++) {
      const chunk = this.chunks[at];

      if (chunk.indexArray.BYTES_PER_ELEMENT !== indexBytes) continue;
      taken = this.take(chunk, vertices, length);

      if (taken) break;
    }

    if (!taken) {
      const chunk = this.addChunk(
        Math.max(CHUNK_VERTICES, vertices),
        Math.max(CHUNK_INDICES, length),
        indexBytes === Uint32Array.BYTES_PER_ELEMENT
      );

      taken = this.take(chunk, vertices, length)!;
    }

    const chunk = this.chunks[at];
    const { vertex, index: first, instance } = taken;

    chunk.frame.array.set(frame, instance * 4);
    sendRange(chunk.frame, instance * 4, 4);

    return {
      chunk: at,
      instance,
      vertex,
      vertices,
      index: first,
      indices,
      core,
      far,
      fars: far ? length - far : 0,
      peaks,
      blocks,
      marks,
    };
  }

  /**
   * Copies about `bytes` of a tile to its place, from as many in, and sends
   * them: how many it was, which is none once it's all there. A big tile's
   * several frames' worth (see ../arrivals.ts).
   */
  fill(
    { chunk: at, vertex, index: first }: PoolRange,
    { position, extra, index }: PackedBuildingData,
    from = 0,
    bytes = Infinity
  ) {
    const chunk = this.chunks[at];
    // Whole corners.
    const to = from + Math.max(1, Math.floor(bytes / CORNER)) * CORNER;
    let start = 0;
    let sent = 0;

    // Keep the tile's local indices. The draw adds its base vertex, so even
    // a tile high in a quarter-million-vertex chunk can use 16-bit indices.
    for (const [attribute, array, place] of [
      [chunk.position, position, vertex * 4],
      [chunk.extra, extra, vertex * EXTRA_SIZE],
      [chunk.index, index, first],
    ] as const) {
      const size = array.BYTES_PER_ELEMENT;
      const a = Math.max(0, from - start) / size;
      const b = Math.min(array.length, (to - start) / size);

      if (a < b) {
        attribute.array.set(array.subarray(a, b), place + a);
        sendRange(attribute, place + a, b - a);
        sent += (b - a) * size;
      }

      start += array.byteLength;
    }

    return sent;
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
  selected(range: PoolRange, layer: number) {
    const { chunk, index } = range;

    return this.chunks[chunk].views.some(
      ({ mesh, list }) =>
        mesh.visible &&
        mesh.layers.isEnabled(layer) &&
        list.hasFirst(index, lengthOf(range))
    );
  }

  remove(range: PoolRange) {
    const { chunk, vertex, vertices, index, instance } = range;

    this.chunks[chunk].frames.release(instance, 1);
    this.chunks[chunk].vertices.release(vertex, vertices);
    this.chunks[chunk].indices.release(index, lengthOf(range));
  }

  begin() {
    this.begun = 0;

    for (const { views } of this.chunks) {
      for (const view of views) {
        view.list.begin();
        view.begun = false;
      }
    }
  }

  /** A chunk's object for a shade in the view, in its turn this frame. */
  private viewFor(views: View[], shade?: Shade) {
    const view = views[(shade && this.shades[shade]) ?? MAIN];

    if (!view.begun) {
      view.begun = true;
      view.mesh.renderOrder = POOLED_ORDER - 0.5 + this.begun++ / 1000;
    }

    return view;
  }

  /**
   * Draws the blocks of a tile that are in view, adjacent ones of a shade as
   * one. A small margin covers float32 projection roundoff on a plane shared
   * with the viewport edge.
   */
  private drawVisible(
    views: View[],
    range: PoolRange,
    [from, to]: [number, number],
    { shade, shadeOf }: TileDraw,
    frustum?: Frustum
  ) {
    const { blocks } = range;

    if (!blocks || !(frustum || shadeOf)) {
      drawTile(this.viewFor(views, shade), range, [from, to]);

      return;
    }

    let first = 0;
    let open: View | null = null;

    for (let i = from / BLOCK_INDICES; i * BLOCK_INDICES < to; i++) {
      let seen = true;

      if (frustum) {
        box.min.fromArray(blocks, i * 6);
        box.max.fromArray(blocks, i * 6 + 3);
        seen = frustum.intersectsBox(box.expandByScalar(0.05));
      }

      const into = seen
        ? this.viewFor(views, shadeOf ? shadeOf(range, i, shade) : shade)
        : null;

      if (into === open) continue;
      const start = i * BLOCK_INDICES;

      if (open) drawTile(open, range, [first, start]);
      first = start;
      open = into;
    }

    if (open) drawTile(open, range, [first, to]);
  }

  /**
   * A tile this frame: in the view if `seen` (not only past the view's
   * sides, for the mirror), in the mirror if `mirrored`, and in the near
   * and mid shadow maps if they take it in. The nearest come first, and the
   * objects are drawn in the order of their nearest tiles, all ahead of the
   * other pools.
   */
  draw(range: PoolRange, tile: TileDraw, frustum?: Frustum) {
    const { seen, shade, bare, mirrored, mirrorBare, near, castWhole, mid } =
      tile;

    const { indices, core, far, fars } = range;
    const whole: [number, number] = [0, indices];
    const plain: [number, number] = far ? [far, far + fars] : [0, core];
    const shown = bare ? plain : whole;
    const { views } = this.chunks[range.chunk];

    if (seen) this.drawVisible(views, range, shown, tile, frustum);

    if (near) drawTile(views[SHADOW], range, castWhole ? [0, core] : plain);

    if (mirrored && this.mirrored)
      drawTile(
        views[shade === "bare" ? this.bareMirror : MIRROR],
        range,
        mirrorBare ? plain : shown
      );

    // Never mark an extra tile as cached if its list was already full.
    return !mid || drawTile(views[MID_SHADOW], range, plain);
  }

  end() {
    for (const chunk of this.chunks) {
      let shown = false;

      for (const { mesh, list } of chunk.views) {
        mesh.visible = list.end() > 0;
        shown ||= mesh.visible;
      }

      // What it's been sent only goes when it's drawn, so with none of its
      // tiles in view it draws nothing: a new one's first tile still goes in
      // a frame's worth at a time.
      if (
        !shown &&
        chunk.index.updateRanges.length + chunk.position.updateRanges.length
      ) {
        const { mesh, list } = chunk.views[MAIN];
        list.push(0, 0, 0, 1);
        list.end();
        mesh.visible = shown = true;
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
