import { readFileSync } from "node:fs";
import {
  Frustum,
  InstancedBufferAttribute,
  InstancedMesh,
  Vector3,
} from "three/webgpu";
import { expect, it } from "vitest";
import { LiveRegion } from "../../src/components/scene/landmarks/liveShadow";
import { pixelAngle } from "../../src/components/scene/landmarks/common";
import { vehicleLod } from "../../src/components/scene/traffic/vehicleLod";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import {
  parkingIndex,
  type ParkedCar,
} from "../../src/components/scene/traffic/parking";
import { vehicles } from "../../src/components/scene/traffic/vehicles";

function collect(
  draw: ReturnType<typeof parkingIndex>,
  eye: Vector3,
  angle = 0.001,
  view = new Frustum()
) {
  const cars: ParkedCar[] = [];
  draw(eye, view, angle, (car) => cars.push({ ...car }));

  return cars;
}

it("reads signed poses across a cell boundary and fades only at the end of the range", () => {
  const data = new DataView(new ArrayBuffer(26));

  for (const [i, x] of [
    [0, -10],
    [13, 10],
  ]) {
    data.setInt32(i, x, true);
    data.setInt32(i + 4, -15, true);
    data.setUint16(i + 8, 192, true);
    data.setUint8(i + 10, 64);
    data.setInt8(i + 11, -32);
    data.setInt8(i + 12, 16);
  }

  const draw = parkingIndex(data.buffer);
  const eye = new Vector3(0, 3 * VERTICAL_SCALE + 0.018, -1.5);
  const near = collect(draw, eye);
  expect(near.map((car) => car.x)).toEqual([-1, 1]);
  expect(near[0]).toMatchObject({
    z: -1.5,
    y: eye.y,
    grade: -VERTICAL_SCALE / 16,
    bank: VERTICAL_SCALE / 32,
    heading: Math.PI / 2,
    opacity: 1,
  });

  const view = new Frustum();
  view.planes[0].setComponents(1, 0, 0, -3);
  expect(collect(draw, eye, 0.001, view)).toEqual([near[1]]);
  const edge = eye.clone();
  edge.x = 1 + 0.875 * 360;
  expect(collect(draw, edge, 0.002)[1].opacity).toBeCloseTo(0.5);
  edge.x = 362;
  expect(collect(draw, edge, 0.002)).toHaveLength(0);
  expect(collect(draw, edge)).toEqual(near);
  expect(collect(draw, new Vector3(0, 1000, 0))).toHaveLength(0);
  expect(collect(draw, eye)).toEqual(near);
});

it("covers neighbourhoods and car parks, leaving the hand-placed waterfront bays free", () => {
  const data = readFileSync("public/roads/parking.bin");
  const draw = parkingIndex(Uint8Array.from(data).buffer);

  for (const [x, y, z] of [
    [10064, 9, -6352], // Petone
    [4122, 9, 3234], // Miramar
    [5952, 44, -16576], // Porirua
    [3742, 32, 5136], // Wellington Airport
  ]) {
    const cars = collect(draw, new Vector3(x, y, z), 0.0048);
    expect(cars.length).toBeGreaterThan(5);
    expect(cars.every((car) => vehicles[car.model].length < 5.6)).toBe(true);
  }

  const waterfront = collect(draw, new Vector3(1400, 5, 575));
  expect(
    waterfront.filter(
      ({ x, z }) => x >= 1200 && x <= 1600 && z >= 430 && z <= 720
    )
  ).toHaveLength(0);
});

it("uses the same batches but steps parked cars down earlier than moving cars", () => {
  const liveRegion = new LiveRegion();
  liveRegion.begin(true, new Vector3(), 50);
  const fleet = vehicleLod(2, { liveRegion, requestLiveShadow() {} });
  const place = new InstancedBufferAttribute(new Float32Array(8), 4);
  const shape = new InstancedBufferAttribute(new Float32Array(8), 4);
  const grade = new InstancedBufferAttribute(new Float32Array(2), 1);
  const zero = new Float32Array(2);
  const { length, width, height } = vehicles[0];

  for (let i = 0; i < 2; i++) {
    place.setXYZW(i, i * 5, 0, 0, 0);
    shape.setXYZW(i, length, width, height, 0.5);
  }

  const draw = (metresPerPixel: number) => {
    fleet.draw(
      2,
      new Vector3(0, metresPerPixel / pixelAngle.value, 0),
      place,
      shape,
      grade,
      new Uint8Array(2),
      zero,
      zero,
      undefined,
      undefined,
      undefined,
      "near",
      0,
      1
    );

    return fleet.group.children.filter(
      (o): o is InstancedMesh =>
        o instanceof InstancedMesh && o.visible && !o.castShadow
    );
  };

  // Both RAV4s are about 38 px long. Only the moving one needs Medium.
  const split = draw(0.12);
  expect(split.map((mesh) => mesh.count)).toEqual([1, 1]);
  expect(split[0].instanceMatrix.array[12]).toBe(0);
  expect(split[1].instanceMatrix.array[12]).toBe(5);
  expect(split[1].geometry.attributes.position.count).toBeLessThan(
    split[0].geometry.attributes.position.count
  );

  const shadows = fleet.group.children.filter(
    (o): o is InstancedMesh =>
      o instanceof InstancedMesh && o.visible && o.castShadow
  );

  expect(shadows.map((o) => o.count)).toEqual([1, 1]);
  expect(shadows[1].geometry).toBe(split[1].geometry);
  expect(draw(0.01).map((mesh) => mesh.count)).toEqual([2]);
  fleet.dispose();
});
