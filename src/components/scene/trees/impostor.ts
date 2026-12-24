import { FOLIAGE_SIZE, readFoliage } from "./foliage";
import { leafyTree } from "./leafy";
import { SPECIES, type TreeModel, VARIANTS } from "./species";

// The trees' impostors. Each kind and shape of tree
// (species.ts) is drawn here, once, from a grid of directions over the upper
// half of the sphere round it, into one atlas: a frame a direction. Past
// where the models are drawn, a tree is a flat card turned to the camera,
// showing the frames taken from nearest where the camera is (octMaterial.ts).
//
// The directions are laid out as an octahedron's upper half unfolded into a
// square (the hemi-octahedral mapping), so the frames about any direction
// are neighbours in the grid and their mix is the view from in between.
//
// A frame holds what the light needs, not a lit picture: the surface's
// albedo and which way it faces. So an impostor is lit by the scene's sun
// and sky as the model would be, at any hour.

/** Frames along each side of the grid of directions. */
export const FRAMES = 8;

/** A frame's side, texels. */
export const FRAME = 64;

/** Kinds across the atlas; the rest go below. */
const COLUMNS = 4;

/** The trees' places in the atlas. */
export const TREE_LAYERS = SPECIES.length * VARIANTS;

const ROWS = Math.ceil(TREE_LAYERS / COLUMNS);

/** Mip levels kept: the last has frames 4 texels across. */
export const LEVELS = Math.log2(FRAME) - 1;

/** Albedo is stored as a share of this. */
const ALBEDO_SCALE = 0.12;

/** Cover a texel needs to be drawn at a level, as octMaterial.ts cuts it. */
const CUT = [0.5, 0.3];

export interface AtlasLayout {
  frameSize: number;
  /** Offline samples along each edge of a texel. */
  samples?: number;
  columns: number;
  rows: number;
  levels: number;
  albedoScale: number;
  cut: number[];
  /** How far before the card each part of a view is, in a strip below the
   * last row: the views again, a DEPTH_SHRINK of the size, a layer's after
   * another's (depthFrame). */
  depths?: boolean;
}

/** Depth's smooth enough at this much under a view's size. */
export const DEPTH_SHRINK = 4;

/** The furthest any part of a model is from its middle, which is half way up
 * it: the depth that's white, and black behind. */
export const depthReach = (girth: number) => Math.hypot(girth, 0.5);

export const TREE_ATLAS: AtlasLayout = {
  frameSize: FRAME,
  samples: 4,
  columns: COLUMNS,
  rows: ROWS,
  levels: LEVELS,
  albedoScale: ALBEDO_SCALE,
  cut: CUT,
};

/** A leaf's drawn where its picture's cover is over this. */
const LEAF_CUT = 0.4;

export const ATLAS_WIDTH = COLUMNS * FRAMES * FRAME;
export const ATLAS_HEIGHT = ROWS * FRAMES * FRAME;

type Vector = [number, number, number];

/** The direction frame (i, j) is seen from: a unit vector, toward the eye. */
export function frameDirection(i: number, j: number): Vector {
  const u = (i / (FRAMES - 1)) * 2 - 1;
  const v = (j / (FRAMES - 1)) * 2 - 1;
  const x = (u + v) / 2;
  const z = (u - v) / 2;
  const y = Math.max(1 - Math.abs(x) - Math.abs(z), 0);
  const length = Math.hypot(x, y, z);

  return [x / length, y / length, z / length];
}

/**
 * A frame's axes for a direction: across and up the picture, and half its
 * height for a tree whose parts are within `girth` of its axis. Its width is
 * `girth` each side. The shader's are the same.
 */
export function frameAxes([x, y, z]: Vector, girth: number) {
  const level = Math.hypot(x, z) || 1;
  const right: Vector = [z / level, 0, -x / level];

  const up: Vector = [
    y * right[2] - z * right[1],
    z * right[0] - x * right[2],
    x * right[1] - y * right[0],
  ];

  return { right, up, half: Math.hypot(x, z) * 0.5 + girth * y };
}

