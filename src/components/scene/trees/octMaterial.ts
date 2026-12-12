import {
  CompressedTexture,
  DataArrayTexture,
  DataTexture,
  type Node,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshLambertNodeMaterial,
  NearestFilter,
  NoColorSpace,
  PerspectiveCamera,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
  Texture,
  UnsignedByteType,
  Vector2,
  Vector4,
} from "three/webgpu";
import {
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
  ivec2,
  length,
  log2,
  max,
  min,
  mix,
  mx_noise_vec3,
  normalize,
  positionWorld,
  pow,
  select,
  sin,
  smoothstep,
  sqrt,
  texture,
  textureLoad,
  time,
  transformNormalToView,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { sunDirection } from "../environment";
import {
  FOLIAGE_LAYERS,
  FOLIAGE_SIZE,
  foliageBytes,
  SHADE_SCALE,
} from "./foliage";
import {
  ALBEDO_SCALE,
  ATLAS_HEIGHT,
  CUT,
  ATLAS_WIDTH,
  COLUMNS,
  FRAME,
  FRAMES,
  HULL_BYTES,
  LEVELS,
  ROWS,
} from "./impostor";
import bake from "./impostorBake.json";
import type { TreesManifest } from "./manifest";
import { LEAFY } from "./models";
import { decodeTree, treeViewer, treeWind } from "./material";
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
import { switchedOff } from "../stats";

// The trees as models of their kinds close by (species.ts) and as
// octahedral impostors past them (impostor.ts). Both read the same records
// as the lobed trees (material.ts) and swap at the same distance, so each
// tree is drawn by exactly one.

/**
 * How the trees are drawn this way, or null under `?off=treeoct`, which
 * draws the lobed trees they replaced. `?treeoct=single` shows one frame,
 * unmixed.
 */
export function octOption() {
  if (typeof location === "undefined") return null;
  const params = new URLSearchParams(location.search);
  const value = params.get("treeoct");

  if (switchedOff("treeoct")) return null;

  return {
    single: value === "single",
    /** `?treeoctx=4` draws every tree four times over, to find the limit. */
    copies: Math.max(Math.floor(Number(params.get("treeoctx")) || 1), 1),
  };
}

/** Trunks start this far underground, to stand on coarse terrain too, m. */
const SINK = 1.5;

/** Each tree's own shade of its kind's grey. */
const TONE = [0.72, 1.28];

/** Leaf clumps shaded into the models close up (as material.ts). */
const CLUMP_SIZE = 1.6;
const CLUMP_STRENGTH = 0.55;
const CLUMP_FADE = [80, 220];

/** Mip levels sharper than a frame's texels to the screen's pixels. */
const LOD_BIAS = -0.5;

/** Where a crown's middle is up each kind of tree, and how deep it is. */
const CROWN_MIDDLE = [0.65, 0.72, 0.65, 0.7, 0.84, 0.62];
const CROWN_DEPTH = [0.7, 0.55, 0.7, 0.6, 0.34, 0.7];

/**
 * Whether the cards are cut to what's drawn on them (impostor.ts
 * frameHulls): only with `?hulls`. The quads round the frames are a half to
 * two thirds of them, but on an M1 the trees cost the same cut as whole
 * where the cards are biggest (1.19 and 1.60 ms against 1.20 and 1.28) and
 * 0.1 to 0.3 ms more across the harbour, where they're a few pixels each
 * and there are the most (1.69 and 1.66 against 1.54 and 1.27;
 * scripts/perf/cost.mjs, 2026-12-12): what the cards cost is how many
 * there are, and each cut card reads three texels more a corner. Not with
 * `?off=leafy`: the quads are the baked atlas's, which isn't of those trees.
 */
const HULLED =
  LEAFY &&
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).has("hulls");

/**
 * A card's cut this far outside what's drawn in its frames: of the frame,
 * for what the eye's angle between frames moves, and this many texels of
 * the mip level read, for what a level's texels spread.
 */
const HULL_MARGIN = 0.03;
const HULL_TEXELS = 1;

