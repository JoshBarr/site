import { city } from "../../../city";
import { localLightsFor, spill } from "../air/localLights";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import { useEffect, useMemo, useRef } from "react";
import { devicePixelAngle, focalPixels } from "../landmarks/common";
import { canMultiDraw, InstanceRuns } from "../multiDraw";
import { useFrame, useThree } from "@react-three/fiber";
import { addLoadingSource } from "../loading";
import {
  BufferAttribute,
  Camera,
  DataArrayTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  TextureLoader,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshLambertNodeMaterial,
  MeshStandardNodeMaterial,
  NodeMaterial,
  Texture,
  Vector3,
} from "three/webgpu";
import {
  cameraPosition,
  attribute,
  clamp,
  dot,
  float,
  floor,
  Fn,
  If,
  int,
  ivec2,
  max,
  mix,
  normalize,
  positionGeometry,
  positionWorld,
  smoothstep,
  sqrt,
  texture,
  textureLoad,
  transformNormalToView,
  vec2,
  vec3,
  varying,
  vec4,
} from "three/tsl";
import { CASTER_LEVEL, TERRAIN_URL, TileIndex, nztmToWorld } from "./manifest";
import {
  outsidePortals,
  portalVersion,
  splitPortals,
} from "../tunnels/portals";
import { ALL, DARK, NEAR, splitLit } from "./lit";
import { splitDistant } from "./distant";
import { PATCH_MESHES, PatchMeshes, perimeterOf, SIDE } from "./patchMesh";
import { uploadPatches } from "./patchUpload";
import { VERTICAL_SCALE } from "./scale";
import { decodeHeight, TileCache } from "./TileCache";
import {
  DrawNode,
  mirrorPatches,
  selectLevel,
  selectNodes,
  SKIRT,
} from "./quadtree";
import { REFLECTION_LAYER, SHADOW_LAYER } from "../environment";
import { scheduleFor } from "../stagger";
import {
  CLOSE_UP,
  GRASS_SIZE,
  DETAIL_SIZE,
  SurfaceMaps,
  createLandcoverBounds,
  shadeSurface,
} from "./surface";
import { AO, aoShown, skySeenAt } from "../ao";
import { modelled } from "../buildings/modelled";
import { exposeForCost } from "../cost";
import { admissionFor } from "../world/admission";
import { Layer } from "../world/residency";
import {
  createAirfieldMaps,
  disposeAirfieldMaps,
  splitAirfield,
} from "../airport/surface";
import { marks, quakeGlow } from "../quakes/glow";
import { useRenderer } from "../renderer";
import { switchedOff } from "../stats";
import { bushFloorAt, bushFloorEnds } from "../trees/floor";
import { thatchAt } from "../grass/standing";
import { createTurfMap } from "../grass/turfMap";
import { createYards, loadYards } from "./yards";

/** Must match ROAD_ZERO and ROAD_UNIT in build_tiles.py. */
const ROAD_ZERO = 128;
const ROAD_UNIT = 8;

/**
 * The painted footprints fade out toward the camera over the last of how
 * far the buildings are all models (../buildings/modelled.ts): none nearer
 * than this share of it, all of them from the whole of it.
 */
const FOOTPRINT_EDGE = 0.8;

/** Of the sky's light, what a wall's foot loses while there's no AO. */
const CONTACT = 0.5;

export interface TerrainQuality {
  /** Quads per patch side. */
  gridSize: number;
  /** Texture layers kept resident. */
  slots: number;
  lodFactor: number;
  maxNodes: number;
  /** The central city's ground a metre a texel, not half. */
  smallYards?: boolean;
}

export const TERRAIN_DESKTOP: TerrainQuality = {
  // Near the camera patches split until their vertices meet the data's
  // samples whatever this is; it only sets how fine the distance is. 64 cost
  // twice the vertices (about 8 ms on an M1) for no difference that shows.
  gridSize: 32,
  slots: 256,
  lodFactor: 2.5,
  maxNodes: 800,
};

export const TERRAIN_MOBILE: TerrainQuality = {
  gridSize: 32,
  slots: 96,
  lodFactor: 1.6,
  maxNodes: 400,
  smallYards: true,
};

/**
 * Sea floor all this far down, m, isn't drawn: the sea's see-through, so
 * the GPU shades every pixel of the floor under it in full before the sea's
 * drawn over it, and through this much water next to none of it shows (the
 * sea's 1 - e^(-depth / 4) opaque, ../ocean/Ocean.tsx: 94% straight down
 * through 10 m at the vertical scale, more at any slant). With no floor
 * behind it the sea's as over deep water. By the tile: one with anything
 * shallower in it is drawn whole, which is why it's 10 and not 20: the
 * harbour's tiles are mostly 10 to 20 m at their shallowest, and at the
 * noon overview on an M1 20 gives back nothing, 12 about 0.1 ms and 10
 * about 0.5 (11.84 against 12.32, three rounds). Looking straight down at
 * noon over a calm sea, the worst there is, what's left out shows as
 * squares under a level of 255 apart from the sea beside them. The bake
 * leaves out tiles all under 60 m the same way (SEABED_VISIBLE in
 * build_tiles.py). ?off=seabedskip draws it all, ?seabed=20 tries another
 * depth.
 */
