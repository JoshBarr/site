import { Frustum, Vector3 } from "three/webgpu";
import { expect, it } from "vitest";
import {
  buildStreets,
  placeCars,
} from "../../src/components/scene/traffic/streets";

it("keeps eastbound cars north of the centreline and westbound cars south", () => {
  const { drivers, geometry } = buildStreets([
    {
      seed: 1,
      start: 0,
      length: 1000,
      width: 10,
      one: false,
      rows: [0, 0, 0, -50, 0, 0, 0, 10000, 0, 0, -50, 0, 0, 0],
    },
  ]);

  const positions = new Float32Array(drivers.length * 4);

  const shapes = positions.slice(),
    lights = positions.slice();

  const draw = (x: number) =>
    placeCars(
      drivers,
      123,
      new Vector3(x, 0, 0),
      new Frustum(),
      positions,
      shapes,
      lights,
      1
    );

  expect(draw(0)).toBe(drivers.length);
  expect(drivers.length).toBeGreaterThan(1);

  for (let i = 0; i < drivers.length; i++) {
    expect(positions[i * 4 + 2]).toBe(positions[i * 4 + 3] > 0 ? -1.5 : 1.5);
  }

  expect(draw(7000)).toBe(0);
  expect(geometry.getAttribute("normal").getY(0)).toBeCloseTo(1);
});

it("keeps the same cars on either side of a tile boundary", () => {
  const street = { seed: 31, width: 10, one: true, length: 1000 };
  const row = (x: number) => [x * 10, 0, 0, -50, 0, 0, 0];

  const whole = buildStreets([
    { ...street, start: 0, rows: [...row(0), ...row(500), ...row(1000)] },
  ]);

  const halves = [0, 500].map((start) =>
    buildStreets([
      { ...street, start, rows: [...row(start), ...row(start + 500)] },
    ])
  );

  const positions = new Float32Array(128);

  const draw = (parts: typeof halves, time: number) => {
    let n = 0;

    for (const part of parts) {
      n = placeCars(
        part.drivers,
        time,
        new Vector3(),
        new Frustum(),
        positions,
        new Float32Array(128),
        new Float32Array(96),
        0,
        n
      );
    }

    return positions
      .slice(0, n * 4)
      .filter((_, i) => i % 4 === 0)
      .sort();
  };

  for (const time of [0, 3, 16, 50, 150]) {
    expect(draw(halves, time)).toEqual(draw([whole], time));
  }
});
