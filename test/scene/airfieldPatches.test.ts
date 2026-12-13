import { PerspectiveCamera, WebGPUCoordinateSystem } from "three/webgpu";
import { expect, it } from "vitest";
import { splitAirfield } from "../../src/components/scene/airport/surface";
import type { DrawNode } from "../../src/components/scene/terrain/quadtree";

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

it("draws each patch once and clears the runway batch when the camera turns", () => {
  const camera = new PerspectiveCamera(90, 1, 1, 5000);
  camera.coordinateSystem = WebGPUCoordinateSystem;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const bounds: [number, number, number, number] = [0, -2000, 100, 1000];
  const inside = patch(0, -1500);
  const west = patch(-401, -1500);
  const south = patch(0, -699);
  // Touch the 300 m margin at a corner and along an edge.
  const corner = patch(-400, -2400);
  const edge = patch(400, -1500);
  const selected = [inside, west, corner, edge, south];
  const ground = [...selected];
  const airport: DrawNode[] = [];

  splitAirfield(bounds, camera, ground, airport);
  expect(ground).toEqual([west, south]);
  expect(airport).toEqual([inside, corner, edge]);

  camera.rotation.y = Math.PI;
  camera.updateMatrixWorld();
  ground.splice(0, ground.length, ...selected);

  splitAirfield(bounds, camera, ground, airport);
  expect(ground).toEqual(selected);
  expect(airport).toEqual([]);
});
