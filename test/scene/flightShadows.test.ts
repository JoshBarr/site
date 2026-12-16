import {
  BufferGeometry,
  DirectionalLight,
  Matrix4,
  MeshStandardNodeMaterial,
  Vector3,
} from "three/webgpu";
import { describe, expect, it } from "vitest";
import {
  FlightModels,
  FlightShadows,
} from "../../src/components/scene/flights/shadows";

function flightMap() {
  const map = new DirectionalLight().shadow;
  map.mapSize.setScalar(map.camera.right - map.camera.left);
  const shadows = new FlightShadows(map, new DirectionalLight().shadow);

  return {
    shadows,
    begin(refreshing: boolean) {
      map.needsUpdate = refreshing;
      shadows.begin();
    },
  };
}

describe("aircraft in the near shadow map", () => {
  it("moves the cast and received positions together in whole texels across the light", () => {
    const { shadows, begin } = flightMap();
    begin(true);
    const at = new Vector3(1.25, 2.75, 6.5);
    expect(shadows.offset("a", at, true).toArray()).toEqual([-0.25, 0.25, 0]);
    begin(false);
    at.set(5, 6, 7);
    expect(shadows.offset("a", at, true).add(at).toArray()).toEqual([
      1, 3, 6.5,
    ]);
  });

  it("holds the shadow still on a climbing aircraft until the next refresh", () => {
    const { shadows, begin } = flightMap();
    const at = new Vector3(100, 419, 200);

    begin(true);
    expect(shadows.offset("c8195b", at, true).length()).toBe(0);
    begin(false);
    at.set(101, 420, 194);
    expect(shadows.offset("c8195b", at, true).toArray()).toEqual([-1, -1, 6]);
    begin(false);
    at.set(102, 421, 188);
    expect(shadows.offset("c8195b", at, true).toArray()).toEqual([-2, -2, 12]);
    begin(true);
    expect(shadows.offset("c8195b", at, true).length()).toBe(0);
  });

  it("follows aircraft between packed slots and drops shadows missing from a new map", () => {
    const { shadows, begin } = flightMap();
    const at = new Vector3();
    begin(true);
    shadows.offset("a", at.setX(20), true);
    shadows.offset("b", at.setX(40), true);
    begin(false);
    expect(shadows.offset("b", at.setX(45), true).x).toBe(-5);
    expect(shadows.offset("a", at.setX(17), false).x).toBe(3);
    begin(true);
    shadows.offset("a", at.setX(14), false);
    begin(false);
    expect(shadows.offset("a", at.setX(11), true).x).toBe(0);
    expect(shadows.offset("b", at.setX(50), true).x).toBe(0);
  });

  it("keeps offsets separate for draws sharing a geometry and finish", () => {
    const geometry = new BufferGeometry();
    const material = new MeshStandardNodeMaterial();
    const a = new FlightModels(geometry, material, 2);
    const b = new FlightModels(geometry, material, 1);
    const matrix = new Matrix4();
    a.begin();
    b.begin();
    a.addFlight(matrix, new Vector3(1, 2, 3));
    b.addFlight(matrix, new Vector3(4, 5, 6));
    a.addFlight(matrix, new Vector3(7, 8, 9));
    a.end();
    b.end();
    expect([...a.mesh.userData.shadowOffset.array]).toEqual([1, 2, 3, 7, 8, 9]);
    expect([...b.mesh.userData.shadowOffset.array]).toEqual([4, 5, 6]);
    a.dispose();
    b.dispose();
    material.dispose();
  });
});