const SEABED_HIDDEN = 10;

function seabedHidden() {
  if (switchedOff("seabedskip")) return Infinity;

  const asked = Number(new URLSearchParams(location.search).get("seabed"));

  return asked > 0 ? asked : SEABED_HIDDEN;
}

/**
 * The stand-in drawn into the water's reflection: coarse, cheaply filtered,
 * and blurred and broken up by waves anyway.
 */
const REFLECTION = {
  gridSize: 32,
  lodFactor: 1.5,
  maxNodes: 256,
  maxLevel: 6,
  frustumCulled: false,
  // Draws from whatever the main terrain has loaded; never adds to the cache.
  request: false,
};

/**
 * The stand-in that casts shadows: every tile of one level at full data
 * density, independent of the camera, so the shadow map only re-renders when
 * the sun moves or caster tiles arrive.
 */
const SHADOW_CASTER = {
  // 32m data: hills, not hedgerows. Small enough to keep resident.
  level: CASTER_LEVEL,
  gridSize: 256,
};

/** ?off=distantground draws the distance with the shader for close up. */
const SPLIT_DISTANT =
  typeof location === "undefined" || !switchedOff("distantground");

const COMPONENTS = ["x", "y", "z", "w"] as const;

/** Cubic B-spline weights for samples i-1..i+2, and their derivatives. */
function bspline(f) {
  const f2 = f.mul(f);
  const f3 = f2.mul(f);
  const g = float(1).sub(f);

  const weights = vec4(
    g.mul(g).mul(g),
    f3.mul(3).sub(f2.mul(6)).add(4),
    f3.mul(-3).add(f2.mul(3)).add(f.mul(3)).add(1),
    f3
  ).div(6);

  const derivatives = vec4(
    g.mul(g).negate(),
    f2.mul(3).sub(f.mul(4)),
    f2.mul(-3).add(f.mul(2)).add(1),
    f2
  ).div(2);

  return { weights, derivatives };
}

/**
 * Unit grid in x/z with a skirt hanging off each edge to hide cracks between
 * patches of different detail. Skirt vertices have y = -1.
 */
function createPatchGeometry(n: number) {
  const row = n + 1;
  // Write directly into the GPU upload buffers. The shadow grid alone
  // has nearly 400,000 indices, including the four skirts.
  const skirtStart = row * row;
  const vertices = skirtStart + 4 * n + 1;
  const positions = new Float32Array(vertices * 3);
  const Index = vertices > 65535 ? Uint32Array : Uint16Array;
  const indices = new Index((n * n + 4 * n) * 6);
  let v = 0;
  let k = 0;

  const triangle = (a: number, b: number, c: number) => {
    indices[k++] = a;
    indices[k++] = b;
    indices[k++] = c;
  };

  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      positions[v++] = i / n;
      positions[v++] = 0;
      positions[v++] = j / n;
    }
  }

  // Keep adjacent rows close enough in the index stream for the GPU to
  // reuse transformed vertices, including their height and slope samples.
  const strip = 8;

  for (let x = 0; x < n; x += strip) {
    const end = Math.min(x + strip, n);

    for (let j = 0; j < n; j++) {
      for (let i = x; i < end; i++) {
        const a = j * row + i;
        triangle(a, a + row, a + 1);
        triangle(a + 1, a + row, a + row + 1);
      }
    }
  }

  // Clockwise from above so skirts face outward.
  const perimeter = perimeterOf(n);

  for (const top of perimeter) {
    positions[v++] = positions[top * 3];
    positions[v++] = -1;
    positions[v++] = positions[top * 3 + 2];
  }

  for (let i = 0; i < perimeter.length - 1; i++) {
    triangle(perimeter[i], perimeter[i + 1], skirtStart + i);
    triangle(perimeter[i + 1], skirtStart + i + 1, skirtStart + i);
  }

  return {
    position: new BufferAttribute(positions, 3),
    index: new BufferAttribute(indices, 1),
  };
}

/**
 * `smooth` samples with a cubic B-spline (16 reads, smooth slopes); otherwise
 * bilinear (4 reads, faceted), which is plenty for stand-ins.
 *
 * `sink` lowers each patch by that fraction of its vertex spacing. Coarse
 * patches float above valleys next to steep ground; a shadow caster that
 * floats shades everything under it, so casters are sunk instead.
 */
