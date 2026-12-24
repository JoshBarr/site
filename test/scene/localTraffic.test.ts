import {
  InstancedBufferAttribute,
  InstancedMesh,
  Frustum,
  Matrix4,
  Vector3,
} from "three/webgpu";
import { expect, it, vi } from "vitest";
import { network, journeys } from "../../scripts/traffic/street_routes.mjs";
import { controlsFor, lanesFor } from "../../scripts/traffic/junctions.mjs";
import { Asphalt } from "../../src/components/scene/traffic/surface";
import {
  BusPositions,
  StreetQueue,
} from "../../src/components/scene/traffic/streetQueue";
import {
  StreetOdometers,
  buildStreets,
  placeCars,
} from "../../src/components/scene/traffic/streets";
import { vehicleGeometry } from "../../src/components/scene/traffic/vehicleGeometry";
import {
  packWheels,
  vehicleLod,
  vehicleMaterial,
  wheelRotation,
} from "../../src/components/scene/traffic/vehicleLod";
import {
  vehicles,
  freightModel,
  passengerModel,
} from "../../src/components/scene/traffic/vehicles";
import { pixelAngle } from "../../src/components/scene/landmarks/common";
import { skyFor } from "../../src/components/scene/sky/skyModel";
import { surroundings } from "../../src/components/scene/traffic/skyline";
import { createVehicleSky } from "../../src/components/scene/traffic/vehicleSky";
import { farVehicleGeometry } from "../../src/components/scene/traffic/farVehicle";

it("keeps all models on their tyres at all three detail levels", () => {
  expect(vehicles.length).toBe(13);

  for (const i of vehicles.keys()) {
    const detailed = vehicleGeometry(i, true);
    const medium = vehicleGeometry(i, false);

    const far = farVehicleGeometry(i);

    for (const g of [detailed, medium, far]) {
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y).toBeCloseTo(0);
      expect(g.boundingBox!.max.y).toBeCloseTo(vehicles[i].height, 0);
      expect(g.boundingBox!.max.z - g.boundingBox!.min.z).toBeCloseTo(
        vehicles[i].length,
        0
      );
      expect(g.getAttribute("position").array.every(Number.isFinite)).toBe(
        true
      );
      const finish = g.getAttribute("finish");
      expect(finish.count).toBe(g.attributes.position.count);
      expect(finish.itemSize).toBe(4);
      expect(g.hasAttribute("color")).toBe(false);
      expect(finish.array.every((value) => value >= 0 && value <= 1)).toBe(
        true
      );
      const normals = g.getAttribute("normal");
      const normal = new Vector3();
      let maxError = 0;

      for (let j = 0; j < normals.count; j++) {
        normal.fromBufferAttribute(normals, j);
        maxError = Math.max(maxError, Math.abs(normal.lengthSq() - 1));
      }

      expect(maxError, vehicles[i].name).toBeLessThan(1e-5);
    }

    const radial = detailed.getAttribute("radial");
    expect(radial.count).toBe(detailed.attributes.position.count);
    expect(medium.hasAttribute("radial")).toBe(false);
    // The RAV4 axle positions fall on half centimetres. Compare in mm
    // so Float32 rounding cannot split one hub into two.
    const hubs = new Set<number>();

    for (let j = 0; j < radial.count; j++) {
      if (radial.getX(j) || radial.getY(j))
        hubs.add(
          Math.round(
            (detailed.attributes.position.getZ(j) - radial.getY(j)) * 1000
          )
        );
    }

    expect(hubs).toEqual(
      new Set(vehicles[i].axles.map((z) => Math.round(z * 1000)))
    );
    expect(detailed.getAttribute("position").count).toBeGreaterThan(
      medium.getAttribute("position").count
    );

    expect(far.hasAttribute("radial")).toBe(false);
    expect(far.getAttribute("glow").array.some((v) => v === 1)).toBe(true);
    expect(far.attributes.position.count / 3).toBeLessThanOrEqual(
      vehicles[i].tractor ? 46 : 28
    );
    expect(far.attributes.position.count).toBeLessThan(
      medium.attributes.position.count
    );
  }
});

