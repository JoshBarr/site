import {
  BufferAttribute,
  DoubleSide,
  type BufferGeometry,
  type Node,
  type Texture,
  type TypedArray,
  DataTexture,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
} from "three/webgpu";
import {
  attribute,
  cameraPosition,
  clamp,
  dot,
  float,
  length,
  modelPosition,
  normalize,
  texture,
  vec3,
} from "three/tsl";
import { sunDirection } from "../environment";
import { corners, indices, QUAD } from "../trees/cards";
import {
  type AtlasLayout,
  DEPTH_SHRINK,
  depthFrame,
  depthReach,
  frameBaker,
  FRAMES,
} from "../trees/impostor";
import { treeViewer } from "../trees/material";
import { octCard } from "../trees/octMaterial";
import type { Species } from "./planting";
import { bend } from "./wind";

// The tree baker expects a model one unit high. Bake the same triangles
// as the close mesh, including the portion buried below ground.
export const PLANT_FRAME_SIZE = 32;
export const plantBytes = (frame: number) => (frame * FRAMES) ** 2 * 4;
export const PLANT_BYTES = plantBytes(PLANT_FRAME_SIZE);

/** A strip of depths, under a compressed sheet's views. It has the sheet's
 * width, which is room for DEPTH_SHRINK plants. */
export const depthBytes = (frame: number) => plantBytes(frame) / DEPTH_SHRINK;

/** Mip levels: the last has four texels a view. */
export const plantLevels = (frame: number) => Math.log2(frame) - 1;

/** A plant's views, as baked or already a texture. */
export type PlantViews =
  | Uint8Array
  /** One plant of a compressed sheet, a row each over their depths. Whoever
   * loaded it lets go of it. */
  | { map: Texture; row: number; rows: number };

/** The atlas stores only the upward hemisphere. A two-sided blade needs
 * the same normal on both faces, including where its tip folds over. */
export function faceUp(normals: TypedArray) {
  for (let i = 0; i < normals.length; i += 3) {
    if (normals[i + 1] < 0) {
      normals[i] *= -1;
      normals[i + 1] *= -1;
      normals[i + 2] *= -1;
    }
  }
}

/** `depths` is a sheet's strip of them, for the plant's own to be drawn in at
 * its `row`'s place. */
export function bakePlant(
  geometry: BufferGeometry,
  species: Species,
  frame = PLANT_FRAME_SIZE,
  depths?: { strip: Uint8Array; row: number }
) {
  const { height, root, radius } = species;
  const layout = plantLayout(species, frame, 1, !!depths);
  const data = new Uint8Array(plantBytes(frame));
  const at = new Float32Array(geometry.attributes.position.array);
  const facing = new Float32Array(geometry.attributes.normal.array);
  faceUp(facing);

  for (let i = 0; i < at.length; i += 3) {
    at[i] /= height;
    at[i + 1] = (at[i + 1] + root) / height;
    at[i + 2] /= height;
  }

  const size = frame / DEPTH_SHRINK;
  const reach = depthReach(radius / height);

  const bake = frameBaker(
    data,
    layout,
    depths &&
      ((depth, side, i, j) => {
        const left = (depths.row * FRAMES + i) * size;

        for (const [n, near] of depthFrame(depth, side, size).entries()) {
          const x = left + (n % size);
          const y = j * size + Math.floor(n / size);
          const at = (y * frame * FRAMES + x) * 4;
          depths.strip.fill((near / reach + 1) * 127.5 + 0.5, at, at + 3);
          depths.strip[at + 3] = 255;
        }
      })
  );

  bake(
    {
      at,
      facing,
      paint: new Float32Array(geometry.attributes.color.array),
      skin: new Float32Array(geometry.attributes.skin?.array ?? []),
      index: Uint32Array.from({ length: at.length / 3 }, (_, i) => i),
      solid: 0,
    },
    radius / height,
    0
  );

  return data;
}

function plantLayout(
  species: Species,
  frame: number,
  rows = 1,
  depths = false
): AtlasLayout {
  return {
    frameSize: frame,
    columns: 1,
    rows,
    levels: plantLevels(frame),
    albedoScale: species.lightest ?? 1,
    cut: species.cut,
    depths,
  };
}

/** Where clumps begin to spread, m, and how much wider they get. */
const SPREAD_FROM = 260;
const SPREAD_MOST = 1.4;

function plantTexture(baked: Uint8Array, frame: number) {
  const width = frame * FRAMES;
  const map = new DataTexture(baked, width, width);
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;

  return map;
}