function createMaterial(
  heights: DataArrayTexture,
  index: TileIndex,
  {
    smooth,
    gridSize,
    sink = 0,
    shadowOnly = false,
    surface,
    coverUnderSea = false,
    lit = true,
    distant = false,
  }: {
    smooth: boolean;
    gridSize: number;
    sink?: number;
    shadowOnly?: boolean;
    /** The ground cover's worked out under the sea too (see below). */
    coverUnderSea?: boolean;
    /** Lamps, head lamps and earthquakes' circles can show on it. */
    lit?: boolean;
    /** Only for ground far enough off (./distant.ts). */
    distant?: boolean;
    /** Ground cover; stand-ins without it get flat tones. */
    surface?: SurfaceMaps & {
      ground: DataArrayTexture;
      roads: DataArrayTexture;
    };
  }
) {
  const { tileCells, apron, encoding } = index.manifest;
  const last = index.samples - 1;

  // originX, originZ, size, slot
  const tileA = attribute("tileA", "vec4");
  // u0, v0, uvScale, level
  const tileB = attribute("tileB", "vec4");

  const slot = int(tileA.w);
  const local = positionGeometry.xz;

  // Continuous sample coordinate in the source tile.
  const texel = tileB.xy.add(local.mul(tileB.z)).mul(tileCells).add(apron);

  const read = (at) =>
    decodeHeight(textureLoad(heights, at).depth(slot), encoding);

  const load = (t) => read(ivec2(clamp(t, vec2(0), vec2(last))));

  // On the grid the spline is [1, 4, 1] / 6, its derivative [-1, 0, 1] / 2.
  // The apron supplies both neighbours even on the outermost skirt. Keep
  // integer offsets and one decoded row for the height and both slopes.
  const aligned = (cell) => {
    const at = ivec2(cell);

    const tap = (x: number, z: number) =>
      apron >= 1 ? read(at.add(ivec2(x, z))) : load(cell.add(vec2(x, z)));

    const row = (z: number) => vec3(tap(-1, z), tap(0, z), tap(1, z)).toVar();

    const a = row(-1),
      b = row(0),
      c = row(1);

    const weights = vec3(1 / 6, 4 / 6, 1 / 6);

    const across = vec3(
      dot(a, weights),
      dot(b, weights),
      dot(c, weights)
    ).toVar();

    const slope = (r) => r.z.sub(r.x).mul(0.5);

    return vec3(
      dot(across, weights),
      dot(vec3(slope(a), slope(b), slope(c)), weights),
      slope(across)
    );
  };

  /**
   * Height and its gradient (per texel) at a continuous texel coordinate.
   * Cubic B-spline over a 4x4 neighbourhood: smooth and with continuous
   * slopes, so no texel grid shows in the shading or along the coast.
   * Heights are split across two bytes, which the GPU can't filter, so this
   * filters by hand.
   */
  const sample = (i, f) => {
    const x = bspline(f.x);
    const z = bspline(f.y);

    let height: any = float(0);
    let gradientX: any = float(0);
    let gradientZ: any = float(0);

    for (let j = 0; j < 4; j++) {
      const at = (k: number) => load(i.add(vec2(k, j - 1)));
      const row = vec4(at(-1), at(0), at(1), at(2));
      const wz = z.weights[COMPONENTS[j]];
      const across = dot(row, x.weights);
      height = height.add(across.mul(wz));
      gradientX = gradientX.add(dot(row, x.derivatives).mul(wz));
      gradientZ = gradientZ.add(across.mul(z.derivatives[COMPONENTS[j]]));
    }

    return vec3(height, gradientX, gradientZ);
  };

  const sampleBilinear = (t) => {
    const i = floor(t);
    const f = t.sub(i);
    const h00 = load(i);
    const h10 = load(i.add(vec2(1, 0)));
    const h01 = load(i.add(vec2(0, 1)));
    const h11 = load(i.add(vec2(1, 1)));

    return {
      height: mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y),
      gradientX: mix(h10.sub(h00), h11.sub(h01), f.y),
      gradientZ: mix(h01.sub(h00), h11.sub(h10), f.x),
    };
  };

  const size = tileA.z;

  // At integral coordinates the fourth weight AND its derivative are
  // zero on both axes. Most patches land on the data grid, but patches
  // borrowing an ancestor while streaming can land between samples.
  const cubic = Fn(() => {
    const result = vec3(0).toVar();
    const cell = floor(texel).toVar();
    If(texel.x.equal(cell.x).and(texel.y.equal(cell.y)), () => {
      result.assign(aligned(cell));
    }).Else(() => {
      result.assign(sample(cell, texel.sub(cell)));
    });

    return result;
  });

  // Sampled once per vertex and interpolated: the pixels' shading would
  // otherwise read all of the filter's taps again for each of them.
  const bilinear = sampleBilinear(texel);

  const sampled: any = varying(
    smooth
      ? cubic()
      : vec3(bilinear.height, bilinear.gradientX, bilinear.gradientZ)
  );

  // The shadow pass needs no slopes. A resident full tile maps every
  // caster vertex to one sample, including the skirts. While streaming,
  // a patch borrowing an ancestor still needs bilinear interpolation.
  const casterHeight = Fn(() => {
    const y = float(0).toVar();

    If(tileB.z.equal(1), () => {
      y.assign(load(texel));
    }).Else(() => {
      y.assign(bilinear.height);
    });

    return y;
  });

  const height =
    shadowOnly && gridSize === tileCells ? casterHeight() : sampled.x;

  const gradientX = sampled.y;
  const gradientZ = sampled.z;

  // Skirts drop a little below the patch to hide cracks.
  const skirt = positionGeometry.y.mul(size).mul(SKIRT);

  const material: MeshStandardNodeMaterial | MeshLambertNodeMaterial = smooth
    ? new MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 })
    : new MeshLambertNodeMaterial();

  const east = tileA.x.add(local.x.mul(size));

  const surfaceHeight = height
    .mul(VERTICAL_SCALE)
    .add(skirt)
    .sub(size.mul(sink / gridSize));

  material.positionNode = vec3(
    east,
    surfaceHeight,
    tileA.y.add(local.y.mul(size))
  );

  // Gradient is per texel; the source tile's samples are this many metres apart.
  const spacing = size.div(tileB.z).div(tileCells);
  // The vertex already has the source texel. Pass it down with the
  // patch's sample spacing and layer instead of interpolating the grid
  // position and both tile attributes to reconstruct them per pixel.
  const source = varying(vec4(texel, spacing, tileA.w));
  const cell = surface ? source.z : spacing;
  const slope = vec2(gradientX, gradientZ).mul(VERTICAL_SCALE).div(cell);
  const normal = normalize(vec3(slope.x.negate(), 1, slope.y.negate()));

  // Wet and under water: darker than the beach above it.
  const seabed = mix(
    vec3(0.07),
    vec3(0.02),
    smoothstep(0, 20, height.negate())
  );

  const onLand = smoothstep(-0.5, 0.5, height);

  if (!surface) {
    material.normalNode = transformNormalToView(normal);
    // Flat tones, lighter with altitude.
    const land = mix(vec3(0.16), vec3(0.3), smoothstep(0, 600, height));
    material.colorNode = mix(seabed, land, onLand);

    return material;
  }

  // Bilinear, filtered by the GPU (they're 8-bit, so filterable): the
  // texel coordinate is in samples, the sampler's uv in texels, so the
  // samples sit at texel centres. Edges clamp, as the loads did.
  const groundUV = source.xy.add(0.5).div(index.samples);
  const layer = int(source.w);

  // Relief and buildings: smooth enough at the data's spacing.
  const ground = texture(surface.ground, groundUV).depth(layer).xy;

  // Distance from the kerb: a straight edge between samples. Far from any
  // street when switched off, to measure what they cost.
  const roadCode = switchedOff("streets")
    ? float(1)
    : texture(surface.roads, groundUV).depth(layer).r;

  // The terrain mesh uses world coordinates directly. Lighting already
  // carries this position, so cover and quake markers can share it.
  const world = positionWorld.xz;

  if (lit) material.emissiveNode = quakeGlow(world).add(spill());

  // The footprints painted on the ground stand in for the buildings the
  // coarser levels leave out: from afar the houses are only this paint, and
  // a suburb reads as built on by it. Near to, where every building's a
  // model, the paint only shows where it misses them (a roof-toned slab
  // where a footprint has no model, an outline along a wall), so it fades
  // out inside how far the buildings say that is (../buildings/modelled.ts).
  // ?off=footprintfade paints them all, as before; ?off=footprints none.
  const footprints = (cover: any) => {
    if (switchedOff("footprints")) return float(0);

    if (switchedOff("footprintfade")) return cover;

    const across = positionWorld.xz.sub(modelled.from.xz).length();
    const { within } = modelled;

    // A metre at the least: within is 0 while nothing's a model.
    return cover.mul(
      across
        .sub(within.mul(FOOTPRINT_EDGE))
        .div(max(within.mul(1 - FOOTPRINT_EDGE), 1))
        .clamp(0, 1)
    );
  };

  const cover = () => {
    const point = positionWorld.toVar();
    // Finish AO before sampling ground cover to keep fewer values live.
    const sky = AO ? skySeenAt(point).toVar() : null;

    const painted = footprints(ground.y);

    // ?off=grass leaves open land one smooth tone.
    const away = switchedOff("grass")
      ? float(1e6)
      : point.distance(cameraPosition);

    const close = {
      floor: switchedOff("bushfloor") ? float(0) : bushFloorAt(point),
      away,
      thatch: thatchAt(away),
    };

    const shaded = shadeSurface(surface, {
      world: point.xz,
      height,
      normal,
      relief: ground.x,
      building: painted,
      kerb: roadCode.mul(255).sub(ROAD_ZERO).div(ROAD_UNIT),
      cell,
      close: distant ? null : close,
    });

    // Combine relief with last frame's screen-space occlusion on land. Where
    // that's left out, the ground's still darker at the foot of a wall: the
    // footprints' cover, filtered, spreads a sample out past it. Not where
    // they're painted, which is a roof with nothing over it.
    const foot = switchedOff("contact")
      ? float(1)
      : smoothstep(0, 0.6, ground.y.sub(painted)).mul(CONTACT).oneMinus();

    const occlusion = shaded.occlusion.mul(
      sky ? sky.mul(mix(foot, 1, aoShown)) : foot
    );

    return { ...shaded, occlusion: mix(float(1), occlusion, onLand) };
  };

  // As it was: the cover worked out for every pixel and mixed away under
  // the sea (?off=coverskip, and the cost table's "sea floor cover" row).
  if (coverUnderSea) {
    const shaded = cover();

    material.normalNode = transformNormalToView(
      normalize(mix(normal, shaded.normal, onLand))
    );
    material.colorNode = mix(seabed, shaded.color, onLand);
    material.aoNode = shaded.occlusion;

    return material;
  }

  // The sea floor is a flat tone lit by the terrain's own normal (`onLand`
  // is nothing from half a metre down), so the ground cover, with its ten
  // lookups, is worked out only for pixels above that. At the overview on
  // an M1 that's 0.28 ±0.04 and 0.15 ±0.05 ms of GPU a frame less (two
  // runs of scripts/perf/cost.mjs, six rounds, 2026-12-02); at the city
  // view, with little sea floor in it, 0.17, -0.02 and 0.04, which is
  // nothing; the picture's within what two shots of the same scene differ
  // by. The tone, the occlusion and the normal's x and z come out of the
  // branch as one vec4: the tone's a grey, and the normal's y is what's
  // left of its length.
  const packed: any = Fn(() => {
    const out = vec4(seabed.x, 1, normal.x, normal.z).toVar();

    If(height.greaterThan(-0.5), () => {
      const shaded = cover();
      const lit = normalize(mix(normal, shaded.normal, onLand));

      out.assign(
        vec4(
          mix(seabed.x, shaded.color.x, onLand),
          shaded.occlusion,
          lit.x,
          lit.z
        )
      );
    });

    return out;
  })();

  const up = sqrt(max(float(1).sub(dot(packed.zw, packed.zw)), 0));

  material.normalNode = transformNormalToView(vec3(packed.z, up, packed.w));
  material.colorNode = vec3(packed.x);
  material.aoNode = packed.y;

  return material;
}

