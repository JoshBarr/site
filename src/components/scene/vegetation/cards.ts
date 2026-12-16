import {
  BufferAttribute,
  DoubleSide,
  type BufferGeometry,
  type Node,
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
  float,
  length,
  modelPosition,
  texture,
  vec3,
} from "three/tsl";
import { corners, indices, QUAD } from "../trees/cards";
import { type AtlasLayout, frameBaker, FRAMES } from "../trees/impostor";
import { octCard } from "../trees/octMaterial";
import type { Species } from "./planting";
import { bend } from "./wind";

// The tree baker expects a model one unit high. Bake the same triangles
// as the close mesh, including the portion buried below ground.
export const PLANT_FRAME_SIZE = 32;
export const PLANT_BYTES = (PLANT_FRAME_SIZE * FRAMES) ** 2 * 4;

export function bakePlant(geometry: BufferGeometry, species: Species) {
  const { height, root, radius } = species;
  const layout = plantLayout(species);
  const data = new Uint8Array(PLANT_BYTES);
  const at = new Float32Array(geometry.attributes.position.array);
  const facing = new Float32Array(geometry.attributes.normal.array);

  for (let i = 0; i < at.length; i += 3) {
    at[i] /= height;
    at[i + 1] = (at[i + 1] + root) / height;
    at[i + 2] /= height;

    // The atlas stores the upward-facing side of a two-sided leaf.
    if (facing[i + 1] < 0) {
      facing[i] *= -1;
      facing[i + 1] *= -1;
      facing[i + 2] *= -1;
    }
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

function plantLayout(species: Species): AtlasLayout {
  return {
    frameSize: PLANT_FRAME_SIZE,
    columns: 1,
    rows: 1,
    levels: 4,
    albedoScale: 1,
    cut: species.cut,
  };
}

export function cardMaterial(
  species: Species,
  baked: Uint8Array,
  previewEye?: Node<"vec3">
) {
  const { height, root, radius } = species;
  const layout = plantLayout(species);
  const width = PLANT_FRAME_SIZE * FRAMES;
  const map = new DataTexture(baked, width, width);
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;

  const site = attribute("site", "vec4");
  const shape = attribute("shape", "vec4");
  const centre = site.xyz.add(vec3(0, shape.x.mul(height * 0.5 - root), 0));
  // The scene only translates beds. The browser also normalizes the model
  // to unit height, so it supplies the camera vector in plant-local metres.
  const eye = previewEye ?? cameraPosition.sub(modelPosition).sub(centre);

  const { material, offset, shadowOffset, shadowPixel } = octCard({
    atlas: texture(map),
    original: attribute("corner", "vec2"),
    layout,
    eye,
    distance: length(eye),
    c: shape.y,
    s: shape.z,
    across: site.w.mul(height),
    tall: shape.x.mul(height),
    girth: float(radius / height),
    grey: shape.w.mul(species.cardTone),
    partialCoverage: species.thinBlades,
  });

  const above = offset.y.div(shape.x).add(height * 0.5 - root);
  material.positionNode = bend(centre.add(offset), above, species);

  material.castShadowPositionNode = modelPosition.add(centre).add(shadowOffset);
  material.maskShadowNode = shadowPixel;
  material.shadowSide = DoubleSide;

  return {
    material,
    dispose() {
      map.dispose();
      material.dispose();
    },
  };
}

export function plantCards(
  material: ReturnType<typeof cardMaterial>["material"],
  capacity: number
) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute(
    "corner",
    new BufferAttribute(corners.subarray(0, 8), 2)
  );
  geometry.setIndex(new BufferAttribute(indices.subarray(0, QUAD.count), 1));
  const sites = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);

  const shapes = new InstancedBufferAttribute(
    new Float32Array(capacity * 4),
    4
  );

  geometry.setAttribute("site", sites);
  geometry.setAttribute("shape", shapes);

  return { mesh: new Mesh(geometry, material), sites, shapes };
}