/** The frames' hulls, a corner a texel: a layer a row, four a frame. */
let hulls: DataTexture | null = null;

function hullMap() {
  if (hulls) return hulls;

  const bytes = Uint8Array.from(atob(bake.hulls), (c) => c.charCodeAt(0));
  const width = FRAMES * FRAMES * (HULL_BYTES / 2);

  hulls = new DataTexture(bytes, width, bytes.length / (width * 2));
  hulls.format = RGFormat;
  hulls.type = UnsignedByteType;
  hulls.colorSpace = NoColorSpace;
  hulls.minFilter = hulls.magFilter = NearestFilter;
  hulls.generateMipmaps = false;
  hulls.needsUpdate = true;

  return hulls;
}

/** Copies of a tree (?treeoctx) stand within this of it, m. */
const SCATTER = 9;

/** The angle a pixel spans, radians. */
const pixelAngle = uniform(0.001).onRenderUpdate(({ camera, renderer }) => {
  if (!renderer || !(camera instanceof PerspectiveCamera)) return 0.001;
  const fov = (camera.fov * Math.PI) / 180;

  return (2 * Math.tan(fov / 2)) / renderer.getDrawingBufferSize(size).y;
});

const size = new Vector2();

/** The atlas's mip levels, around their bytes. */
const mipLevels = (data: (level: number) => Uint8Array) =>
  Array.from({ length: LEVELS }, (_, level) => ({
    data: data(level),
    width: ATLAS_WIDTH >> level,
    height: ATLAS_HEIGHT >> level,
  }));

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

/** The atlas, as the worker drew it (bakeAtlas), each level RGBA bytes. */
export function atlasFromLevels(levels: Uint8Array[]) {
  const map = new DataTexture(
    levels[0],
    ATLAS_WIDTH,
    ATLAS_HEIGHT,
    RGBAFormat,
    UnsignedByteType
  );

  map.mipmaps = mipLevels((level) => levels[level]);

  return asAtlas(map);
}

/** The atlas baked ahead (scripts/trees/bake_atlas.ts), as transcoded. */
export function atlasFromBake(map: CompressedTexture) {
  // Its mip levels are the bake's own, as the worker's would be.
  return asAtlas(map);
}

/** Gives the material the atlas, letting go of what it had. */
export function setAtlas(atlas: AtlasNode, map: Texture) {
  const was = atlas.value;
  atlas.value = map;
  was.dispose();
}

/**
 * A tree's value of `values`, one a kind: by the kind the build decided
 * (`kind`), or, when it didn't, by the tree's proportions.
 */
