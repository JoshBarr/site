import { city } from "../../src/city";
import type { Airfield } from "../../src/city/config";
import { approaches } from "../../src/components/scene/flights/runway";
import { runwayNumbers } from "../../scripts/models/designators";
import { PerspectiveCamera, WebGPUCoordinateSystem } from "three/webgpu";
import { expect, it } from "vitest";
import { AIRFIELD_TEXTURES, RUNWAY } from "../../src/city/wellington/airport";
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
      const x = RUNWAY.start[0] + along * ax + across * an;
      const y = RUNWAY.start[1] + along * an - across * ax;
      expect(
        Math.min(x - west, east - x, y - south, north - y)
      ).toBeGreaterThan(16);
    }
  }
});

it("uses the selected airport's axis and displaced thresholds in both directions", async () => {
  const airport: Airfield = {
    ...city.airfield!,
    code: "TEST",
    designators: ["09L", "27R"],
    runway: {
      ...RUNWAY,
      start: [20, 200],
      axis: [1, 0],
      length: 1500,
      thresholds: [80, 1400],
    },
  };

  const project = (x: number, y: number): [number, number] => [x - 20, -y];
  expect(approaches(null, [], 90, project)).toEqual({});
  const east = approaches(airport, [], 90, project);
  expect(east.code).toBe("TEST");
  expect(east.arriving).toEqual({ at: [80, -200], course: Math.PI / 2 });
  expect(east.departing?.at).toEqual([1400, -200]);
  expect(approaches(airport, [], 270, project).arriving).toEqual(
    east.departing
  );
  expect((await runwayNumbers(airport.designators)).length).toBeGreaterThan(
    1000
  );
  expect(() => runwayNumbers(["37", "00"])).toThrow(/Invalid runway/);
});
