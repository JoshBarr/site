import {
  BufferAttribute,
  DoubleSide,
  type BufferGeometry,
  type Node,
  type Texture,
  type TypedArray,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
} from "three/webgpu";
import {
  attribute,
  cameraPosition,
  clamp,
  float,
  length,
  modelPosition,
  normalize,
  texture,
  vec3,
} from "three/tsl";
import { sunDirection } from "../environment";
import { corners, indices, QUAD } from "../trees/cards";
import { type AtlasLayout, frameBaker, FRAMES } from "../trees/impostor";
import { treeViewer } from "../trees/material";
import { octCard } from "../trees/octMaterial";
import type { Species } from "./planting";
import { bend } from "./wind";

// The tree baker expects a model one unit high. Bake the same triangles
// as the close mesh, including the portion buried below ground.
export const PLANT_FRAME_SIZE = 128;
export const plantBytes = (frame: number) => (frame * FRAMES) ** 2 * 4;

/** Mip levels: the last has four texels a view. */
export const plantLevels = (frame: number) => Math.log2(frame) - 1;

/** One plant's views in a sheet, which has a row for each. The materials that
 * read a sheet don't let go of it. */
export interface PlantViews {
  map: Texture;
  row: number;
  rows: number;
}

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

export function bakePlant(
  geometry: BufferGeometry,
  species: Species,
  frame = PLANT_FRAME_SIZE
) {
  const { height, root, radius } = species;
  const layout = plantLayout(species, frame);
  const data = new Uint8Array(plantBytes(frame));
  const at = new Float32Array(geometry.attributes.position.array);
  const facing = new Float32Array(geometry.attributes.normal.array);

  if (species.thinBlades) faceUp(facing);

  for (let i = 0; i < at.length; i += 3) {
    at[i] /= height;
    at[i + 1] = (at[i + 1] + root) / height;
    at[i + 2] /= height;
  }

  const bake = frameBaker(data, layout);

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

function plantLayout(species: Species, frame: number, rows = 1): AtlasLayout {
  return {
    frameSize: frame,
    columns: 1,
    rows,
    levels: plantLevels(frame),
    albedoScale: species.lightest ?? 1,
    cut: species.cut,
    crisp: species.crisp,
    // As createPlantMesh lights them.
    bothSides: !species.thinBlades,
  };
}

export function cardMaterial(
  species: Species,
  { map, row, rows }: PlantViews,
  previewEye?: Node<"vec3">,
  frame = PLANT_FRAME_SIZE
) {
  const { height, root, radius } = species;
  const site = attribute("site", "vec4");
  const shape = attribute("shape", "vec4");

  // A clump's shadow spreads with it: cameraPosition is the sun's in that pass.
  const away = previewEye ?? treeViewer.sub(modelPosition);

  const { spread } = species;

  const girth = spread
    ? clamp(length(away.sub(site.xyz)).div(spread.from), 1, spread.most).toVar()
    : float(1);

  const stretch = shape.x.mul(girth);
  const centre = site.xyz.add(vec3(0, stretch.mul(height * 0.5 - root), 0));
  // The scene only translates beds. The browser also normalizes the model
  // to unit height, so it supplies the camera vector in plant-local metres.
  const eye = (previewEye ?? cameraPosition.sub(modelPosition)).sub(centre);

  const { material, offset, shadowOffset, shadowPixel } = octCard({
    atlas: texture(map),
    original: attribute("corner", "vec2"),
    layout: plantLayout(species, frame, rows),
    layer: float(row),
    eye,
    sun: sunDirection,
    distance: length(eye),
    c: shape.y,
    s: shape.z,
    across: site.w.mul(height).mul(girth),
    tall: stretch.mul(height),
    girth: float(radius / height),
    grey: shape.w.mul(species.cardTone),
    // A clump has no lone blades to lose, and soft edges cost it a fifth more.
    partialCoverage: species.thinBlades && !species.clump,
  });

  const above = offset.y.div(stretch).add(height * 0.5 - root);
  const position = centre.add(offset);

  // A clump's wide enough for the hill behind it to cut across its card. Draw
  // it nearer the eye along the eye's own rays, as the trees are: the picture
  // on the screen is the same.
  material.positionNode = bend(
    species.clump
      ? position.add(
          normalize(eye.sub(offset)).mul(site.w.mul(girth).mul(radius))
        )
      : position,
    above,
    species
  );

  material.castShadowPositionNode = modelPosition.add(centre).add(shadowOffset);
  material.maskShadowNode = shadowPixel;
  material.shadowSide = DoubleSide;

  return { material, dispose: () => material.dispose() };
}

export const CARD_TRIANGLES = QUAD.count / 3;

export function plantCards(
  material: ReturnType<typeof cardMaterial>["material"],
  capacity: number
) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("corner", new BufferAttribute(corners, 2));
  geometry.setIndex(new BufferAttribute(indices, 1));

  const sites = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);

  const shapes = new InstancedBufferAttribute(
    new Float32Array(capacity * 4),
    4
  );

  geometry.setAttribute("site", sites);
  geometry.setAttribute("shape", shapes);

  return { mesh: new Mesh(geometry, material), sites, shapes };
}