function kindPicker(slim: any, kind: any, baked: boolean) {
  return (values: number[]): Node<"float"> => {
    if (FORCED_KIND !== null) return float(values[FORCED_KIND]);

    if (!baked) {
      return select(
        slim.greaterThan(PINE_FROM),
        float(values[PINE]),
        select(
          slim.lessThan(BROAD_UNDER),
          float(values[POHUTUKAWA]),
          float(values[MAHOE])
        )
      );
    }

    let picked: Node<"float"> = float(values[0]);

    for (let k = 1; k < values.length; k++) {
      picked = select(kind.equal(k), float(values[k]), picked);
    }

    return picked;
  };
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
  manifest: TreesManifest,
  atlas: AtlasNode,
  { single, copies }: { single: boolean; copies: number },
  pool?: TreePool
) {
  const tree = attribute("tree", "vec4");
  // A card's corner: (±1, ±1).
  const corner = attribute("corner", "vec2");
  let tile: any;
  let which: any;
  let copy: any;

  if (pool) {
    // Every tile in one buffer, drawn as one (Trees.tsx): the tile from the
    // slot of it this tree's in, its place in the tile from where the
    // tile starts. One copy a tree.
    const slot = pool.table.element(instanceIndex.shiftRight(pool.slotShift));
    tile = vec4(slot.x, slot.y, pool.size, slot.z);
    which = float(instanceIndex).sub(slot.w);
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

  const rank = which.add(0.5).div(tile.w);
  const decoded = decodeTree(manifest, tile, tree, rank, false);
  const { slim, random, radius, height, turn } = decoded;
  const byKind = kindPicker(slim, decoded.kind, bakedKinds(manifest.encoding));

  const moved = (k: number) => hash(decoded.seed.mul(1e5).add(copy.mul(7 + k)));

  const scatter = vec2(moved(1), moved(2))
    .sub(0.5)
    .mul(2 * SCATTER)
    .mul(min(copy, 1));

  const spin = turn.add(copy.mul(2.4));
  const c = cos(spin);
  const s = sin(spin);

  const aspect = byKind(SPECIES.map((species) => species.aspect));

  const variant = min(floor(random(9).mul(VARIANTS)), VARIANTS - 1);

  const layer = byKind(SPECIES.map((_, kind) => kind))
    .mul(VARIANTS)
    .add(variant);

  const row = floor(layer.div(COLUMNS));
  const block = vec2(layer.sub(row.mul(COLUMNS)), row).mul(FRAMES);

  // The model's a unit tall: stretched to the tree's height, and across to
  // its crown's width.
  const girth = byKind(SPECIES.map((species) => species.girth));
  const across: any = max(radius.div(aspect), 1e-3);
  const tall: any = max(height, 1e-3);

  const centre = decoded.base.add(vec3(scatter.x, tall.mul(0.5), scatter.y));

  // The direction to the eye in the model's space.
  const toEye = treeViewer.sub(centre);

  const view = normalize(
    vec3(
      toEye.x.mul(c).add(toEye.z.mul(s)).div(across),
      toEye.y.div(tall),
      toEye.z.mul(c).sub(toEye.x.mul(s)).div(across)
    )
  );

  /** Across and up a picture taken from a direction, and half its height. */
  const axes = (toward: any) => {
    const level = max(length(toward.xz), 1e-4);
    const right = vec3(toward.z, 0, toward.x.negate()).div(level);

    return {
      right,
      up: cross(toward, right),
      half: level.mul(0.5).add(girth.mul(abs(toward.y))),
    };
  };

  const facing = axes(view);

  // The frames about the view: its place in the grid of directions, and the
  // three corners of the half-cell it's in.
  // The L1 division below cancels any common scale.
  const above = vec3(view.x, max(view.y, 0), view.z);
  const folded = above.xz.div(abs(above.x).add(above.y).add(abs(above.z)));

  const grid = vec2(folded.x.add(folded.y), folded.x.sub(folded.y))
    .mul(0.5)
    .add(0.5)
    .mul(FRAMES - 1);

  const cell = min(floor(grid), FRAMES - 2);
  const within = grid.sub(cell);
  const lower = within.x.add(within.y).lessThan(1);

  const frames = single
    ? [{ frame: floor(grid.add(0.5)), weight: float(1) }]
    : [
        {
          frame: cell.add(select(lower, vec2(0, 0), vec2(1, 1))),
          weight: select(
            lower,
            float(1).sub(within.x).sub(within.y),
            within.x.add(within.y).sub(1)
          ),
        },
        {
          frame: cell.add(vec2(1, 0)),
          weight: select(lower, within.x, float(1).sub(within.y)),
        },
        {
          frame: cell.add(vec2(0, 1)),
          weight: select(lower, within.y, float(1).sub(within.x)),
        },
      ];

  // Each frame's own picture: where it was taken from, and its axes.
  const taken = frames.map(({ frame, weight }) => {
    const unfolded = frame
      .div(FRAMES - 1)
      .mul(2)
      .sub(1);

    const x = unfolded.x.add(unfolded.y).mul(0.5);
    const z = unfolded.x.sub(unfolded.y).mul(0.5);

    const toward = normalize(
      vec3(x, max(float(1).sub(abs(x)).sub(abs(z)), 0), z)
    );

    return { frame, weight, toward, ...axes(toward) };
  });

  // The mip level the frames are read at: a frame's texels to the pixels
  // the card covers.
  const pixel = max(decoded.distance.mul(pixelAngle), 1e-4);

  const covers = sqrt(facing.half.mul(tall).mul(girth.mul(across)))
    .mul(2)
    .div(pixel);

  const lod: any = clamp(
    log2(float(FRAME).div(max(covers, 1))).add(LOD_BIAS),
    0,
    LEVELS - 1
  );

  // The card's cut to what's drawn on it. Most of a frame is clear round
  // the tree, and a clear pixel is read and thrown away like any other: so
  // each frame has a quad round what's drawn in it, worked out when the
  // atlas is baked (impostor.ts frameHulls), and the card's corners are
  // pulled in to the three frames' quads, whichever reaches furthest out at
  // each corner, and a little past, since a smaller mip level's texels
  // spread. A frame's quad is in its own picture's plane; the card faces
  // the eye, so each corner's taken along the eye's ray onto the card.
  let shaped: any = corner;

  if (HULLED) {
    const hulls = hullMap();

    // Which of the card's corners this is, as the hulls number them.
    const which = select(
      corner.y.lessThan(0),
      select(corner.x.lessThan(0), float(0), float(1)),
      select(corner.x.lessThan(0), float(3), float(2))
    );

    let outmost: any = vec2(-1, -1);

    for (const { frame, right, up, half } of taken) {
      const column: any = frame.x.add(frame.y.mul(FRAMES)).mul(4).add(which);

      const read: any = textureLoad(
        hulls,
        ivec2(column.toInt(), layer.toInt())
      );

      // From texels to the card's own -1 to 1.
      const drawn: any = read.xy.mul((255 / FRAME) * 2).sub(1);

      const there: any = right
        .mul(drawn.x.mul(girth))
        .add(up.mul(drawn.y.mul(half)));

      const onCard = vec2(
        dot(there, facing.right).div(girth),
        dot(there, facing.up).div(facing.half)
      );

      // How far out it is the way this corner goes.
      outmost = max(outmost, onCard.mul(corner));
    }

    const spread = pow(float(2), lod)
      .mul(HULL_TEXELS / FRAME)
      .add(HULL_MARGIN)
      .mul(2);

    shaped = min(outmost.add(spread), 1).mul(corner);
  }

  // Where the corner is, from the tree's middle, in the model's space.
  const place: any = facing.right
    .mul(shaped.x.mul(girth))
    .add(facing.up.mul(shaped.y.mul(facing.half)));

  // Where the eye's ray through the corner meets each frame's picture: the
  // picture as a card through the tree's middle, facing where it was taken
  // from.
  const pictures = taken.map(({ frame, weight, toward, right, up, half }) => {
    const met = place.sub(
      view.mul(dot(place, toward).div(max(dot(view, toward), 0.2)))
    );

    return {
      // Its corner in the atlas, in frames.
      origin: block.add(frame),
      weight,
      at: vec2(dot(met, right).div(girth), dot(met, up).div(half))
        .mul(0.5)
        .add(0.5),
    };
  });

  // Out into the world: stretched, turned, leaning in the wind at the top.
  const gust = sin(time.mul(mix(1.1, 1.7, random(4))).add(random(5).mul(6.28)));

  const lean = treeWind
    .mul(float(0.012).add(gust.mul(0.006)))
    .mul(max(shaped.y, 0).mul(tall).mul(0.15));

  const flat: any = vec2(
    place.x.mul(across).mul(c).sub(place.z.mul(across).mul(s)),
    place.x.mul(across).mul(s).add(place.z.mul(across).mul(c))
  );

  const stood = vec3(flat.x.add(lean.x), place.y.mul(tall), flat.y.add(lean.y));

  const world = centre.add(stood);

  const material = new MeshLambertNodeMaterial();

  // The card's drawn a crown's radius nearer the eye than it stands, along
  // the eye's own rays: a card through a tree's middle would otherwise dip
  // into the hill behind it.
  material.positionNode = world.add(
    normalize(treeViewer.sub(world)).mul(radius)
  );

  // Handed to the pixels four at a time: there are only so many varyings.
  const [first, second, third] = [0, 1, 2].map(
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
  const inset = pow(float(2), level).mul(0.5 / FRAME);

  const read = (origin: any, at: any): any =>
    atlas
      .sample(
        origin
          .add(clamp(at, inset, float(1).sub(inset)))
          .div(vec2(COLUMNS * FRAMES, ROWS * FRAMES))
      )
      .level(level);

  let mixed: any = read(origins.xy, places.xy).mul(shares.x);

  if (pictures.length > 1) {
    mixed = mixed
      .add(read(origins.zw, places.zw).mul(shares.y))
      .add(read(last.xy, last.zw).mul(shares.z));
  }

  const cover = mixed.a;
  const solid = max(cover, 0.02);
  const nx = mixed.g.div(solid).mul(2).sub(1);
  const nz = mixed.b.div(solid).mul(2).sub(1);
  const ny: any = sqrt(max(float(1).sub(nx.mul(nx)).sub(nz.mul(nz)), 0));

  // The turn (its cosine and sine), the stretch across to up, and the
  // tree's own shade of grey.
  const grey = mix(TONE[0], TONE[1], random(6));
  const own: any = varying(vec4(c, s, across.div(tall), grey));

  // The model's normal out into the world: against the stretch, and turned.
  const upward = ny.mul(own.z);

  // The rotation below is linear. Normalize once, after turning.
  const outward = vec3(
    nx.mul(own.x).sub(nz.mul(own.y)),
    upward,
    nx.mul(own.y).add(nz.mul(own.x))
  );

  material.normalNode = transformNormalToView(normalize(outward));

  material.colorNode = vec3(mixed.r.div(solid).mul(ALBEDO_SCALE).mul(own.w));
  material.opacityNode = cover;
  material.alphaTestNode = mix(CUT[0], CUT[1], level.div(LEVELS - 1));

  // Its shadow: the crown as a ball, a round card turned to the sun.
  const crownAt: any = byKind(CROWN_MIDDLE).mul(tall);
  const crownHalf = byKind(CROWN_DEPTH).mul(tall).mul(0.5);
  const level0 = max(length(sunDirection.xz), 1e-4);
  const sunRight = vec3(sunDirection.z, 0, sunDirection.x.negate()).div(level0);
  const sunUp = cross(sunDirection, sunRight);

  const shadowTall = sqrt(
    crownHalf
      .mul(level0)
      .mul(crownHalf.mul(level0))
      .add(radius.mul(sunDirection.y).mul(radius.mul(sunDirection.y)))
  );

  material.castShadowPositionNode = decoded.base
    .add(vec3(scatter.x, crownAt, scatter.y))
    .add(sunRight.mul(corner.x.mul(radius)))
    .add(sunUp.mul(corner.y.mul(shadowTall)));
  material.maskShadowNode = length(varying(corner)).lessThan(1);
  // The card faces the sun, and three draws shadows from back faces.
  material.shadowSide = DoubleSide;

  return material;
}

/**
 * The models close by: instances gathered round the camera (nearSpecies.ts),
 * each with its tile beside it. `userData.aspect` is the model's own crown
 * radius for a tree a unit tall.
 */
export function createSpeciesMaterial(manifest: TreesManifest) {
  const tile = attribute("treeTile", "vec4");
  const tree = attribute("tree", "vec4");
  const at: any = attribute("at", "vec3");
  const facing: any = attribute("facing", "vec3");
  // Albedo; sway; 1 on bark.
  const paint: any = attribute("paint", "vec3");

  const aspect = uniform(1).onObjectUpdate(
    ({ object }) => object?.userData.aspect ?? 1
  );

  const decoded = decodeTree(manifest, tile, tree, float(0), "model");
  const { base, radius, height } = decoded;
  const values = decoded.values!;
  const across = radius.div(aspect);
  const out = decoded.turned(vec2(at.x, at.z).mul(across));

  // Below the ground, the stems run down a fixed way whatever the tree.
  const up: any = select(
    at.y.lessThan(0),
    at.y.mul(SINK / STEM_ROOT).mul(min(height, 1)),
    at.y.mul(height)
  );

  const gust = sin(time.mul(mix(1.1, 1.7, values.y)).add(values.z.mul(6.28)));
  const reach = paint.y.mul(height).mul(0.15);

  const leaned = (by: any) =>
    base.add(vec3(out.x.add(by.x), up, out.y.add(by.y)));

  const material = new MeshLambertNodeMaterial();

  material.positionNode = leaned(
    treeWind.mul(float(0.012).add(gust.mul(0.006))).mul(reach)
  );
  // Shadows lean without the sway (as material.ts).
  material.castShadowPositionNode = leaned(treeWind.mul(0.012).mul(reach));

  const round = decoded.turned(vec2(facing.x, facing.z));

  const smooth = normalize(
    varying(vec3(round.x, facing.y.mul(across).div(max(height, 1e-3)), round.y))
  );

  const bark: any = varying(paint.z);

  const clumps = varying(
    smoothstep(CLUMP_FADE[1], CLUMP_FADE[0], decoded.distance).mul(
      CLUMP_STRENGTH
    )
  ).mul(float(1).sub(bark));

  const wobble = mx_noise_vec3(positionWorld.div(CLUMP_SIZE)).mul(clumps);
  material.normalNode = transformNormalToView(normalize(smooth.add(wobble)));

  const tone = mix(varying(mix(TONE[0], TONE[1], values.w)), 1, bark);
  const albedo: any = varying(paint.x);
  material.colorNode = vec3(albedo.mul(tone));

  return material;
}

/** The leaves' sprays and the barks (foliage.ts), a layer each. */
let foliage: DataArrayTexture | null = null;

function foliageMap() {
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

/**
 * The default close models (leafy.ts), in createSpeciesMaterial's
 * place: stems wrapped in bark and cards of leaves cut out of their sprays'
 * pictures, seen from both sides. `userData.aspect` is the model's own
 * crown radius for a tree a unit tall.
 */
export function createLeafyMaterial(manifest: TreesManifest) {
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

  const decoded = decodeTree(manifest, tile, tree, float(0), "model");
  const { base, radius, height } = decoded;
  const values = decoded.values!;
  const across = radius.div(aspect);
  const out = decoded.turned(vec2(at.x, at.z).mul(across));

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

  material.positionNode = leaned(
    treeWind.mul(float(0.012).add(gust.mul(0.006))).mul(reach),
    tremble
  );
  // Shadows lean without the sway (as material.ts). The leaves' are cast
  // from further down the sun's rays than the leaves are: a crown of cards
  // is full of holes, and the shadow map's texels are a spray's size, so
  // as they stand each leaf would be in the shade of the ones beside it
  // and the whole crown dark on its sunny side. Moved, the crown's lit
  // that far into it, and its shadow on the ground is where it was, near
  // enough.
  const leaf = skin.z.lessThan(SPECIES.length - 0.5);

  material.castShadowPositionNode = leaned(
    treeWind.mul(0.012).mul(reach),
    float(0)
  ).sub(
    sunDirection.mul(
      select(leaf, max(radius.mul(SHADOW_DEPTH), SHADOW_DEPTH_MIN), float(0))
    )
  );

  const round = decoded.turned(vec2(facing.x, facing.z));

  // A card's lit by the way it's taken to face whichever side it's seen
  // from: a leaf on the crown's far side, seen through it, is in the shade
  // the crown's far side is in. Not all the way: a leaf lets light through,
  // so one turned from the sun is lit as if it were turned a little to it.
  const outward: any = normalize(
    varying(vec3(round.x, facing.y.mul(across).div(max(height, 1e-3)), round.y))
  );

  const toSun = dot(outward, sunDirection);

  const where: any = varying(skin);

  const through = select(
    where.z.lessThan(SPECIES.length - 0.5),
    float(1 + LEAF_THROUGH),
    float(0)
  );

  material.normalNode = transformNormalToView(
    normalize(outward.sub(sunDirection.mul(min(toSun, 0).mul(through))))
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
  material.maskShadowNode = picture.g.greaterThan(cut);
  material.side = DoubleSide;

  return material;
}