it("moves the vehicle sky highlight with the sun and softens it under cloud", () => {
  const { texture, update } = createVehicleSky();
  const sky = skyFor(25, 3.912 / 30000, 900);
  const faces = texture.images.map((face) => face.image.data!);
  const peak = (face: number) => Math.max(...faces[face]);

  // Three flips X on uploaded cube textures. The east sun should light
  // the -X face, the west sun +X, and the north sun -Z.
  for (const [azimuth, face] of [
    [90, 1],
    [270, 0],
    [0, 5],
    [180, 4],
  ]) {
    const version = texture.version;
    update(sky, { azimuth, altitude: 25 }, 0, 0);
    expect(texture.version).toBe(version + 1);
    expect(peak(face)).toBeGreaterThan(peak(face ^ 1));
    expect(peak(face)).toBeGreaterThan(peak(2));
    expect(peak(2)).toBeGreaterThan(peak(3));
  }

  const sun = { azimuth: 180, altitude: 25 };
  const clear = peak(4);
  update(sky, sun, 0, 1);
  expect(peak(4)).toBeLessThan(clear);
  expect(peak(4)).toBe(peak(5));
  const cloudy = peak(4);
  update(
    skyFor(-15, 3.912 / 30000, 900),
    { azimuth: 180, altitude: -15 },
    1,
    0
  );
  expect(peak(4)).toBeLessThan(cloudy);
  texture.dispose();
});

it("reflects terrain, walls and crowns in their world directions and refreshes when moving", () => {
  const { texture, update, capture, advance } = createVehicleSky();
  const sky = skyFor(25, 3.912 / 30000, 900);
  update(sky, { azimuth: 180, altitude: 25 }, 0, 1);

  const sample = (face: number) => {
    const image = texture.images[face].image;
    const width = image.width;

    return image.data![Math.floor(width * 0.4) * width + width / 2];
  };

  const open = sample(5);
  const terrain = { heightAt: (x: number) => (x > 8 ? 10 : 0) };

  try {
    surroundings.buildings = function* (probe) {
      yield* probe.buildings([-5, 10, -10, 5, 10, -10, 5, 0, -10], [0, 1, 2]);
      yield;
    };

    surroundings.trees = (probe) => probe.tree(0, 9, 10, 3);
    capture(0, 1, 0, 0, terrain);

    for (const face of [1, 5, 4]) expect(sample(face)).toBeLessThan(open / 2);
    expect(sample(0)).toBe(open);
    update(sky, { azimuth: 40, altitude: 25 }, 0, 1);
    expect(sample(5)).toBeLessThan(open / 2);
    const version = texture.version;
    capture(1, 1, 0, 0.5, terrain);
    expect(texture.version).toBe(version);

    // Spread over frames, the old one's shown until the new one's whole.
    const slow = vi.spyOn(performance, "now");
    let now = 0;
    slow.mockImplementation(() => (now += 1));
    capture(40, 1, 0, 1, { heightAt: () => 0 });
    expect(texture.version).toBe(version);
    expect(sample(5)).toBeLessThan(open / 2);
    let frames = 1;

    while (texture.version === version && frames < 100) {
      // The car it's for goes out of view half way.
      if (frames++ < 3) capture(40, 1, 0, 1, { heightAt: () => 0 });
      else advance();
    }

    slow.mockRestore();
    expect(frames).toBeGreaterThan(4);
    expect(frames).toBeLessThan(15);
    expect(sample(5)).toBe(open);
  } finally {
    delete surroundings.buildings;
    delete surroundings.trees;
    texture.dispose();
  }
});

it("uses the reflective finish even without wheel animation", () => {
  const material = vehicleMaterial();
  expect(material.positionNode).toBeNull();
  expect(material.roughnessNode).toBeTruthy();
  expect(material.metalnessNode).toBeTruthy();
  material.dispose();
});

