import { FOLIAGE_SIZE, readFoliage } from "./foliage";
import { buildTree } from "./models";
import { PLAIN, SPECIES, type TreeModel, VARIANTS } from "./species";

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
export const FRAME = 128;

/** Kinds across the atlas; the rest go below. */
export const COLUMNS = 4;

/** The trees' places in the atlas. */
export const TREE_LAYERS = SPECIES.length * VARIANTS;

export const ROWS = Math.ceil(TREE_LAYERS / COLUMNS);

/** Mip levels kept: the last has frames 4 texels across. */
export const LEVELS = 6;

/** Albedo is stored as a share of this. */
export const ALBEDO_SCALE = 0.12;

/** Samples along each side of a texel, for its edge. */
const SAMPLES = 2;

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
export function atlasCorner(layer: number) {
  return [
    (layer % COLUMNS) * FRAMES,
    Math.floor(layer / COLUMNS) * FRAMES,
  ] as const;
}

/**
 * The atlas, each mip level as RGBA bytes: albedo, the normal's x and z (in
 * the tree's own axes, 0.5 for none), and cover, the first three times the
 * cover so they average rightly down the levels and between frames. Of the
 * leafy trees by default, matching the compressed atlas baked ahead.
 */
export function bakeAtlas(leafy = true) {
  const base = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
  const side = FRAME * SAMPLES;
  const depth = new Float32Array(side * side);
  // Albedo, normal x and z a sample.
  const seen = new Float32Array(side * side * 3);

  /** A model's frames into the atlas at its layer's place. */
  const bake = (model: TreeModel, girth: number, layer: number) => {
    const [left, top] = atlasCorner(layer);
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
        draw(model, placed, depth, seen, side);
        resolve(depth, seen, side, base, (left + i) * FRAME, (top + j) * FRAME);
      }
    }
  };

  for (let kind = 0; kind < SPECIES.length; kind++) {
    for (let variant = 0; variant < VARIANTS; variant++) {
      bake(
        buildTree(kind, variant, "bake", leafy),
        SPECIES[kind].girth,
        kind * VARIANTS + variant
      );
    }
  }

  const levels = [base];

  for (let level = 1; level < LEVELS; level++) {
    levels.push(
      halve(
        levels[level - 1],
        ATLAS_WIDTH >> (level - 1),
        ATLAS_HEIGHT >> (level - 1)
      )
    );
  }

  return levels;
}

/** Cover under this isn't in a frame's hull, of 255: it never makes the cut. */
const HULL_COVER = 10;

/** The slants tried for a hull's sides, texels across a texel up. */
const HULL_SLANTS = Array.from({ length: 49 }, (_, k) => (k - 24) / 16);

/** A hull's numbers: its four corners' x and y. */
export const HULL_BYTES = 8;

/**
 * A quad round what's drawn in each frame of the atlas (`base`, its first
 * level), for the cards to be cut to (octMaterial.ts): most of a frame is
 * clear, and a card's clear pixels are read and thrown away like any
 * others. Each is a trapezoid, level along the top and bottom of what's
 * drawn and slanted up each side as tightly as a straight line can be,
 * which for a crown on a stem is most of the saving an octagon would be
 * for half the vertices. Eight bytes a frame, layer by layer and row by
 * row: the corners in the card's order (bottom left, bottom right, top
 * right, top left), x then y, in texels from the frame's bottom left.
 */
