import { PerspectiveCamera, WebGPUCoordinateSystem } from "three/webgpu";
import { expect, it } from "vitest";
import {
  AIRFIELD_TEXTURES,
  RUNWAY,
} from "../../src/components/scene/airport/airfield";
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
  const west = patch(-133, -1500);
  const south = patch(0, -967);
  // Touch the 32 m margin at a corner and along an edge.
  const corner = patch(-132, -2132);
  const edge = patch(132, -1500);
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

it("contains both stopways and the full runway width inside the baked bounds", () => {
  const [west, south, east, north] = AIRFIELD_TEXTURES.bounds;
  const [ax, an] = RUNWAY.axis;
  const half = RUNWAY.width / 2;

  for (const along of [-RUNWAY.stopway[0], RUNWAY.length + RUNWAY.stopway[1]]) {
    for (const across of [-half, half]) {
      const x = RUNWAY.south[0] + along * ax + across * an;
      const y = RUNWAY.south[1] + along * an - across * ax;
      expect(
        Math.min(x - west, east - x, y - south, north - y)
      ).toBeGreaterThan(16);
    }
  }
});