/** Where the kind and shape numbered `layer` starts in the atlas, in frames. */
export function atlasCorner(layer: number, columns = COLUMNS) {
  return [
    (layer % columns) * FRAMES,
    Math.floor(layer / columns) * FRAMES,
  ] as const;
}

/**
 * The atlas, each mip level as RGBA bytes: albedo, the normal's x and z (in
 * the tree's own axes, 0.5 for none), and cover, the first three times the
 * cover so they average rightly down the levels and between frames.
 */
export function bakeAtlas() {
  const base = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
  const bake = frameBaker(base, TREE_ATLAS);

  for (let kind = 0; kind < SPECIES.length; kind++) {
    for (let variant = 0; variant < VARIANTS; variant++) {
      bake(
        leafyTree(kind, variant, "bake"),
        SPECIES[kind].girth,
        kind * VARIANTS + variant
      );
    }
  }

  return mipLevels(base, ATLAS_WIDTH, LEVELS);
}

/** An atlas and the smaller copies of it, each half the last. */
export function mipLevels(base: Uint8Array, width: number, count: number) {
  const height = base.length / 4 / width;
  const levels = [base];

  for (let level = 1; level < count; level++) {
    levels.push(
      halve(levels[level - 1], width >> (level - 1), height >> (level - 1))
    );
  }

  return levels;
}

/** Reuse the same projection and multisampling for smaller plant atlases.
 * `drawn` is handed each frame's depths, a square of samples to a side. */
export function frameBaker(
  base: Uint8Array,
  {
    frameSize: frame,
    columns,
    albedoScale,
    depths = false,
    cut,
    samples = 2,
  }: AtlasLayout,
  drawn?: (depth: Float32Array, side: number, i: number, j: number) => void
) {
  // Sample crowns and undergrowth on the original 256-square grid.
  // Filter down offline, keeping thin leaves and branches in the coverage.
  const side = frame * samples;
  const depth = new Float32Array(side * side);
  // Albedo, normal x and z a sample.
  const seen = new Float32Array(side * side * 3);

  /** A model's frames into the atlas at its layer's place. */
  return (model: TreeModel, girth: number, layer: number) => {
    const [left, top] = atlasCorner(layer, columns);
    const count = model.at.length / 3;
    const placed = new Float32Array(count * 3);

    for (let j = 0; j < FRAMES; j++) {
      for (let i = 0; i < FRAMES; i++) {
        const toward = frameDirection(i, j);
        const { right, up, half } = frameAxes(toward, girth);

        for (let v = 0; v < count; v++) {
          const x = model.at[v * 3];
          // From the tree's middle, half way up it.
          const y = model.at[v * 3 + 1] - 0.5;
          const z = model.at[v * 3 + 2];
          const across = x * right[0] + y * right[1] + z * right[2];
          const upward = x * up[0] + y * up[1] + z * up[2];
          placed[v * 3] = (across / girth) * 0.5 * side + side / 2;
          placed[v * 3 + 1] = (upward / half) * 0.5 * side + side / 2;
          placed[v * 3 + 2] = x * toward[0] + y * toward[1] + z * toward[2];
        }

        depth.fill(-Infinity);
        // Clumps show whole sprays at the mesh cut. Filter the leaf picture
        // for that footprint and cut it as the close mesh does.
        draw(
          model,
          placed,
          depth,
          seen,
          side,
          depths ? cut[0] : LEAF_CUT,
          depths ? 1.5 : 0
        );
        resolve(
          depth,
          seen,
          side,
          base,
          (left + i) * frame,
          (top + j) * frame,
          columns * FRAMES * frame,
          albedoScale,
          samples,
          depths
        );
        drawn?.(depth, side, i, j);
      }
    }
  };
}

