import {
  CompressedTexture,
  DataArrayTexture,
  DataTexture,
  type Node,
  type StorageBufferAttribute,
  type StorageInstancedBufferAttribute,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshLambertNodeMaterial,
  NoColorSpace,
  NodeUpdateType,
  PerspectiveCamera,
  RepeatWrapping,
  RGFormat,
  Texture,
  UnsignedByteType,
  Vector2,
  Vector4,
} from "three/webgpu";
import {
  Fn,
  If,
  abs,
  attribute,
  clamp,
  cos,
  cross,
  dot,
  float,
  floor,
  hash,
  instanceIndex,
  int,
  length,
  log2,
  max,
  min,
  mix,
  normalize,
  pow,
  select,
  sin,
  smoothstep,
  step,
  storage,
  uint,
  sqrt,
  texture,
  time,
  transformNormalToView,
  uniform,
  uniformArray,
  uniformGroup,
  vertexIndex,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { SPLIT } from "../vsm/pages";
import fits from "./cardFits.json";
import { CSM, sunDirection } from "../environment";
import { SWAY_RANGE } from "../landmarks/cascades";
import {
  FOLIAGE_LAYERS,
  FOLIAGE_SIZE,
  foliageBytes,
  SHADE_SCALE,
} from "./foliage";
import {
  type AtlasLayout,
  TREE_ATLAS,
  DEPTH_SHRINK,
  FRAMES,
  frameDirection,
  frameAxes,
} from "./impostor";
import type { TreesManifest } from "./manifest";
import { treeLOD } from "./lod";
import {
  type TreeInspection,
  decodeTree,
  treeNearDistance,
  treeViewer,
  treeWind,
} from "./material";
import {
  BROAD_UNDER,
  MAHOE,
  PINE,
  PINE_FROM,
  POHUTUKAWA,
  SPECIES,
  STEM_ROOT,
  VARIANTS,
} from "./species";
import { bakedKinds, FORCED_KIND } from "./speciesOf";

// Nearby trees use branch and leaf geometry. Beyond treeNearDistance
// each tree uses one card with views from the baked atlas.

/** Use ?treeoct=single to inspect one atlas frame without blending. */
export function octOption() {
  const params = new URLSearchParams(
    typeof location === "undefined" ? "" : location.search
  );

  // Optional geometry experiments. See scripts/perf/parts-cards.mjs.
  const cards = params.get("treecards");

  return {
    fit:
      cards === "rect" || cards === "trapezoid" || cards === "fitted"
        ? cards
        : null,
    hex: cards === "hex" || cards === "both",
    triangle: cards === "triangle" || cards === "both",
    single: params.get("treeoct") === "single",
    /** `?treeoctx=4` draws every tree four times over, to find the limit. */
    copies: Math.max(Math.floor(Number(params.get("treeoctx")) || 1), 1),
  } as const;
}

/** Trunks start this far underground, to stand on coarse terrain too, m. */
const SINK = 1.5;

/** Each tree's own shade of its kind's grey. */
const TONE = [0.72, 1.28];

/** Mip levels sharper than a frame's texels to the screen's pixels. */
const LOD_BIAS = -0.5;

/** Copies of a tree (?treeoctx) stand within this of it, m. */
const SCATTER = 9;

/** The angle a pixel spans, radians. */
const pixelAngle = uniform(0.001).onRenderUpdate(({ camera, renderer }) => {
  if (!renderer || !(camera instanceof PerspectiveCamera)) return 0.001;
  const fov = (camera.fov * Math.PI) / 180;

  return (2 * Math.tan(fov / 2)) / renderer.getDrawingBufferSize(size).y;
});

const size = new Vector2();

/** How the atlas is read, whatever holds it. */
function asAtlas<T extends Texture>(map: T) {
  map.generateMipmaps = false;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.colorSpace = NoColorSpace;
  map.needsUpdate = true;

  return map;
}

/**
 * The impostors' atlas as the material reads it: one clear texel, so
 * nothing's drawn, until `setAtlas` gives it the atlas. Filtered as the atlas
 * is, or three would build the shader to load texels rather than sample.
 */
export function createAtlas(): AtlasNode {
  return texture(asAtlas(new DataTexture(new Uint8Array(4), 1, 1)));
}

export type AtlasNode = ReturnType<typeof texture>;

/** The atlas baked ahead (scripts/trees/bake_atlas.ts), as transcoded. */
export function atlasFromBake(map: CompressedTexture) {
  return asAtlas(map);
}

/** Gives the material the atlas, letting go of what it had. */
export function setAtlas(atlas: AtlasNode, map: Texture) {
  const was = atlas.value;
  atlas.value = map;
  was.dispose();
}

// Static uniforms. The atlas and its camera and shadow shaders all use
// the same 8 × 8 directions, regardless of the plant or its rotation.
const atlasGroup = uniformGroup("atlasFrames");

function atlasTable(rows: Vector4[]) {
  const table = uniformArray<"vec4">(rows, "vec4").setGroup(atlasGroup);
  // setup() fills the buffer. The baked rows never change between renders.
  table.updateType = NodeUpdateType.NONE;

  return table;
}

const shapes = atlasTable(
  SPECIES.map(({ aspect, girth }, i) => new Vector4(aspect, girth, i, 0))
);

const axesTable = atlasTable(
  Array.from({ length: FRAMES ** 2 }, (_, i) => {
    const toward = frameDirection(i % FRAMES, Math.floor(i / FRAMES));
    const { right, up, half } = frameAxes(toward, 0);

    // right.y is zero and up.y is the horizontal length (twice half).
    return [
      new Vector4(...toward, half),
      new Vector4(right[0], right[2], up[0], up[2]),
    ];
  }).flat()
);

/** Select the aspect, girth and atlas kind together, once per vertex. */
function treeShape(slim: any, kind: any, baked: boolean, forced = FORCED_KIND) {
  const shape = (index: number) => {
    const { aspect, girth } = SPECIES[index];

    return vec3(aspect, girth, index);
  };

  if (forced !== null) return shape(forced);

  if (!baked) {
    return select(
      slim.greaterThan(PINE_FROM),
      shape(PINE),
      select(slim.lessThan(BROAD_UNDER), shape(POHUTUKAWA), shape(MAHOE))
    );
  }

  // Unknown codes in the spare high bits still fall back to māhoe.
  return shapes
    .element(int(select(kind.lessThan(SPECIES.length), kind, float(0))))
    .toVar().xyz;
}

/**
 * Where a tree's tile is when every tile shares one buffer: `table` holds a
 * vec4 for each run of 2^`slotShift` trees in it, (tile's min x, min z,
 * its count, the instance it starts at), and every tile is `size` wide.
 */
export interface TreePool {
  table: any;
  slotShift: number;
  size: number;
}

/**
 * A tile's trees as impostors: a card a tree, turned to the camera in the
 * tree's own space (so a tree stretched to its lidar height and width is
 * its model's impostor stretched the same), showing the three frames taken
 * from round where the camera is, mixed by how near each is. `userData.tile`
 * as the far trees' (material.ts).
 */
export function createOctMaterial(
  manifest: Pick<TreesManifest, "encoding">,
  atlas: AtlasNode,
  {
    single,
    copies,
    hex,
    triangle,
    fit,
    patches,
  }: ReturnType<typeof octOption> & { patches?: boolean },
  pool?: TreePool,
  shadow?: {
    trees: StorageInstancedBufferAttribute;
    ids: StorageBufferAttribute;
  },
  inspection?: TreeInspection
) {
  const id = shadow
    ? storage(shadow.ids, "uint").toReadOnly().element(instanceIndex)
    : instanceIndex;

  // The camera reads normalised uint16x4. The indirect shadow draw
  // accesses those same eight bytes by the compacted instance ID.
  const packed = shadow
    ? storage(shadow.trees, "uvec2").toReadOnly().element(id)
    : null;

  const tree = packed
    ? vec4(
        float(packed.x.bitAnd(uint(65535))),
        float(packed.x.shiftRight(uint(16))),
        float(packed.y.bitAnd(uint(65535))),
        float(packed.y.shiftRight(uint(16)))
      ).div(65535)
    : attribute("tree", "vec4");

  // Coordinates on the original card, which spans ±1 on each axis.
  const original = attribute("corner", "vec2");
  let tile: any;
  let which: any;
  let copy: any;

  if (pool) {
    // Every tile in one buffer, drawn as one (Trees.tsx): the tile from the
    // slot of it this tree's in, its place in the tile from where the
    // tile starts. One copy a tree.
    const slot = pool.table.element(id.shiftRight(pool.slotShift));
    tile = vec4(slot.x, slot.y, pool.size, slot.z);
    which = float(id).sub(slot.w);
    copy = float(0);
  } else {
    tile = uniform(new Vector4()).onObjectUpdate(
      ({ object }) => object?.userData.tile
    );
    const card = float(instanceIndex);
    which = floor(card.div(copies));
    // The copies stand round the tree itself, each turned its own way.
    copy = card.sub(which.mul(copies));
  }

  // Spatially grouped records keep their original post-exclusion rank.
  if (patches) which = attribute("treeOrder", "float");
  const rank = which.add(0.5).div(tile.w);
  const viewer = inspection?.eye ?? treeViewer;

  const decoded = decodeTree(
    manifest,
    tile,
    tree,
    rank,
    false,
    !!shadow,
    inspection
  );

  const { slim, random, radius, height, turn } = decoded;

  // The model browser always shows its selected species. Scene-only
  // debug flags can instead force the species or ignore packed codes.
  const shape = inspection
    ? treeShape(slim, decoded.kind, true, null)
    : treeShape(slim, decoded.kind, bakedKinds(manifest.encoding));

  const moved = (k: number) => hash(decoded.seed.mul(1e5).add(copy.mul(7 + k)));

  const scatter =
    copies === 1
      ? vec2(0)
      : vec2(moved(1), moved(2))
          .sub(0.5)
          .mul(2 * SCATTER)
          .mul(min(copy, 1));

  const spin = copies === 1 ? turn : turn.add(copy.mul(2.4));
  const c = cos(spin);
  const s = sin(spin);

  const aspect = shape.x;

  const variant = min(floor(random(9).mul(VARIANTS)), VARIANTS - 1);

  const layer = shape.z.mul(VARIANTS).add(variant);

  // The model's a unit tall: stretched to the tree's height, and across to
  // its crown's width.
  const girth = shape.y;
  const across: any = max(radius.div(aspect), 1e-3);
  const tall: any = max(height, 1e-3);

  const centre = decoded.base.add(vec3(scatter.x, tall.mul(0.5), scatter.y));

  const { material, offset, corner, shadowOffset, shadowPixel } = octCard({
    atlas,
    original,
    eye: viewer.sub(centre),
    sun: inspection?.sun,
    distance: inspection?.mipDistance ?? decoded.distance,
    c,
    s,
    across,
    tall,
    girth,
    grey: mix(TONE[0], TONE[1], random(6)),
    single,
    fit,
    layer,
  });

  // Out into the world: stretched, turned, leaning in the wind at the top.
  const gust = sin(time.mul(mix(1.1, 1.7, random(4))).add(random(5).mul(6.28)));

  // The quad interpolates 0 to 1 across its height. Continue that line
  // through intermediate vertices and down to the triangle's tip.
  const sway =
    fit || (pool && (hex || triangle))
      ? corner.y.add(1).mul(0.5)
      : max(corner.y, 0);

  const lean = treeWind
    .mul(float(0.012).add(gust.mul(0.006)))
    .mul(sway.mul(tall).mul(0.15));

  const world = centre.add(offset.add(vec3(lean.x, 0, lean.y)));

  // The card's drawn a crown's radius nearer the eye than it stands, along
  // the eye's own rays: a card through a tree's middle would otherwise dip
  // into the hill behind it.
  material.positionNode = world.add(normalize(viewer.sub(world)).mul(radius));

  // Both representations use the same screen-space threshold. Each
  // pixel belongs to one of them, preserving opaque depth and leaf cuts.
  // World shadow pages keep one full silhouette regardless of the eye.
  const cardPixel = treeLOD.cardPixel(decoded.cardShare);

  if (!shadow) material.maskNode = cardPixel;

  // The far triangle extends past the edges. Clip to the
  // original domain before sampling clamped UVs at the coarse mips.
  if (!shadow && pool && triangle) {
    const at = varying(original);
    material.maskNode = cardPixel.and(
      max(abs(at.x), abs(at.y)).lessThanEqual(1)
    );
  }

  const shadowWorld = centre.add(shadowOffset);

  if (shadow) {
    const motion = float(1).sub(
      smoothstep(treeNearDistance.mul(0.75), treeNearDistance, decoded.distance)
    );

    const offset = treeWind
      .mul(gust.mul(0.006).mul(motion))
      .mul(original.y.add(1).mul(0.075))
      .mul(tall);

    material.castShadowPositionNode = shadowWorld.add(
      vec3(offset.x, 0, offset.y)
    );
  } else material.castShadowPositionNode = shadowWorld;

  material.maskShadowNode = shadow ? shadowPixel : shadowPixel.and(cardPixel);
  // The card faces the sun, and three draws shadows from back faces.
  material.shadowSide = DoubleSide;

  return material;
}

/** Project and shade one plant in its own axes. The caller places the
 * resulting card and can add motion or a transition to nearby geometry. */
export function octCard({
  atlas,
  original,
  eye,
  distance,
  c,
  s,
  across,
  tall,
  girth,
  grey,
  sun = sunDirection,
  partialCoverage = false,
  single = false,
  lean = null,
  fit = null,
  layer = float(0),
  layout = TREE_ATLAS,
}: {
  atlas: AtlasNode;
  original: Node<"vec2">;
  eye: Node<"vec3">;
  distance: Node<"float">;
  c: Node<"float">;
  s: Node<"float">;
  across: Node<"float">;
  tall: Node<"float">;
  girth: Node<"float">;
  grey: Node<"float">;
  sun?: Node<"vec3">;
  partialCoverage?: boolean;
  layer?: Node<"float">;
  single?: boolean;
  /** How far it's sheared up the ground, east and south, for its light. The
   * caller shears the card itself. */
  lean?: Node<"vec2"> | null;
  fit?: ReturnType<typeof octOption>["fit"];
  layout?: AtlasLayout;
}) {
  const { frameSize, columns, rows, levels, albedoScale, cut, depths } = layout;
  const row = floor(layer.div(columns));
  const block = vec2(layer.sub(row.mul(columns)), row).mul(FRAMES);

  // Undo the tree's rotation and stretch for both the eye and the sun.
  const toModel = (direction: any) =>
    vec3(
      direction.x.mul(c).add(direction.z.mul(s)).div(across),
      direction.y.div(tall),
      direction.z.mul(c).sub(direction.x.mul(s)).div(across)
    );

  // The atlas ends at the horizon. A slope can put the eye below it in
  // clump space. Use the side view there, including for the depth projection.
  const local = toModel(eye);

  const view = normalize(
    depths ? vec3(local.x, max(local.y, 0), local.z) : local
  );

  /** Across and up a picture taken from a direction, and half its height. */
  const axes = (toward: any) => {
    const level = max(length(toward.xz), 1e-4);
    const horizontal = vec3(toward.z, 0, toward.x.negate()).div(level);

    const right = depths
      ? select(level.greaterThan(1e-4), horizontal, vec3(1, 0, 0))
      : horizontal;

    return {
      right,
      up: cross(toward, right),
      half: level.mul(0.5).add(girth.mul(abs(toward.y))),
    };
  };

  // A direction's place in the atlas grid. The L1 division cancels
  // any common scale, so the direction needn't be normalised.
  const gridFor = (direction: any) => {
    const above = vec3(direction.x, max(direction.y, 0), direction.z);
    const folded = above.xz.div(abs(above.x).add(above.y).add(abs(above.z)));

    return vec2(folded.x.add(folded.y), folded.x.sub(folded.y))
      .mul(0.5)
      .add(0.5)
      .mul(FRAMES - 1);
  };

  // Each frame's own picture: where it was taken from, and its axes.
  const pictureAxes = (frame: any) => {
    const index = int(frame.y.mul(FRAMES).add(frame.x)).mul(2);
    const direction = axesTable.element(index).toVar();
    const axes = axesTable.element(index.add(1)).toVar();

    return {
      toward: direction.xyz,
      right: vec3(axes.x, 0, axes.y),
      up: vec3(axes.z, direction.w.mul(2), axes.w),
      half: direction.w.add(girth.mul(direction.y)),
    };
  };

  // The three corners of the half-cell the view is in.
  const facing = axes(view);
  const grid = gridFor(view);
  const cell = min(floor(grid), FRAMES - 2);
  const within = grid.sub(cell);
  // Crossing the diagonal swaps the opposite corner. The shared corners
  // keep the smaller of their distances to the two opposite edges.
  const diagonal = within.x.add(within.y);

  const frames: { frame: Node<"vec2">; weight: Node<"float"> }[] = single
    ? [{ frame: floor(grid.add(0.5)), weight: float(1) }]
    : [
        {
          frame: cell.add(vec2(step(1, diagonal))),
          weight: abs(diagonal.sub(1)),
        },
        {
          frame: cell.add(vec2(1, 0)),
          weight: min(within.x, float(1).sub(within.y)),
        },
        {
          frame: cell.add(vec2(0, 1)),
          weight: min(within.y, float(1).sub(within.x)),
        },
      ];

  // Put the strongest view first at every vertex of the clump. This
  // order is constant across the card, so whole groups of pixels can
  // skip the other texture reads outside a transition.
  if (depths && !single) {
    const rank = (a: number, b: number) => {
      const left = frames[a],
        right = frames[b];

      const swap = right.weight.greaterThan(left.weight);
      frames[a] = {
        frame: select(swap, right.frame, left.frame),
        weight: max(left.weight, right.weight),
      };
      frames[b] = {
        frame: select(swap, left.frame, right.frame),
        weight: min(left.weight, right.weight),
      };
    };

    rank(0, 1);
    rank(0, 2);
    rank(1, 2);
  }

  // The mip level the frames are read at: a frame's texels to the pixels
  // the card covers.
  const pixel = max(distance.mul(pixelAngle), 1e-4);

  const covers = sqrt(facing.half.mul(tall).mul(girth.mul(across)))
    .mul(2)
    .div(pixel);

  const lod: any = clamp(
    log2(float(frameSize).div(max(covers, 1))).add(depths ? -1 : LOD_BIAS),
    0,
    levels - 1
  );

  // The fit changes only the camera footprint. UVs still refer to the
  // original card and the sun sees its own full frame.
  let corner: any = original;

  if (fit && !single) {
    const table = uniformArray(
      fits[fit].flatMap((row) =>
        [0, 2, 4, 6].map((i) => new Vector2(row[i] / 1000, row[i + 1] / 1000))
      ),
      "vec2"
    );

    const band = clamp(floor(view.y.mul(fits.bands)), 0, fits.bands - 1);

    const index = int(layer.mul(fits.bands).add(band).mul(4)).add(
      int(vertexIndex)
    );

    const valid = view.y.greaterThanEqual(0).and(lod.lessThanEqual(fits.last));
    corner = select(valid, table.element(index), original);
  }

  // Where the corner is, from the tree's middle, in the model's space.
  const card = (
    { right, up, half }: ReturnType<typeof axes>,
    point: any
  ): any => right.mul(point.x.mul(girth)).add(up.mul(point.y.mul(half)));

  const place = card(facing, corner);

  const sheet = vec2(
    columns * FRAMES,
    (rows + (depths ? 1 / DEPTH_SHRINK : 0)) * FRAMES
  );

  // Intersect the view ray with each picture plane. The signed distance
  // to the plane matters even for a leaf at zero depth in that picture.
  const pictures = frames.map(({ frame, weight }) => {
    const { toward, right, up, half } = pictureAxes(frame);
    const square = max(dot(view, toward), 0.2);
    const plane = dot(place, toward).negate().div(square);
    const origin = block.add(frame);

    const project = (distance: Node<"float">) => {
      const point = place.add(view.mul(distance));

      return vec2(dot(point, right).div(girth), dot(point, up).div(half))
        .mul(0.5)
        .add(0.5);
    };

    const at = project(plane);

    if (!depths) return { origin, weight, at, relief: float(0) };

    // A clump has a centre vertex as well as its corners. Read a broad
    // patch just inside the silhouette, since the corners are usually air.
    // A coarse depth mip follows the bushes without tracking individual leaves.
    const strip = vec2(layer.mul(FRAMES), rows * FRAMES * DEPTH_SHRINK);
    const edge = (2 * DEPTH_SHRINK) / frameSize;
    const inside = clamp(mix(vec2(0.5), at, 0.7), edge, 1 - edge);

    const depth: any = atlas
      .sample(strip.add(frame).add(inside).div(sheet.mul(DEPTH_SHRINK)))
      .level(float(2));

    const reach = sqrt(girth.mul(girth).add(0.25));

    const relief = plane
      .add(depth.r.mul(2).sub(1).mul(reach).div(square))
      .toVar();

    return { origin, weight, at: project(relief), relief };
  });

  // Move the vertices along the ray. Rasterisation now handles intersections
  // with the ground and other clumps, with no fragment depth writes.
  let surface = place;

  if (depths) {
    // Keep the broad depth blend as the camera turns. For colour, fade
    // each neighbour to zero when it falls below 80% of the best weight.
    // The strongest always survives, even at a three-way tie.
    const limit = pictures[0].weight.mul(0.8);
    let distance: Node<"float"> = float(0);
    let total: Node<"float"> = float(0);
    let colour: Node<"float"> = float(0);

    for (const picture of pictures) {
      const weight = pow(picture.weight, 4).toVar();
      distance = distance.add(picture.relief.mul(weight));
      total = total.add(weight);
      picture.weight = max(picture.weight.sub(limit), 0).toVar();
      colour = colour.add(picture.weight);
    }

    surface = place.add(view.mul(distance.div(total)));

    for (const picture of pictures) picture.weight = picture.weight.div(colour);
  }

  const toWorld = (point: any) =>
    vec3(
      point.x.mul(across).mul(c).sub(point.z.mul(across).mul(s)),
      point.y.mul(tall),
      point.x.mul(across).mul(s).add(point.z.mul(across).mul(c))
    );

  const material = new MeshLambertNodeMaterial();

  // Handed to the pixels four at a time: there are only so many varyings.
  const [first, second, third]: any[] = [0, 1, 2].map(
    (k) => pictures[Math.min(k, pictures.length - 1)]
  );

  const origins: any = varying(vec4(first.origin, second.origin));
  const places: any = varying(vec4(first.at, second.at));
  const last: any = varying(vec4(third.origin, third.at));

  const shares: any = varying(
    vec4(
      first.weight,
      pictures.length > 1 ? second.weight : 0,
      pictures.length > 2 ? third.weight : 0,
      lod
    )
  );

  const level = shares.w;

  // A frame's read no nearer its edge than half a texel, or its neighbour
  // in the atlas would show.
  const inset: Node<"float"> = depths
    ? varying(pow(float(2), lod).mul(0.5 / frameSize))
    : pow(float(2), level).mul(0.5 / frameSize);

  const read = (origin: any, at: any, mip = level, margin = inset): any =>
    atlas
      .sample(origin.add(clamp(at, margin, float(1).sub(margin))).div(sheet))
      .level(mip);

  const picture = (origin: Node<"vec2">, uv: Node<"vec2">) => {
    if (!depths) return read(origin, uv);

    // Reprojection can leave the frame. Extending the clamped edge would
    // draw a streak where a leaf touches the last row or column.
    const delta = abs(uv.sub(0.5));

    return read(origin, uv).mul(step(max(delta.x, delta.y), 0.5));
  };

  let mixed: any = picture(origins.xy, places.xy).mul(shares.x);

  if (depths && !single) {
    const primary = mixed;
    mixed = Fn(() => {
      const colour = primary.toVar();
      If(shares.y.greaterThan(0), () => {
        colour.addAssign(picture(origins.zw, places.zw).mul(shares.y));
      });
      If(shares.z.greaterThan(0), () => {
        colour.addAssign(picture(last.xy, last.zw).mul(shares.z));
      });

      return colour;
    })();
  } else if (!single) {
    mixed = mixed
      .add(picture(origins.zw, places.zw).mul(shares.y))
      .add(picture(last.xy, last.zw).mul(shares.z));
  }

  const cover = mixed.a;
  const solid = max(cover, 0.02);
  const nx = mixed.g.div(solid).mul(2).sub(1);
  const nz = mixed.b.div(solid).mul(2).sub(1);
  const ny: any = sqrt(max(float(1).sub(nx.mul(nx)).sub(nz.mul(nz)), 0));

  // The turn (its cosine and sine), the stretch across to up, and the
  // tree's own shade of grey.
  const own: any = varying(vec4(c, s, across.div(tall), grey));

  // The model's normal out into the world: against the stretch, and turned.
  const upward = ny.mul(own.z);

  let outward: any = vec3(
    nx.mul(own.x).sub(nz.mul(own.y)),
    upward,
    nx.mul(own.y).add(nz.mul(own.x))
  );

  // And against the shear, so a plant up a slope faces out from it.
  if (lean) {
    const rise: any = varying(lean);
    outward = outward.sub(vec3(rise.x, 0, rise.y).mul(upward));
  }

  // transformNormalToView normalizes after the rotation and stretch.
  material.normalNode = transformNormalToView(outward);

  material.colorNode = vec3(mixed.r.div(solid).mul(albedoScale).mul(own.w));

  const cutoff = mix(cut[0], cut[1], level.div(levels - 1));

  if (partialCoverage) {
    // An isolated blade can be narrower than one texel. Keep its share of
    // the samples across a broad range of coverage, even where the alpha
    // gradient is flat. A single-sample target uses the original hard cut.
    const start = cutoff.mul(0.5);
    material.alphaToCoverage = true;
    material.maskNode = Fn((builder) =>
      cover.greaterThan(builder.renderer.currentSamples > 1 ? start : cutoff)
    )();
    material.opacityNode = smoothstep(start, cutoff.mul(2.5), cover);
  } else {
    material.opacityNode = cover;
    material.alphaTestNode = cutoff;
  }

  // Cast the silhouette the sun sees. A single frame on its own plane
  // keeps the gaps between branches and needs just one atlas read.
  const sunFrame = floor(gridFor(toModel(sun)).add(0.5));
  const shadowCard = card(pictureAxes(sunFrame), original);

  const shadowUV: any = varying(
    vec4(block.add(sunFrame), original.mul(0.5).add(0.5))
  );

  // One mip down smooths individual leaves without filling in the crown.
  const silhouette = read(
    shadowUV.xy,
    shadowUV.zw,
    float(1),
    float(1 / frameSize)
  );

  const shadowPixel = silhouette.a.greaterThan(cut[0]);

  return {
    material,
    offset: toWorld(surface),
    flatOffset: toWorld(place),
    corner,
    shadowOffset: toWorld(shadowCard),
    shadowPixel,
  };
}

/** The leaves' sprays and the barks (foliage.ts), a layer each. */
let foliage: DataArrayTexture | null = null;

export function foliageMap() {
  if (foliage) return foliage;

  foliage = new DataArrayTexture(
    foliageBytes(),
    FOLIAGE_SIZE,
    FOLIAGE_SIZE,
    FOLIAGE_LAYERS
  );
  foliage.format = RGFormat;
  foliage.type = UnsignedByteType;
  foliage.colorSpace = NoColorSpace;
  foliage.wrapS = foliage.wrapT = RepeatWrapping;
  foliage.minFilter = LinearMipmapLinearFilter;
  foliage.magFilter = LinearFilter;
  foliage.generateMipmaps = true;
  foliage.needsUpdate = true;

  return foliage;
}

/**
 * The cover a leaf's pixel needs to be drawn, close up and at the near
 * distance: the pictures' smaller mip levels thin the leaves out, and the
 * crown with them, unless less will do further off.
 */
const LEAF_CUT = [0.42, 0.2];
const LEAF_CUT_OVER = [15, 150];

/**
 * The sun reaches this far into a crown before its own leaves shade it: of
 * the crown's radius, and at least so many metres.
 */
const SHADOW_DEPTH = 0.7;
const SHADOW_DEPTH_MIN = 1.2;

/** A leaf turned from the sun is lit this much of one turned to it. */
const LEAF_THROUGH = 0.45;

/** A spray's tip flutters this far in a fresh wind, of the tree's height. */
const FLUTTER = 0.006;

/** Double-sided sprays and bark. Each mesh supplies its species' crown aspect. */
export function createLeafyMaterial(
  manifest: Pick<TreesManifest, "encoding">,
  inspection?: TreeInspection
) {
  const sun = inspection?.sun ?? sunDirection;
  const tile = attribute("treeTile", "vec4");
  const tree = attribute("tree", "vec4");
  const at: any = attribute("at", "vec3");
  const facing: any = attribute("facing", "vec3");
  // Albedo; sway; flutter.
  const paint: any = attribute("paint", "vec3");
  // u, v and the layer of its picture.
  const skin: any = attribute("skin", "vec3");

  const aspect = uniform(1).onObjectUpdate(
    ({ object }) => object?.userData.aspect ?? 1
  );

  const decoded = decodeTree(
    manifest,
    tile,
    tree,
    float(0),
    true,
    false,
    inspection
  );

  const { base, radius, height } = decoded;
  const values = attribute("treeRandom", "vec4");
  // NearSpecies supplies the cosine and sine of each tree's rotation.
  const c = values.x;
  const s = tile.w;

  const turned = (v: any) =>
    vec2(v.x.mul(c).sub(v.y.mul(s)), v.x.mul(s).add(v.y.mul(c)));

  const across = radius.div(aspect);
  const out = turned(vec2(at.x, at.z).mul(across));

  // Below the ground, the stems run down a fixed way whatever the tree.
  const up: any = select(
    at.y.lessThan(0),
    at.y.mul(SINK / STEM_ROOT).mul(min(height, 1)),
    at.y.mul(height)
  );

  const gust = sin(time.mul(mix(1.1, 1.7, values.y)).add(values.z.mul(6.28)));
  const reach = paint.y.mul(height).mul(0.15);

  // Each spray's tip trembles by itself, more the harder it blows.
  const tremble = sin(
    time.mul(4.3).add(at.x.mul(61)).add(at.z.mul(47)).add(at.y.mul(53))
  )
    .mul(paint.z)
    .mul(height)
    .mul(FLUTTER)
    .mul(clamp(length(treeWind).div(8), 0.15, 1.6));

  const leaned = (by: any, lifted: any) =>
    base.add(vec3(out.x.add(by.x), up.add(lifted), out.y.add(by.y)));

  const material = new MeshLambertNodeMaterial();

  const bucket = uniform(0).onObjectUpdate(
    ({ object }) => object?.userData.detail ?? 0
  );

  const modelPixel = treeLOD.meshPixel(
    decoded.distance,
    bucket,
    decoded.cardShare
  );

  if (!inspection?.forced) material.maskNode = modelPixel;

  material.positionNode = leaned(
    treeWind.mul(float(0.012).add(gust.mul(0.006))).mul(reach),
    tremble
  );

  // Only nearby crowns need a changing shadow in the cached cascades.
  const reachShadow = CSM
    ? min(treeNearDistance, SWAY_RANGE)
    : treeNearDistance;

  const motion = float(1).sub(
    smoothstep(reachShadow.mul(0.75), reachShadow, decoded.distance)
  );

  const cast =
    SPLIT || CSM
      ? leaned(
          treeWind
            .mul(float(0.012).add(gust.mul(0.006).mul(motion)))
            .mul(reach),
          tremble.mul(motion)
        )
      : leaned(treeWind.mul(0.012).mul(reach), float(0));

  // Cast leaves slightly further down the sun's rays. A crown of cards
  // is full of holes, and the shadow map's texels are a spray's size, so
  // as they stand each leaf would be in the shade of the ones beside it
  // and the whole crown dark on its sunny side. Moved, the crown's lit
  // that far into it, and its shadow on the ground is where it was, near
  // enough.
  const leaf = skin.z.lessThan(SPECIES.length - 0.5);

  material.castShadowPositionNode = cast.sub(
    sun.mul(
      select(leaf, max(radius.mul(SHADOW_DEPTH), SHADOW_DEPTH_MIN), float(0))
    )
  );

  const round = turned(vec2(facing.x, facing.z));

  // A card's lit by the way it's taken to face whichever side it's seen
  // from: a leaf on the crown's far side, seen through it, is in the shade
  // the crown's far side is in. Not all the way: a leaf lets light through,
  // so one turned from the sun is lit as if it were turned a little to it.
  const outward: any = normalize(
    varying(vec3(round.x, facing.y.mul(across).div(max(height, 1e-3)), round.y))
  );

  const toSun = dot(outward, sun);

  const where: any = varying(skin);

  const through = select(
    where.z.lessThan(SPECIES.length - 0.5),
    float(1 + LEAF_THROUGH),
    float(0)
  );

  material.normalNode = transformNormalToView(
    normalize(outward.sub(sun.mul(min(toSun, 0).mul(through))))
  );

  const picture = texture(foliageMap(), where.xy).depth(where.z);
  const bark = where.z.greaterThan(SPECIES.length - 0.5);

  const tone = select(bark, float(1), varying(mix(TONE[0], TONE[1], values.w)));

  const albedo: any = varying(paint.x);

  material.colorNode = vec3(albedo.mul(tone).mul(picture.r.mul(SHADE_SCALE)));

  const cut = varying(
    mix(
      LEAF_CUT[0],
      LEAF_CUT[1],
      smoothstep(LEAF_CUT_OVER[0], LEAF_CUT_OVER[1], decoded.distance)
    )
  );

  material.opacityNode = picture.g;
  material.alphaTestNode = cut;
  material.maskShadowNode = picture.g.greaterThan(cut).and(modelPixel);
  material.side = DoubleSide;

  return material;
}