/**
 * The mirror's patches are chosen by distance alone (no frustum), from
 * tiles of 1 km and up, split at 1.5 km: the camera can go this far, m,
 * before they're chosen again; a split that late doesn't show in a
 * blurred reflection.
 */
const MIRROR_SLACK = 50;

const eye = new Vector3();

/**
 * What the main view's patches were chosen from: the camera's place, aim
 * and lens, and what the cache holds. The same again, so's the choice.
 */
class ViewInputs {
  private readonly last = new Float64Array(36).fill(NaN);

  /** Whether they're as they were last time; keeps them for the next. */
  same(camera: Camera, version: number, lit: number, lod: number) {
    const { last } = this;
    const world = camera.matrixWorld.elements;
    const lens = camera.projectionMatrix.elements;

    let same =
      last[32] === version &&
      last[33] === portalVersion &&
      last[34] === lit &&
      last[35] === lod;

    for (let i = 0; i < 16; i++) {
      if (last[i] !== world[i]) {
        same = false;
        last[i] = world[i];
      }

      if (last[16 + i] !== lens[i]) {
        same = false;
        last[16 + i] = lens[i];
      }
    }

    last[32] = version;
    last[33] = portalVersion;
    last[34] = lit;
    last[35] = lod;

    return same;
  }
}