it("packs a detailed car's paint and wheels into as many attributes as three can share a shader for", () => {
  for (const i of vehicles.keys()) {
    const own = vehicleGeometry(i, true).attributes;
    const { attributes } = packWheels(vehicleGeometry(i, true));

    // And the instances' matrix: WebGPU has eight buffers.
    expect(Object.keys(attributes).length).toBeLessThanOrEqual(7);

    for (let v = 0; v < own.position.count; v++) {
      expect(attributes.radial.getX(v)).toBe(own.radial.getX(v));
      expect(attributes.radial.getY(v)).toBe(own.radial.getY(v));
      expect(attributes.radial.getZ(v)).toBe(own.glow.getX(v));
    }
  }
});

it("batches distant vehicles without changing paint or pose at the switch", () => {
  const fleet = vehicleLod(2);
  const attr = () => new InstancedBufferAttribute(new Float32Array(8), 4);

  const place = attr(),
    shape = attr(),
    grade = attr();

  const bank = new Float32Array([0, 0.02]);
  const travel = new Float32Array(2);
  place.setXYZW(0, 0, 0, 0, 0.4);
  place.setXYZW(1, 5, 0, 0, -1.1);
  grade.setX(0, 0.12);

  for (const model of vehicles.keys()) {
    const { length } = vehicles[model];
    shape.setXYZW(0, length, 0, 0, 0.8);
    shape.setXYZW(1, length, 0, 0, 0.25);
    const models = new Uint8Array([model, model]);

    const distance =
      length / (pixelAngle.value * (vehicles[model].tractor ? 28 : 22));

    const draw = (scale: number, expectedWidth = 1) => {
      fleet.draw(
        2,
        new Vector3(0, distance * scale, 0),
        place,
        shape,
        grade,
        models,
        bank,
        travel,
        new Float32Array([1, 0.25])
      );

      const batches = fleet.group.children.filter(
        (m): m is InstancedMesh =>
          m instanceof InstancedMesh && m.visible && !m.castShadow
      );

      expect(batches).toHaveLength(1);
      const [batch] = batches;
      expect(batch.count).toBe(2);
      const paint = batch.geometry.getAttribute("paint");
      expect(paint.getY(1)).toBe(0.25);
      expect(
        Math.hypot(...batch.instanceMatrix.array.slice(16, 19))
      ).toBeCloseTo(expectedWidth);
      expect(paint.getX(0)).toBeCloseTo(0.8 ** 2.2);
      expect(paint.getX(1)).toBeCloseTo(0.25 ** 2.2);

      return batch;
    };

    const medium = draw(0.98);
    const far = draw(1.02);
    const forward = new Vector3(Math.sin(0.4), 0.12, Math.cos(0.4)).normalize();
    const right = new Vector3(Math.cos(0.4), 0, -Math.sin(0.4));

    const basis = new Matrix4().makeBasis(
      right,
      forward.clone().cross(right),
      forward
    );

    basis.elements.forEach((value, i) =>
      expect(far.instanceMatrix.array[i]).toBeCloseTo(value, 5)
    );
    expect(far.geometry.attributes.position.count).toBeLessThan(
      medium.geometry.attributes.position.count
    );
    expect(far.material).toBe(medium.material);
    expect(far.instanceMatrix.array).toEqual(medium.instanceMatrix.array);

    if (!vehicles[model].tractor && vehicles[model].name !== "Box truck") {
      const { width, height } = vehicles[model];
      // The last batch is shared across models and scaled by instance.
      const tiny = draw(3, width);
      expect(tiny.geometry.attributes.position.count / 3).toBe(14);
      expect(tiny.material).toBe(far.material);
      const transform = new Matrix4();
      tiny.getMatrixAt(0, transform);
      const expected = new Matrix4();
      far.getMatrixAt(0, expected);
      expected.scale(new Vector3(width, height, length));
      transform.elements.forEach((value, i) =>
        expect(value).toBeCloseTo(expected.elements[i])
      );
      const { position, normal, glow } = tiny.geometry.attributes;

      for (let i = 0; i < position.count; i++) {
        if (normal.getY(i) === 1)
          expect(glow.getX(i)).toBe(
            vehicles[model].name === "Prius" ||
              vehicles[model].name === "Model 3"
              ? 0
              : 1
          );
      }
    }
  }

  fleet.dispose();
});