/**
 * The model's triangles into a frame's samples, the nearest kept: the stems
 * from outside only, the leaves' cards from either side and only where
 * their pictures have leaf (foliage.ts).
 */
function draw(
  { index, paint, facing, skin, solid }: TreeModel,
  placed: Float32Array,
  depth: Float32Array,
  seen: Float32Array,
  side: number,
  leafCut: number,
  mipBias: number
) {
  for (let f = 0; f < index.length; f += 3) {
    const a = index[f];
    const b = index[f + 1];
    const c = index[f + 2];
    const [ax, ay] = [placed[a * 3], placed[a * 3 + 1]];
    const [bx, by] = [placed[b * 3], placed[b * 3 + 1]];
    const [cx, cy] = [placed[c * 3], placed[c * 3 + 1]];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

    // Edge on, or a stem's far side, which is never seen.
    if (f < solid ? area <= 1e-9 : Math.abs(area) <= 1e-9) continue;

    const [au, av] = [skin[a * 3] ?? 0, skin[a * 3 + 1] ?? 0];
    const [bu, bv] = [skin[b * 3] ?? 0, skin[b * 3 + 1] ?? 0];
    const [cu, cv] = [skin[c * 3] ?? 0, skin[c * 3 + 1] ?? 0];
    const layer = skin[a * 3 + 2];

    // The picture's read at the mip level whose texels are the samples' size.
    const texels =
      Math.abs((bu - au) * (cv - av) - (bv - av) * (cu - au)) *
      FOLIAGE_SIZE *
      FOLIAGE_SIZE;

    const level =
      0.5 * Math.log2(Math.max(texels / Math.abs(area), 1)) + mipBias;

    const fromX = Math.max(Math.floor(Math.min(ax, bx, cx)), 0);
    const toX = Math.min(Math.ceil(Math.max(ax, bx, cx)), side - 1);
    const fromY = Math.max(Math.floor(Math.min(ay, by, cy)), 0);
    const toY = Math.min(Math.ceil(Math.max(ay, by, cy)), side - 1);

    for (let y = fromY; y <= toY; y++) {
      for (let x = fromX; x <= toX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const wa = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
        const wb = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
        const wc = 1 - wa - wb;

        if (wa < 0 || wb < 0 || wc < 0) continue;

        const near =
          wa * placed[a * 3 + 2] +
          wb * placed[b * 3 + 2] +
          wc * placed[c * 3 + 2];

        const at = y * side + x;

        if (near <= depth[at]) continue;

        // Plain double-sided blades have no bark or leaf texture.
        const [shade, cover] =
          skin.length === 0
            ? [1, 1]
            : readFoliage(
                layer,
                wa * au + wb * bu + wc * cu,
                wa * av + wb * bv + wc * cv,
                level
              );

        if (cover < leafCut) continue;

        depth[at] = near;
        seen[at * 3] =
          (wa * paint[a * 3] + wb * paint[b * 3] + wc * paint[c * 3]) * shade;
        seen[at * 3 + 1] =
          wa * facing[a * 3] + wb * facing[b * 3] + wc * facing[c * 3];
        seen[at * 3 + 2] =
          wa * facing[a * 3 + 2] +
          wb * facing[b * 3 + 2] +
          wc * facing[c * 3 + 2];
      }
    }
  }
}