/** An instanced mesh of terrain patches, refilled from a selection each frame. */
function createPatches(
  grid: ReturnType<typeof createPatchGeometry>,
  maxNodes: number,
  material: NodeMaterial,
  mirrorEncoding?: TileIndex["manifest"]["encoding"],
  meshes?: PatchMeshes | null
) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", grid.position);
  geometry.setIndex(meshes?.index ?? grid.index);
  const tileA = new InstancedBufferAttribute(new Float32Array(maxNodes * 4), 4);
  const tileB = new InstancedBufferAttribute(new Float32Array(maxNodes * 4), 4);
  geometry.setAttribute("tileA", tileA);
  geometry.setAttribute("tileB", tileB);
  geometry.instanceCount = 0;

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const nodes: DrawNode[] = [];

  const list = meshes && new InstanceRuns(maxNodes);

  if (list) {
    list.attach(geometry);
    geometry.addEventListener("dispose", () => list.attribute.dispose());
  }

  /** Each patch by its own triangles, those with none by the grid's. */
  const listDraws = () => {
    if (!list) return;
    list.begin();

    for (let i = 0; i < nodes.length; i++) {
      const own = meshes.of(nodes[i], eye);

      if (own) list.append(meshes.whole + own.start, own.count, i, 1);
      else list.append(0, meshes.whole, i, 1);
    }

    geometry.instanceCount = list.end() ? 1 : 0;
  };

  /** Upload only when the patches to draw have changed. */
  const upload = (drawn: DrawNode[]) => {
    uploadPatches(drawn, tileA, tileB);

    if (list) listDraws();
    else geometry.instanceCount = drawn.length;
  };

  if (mirrorEncoding) {
    const visible: DrawNode[] = [];

    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      mirrorPatches(camera, nodes, mirrorEncoding, visible);
      upload(visible);
    };
  }

  const update = (select: (out: DrawNode[]) => void) => {
    select(nodes);

    if (!mirrorEncoding) upload(nodes);
  };

  /** Draws the last selection again, keeping its tiles in the cache, and
   * with `refine` the triangles there weren't time for before. */
  const keep = (cache: TileCache, refine = false) => {
    for (const node of nodes) cache.touch(node.slot);

    if (refine) listDraws();
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };

  return { mesh, update, keep, dispose };
}