it("keeps distant instances while replacing the live suffix of the same batch", () => {
  const fleet = vehicleLod(2);
  const attr = () => new InstancedBufferAttribute(new Float32Array(8), 4);

  const place = attr(),
    shape = attr(),
    grade = attr();

  const model = passengerModel(0);
  const length = vehicles[model].length;
  const eye = new Vector3(0, length / (4 * pixelAngle.value), 0);
  const opacity = new Float32Array([1, 0.25]);

  const draw = (pass: "near" | "distant", start: number, n: number) =>
    fleet.draw(
      n,
      eye,
      place,
      shape,
      grade,
      new Uint8Array([model, model]),
      new Float32Array(2),
      new Float32Array(2),
      opacity,
      undefined,
      undefined,
      pass,
      start
    );

  const batches = () =>
    fleet.group.children.filter(
      (m): m is InstancedMesh =>
        m instanceof InstancedMesh && m.visible && !m.castShadow
    );

  shape.setXYZW(0, length, 0, 0, 0.8);
  shape.setXYZW(1, length, 0, 0, 0.5);
  place.setXYZW(0, 5, 0, 0, 0);
  place.setXYZW(1, 9, 0, 0, 0);
  draw("distant", 0, 1);
  draw("near", 1, 2);
  expect(batches()).toHaveLength(1);
  const [batch] = batches();
  expect(batch.count).toBe(2);
  // The renderer consumes the ranges before the next frame.
  batch.instanceMatrix.clearUpdateRanges();
  const paint = batch.geometry.attributes.paint;

  if (!(paint instanceof InstancedBufferAttribute))
    throw new Error("Expected instanced paint");
  paint.clearUpdateRanges();
  place.setX(0, 100);
  place.setX(1, 12);
  opacity[0] = 0;
  draw("near", 1, 2);
  expect(batch.count).toBe(2);
  expect(batch.instanceMatrix.updateRanges).toEqual([{ start: 16, count: 16 }]);
  expect(paint.updateRanges).toEqual([{ start: 3, count: 3 }]);
  expect(batch.instanceMatrix.array[12]).toBe(5);
  expect(batch.instanceMatrix.array[28]).toBe(12);
  expect(paint.getY(0)).toBe(1);
  draw("near", 1, 1);
  expect(batch.count).toBe(1);
  draw("distant", 0, 0);
  draw("near", 0, 0);
  expect(batches()).toHaveLength(0);
  fleet.dispose();
});

it("keeps cars straddling the view edge and culls detailed bodies outside it", () => {
  const fleet = vehicleLod(2);
  const attr = () => new InstancedBufferAttribute(new Float32Array(8), 4);

  const place = attr(),
    shape = attr();

  place.setXYZW(0, 2, 0, 0, 0);
  place.setXYZW(1, 8, 0, 0, 0);

  for (let i = 0; i < 2; i++) shape.setXYZW(i, vehicles[0].length, 0, 0, 0.5);

  fleet.draw(
    2,
    new Vector3(0, 0, 10),
    place,
    shape,
    attr(),
    new Uint8Array(2),
    new Float32Array(2),
    new Float32Array(2),
    undefined,
    undefined,
    new Frustum().setFromProjectionMatrix(new Matrix4())
  );

  const visible = fleet.group.children.filter(
    (m): m is InstancedMesh =>
      m instanceof InstancedMesh && m.visible && !m.castShadow
  );

  expect(visible).toHaveLength(1);
  expect(visible[0].count).toBe(1);
  expect(visible[0].instanceMatrix.array[12]).toBe(2);
  fleet.dispose();
});

it("keeps a full roof between the rear and front screens at distance", () => {
  for (const i of vehicles.keys()) {
    const v = vehicles[i];

    if (v.tractor || v.name === "Box truck") continue;
    const g = farVehicleGeometry(i);
    const { position, normal, glow } = g.attributes;
    const ends: number[] = [];

    for (let j = 0; j < position.count; j++) {
      if (
        Math.abs(position.getY(j) - v.height) < 0.001 &&
        normal.getY(j) > 0.999
      ) {
        ends.push(position.getZ(j));
        expect(glow.getX(j)).toBe(
          v.name === "Prius" || v.name === "Model 3" ? 0 : 1
        );
      }
    }

    expect(Math.max(...ends) - Math.min(...ends), v.name).toBeGreaterThan(
      v.length * 0.18
    );
    g.dispose();
  }
});

