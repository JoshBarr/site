import {
  DoubleSide,
  MeshStandardNodeMaterial,
  SRGBColorSpace,
  TextureLoader,
} from "three/webgpu";
import {
  attribute,
  cameraPosition,
  float,
  luminance,
  max,
  modelWorldMatrix,
  normalGeometry,
  positionGeometry,
  texture,
  transformNormalToView,
  vec3,
  vec4,
} from "three/tsl";
import { obstructionLights, pixelAngle, rotateY } from "../landmarks/common";
import type { Detail } from "./types";

/** Members are drawn at least this many pixels thick. */
const MIN_PIXELS = 1;

/**
 * Steelwork: members fattened to stay at least MIN_PIXELS thick far off,
 * as craneGeometry's `spread` and `thickness` attributes allow.
 */
function steel(colour: string) {
  const material = new MeshStandardNodeMaterial({
    color: colour,
    roughness: 0.6,
    metalness: 0,
  });

  const spread = attribute("spread", "vec3");
  const thickness = attribute("thickness", "float");
  const world = modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz;
  const pixel = cameraPosition.distance(world).mul(pixelAngle);
  const widen = max(float(1), pixel.mul(MIN_PIXELS).div(thickness));
  material.positionNode = positionGeometry.add(spread.mul(widen.sub(1)));
  // The shadow pass sees the crane from the sun: true size.
  material.castShadowPositionNode = positionGeometry;

  return material;
}

/** The equipment's material: each part's colour as its grey, like the scene. */
function createEquipmentMaterial() {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.75,
    metalness: 0,
    // Sail, hull and gallery rail are single sheets, seen from both sides.
    side: DoubleSide,
  });

  material.colorNode = vec3(luminance(attribute<"vec3">("tint", "vec3")));

  return material;
}

export function finishFor(finish: Detail["finish"], root: string) {
  switch (finish.type) {
    case "steel":
      return steel(finish.colour);
    case "tint":
      return createEquipmentMaterial();
    case "paint": {
      const material = new MeshStandardNodeMaterial({
        vertexColors: true,
        roughness: finish.roughness,
      });

      if (finish.doubleSided) material.side = DoubleSide;

      return material;
    }

    case "boxes": {
      const material = new MeshStandardNodeMaterial({ roughness: 0.86 });
      material.emissiveNode = attribute<"float">("lamp", "float").mul(
        obstructionLights
      );

      return material;
    }

    case "cargo": {
      const p = attribute("place", "vec4");
      const b = attribute("box", "vec4");
      const material = new MeshStandardNodeMaterial({ roughness: 0.7 });
      material.positionNode = rotateY(
        positionGeometry.mul(vec3(b.x, b.y, b.w)),
        p.w
      ).add(p.xyz);
      material.normalNode = transformNormalToView(rotateY(normalGeometry, p.w));
      material.colorNode = vec3(b.z);

      return material;
    }

    case "paving": {
      const map = new TextureLoader().load(root + "/" + finish.map);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 4;

      const material = new MeshStandardNodeMaterial({
        map,
        alphaTest: 0.45,
        roughness: 0.94,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      });

      material.addEventListener("dispose", () => map.dispose());

      return material;
    }

    case "decal": {
      const map = new TextureLoader().load(root + "/" + finish.map);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;

      const material = new MeshStandardNodeMaterial({
        roughness: 0.9,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      });

      const paint = texture(map);
      material.colorNode = vec3(luminance(paint.rgb));
      material.opacityNode = paint.a;
      material.alphaTest = 0.5;

      material.addEventListener("dispose", () => map.dispose());

      return material;
    }
  }
}