export function frameHulls(base: Uint8Array) {
  const layers = TREE_LAYERS;
  const hulls = new Uint8Array(layers * FRAMES * FRAMES * HULL_BYTES);
  const left = new Float64Array(FRAME);
  const right = new Float64Array(FRAME);

  for (let layer = 0; layer < layers; layer++) {
    const [across, down] = atlasCorner(layer);

    for (let j = 0; j < FRAMES; j++) {
      for (let i = 0; i < FRAMES; i++) {
        let bottom = FRAME;
        let top = -1;

        for (let y = 0; y < FRAME; y++) {
          const row = ((down + j) * FRAME + y) * ATLAS_WIDTH;
          const start = (across + i) * FRAME;

          left[y] = Infinity;
          right[y] = -Infinity;

          for (let x = 0; x < FRAME; x++) {
            if (base[(row + start + x) * 4 + 3] < HULL_COVER) continue;
            left[y] = Math.min(left[y], x);
            right[y] = x + 1;
          }

          if (right[y] < 0) continue;
          bottom = Math.min(bottom, y);
          top = y + 1;
        }

        const to = ((layer * FRAMES + j) * FRAMES + i) * HULL_BYTES;

        // Nothing drawn: no card.
        if (top < 0) continue;

        const middle = (bottom + top) / 2;

        // Each side's line is the one furthest in at the middle with
        // every row's texels still inside it: the area's the least.
        let [leftAt, leftSlant, rightAt, rightSlant] = [
          -Infinity,
          0,
          Infinity,
          0,
        ];

        for (const slant of HULL_SLANTS) {
          let leftmost = Infinity;
          let rightmost = -Infinity;

          for (let y = bottom; y < top; y++) {
            if (right[y] < 0) continue;

            // A row's a texel deep: the line's taken where it's worst.
            const by = slant * (y + 0.5 - middle);
            const slack = Math.abs(slant) * 0.5;

            leftmost = Math.min(leftmost, left[y] - by - slack);
            rightmost = Math.max(rightmost, right[y] - by + slack);
          }

          if (leftmost > leftAt) [leftAt, leftSlant] = [leftmost, slant];

          if (rightmost < rightAt) [rightAt, rightSlant] = [rightmost, slant];
        }

        const within = (x: number) => Math.min(Math.max(x, 0), FRAME);
        const half = (top - bottom) / 2;

        hulls.set(
          [
            Math.floor(within(leftAt - leftSlant * half)),
            bottom,
            Math.ceil(within(rightAt - rightSlant * half)),
            bottom,
            Math.ceil(within(rightAt + rightSlant * half)),
            top,
            Math.floor(within(leftAt + leftSlant * half)),
            top,
          ],
          to
        );
      }
    }
  }

  return hulls;
}

/** Cover a texel needs to be drawn at a level, as octMaterial.ts cuts it. */
export const CUT = [0.5, 0.3];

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
  side: number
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

    const [au, av] = [skin[a * 3], skin[a * 3 + 1]];
    const [bu, bv] = [skin[b * 3], skin[b * 3 + 1]];
    const [cu, cv] = [skin[c * 3], skin[c * 3 + 1]];
    const layer = skin[a * 3 + 2];

    // The picture's read at the mip level whose texels are the samples' size.
    const texels =
      Math.abs((bu - au) * (cv - av) - (bv - av) * (cu - au)) *
      FOLIAGE_SIZE *
      FOLIAGE_SIZE;

    const level = 0.5 * Math.log2(Math.max(texels / Math.abs(area), 1));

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

        // A face with no picture is all there, in its own tone.
        const [shade, cover] =
          layer === PLAIN
            ? [1, 1]
            : readFoliage(
                layer,
                wa * au + wb * bu + wc * cu,
                wa * av + wb * bv + wc * cv,
                level
              );

        if (cover < LEAF_CUT) continue;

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
  top: number
) {
  const each = 1 / (SAMPLES * SAMPLES);

  for (let y = 0; y < FRAME; y++) {
    for (let x = 0; x < FRAME; x++) {
      let cover = 0;
      let albedo = 0;
      let nx = 0;
      let nz = 0;

      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const at = (y * SAMPLES + sy) * side + x * SAMPLES + sx;

          if (depth[at] === -Infinity) continue;
          cover += each;
          albedo += seen[at * 3] * each;
          // A normal's turned up or level: its y is left to be worked out.
          nx += (seen[at * 3 + 1] * 0.5 + 0.5) * each;
          nz += (seen[at * 3 + 2] * 0.5 + 0.5) * each;
        }
      }

      const to = ((top + y) * ATLAS_WIDTH + left + x) * 4;
      atlas[to] = Math.min((albedo / ALBEDO_SCALE) * 255 + 0.5, 255);
      atlas[to + 1] = nx * 255 + 0.5;
      atlas[to + 2] = nz * 255 + 0.5;
      atlas[to + 3] = cover * 255 + 0.5;
    }
  }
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