it("keeps the Prius roof darker than the windscreen at close and medium detail", () => {
  const prius = vehicles.findIndex((v) => v.name === "Prius");

  for (const close of [true, false]) {
    const g = vehicleGeometry(prius, close);
    const { position, glow, finish } = g.attributes;

    // Sample the centreline away from the seals and painted pillars.
    const sample = (from: number, to: number) => {
      for (let i = 0; i < position.count; i++) {
        const z = position.getZ(i);

        if (
          position.getX(i) === 0 &&
          position.getY(i) > 1 &&
          z > from &&
          z < to
        ) {
          expect(glow.getX(i)).toBe(0);

          return i;
        }
      }

      throw new Error("Missing Prius centreline sample");
    };

    const roof = sample(-0.8, 0);
    const screen = sample(0.4, 1.16);
    expect(finish.getW(roof)).toBeLessThan(finish.getW(screen));

    expect(finish.getX(roof)).toBeLessThan(finish.getX(screen));
    expect(finish.getZ(roof)).toBeLessThan(finish.getZ(screen));

    g.dispose();
  }
});

it("dispatches both tractors with each load and keeps rigs off local streets", () => {
  const freight = new Set<string>();
  const passengers = new Set<string>();

  for (let i = 0; i < 100; i++) {
    const truck = vehicles[freightModel(i / 100)];
    freight.add(truck.name);
    passengers.add(vehicles[passengerModel(i / 100)].name);
  }

  expect(passengers).toEqual(
    new Set(["RAV4", "Prius", "Hilux", "Hiace", "Model 3", "Swift"])
  );
  expect(freight.has("Box truck")).toBe(true);

  for (const tractor of ["Scania", "Mack"])
    for (const trailer of ["Tanker", "Logging", "Container"])
      expect(freight.has(tractor + " · " + trailer)).toBe(true);
});

it("rotates the top of the wheel forward with the banked chassis", () => {
  const dy = new Vector3(),
    dz = new Vector3();

  const transform = new Matrix4()
    .makeRotationY(Math.PI / 2)
    .multiply(new Matrix4().makeRotationZ(0.1))
    .setPosition(150, 20, 51);

  const radius = 0.36;
  wheelRotation(0, radius, transform, dy, dz);
  expect(dy.length() + dz.length()).toBe(0);
  wheelRotation((Math.PI * radius) / 2, radius, transform, dy, dz);
  const up = new Vector3().setFromMatrixColumn(transform, 1);
  const forward = new Vector3().setFromMatrixColumn(transform, 2);
  expect(dy.add(up).distanceTo(forward)).toBeLessThan(1e-6);
  expect(dz.add(forward).add(up).length()).toBeLessThan(1e-6);
});

it("honours explicit OSM marking and lane tags before street width", () => {
  expect(lanesFor({ lane_markings: "no", lanes: "2" }, false, 11)).toBe(0);
  expect(lanesFor({ lanes: "1" }, false, 9)).toBe(0);
  expect(lanesFor({ lanes: "2" }, true, 7)).toBe(2);
  expect(lanesFor({}, true, 10)).toBe(0);
  expect(lanesFor({}, false, 7)).toBe(2);
  expect(lanesFor({ lane_markings: "yes" }, false, 6)).toBe(2);
});

it("assigns an inferred give-way to the stem and phases crossing arms together", () => {
  const ways = [
    {
      width: 7,
      path: [
        [-100, 0],
        [0, 0],
        [100, 0],
      ],
    },
    {
      width: 7,
      path: [
        [0, -100],
        [0, 0],
      ],
    },
  ];

  const inferred = controlsFor(network(ways).nodes, new Map());
  expect(inferred).toMatchObject([{ kind: "give_way", dx: 0, dz: 1 }]);

  const signals = controlsFor(
    network(ways).nodes,
    new Map([["0,0", { kind: "traffic_signals" }]])
  );

  expect(signals).toHaveLength(3);
  expect(signals[0].phase).toBe(signals[1].phase);
  expect(Math.abs(signals[2].phase - signals[1].phase)).toBe(15);
});

