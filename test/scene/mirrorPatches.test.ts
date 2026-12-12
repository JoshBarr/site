import { PerspectiveCamera, WebGPUCoordinateSystem } from "three/webgpu";
import { expect, it } from "vitest";
import {
  type DrawNode,
  mirrorPatches,
} from "../../src/components/scene/terrain/quadtree";

const encoding = { offset: 1000, scale: 32 };

function patch(originX: number, originZ: number): DrawNode {
  return {
    originX,
    originZ,
    size: 100,
    level: 6,
    slot: 0,
    u0: 0,
    v0: 0,
    uvScale: 0.25,
  };
}

it("filters the same resident patches again when the mirror turns or widens", () => {
  const camera = new PerspectiveCamera(90, 1, 1, 5000);
  camera.coordinateSystem = WebGPUCoordinateSystem;
  camera.position.y = -50;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const ahead = patch(-50, -1000);
  const edge = patch(990, -1000);
  const beside = patch(1100, -1000);
  const behind = patch(-50, 900);
  const nodes = [behind, edge, beside, ahead];
  const drawn: DrawNode[] = [];

  mirrorPatches(camera, nodes, encoding, drawn);
  expect(drawn).toEqual([edge, ahead]);

  camera.projectionMatrix.elements[0] /= 1.3;
  mirrorPatches(camera, nodes, encoding, drawn);
  expect(drawn).toEqual([edge, beside, ahead]);

  camera.rotation.y = Math.PI;
  camera.updateMatrixWorld();
  mirrorPatches(camera, nodes, encoding, drawn);
  expect(drawn).toEqual([behind]);
  expect(nodes).toEqual([behind, edge, beside, ahead]);
});
