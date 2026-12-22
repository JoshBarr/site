import {
  Node,
  type NodeBuilder,
  type NodeMaterial,
  type WebGPURenderer,
} from "three/webgpu";
import {
  cameraProjectionMatrix,
  cameraWorldMatrix,
  overrideNodes,
  positionView,
  positionViewDirection,
  positionWorld,
  screenUV,
  vec3,
  vec4,
} from "three/tsl";

// Where a pixel is, from where it is on screen and how deep, rather than
// handed down from the vertices. Three passes a surface's position three
// times over: in the world, in the view, and the way back to the eye, nine
// numbers a vertex. A tiled GPU writes every one out for every triangle and
// reads them back tile by tile, and the city's a million triangles: at Te
// Aro the numbers handed down cost as much as half of its shading.

/** What three's builders have that their types leave out. */
type Building = NodeBuilder & {
  shaderStage: string;
  getFragCoord(): string;
  camera: { isPerspectiveCamera?: boolean };
  material: NodeMaterial & {
    isMeshStandardNodeMaterial?: boolean;
    isMeshLambertNodeMaterial?: boolean;
    isMeshBasicNodeMaterial?: boolean;
  };
};

/** The pixel's own 1/w: one over its distance in front of the camera. */
class PixelW extends Node<"float"> {
  static get type() {
    return "PixelW";
  }

  constructor() {
    super("float");
  }

  generate(builder: Building) {
    // "fragCoord.xy" in WGSL, "gl_FragCoord.xy" in GLSL. Both have the rest.
    return builder.getFragCoord().replace(/\.xy$/, ".w");
  }
}

const pixelW: any = new PixelW();

function viewPosition() {
  const projection: any = cameraProjectionMatrix;
  const [across, up, skew] = [0, 1, 2].map((i) => projection.element(i));
  const away = pixelW.reciprocal();
  const x: any = screenUV.x.mul(2).sub(1);
  const y: any = screenUV.y.mul(-2).add(1);

  // The third column is a view offset's shift: an earthquake's shake.
  return vec3(
    x.add(skew.x).mul(away).div(across.x),
    y.add(skew.y).mul(away).div(up.y),
    away.negate()
  );
}

// A mesh drawn where its positions say. A material with its own vertexNode
// isn't, nor are sprites and lines, which turn to face the camera.
function onItsSurface(builder: Building) {
  const { shaderStage, camera, material } = builder;

  return (
    shaderStage === "fragment" &&
    camera?.isPerspectiveCamera === true &&
    !material.vertexNode &&
    (material.isMeshStandardNodeMaterial ||
      material.isMeshLambertNodeMaterial ||
      material.isMeshBasicNodeMaterial)
  );
}

const instead = (node: any, pixel: () => any) =>
  [
    node,
    (builder: Building) => (onItsSurface(builder) ? pixel() : node),
  ] as const;

/** Has every mesh `renderer` draws work out its pixels' positions. */
export function positionByPixel(renderer: WebGPURenderer) {
  // SAFETY: overrideNodes takes pairs of a node and a callback, which its
  // types don't have, and makes a context, which the renderer's node is.
  renderer.contextNode = overrideNodes([
    instead(positionView, () => viewPosition().toVar("pixelView")),
    instead(positionWorld, () =>
      cameraWorldMatrix.mul(vec4(positionView, 1)).xyz.toVar("pixelWorld")
    ),
    instead(positionViewDirection, () =>
      positionView.negate().normalize().toVar("pixelToEye")
    ),
  ] as any) as any;
}