it("respects the mapped stop direction and holds a car short of the line", async () => {
  const { nodes, edges } = network([
    {
      width: 10,
      path: [
        [-500, 0],
        [0, 0],
        [500, 0],
      ],
    },
  ]);

  const controls = controlsFor(
    nodes,
    new Map([["0,0", { kind: "stop", direction: "forward" }]])
  );

  expect(controls).toHaveLength(1);
  const waits: number[][] = [];
  await journeys(
    edges,
    async () => 0,
    (samples: number[][]) => {
      for (let i = 1; i < samples.length; i++) {
        const [x, z, , ms] = samples[i];
        const prev = samples[i - 1];

        if (x === prev[0] && z === prev[1]) waits.push([x, z, ms - prev[3]]);
      }
    }
  );
  expect(waits).toEqual([[-30, -15, 1250]]);
});

function street() {
  const place = new Float32Array(40),
    shape = place.slice(),
    glow = place.slice(),
    grade = place.slice(),
    opacity = place.slice(),
    travel = place.slice(),
    bank = place.slice();

  const row = (x: number) => [10 * x, 0, 0, 100 * x, 0];

  const tracks = [0, 50].map((x) => ({
    period: 10000,
    phase: 0,
    count: 1,
    points: [...row(x), ...row(x + 50)],
  }));

  const odometers = new StreetOdometers(travel);
  const queue = new StreetQueue();
  const buses = new BusPositions();
  const surface = new Asphalt();
  const models = new Uint8Array(10);

  function draw(seconds: number, eye = new Vector3()) {
    queue.begin(seconds, buses, 0, 0);
    odometers.begin();

    return placeCars(
      tracks,
      seconds,
      eye,
      new Frustum(),
      place,
      shape,
      glow,
      grade,
      0,
      0,
      models,
      bank,
      surface,
      queue,
      odometers,
      opacity
    );
  }

  return {
    place,
    shape,
    glow,
    grade,
    bank,
    surface,
    buses,
    draw,
    travel,
    opacity,
  };
}

it("fades at both ends of a local trip without scaling the car", () => {
  const { shape, opacity, draw } = street();
  draw(5);
  const dimensions = shape.slice(0, 3);

  for (const time of [0.3, 9.7]) {
    expect(draw(time)).toBe(1);
    expect(shape.slice(0, 3)).toEqual(dimensions);
    expect(opacity[0]).toBeCloseTo(0.25);
  }
});

it("holds a local car behind another route across grid cells, in either drawing order", () => {
  const queue = new StreetQueue(),
    buses = new BusPositions();

  let x = 22;

  for (let i = 0; i < 60; i++) {
    queue.begin(i / 20, buses, 0, 0);

    const leader = () =>
      queue.follow(1, i * 50, i * 50, 38, 0, 0, Math.PI / 2, 5, 2);

    if (i % 2 === 0) expect(leader()).toBe(true);
    const ms = queue.time(2, i * 50);
    x = 22 + ms / 100;
    expect(queue.follow(2, i * 50, ms, x, 0, 0, Math.PI / 2, 5, 2)).toBe(true);

    if (i % 2) expect(leader()).toBe(true);
  }

  expect(x).toBeCloseTo(31, 0);
  expect(queue.follow(3, 0, 0, 38, 0, 0, 0, 4, 2)).toBe(false);
  expect(queue.follow(4, 0, 0, 38, 6, 0, 0, 4, 2)).toBe(true);
});