const relief = !new URLSearchParams(
  typeof location === "undefined" ? "" : location.search
).has("norelief");

export function cardMaterial(
  species: Species,
  views: PlantViews,
  previewEye?: Node<"vec3">,
  frame = PLANT_FRAME_SIZE
) {
  const { height, root, radius } = species;
  const baked = views instanceof Uint8Array;

  const { map, row, rows } = baked
    ? { map: plantTexture(views, frame), row: 0, rows: 1 }
    : views;

  const site = attribute("site", "vec4");
  const shape = attribute("shape", "vec4");
  const centre = site.xyz.add(vec3(0, shape.x.mul(height * 0.5 - root), 0));
  // The scene only translates beds. The browser also normalizes the model
  // to unit height, so it supplies the camera vector in plant-local metres.
  const eye = (previewEye ?? cameraPosition.sub(modelPosition)).sub(centre);

  // A shear is affine: take it off the eye and the sun, and put it back on
  // the card and its shadow, and the picture is exactly the leaning plant's.
  const lean = species.leans ? attribute("lean", "vec2") : null;
  const rise = (v: Node<"vec3">) => vec3(0, dot(v.xz, lean!), 0);
  const upright = (v: Node<"vec3">) => (lean ? v.sub(rise(v)) : v);
  const leaning = (v: Node<"vec3">) => (lean ? v.add(rise(v)) : v);

  // Clumps thin out with distance. Those left spread to cover for the rest,
  // and their shadows with them: cameraPosition is the sun's in that pass.
  const away = (previewEye ?? treeViewer.sub(modelPosition)).sub(centre);

  const girth = lean
    ? clamp(length(away).div(SPREAD_FROM), 1, SPREAD_MOST)
    : float(1);

  const { material, offset, flatOffset, shadowOffset, shadowPixel } = octCard({
    atlas: texture(map),
    original: attribute("corner", "vec2"),
    layout: plantLayout(species, frame, rows, !baked),
    layer: float(row),
    eye: upright(eye),
    sun: upright(sunDirection),
    distance: length(eye),
    c: shape.y,
    s: shape.z,
    across: site.w.mul(height).mul(girth),
    tall: shape.x.mul(height),
    girth: float(radius / height),
    grey: shape.w.mul(species.cardTone),
    // A clump has no lone blades to lose, and soft edges cost it a fifth more.
    partialCoverage: species.thinBlades && !lean,
    lean,
  });

  // Keep ?norelief for comparisons with the old flat card, pulled a
  // fixed distance towards the camera to clear the ground.
  const flat = lean && !relief;
  const surface = flat ? flatOffset : offset;
  const above = surface.y.div(shape.x).add(height * 0.5 - root);
  const place = leaning(surface);
  const position = centre.add(place);

  material.positionNode = bend(
    flat
      ? position.add(normalize(eye.sub(place)).mul(site.w.mul(radius * 0.7)))
      : position,
    above,
    species
  );

  material.castShadowPositionNode = modelPosition
    .add(centre)
    .add(leaning(shadowOffset));
  material.maskShadowNode = shadowPixel;
  material.shadowSide = DoubleSide;

  return {
    material,
    dispose() {
      if (baked) map.dispose();
      material.dispose();
    },
  };
}

// A clump's centre can come forward independently of its four corners.
// The sun still casts a single flat quad, as do ordinary plants.
const quad = corners.subarray(0, 8);
const fan = new Float32Array([...quad, 0, 0]);
const triangles = new Uint16Array([4, 0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0]);

export const cardTriangles = (leaning = false) =>
  (leaning ? triangles.length : QUAD.count) / 3;

export function plantCards(
  material: ReturnType<typeof cardMaterial>["material"],
  capacity: number,
  leaning = false
) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("corner", new BufferAttribute(leaning ? fan : quad, 2));
  geometry.setIndex(
    new BufferAttribute(
      leaning ? triangles : indices.subarray(0, QUAD.count),
      1
    )
  );

  const sites = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);

  const shapes = new InstancedBufferAttribute(
    new Float32Array(capacity * 4),
    4
  );

  geometry.setAttribute("site", sites);
  geometry.setAttribute("shape", shapes);

  const leans = leaning
    ? new InstancedBufferAttribute(new Float32Array(capacity * 2), 2)
    : undefined;

  if (leans) geometry.setAttribute("lean", leans);

  return { mesh: new Mesh(geometry, material), sites, shapes, leans };
}
