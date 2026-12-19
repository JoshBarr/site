import { Vector3 } from "three/webgpu";
import { expect, it } from "vitest";
import { pixelAngle } from "../../src/components/scene/landmarks/common";
import { pilotMesh } from "../../src/components/scene/traffic/pilotMesh";
import { Asphalt } from "../../src/components/scene/traffic/surface";

it("keeps wheels on the same seal across kerb LOD changes and releases it on disposal", () => {
  const surface = new Asphalt();

  const vertices = [2.15, 2, 2.08].flatMap((height) =>
    [
      [0, 0],
      [0, 1],
      [1, 0],
    ].flatMap(([x, z]) => [x * 1000, height * 1000, z * 1000, 100, 0, 0])
  );

  const patch = pilotMesh(
    {
      vertices,
      near: [0, 1, 2],
      asphalt: [3, 4, 5],
      far: [6, 7, 8],
    },
    surface
  );

  const angle = pixelAngle.value;

  try {
    const eye = new Vector3(0, 2, 50);
    pixelAngle.value = 0.001;
    patch.update(eye, true);
    expect(patch.mesh.geometry.drawRange).toMatchObject({ start: 0, count: 6 });
    expect(surface.height(0.2, 0.2, 2.15)).toBeCloseTo(2);
    pixelAngle.value = 0.005;
    patch.update(eye, true);
    expect(patch.mesh.geometry.drawRange).toMatchObject({ start: 3, count: 6 });
    expect(surface.height(0.2, 0.2, 2.15)).toBeCloseTo(2);
    pixelAngle.value = 0.0001;
    patch.update(eye.setZ(125), true);
    expect(patch.mesh.geometry.drawRange.start).toBe(3);
    patch.update(eye, false);
    expect(patch.mesh.visible).toBe(false);
  } finally {
    pixelAngle.value = angle;
    patch.dispose();
  }

  expect(surface.height(0.2, 0.2, 0)).toBe(0);
});

it("moves the bridge barrier off the asphalt without changing wheel contact", async () => {
  const { buildStreets } =
    await import("../../src/components/scene/traffic/streets");

  const surface = new Asphalt();

  const road = {
    deck: true,
    paint: true,
    rows: [
      0, 0, 0, -45, 3000, 3000, 3000, 0, 1, 50, 0, 0, -45, 2900, 2900, 2900, 50,
      1,
    ],
  };

  const sample = (pilotWalks: boolean) => {
    const { geometry } = buildStreets({
      roads: [{ ...road, pilotWalks }],
      tracks: [],
      corners: [],
    });

    geometry.computeBoundingBox();
    surface.add(geometry);
    const y = surface.height(2.5, 0, 34);
    const top = geometry.boundingBox!.max.y;
    geometry.dispose();

    return { y, top };
  };

  const original = sample(false);
  const fitted = sample(true);
  expect(original.top - fitted.top).toBeCloseTo(0.8);
  expect(fitted.y).toBeCloseTo(29.5 * 1.15 + 0.19);
  expect(fitted.y).toBe(original.y);
});