it("gives a held-up car the same time however many tiles ask for it in a frame", () => {
  // Records are used again two frames on. Given to another car sooner,
  // they'd still be read by the tile next door.
  const queue = new StreetQueue(),
    buses = new BusPositions();

  const held = Array.from({ length: 8 }, () => 0);

  for (let i = 0; i < 60; i++) {
    const nominal = i * 50;
    queue.begin(i / 20, buses, 0, 0);

    for (let j = 0; j < held.length; j++) {
      // A road each, 80 m apart, with a car standing further along each.
      const z = j * 80;
      queue.follow(j, nominal, nominal, 34 + j, 0, z, Math.PI / 2, 5, 2);
      const ms = queue.time(100 + j, nominal);
      const x = 22 + ms / 100;
      queue.follow(100 + j, nominal, ms, x, 0, z, Math.PI / 2, 5, 2);
      held[j] = ms;
    }

    for (let j = 0; j < held.length; j++)
      expect(queue.time(100 + j, nominal)).toBe(held[j]);
  }

  // Stopped behind their own, each a metre past the last.
  for (let j = 1; j < held.length; j++)
    expect(held[j] - held[j - 1]).toBeCloseTo(100, -1);
});

it("shares steep street faces and keeps full collision heights on distant tiles", () => {
  const { geometry, nearCount, farStart } = buildStreets(
    {
      roads: [
        {
          paint: true,
          rows: [
            0, 0, 0, -40, 0, 4, 0, 0, 1, 100, 0, 0, -40, 0, 4, 0, 100, 1, 200,
            0, 0, -40, 0, 50, 0, 200, 1,
          ],
        },
      ],
      tracks: [],
      corners: [],
    },
    true
  );

  expect(nearCount / 3).toBe(8);
  expect(farStart / 3).toBe(4);
  const farCount = geometry.index!.count - farStart;
  expect(farCount / 3).toBe(6);
  const surface = new Asphalt();
  surface.add(geometry);
  geometry.setDrawRange(farStart, farCount);
  expect(surface.height(5, 0, 0)).toBeCloseTo(0.19 + 0.04 * 1.15);
  geometry.dispose();
});

it("blends out contact samples and skips the asphalt queries at distance", () => {
  const { surface, draw, place } = street();
  let calls = 0;
  surface.height = () => {
    calls++;

    return 1;
  };

  draw(5, new Vector3(50, 0, 215));
  expect(calls).toBe(5);
  expect(place[1]).toBeCloseTo((1.013 + 0.19) / 2);
  draw(5.01, new Vector3(50, 0, 300));
  expect(calls).toBe(5);
  expect(place[1]).toBeCloseTo(0.19);
});

it("fits both axles to the drawn asphalt instead of the lower route sample", () => {
  const { place, grade, bank, surface, draw } = street();

  const { geometry } = buildStreets({
    roads: [
      {
        paint: true,
        rows: [
          0, 0, 0, -40, 60, 100, 140, 0, 1, 1000, 0, 0, -40, 1060, 1100, 1140,
          1000, 1,
        ],
      },
    ],
    tracks: [],
    corners: [],
  });

  surface.add(geometry);
  draw(5);
  expect(place[1]).toBeCloseTo(6 * 1.15 + 0.19 + 0.013);
  expect(grade[0]).toBeCloseTo(0.115);
  expect(bank[0]).toBeCloseTo(0.115);
  geometry.dispose();
  expect(surface.height(50, 0, -1)).toBe(-1);
});

it("queues across a tile seam at a stopped bus, then pulls away without jumping", () => {
  const { place, shape, glow, buses, draw, travel } = street();
  buses.add(60, 0.19, 0, 1, 0, 12.5, 2.5);

  for (let i = 1; i <= 160; i++) {
    expect(draw(i / 20)).toBe(1);
    expect(place[0] + shape[0] / 2).toBeLessThan(60 - 6.25);
  }

  expect(place[0]).toBeCloseTo(49.45, 0);
  expect(glow[1]).toBeGreaterThan(0.5);
  expect(travel[0]).toBeCloseTo(place[0] - 0.5);
  buses.count = 0;
  let prev = place[0];

  for (let i = 161; i < 200; i++) {
    expect(draw(i / 20)).toBe(1);
    expect(place[0] - prev).toBeLessThan(0.6);
    prev = place[0];
  }

  expect(place[0]).toBeGreaterThan(52);
  expect(travel[0]).toBeCloseTo(place[0] - 0.5);
});

