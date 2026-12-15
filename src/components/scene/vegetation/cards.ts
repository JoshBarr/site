import {
  BufferAttribute,
  type BufferGeometry,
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
function plantAtlas(
  geometry: BufferGeometry,
  species: Species,
  layout: AtlasLayout
) {
  const { height, root, radius } = species;
  const width = layout.frameSize * FRAMES;
  const data = new Uint8Array(width * width * 4);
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
      skin: new Float32Array(),
      index: Uint32Array.from({ length: at.length / 3 }, (_, i) => i),
      solid: 0,
    },
    radius / height,
    0
  );
  const map = new DataTexture(data, width, width);
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;

  return map;
}

export function cardMaterial(model: BufferGeometry, species: Species) {
  const { height, root, radius, cut } = species;

  const layout: AtlasLayout = {
    frameSize: 32,
    columns: 1,
    rows: 1,
    levels: 4,
    albedoScale: 1,
    cut,
  };

  const map = plantAtlas(model, species, layout);
  const site = attribute("site", "vec4");
  const shape = attribute("shape", "vec4");
  const centre = site.xyz.add(vec3(0, shape.x.mul(height * 0.5 - root), 0));
  const eye = cameraPosition.sub(modelPosition).sub(centre);

  const { material, offset } = octCard({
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
  });

  const above = offset.y.div(shape.x).add(height * 0.5 - root);
  material.positionNode = bend(centre.add(offset), above, species);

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
