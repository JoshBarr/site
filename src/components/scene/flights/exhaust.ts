import {
  Frustum,
  Matrix4,
  MeshBasicNodeMaterial,
  Scene,
  Sphere,
  SphereGeometry,
  type Camera,
} from "three/webgpu";
import {
  cameraNear,
  cameraFar,
  normalView,
  positionGeometry,
  positionView,
  positionViewDirection,
  screenUV,
  perspectiveDepthToViewZ,
  time,
  sin,
  vec2,
  vec3,
  smoothstep,
} from "three/tsl";
import { NearModels } from "../models/lod";
import { sceneDepthNode } from "../overClouds";
import { visitors, type VisitorId } from "./visitors";
import { isVisitor, isTrainer, type TrainerId, type DesignId } from "./fleet";
import type { Shape } from "./airframes";

// A signed displacement field, sampled alongside quakeWarp in the existing
// composite. No framebuffer copy or interruption of the multisampled scene.
export const exhaustScene = new Scene();

// Half separation, height, aft station, radius and wake length, in body lengths.
const outlets: Record<
  Exclude<DesignId, VisitorId | TrainerId> | Shape,
  [number, number, number, number, number]
> = {
  a320: [0.153, -0.052, -0.081, 0.037, 0.42],
  j320: [0.153, -0.052, -0.081, 0.037, 0.42],
  a321: [0.129, -0.044, -0.05, 0.031, 0.36],
  j321: [0.129, -0.044, -0.05, 0.031, 0.36],
  b738: [0.122, -0.042, -0.071, 0.029, 0.4],
  atr: [0.165, 0.04, -0.073, 0.016, 0.21],
  dash: [0.169, 0.04, -0.073, 0.016, 0.21],
  kingAir: [0.196, -0.015, -0.276, 0.017, 0.21],
  C208: [0.05, -0.046, -0.367, 0.026, 0.27],
  caravan: [0.045, -0.042, -0.38, 0.024, 0.25],
  iwn: [0, 0.077, 0.031, 0.027, 0.28],
  rescue: [0.046, 0.093, 0.005, 0.025, 0.28],
  jet: [0.17, -0.07, 0.02, 0.035, 0.38],
  prop: [0.17, 0.04, -0.08, 0.016, 0.2],
  twin: [0.2, -0.012, -0.2, 0.018, 0.21],
  skyhawk: [0.044, -0.062, -0.373, 0.009, 0.1],
  tomahawk: [0.044, -0.062, -0.373, 0.009, 0.1],
  light: [0.04, -0.04, -0.36, 0.019, 0.2],
  helicopter: [0, 0.09, 0.01, 0.034, 0.26],
};

const visitorOutlets: Record<string, typeof outlets.light> = {};

for (const [id, d] of Object.entries(visitors)) {
  if (d.family === "glider") visitorOutlets[id] = [0, 0, 0, 0, 0];
  else if (d.family === "business")
    visitorOutlets[id] = [(d.width + 38) / 1000, 0.041, 0.255, 0.016, 0.26];
  else if (d.family === "airliner")
    visitorOutlets[id] = [
      (d.span * 0.155) / d.length,
      -0.046,
      id === "B789" ? -0.031 : -0.065,
      0.023,
      0.38,
    ];
  else if (d.family === "boat")
    visitorOutlets[id] = [0, 0.166, 0.015, 0.009, 0.1];
  else if (id === "BK17")
    visitorOutlets[id] = [0.041, 0.087, 0.053, 0.014, 0.18];
  else if (d.family === "trainerJet")
    visitorOutlets[id] = [0, 0.022, 0.5, 0.025, 0.28];
  else if (d.engines > 1)
    visitorOutlets[id] = [
      Math.abs(d.rotors[0].hubs[0][0]),
      d.rotors[0].hubs[0][1],
      -0.15,
      0.014,
      0.18,
    ];
  else visitorOutlets[id] = outlets[d.shape];
}

const singleStack = [0];
const twinStacks = [-0.037, 0.037];

export function createExhaust() {
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false,
  });

  const p = positionGeometry;
  const along = p.z.add(1).mul(0.5);
  const t = time.mul(5);

  const phase = along
    .mul(29)
    .sub(t.mul(2))
    .add(sin(p.y.mul(6).add(t)))
    .add(p.x.mul(5));

  const ripple = vec2(sin(phase), sin(phase.mul(1.7).add(p.y.mul(9)).sub(t)));
  const edge = normalView.dot(positionViewDirection).saturate();

  const surface = perspectiveDepthToViewZ(
    sceneDepthNode.sample(screenUV).r,
    cameraNear,
    cameraFar
  );

  const visible = smoothstep(0, 0.35, positionView.z.sub(surface));
  // Basic materials clamp negative colour. Store a bias in blue so
  // alpha blending and bilinear filtering preserve both directions.
  material.colorNode = vec3(ripple.add(1), 1);
  material.opacityNode = edge
    .mul(visible)
    .mul(along.oneMinus())
    .mul(smoothstep(0, 0.09, along));
  const models = new NearModels(new SphereGeometry(1, 12, 8), material, 64);
  models.mesh.castShadow = false;
  models.mesh.name = "Exhaust shimmer";

  const part = new Matrix4(),
    frustum = new Frustum(),
    bounds = new Sphere();

  return {
    mount() {
      exhaustScene.add(models.mesh);

      return () => {
        exhaustScene.remove(models.mesh);
        models.dispose();
        material.dispose();
      };
    },
    begin(camera: Camera) {
      models.begin();
      frustum.setFromProjectionMatrix(
        part.multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse
        ),
        camera.coordinateSystem
      );
    },
    add(id: Shape | DesignId, matrix: Matrix4, pixels: number) {
      if (pixels <= 80) return;

      const [x, y, z, r, length] = isVisitor(id)
        ? visitorOutlets[id]
        : isTrainer(id)
          ? outlets.skyhawk
          : outlets[id];

      if (!length) return;
      const fade = Math.min(1, (pixels - 80) / 120);
      const half = length * 0.5 * fade;

      // The King Air has a pair of short side stacks per nacelle.
      const stacks = id === "kingAir" ? twinStacks : singleStack;

      for (let side = x ? -1 : 1; side <= 1; side += 2) {
        for (const offset of stacks) {
          part
            .makeScale(r * fade, r * fade, half)
            .setPosition(side * x + offset, y, z + half)
            .premultiply(matrix);
          bounds.center.setFromMatrixPosition(part);
          bounds.radius = part.getMaxScaleOnAxis();

          if (frustum.intersectsSphere(bounds)) models.add(part);
        }
      }
    },
    end() {
      models.end();
    },
  };
}