it("ignores adjacent and elevated buses and never draws a car inside a newly loaded bus", () => {
  const { buses, draw, place } = street();
  buses.add(50, 0, 3, 1, 0, 12.5, 2.5);
  buses.add(50, 7, 0, 1, 0, 12.5, 2.5);
  expect(draw(5)).toBe(1);
  expect(place[0]).toBe(50);
  buses.add(50, 0, 0, 1, 0, 12.5, 2.5);
  expect(draw(5.01)).toBe(0);
});

it("rechecks a missed green after a bus delay, then releases the car on green", () => {
  const queue = new StreetQueue();
  const buses = new BusPositions();
  const gates = [4000, 0];
  buses.add(11, 0, 0, 1, 0, 12.5, 2.5);
  let ms = 3000;

  for (let i = 0; i <= 220; i++) {
    const seconds = 13 + i * 0.1;

    if (i === 10) buses.count = 0;
    queue.begin(seconds, buses, 0, 0);
    const nominal = 3000 + i * 100;
    ms = queue.time(0.25, nominal, gates);
    queue.follow(0.25, nominal, ms, 0, 0, 0, Math.PI / 2, 4.6, 1.86);

    if (seconds >= 18 && seconds < 30) expect(ms).toBe(4000);
  }

  expect(ms).toBeGreaterThan(4000);
});

it("falls through full vehicle batches in order before growing the last draw", () => {
  const n = 192 + 2048 + 2048 + 1;
  const fleet = vehicleLod(n);
  const place = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
  const shape = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
  const grade = new InstancedBufferAttribute(new Float32Array(n), 1);
  const models = new Uint8Array(n);
  const zero = new Float32Array(n);

  for (const model of [passengerModel(0), freightModel(0), freightModel(0.7)]) {
    const vehicle = vehicles[model];
    models.fill(model);

    for (let i = 0; i < n; i++) shape.setXYZW(i, vehicle.length, 0, 0, 1);
    fleet.draw(
      n,
      new Vector3(0, 1, 0),
      place,
      shape,
      grade,
      models,
      zero,
      zero
    );

    const visible = fleet.group.children.filter(
      (o): o is InstancedMesh =>
        o instanceof InstancedMesh && o.visible && !o.castShadow
    );

    expect(visible.map((batch) => batch.count)).toEqual(
      vehicle.name === "RAV4" ? [192, 2048, 2048, 1] : [192, 2048, 2049]
    );
  }

  fleet.dispose();
});

it("grows the last vehicle batch without losing retained transforms or paint", () => {
  const capacity = 4100;
  const fleet = vehicleLod(capacity);
  const place = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const shape = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const grade = new InstancedBufferAttribute(new Float32Array(capacity), 1);
  const models = new Uint8Array(capacity);
  const zero = new Float32Array(capacity);
  const eye = new Vector3(0, 50000, 0);

  const draw = (pass: "near" | "distant", start: number, n: number) =>
    fleet.draw(
      n,
      eye,
      place,
      shape,
      grade,
      models,
      zero,
      zero,
      undefined,
      undefined,
      undefined,
      pass,
      start
    );

  for (const model of [freightModel(0.7), passengerModel(0)]) {
    models.fill(model);

    for (let i = 0; i < capacity; i++) {
      place.setXYZW(i, i, 0, 0, 0);
      shape.setXYZW(i, vehicles[model].length, 0, 0, i === 0 ? 0.5 : 1);
    }

    draw("distant", 0, 2048);
    draw("near", 2048, 2048);
    // The next frame reuses the prefix and overflows twice.
    place.setX(0, -1);
    draw("near", 2048, capacity);

    const visible = fleet.group.children.filter(
      (o): o is InstancedMesh =>
        o instanceof InstancedMesh && o.visible && !o.castShadow
    );

    expect(visible).toHaveLength(1);
    const [mesh] = visible;
    expect(mesh.count).toBe(capacity);
    expect(mesh.geometry.getAttribute("paint").getX(0)).toBeCloseTo(0.5 ** 2.2);

    for (const i of [0, 2047, 2048, 4096, 4099])
      expect(mesh.instanceMatrix.getComponent(i, 12)).toBe(i);
    draw("near", 2048, 2049);
    expect(mesh.count).toBe(2049);
  }

  fleet.dispose();
});