/** A frame's samples down to its texels, into the atlas at (left, top). */
function resolve(
  depth: Float32Array,
  seen: Float32Array,
  side: number,
  atlas: Uint8Array,
  left: number,
  top: number,
  width: number,
  albedoScale: number,
  samples: number,
  crisp: boolean
) {
  const frame = side / samples;
  const each = 1 / (samples * samples);

  for (let y = 0; y < frame; y++) {
    for (let x = 0; x < frame; x++) {
      let cover = 0;
      let leaf: number | undefined;
      let albedo = 0;
      let nx = 0;
      let nz = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const at = (y * samples + sy) * side + x * samples + sx;

          if (depth[at] === -Infinity) continue;
          cover += each;

          // Keep all samples for coverage. In a dense clump even a
          // single texel can see several leaves. Take the first
          // covered sample's colour and normal together, so each spray
          // keeps its own light through compression and view blending.
          const sample = crisp ? (leaf ??= at) : at;
          albedo += seen[sample * 3] * each;
          // A normal's turned up or level: its y is left to be worked out.
          nx += (seen[sample * 3 + 1] * 0.5 + 0.5) * each;
          nz += (seen[sample * 3 + 2] * 0.5 + 0.5) * each;
        }
      }

      const to = ((top + y) * width + left + x) * 4;
      atlas[to] = Math.min((albedo / albedoScale) * 255 + 0.5, 255);
      atlas[to + 1] = nx * 255 + 0.5;
      atlas[to + 2] = nz * 255 + 0.5;
      atlas[to + 3] = cover * 255 + 0.5;
    }
  }
}

/**
 * A frame's depths, `size` texels across: the mean of what's drawn in each,
 * and where nothing is, what's round about. A leaf's edge is looked for from
 * outside it, so the gaps have to lead there.
 */
export function depthFrame(depth: Float32Array, side: number, size: number) {
  const each = side / size;
  let sums = new Float32Array(size * size);
  let counts = new Float32Array(size * size);

  for (let i = 0; i < depth.length; i++) {
    if (depth[i] === -Infinity) continue;

    const to =
      Math.floor(Math.floor(i / side) / each) * size +
      Math.floor((i % side) / each);

    sums[to] += depth[i];
    counts[to]++;
  }

  // Down to one texel, then back up, each level filling in the one above.
  const levels = [{ sums, counts, width: size }];

  for (let width = size / 2; width >= 1; width /= 2) {
    const last = levels[levels.length - 1];
    sums = new Float32Array(width * width);
    counts = new Float32Array(width * width);

    for (let i = 0; i < last.sums.length; i++) {
      const to =
        (Math.floor(i / last.width) >> 1) * width + ((i % last.width) >> 1);

      sums[to] += last.sums[i];
      counts[to] += last.counts[i];
    }

    levels.push({ sums, counts, width });
  }

  let wide = new Float32Array(1);
  let half = 1;

  for (const { sums, counts, width } of levels.toReversed()) {
    const from = wide;
    const last = half;

    const read = (x: number, y: number) =>
      from[
        Math.min(Math.max(y, 0), last - 1) * last +
          Math.min(Math.max(x, 0), last - 1)
      ];

    wide = Float32Array.from(sums, (sum, i) => {
      const x = (i % width) / 2 - 0.25;
      const y = Math.floor(i / width) / 2 - 0.25;
      const [left, top] = [Math.floor(x), Math.floor(y)];
      const [a, b] = [x - left, y - top];

      const about =
        (read(left, top) * (1 - a) + read(left + 1, top) * a) * (1 - b) +
        (read(left, top + 1) * (1 - a) + read(left + 1, top + 1) * a) * b;

      if (!counts[i]) return about;
      // A few samples of a leaf aren't the whole texel's.
      const own = Math.min(counts[i] / (each * each * 0.5), 1);

      return (sum / counts[i]) * own + about * (1 - own);
    });
    half = width;
  }

  return wide;
}

/** The next mip level: each texel the mean of four. */
function halve(from: Uint8Array, width: number, height: number) {
  const w = width >> 1;
  const h = height >> 1;
  const to = new Uint8Array(w * h * 4);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = (y * 2 * width + x * 2) * 4;
      const b = a + width * 4;

      for (let c = 0; c < 4; c++) {
        to[(y * w + x) * 4 + c] =
          (from[a + c] + from[a + 4 + c] + from[b + c] + from[b + 4 + c] + 2) >>
          2;
      }
    }
  }

  return to;
}