/**
 * Land cover, detail and airfield textures. All are created empty and filled
 * in when they arrive, so the material doesn't wait on them.
 */
function useSurfaceMaps(index: TileIndex, smallYards = false) {
  const renderer = useRenderer();

  const maps = useMemo(() => {
    const landcoverBounds = createLandcoverBounds();
    const info = index.manifest.landcover;
    let landcover: Texture;

    if (info) {
      const [west, south, east, north] = info.bounds;
      const [x, z] = nztmToWorld(index.manifest, west, north);
      landcoverBounds.value.set(x, z, east - west, north - south);
      landcover = new TextureLoader().load(`${TERRAIN_URL}/landcover.png`);
    } else {
      // Nothing anywhere: a single black texel.
      landcover = new DataTexture(new Uint8Array(4), 1, 1, RGBAFormat);
      landcover.needsUpdate = true;
    }

    landcover.colorSpace = NoColorSpace;
    landcover.flipY = false;
    landcover.minFilter = LinearMipmapLinearFilter;
    landcover.magFilter = LinearFilter;

    const detail = new DataTexture(
      new Uint8Array(DETAIL_SIZE * DETAIL_SIZE * 4).fill(128),
      DETAIL_SIZE,
      DETAIL_SIZE,
      RGBAFormat
    );

    // Its blotches again, on their own: read five times a pixel for tones
    // too broad to want the crowns' anisotropic filtering, which cost about
    // 0.3 ms a frame on an M1 across the seven reads.
    const tone = new DataTexture(
      new Uint8Array(DETAIL_SIZE * DETAIL_SIZE).fill(128),
      DETAIL_SIZE,
      DETAIL_SIZE,
      RedFormat
    );

    const sward = new DataTexture(
      new Uint8Array(GRASS_SIZE * GRASS_SIZE * 4).fill(128),
      GRASS_SIZE,
      GRASS_SIZE,
      RGBAFormat
    );

    for (const map of [detail, tone, sward]) {
      map.wrapS = map.wrapT = RepeatWrapping;
      map.minFilter = LinearMipmapLinearFilter;
      map.magFilter = LinearFilter;
      map.generateMipmaps = true;
      map.needsUpdate = true;
    }

    detail.anisotropy = 8;
    sward.anisotropy = 4;

    const airfield = city.airfield
      ? createAirfieldMaps(index.manifest)
      : undefined;

    const turf = createTurfMap();

    // ?off=yards leaves the city's ground one tone.
    const yards = switchedOff("yards")
      ? undefined
      : createYards(index.manifest);

    return {
      landcover,
      landcoverBounds,
      detail,
      tone,
      sward,
      airfield,
      turf,
      yards,
    };
  }, [index]);

  useEffect(() => {
    const worker = new Worker(new URL("./detailWorker.ts", import.meta.url));
    worker.onmessage = ({ data }) => {
      maps.detail.image.data = data.data;
      maps.detail.needsUpdate = true;
      maps.tone.image.data = data.tone;
      maps.tone.needsUpdate = true;
      maps.sward.image.data = data.sward;
      maps.sward.needsUpdate = true;
      worker.terminate();
    };

    worker.postMessage({ size: DETAIL_SIZE, grass: GRASS_SIZE });

    return () => {
      worker.terminate();
      maps.landcover.dispose();
      maps.detail.dispose();
      maps.tone.dispose();
      maps.sward.dispose();
      maps.turf.map.dispose();

      if (maps.airfield) disposeAirfieldMaps(maps.airfield);
    };
  }, [maps]);

  useEffect(() => {
    const { yards } = maps;

    if (!yards) return;
    let live = true;

    loadYards(yards, renderer, smallYards, () => live).catch((error) =>
      console.error("[terrain] Could not load the city's ground", error)
    );

    return () => {
      live = false;
      yards.map.value.dispose();
    };
  }, [maps, renderer, smallYards]);

  return maps;
}

/** Ground height (scaled, metres) at a world x/z, for CPU-side queries. */
export type HeightQuery = (x: number, z: number) => number | undefined;

export function Terrain({
  index,
  quality,
  onHeightQuery,
  onCache,
}: {
  index: TileIndex;
  quality: TerrainQuality;
  onHeightQuery?: (query: HeightQuery | null) => void;
  /** The tiles' heights, and the maps of what grows there, for others to
   * draw on the ground with. */
  onCache?: (cache: TileCache | null, maps: SurfaceMaps | null) => void;
}) {
  const camera = useThree((state) => state.camera);
  const schedule = scheduleFor(camera);
  const reads = admissionFor(camera);

  const renderer = useRenderer();
  const surface = useSurfaceMaps(index, quality.smallYards);

  const batches = useMemo(() => {
    const cache = new TileCache(index, quality.slots);

    const shadedWith = (
      airfield: boolean,
      coverUnderSea: boolean,
      lit: boolean,
      distant: boolean
    ) =>
      createMaterial(cache.texture, index, {
        smooth: true,
        gridSize: quality.gridSize,
        surface: {
          ...surface,
          airfield: airfield ? surface.airfield : undefined,
          // Its own maps take it to the 16 textures a shader can read.
          tone: airfield ? surface.detail : surface.tone,
          ground: cache.ground,
          roads: cache.roads,
        },
        coverUnderSea,
        lit,
        distant,
      });

    // The surface variants and reflection live and dispose together. Only
    // their instance data differs, so upload the immutable grid once.
    const grid = createPatchGeometry(quality.gridSize);

    // Fewer triangles for each patch, where a draw can pick its own.
    const meshes =
      PATCH_MESHES && quality.gridSize === SIDE && canMultiDraw(renderer)
        ? new PatchMeshes(
            cache,
            { apron: index.manifest.apron, ...index.manifest.encoding },
            grid.index.array
          )
        : null;

    const makeBatch = (
      airfield: boolean,
      cuts: boolean,
      lit = true,
      distant = false
    ) => {
      const shade = (underSea: boolean) => {
        const material = shadedWith(airfield, underSea, lit, distant);

        if (cuts && !switchedOff("tunnels"))
          material.maskNode = outsidePortals();

        return material;
      };

      const batch = createPatches(
        grid,
        quality.maxNodes,
        shade(switchedOff("coverskip")),
        undefined,
        meshes
      );

      batch.mesh.receiveShadow = true;

      // The cost table can switch all batches to shade the sea floor too.
      const skipping = batch.mesh.material;
      let everywhere: NodeMaterial | undefined;

      return {
        ...batch,
        coverUnderSea(on: boolean) {
          if (on) everywhere ??= shade(true);

          batch.mesh.material = on && everywhere ? everywhere : skipping;
        },
        dispose() {
          everywhere?.dispose();
          batch.dispose();
        },
      };
    };

    // Opaque ground after roads and houses, before the cutout tree cards.
    const main = makeBatch(false, false, switchedOff("darkground"));
    main.mesh.renderOrder = -0.5;
    const lit = makeBatch(false, false);
    lit.mesh.renderOrder = main.mesh.renderOrder;
    const distant = makeBatch(false, false, false, true);
    distant.mesh.renderOrder = main.mesh.renderOrder;
    const airport = makeBatch(true, false);
    airport.mesh.renderOrder = main.mesh.renderOrder;
    // A coarse patch can cover both the airport and a tunnel mouth.
    const airportPortals = makeBatch(true, true);
    const portals = makeBatch(false, true);

    const reflection = createPatches(
      REFLECTION.gridSize === quality.gridSize
        ? grid
        : createPatchGeometry(REFLECTION.gridSize),
      REFLECTION.maxNodes,
      createMaterial(cache.texture, index, {
        smooth: false,
        gridSize: REFLECTION.gridSize,
      }),
      index.manifest.encoding
    );

    reflection.mesh.layers.set(REFLECTION_LAYER);

    const caster = createPatches(
      createPatchGeometry(SHADOW_CASTER.gridSize),
      index.tilesAt(SHADOW_CASTER.level).length,
      createMaterial(cache.texture, index, {
        smooth: false,
        gridSize: SHADOW_CASTER.gridSize,
        sink: 0.3,
        shadowOnly: true,
      })
    );

    caster.mesh.layers.set(SHADOW_LAYER);
    caster.mesh.castShadow = true;

    return {
      cache,
      meshes,
      main,
      lit,
      distant,
      airport,
      portals,
      airportPortals,
      reflection,
      caster,
    };
  }, [index, quality, surface, renderer]);

  const {
    cache,
    meshes,
    main,
    lit,
    distant,
    airport,
    portals,
    airportPortals,
    reflection,
    caster,
  } = batches;

  const { grid, active } = localLightsFor(renderer);

  useEffect(
    () =>
      reads.memory?.watch(
        Layer.Terrain,
        (storage) => cache.measureStorage(storage),
        cache
      ),
    [reads, cache]
  );

  useEffect(() => {
    onHeightQuery?.((x, z) => {
      const height = cache.heightAt(x, z);

      return height === undefined
        ? undefined
        : Math.max(height, 0) * VERTICAL_SCALE;
    });

    return () => onHeightQuery?.(null);
  }, [cache, onHeightQuery]);

  useEffect(() => {
    onCache?.(cache, surface);

    return () => onCache?.(null, null);
  }, [cache, surface, onCache]);

  useEffect(
    () =>
      addLoadingSource(
        () => cache.loading,
        () => cache.queued
      ),
    [cache]
  );

  useEffect(
    () => () => {
      cache.dispose();
      main.dispose();
      lit.dispose();
      distant.dispose();
      airport.dispose();
      portals.dispose();
      airportPortals.dispose();
      reflection.dispose();
      caster.dispose();
    },
    [
      cache,
      main,
      lit,
      distant,
      airport,
      portals,
      airportPortals,
      reflection,
      caster,
    ]
  );

  // What the casters drew last: slot and uvScale per node.
  const casterSignature = useRef<number[]>([]);

  useEffect(() => {
    exposeForCost({
      terrain: {
        cache,
        meshes,
        coverUnderSea(on: boolean) {
          main.coverUnderSea(on);
          lit.coverUnderSea(on);
          distant.coverUnderSea(on);
          airport.coverUnderSea(on);
          portals.coverUnderSea(on);
          airportPortals.coverUnderSea(on);
        },
      },
    });
  }, [cache, meshes, main, lit, distant, airport, portals, airportPortals]);

  // Options for each selection.
  const mainOptions = useMemo(
    () => ({ ...quality, below: -seabedHidden() }),
    [quality]
  );

  const reflectionOptions = REFLECTION;

  // Each selection is kept while what it's chosen from is as it was, and
  // the cache has nothing coming that it'd ask for (?off=terrainkeep to
  // choose them all afresh each frame): the view by the camera exactly, the
  // mirror by where the camera is, the shadow's casters by the cache alone.
  const keeping = useMemo(() => !switchedOff("terrainkeep"), []);
  const view = useMemo(() => new ViewInputs(), []);

  const mirror = useMemo(() => ({ at: new Vector3(NaN), version: -1 }), []);

  const casterVersion = useRef(-1);

  useFrame((state) => {
    const { version } = cache;
    // As of the last cache.update(): every tile asked for is in or failed.
    const settled = keeping && cache.idle;

    const shining = marks.some((mark) => mark.value.y > 0)
      ? ALL
      : grid.count > 0 || active.value > 0
        ? NEAR
        : DARK;

    eye.setFromMatrixPosition(camera.matrixWorld);

    // Refine when a terrain sample spans about 1.5 device pixels.
    // Keep a minimum reach for ground-level road cuts and coastline masks.
    const lod = Math.min(
      quality.lodFactor,
      Math.max(1.75, focalPixels(state) / (1.5 * index.manifest.tileCells))
    );

    // Before the next begins: whether any was left whole for want of time.
    const refine = meshes?.waiting;
    meshes?.begin(devicePixelAngle.value, lod);

    if (view.same(camera, version, shining, lod) && settled) {
      main.keep(cache, refine);
      lit.keep(cache, refine);
      distant.keep(cache, refine);
      airport.keep(cache, refine);
      portals.keep(cache, refine);
      airportPortals.keep(cache, refine);
    } else {
      main.update((ground) => {
        mainOptions.lodFactor = lod;
        selectNodes(index, cache, camera, mainOptions, ground);
        airport.update((out) => {
          if (surface.airfield)
            splitAirfield(surface.airfield.bounds, camera, ground, out);
          airportPortals.update((cuts) => splitPortals(out, cuts));
        });
        portals.update((out) => splitPortals(ground, out));
        lit.update((out) => splitLit(shining, eye, ground, out));
        distant.update((out) => {
          const reach = Math.max(CLOSE_UP, bushFloorEnds());
          splitDistant(eye, SPLIT_DISTANT ? reach : Infinity, ground, out);
        });
      });
    }

    // It asks for nothing, so needn't wait on the cache.
    if (
      keeping &&
      mirror.version === version &&
      eye.distanceToSquared(mirror.at) < MIRROR_SLACK * MIRROR_SLACK
    ) {
      reflection.keep(cache);
    } else {
      reflection.update((out) =>
        selectNodes(index, cache, camera, reflectionOptions, out)
      );
      mirror.at.copy(eye);
      mirror.version = version;
    }

    if (settled && casterVersion.current === version) {
      caster.keep(cache);
      cache.update(reads);

      return;
    }

    casterVersion.current = version;
    // Selected so its tiles stay resident; the shadow map only re-renders
    // when what it would draw changes.
    caster.update((out) => {
      selectLevel(index, cache, SHADOW_CASTER.level, out);
      const last = casterSignature.current;

      const same =
        last.length === out.length * 2 &&
        out.every(
          (n, i) => last[i * 2] === n.slot && last[i * 2 + 1] === n.uvScale
        );

      if (!same) {
        casterSignature.current = out.flatMap((n) => [n.slot, n.uvScale]);
        schedule.invalidate("far");
      }
    });
    cache.update(reads);
  }, VISIBILITY_PRIORITY);

  return (
    <>
      <primitive object={main.mesh} name="terrain" />
      <primitive object={lit.mesh} />
      <primitive object={distant.mesh} name="distant terrain" />
      <primitive object={airport.mesh} />
      <primitive object={portals.mesh} />
      <primitive object={airportPortals.mesh} />
      <primitive object={reflection.mesh} />
      <primitive object={caster.mesh} />
    </>
  );
}
