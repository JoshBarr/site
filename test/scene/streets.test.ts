import { Frustum, Vector3 } from "three/webgpu";
import { expect, it } from "vitest";
import { journeys, network } from "../../scripts/traffic/street_routes.mjs";
import {
  buildStreets,
  placeCars,
} from "../../src/components/scene/traffic/streets";

it("offsets each direction to its left and never reverses a one-way street", async () => {
  const ways = [
    {
      width: 10,
      path: [
        [0, 0],
        [1000, 0],
      ],
    },
    {
      width: 10,
      one: true,
      path: [
        [1000, 0],
        [1000, 500],
      ],
    },
  ];

  const { edges } = network(ways);
  expect(edges).toHaveLength(3);
  const paths: number[][][] = [];
  await journeys(
    edges,
    async () => 0,
    (samples: number[][]) => paths.push(samples)
  );
  expect(paths.some((p) => p[0][1] === -15 && p.at(-1)![1] === 5000)).toBe(
    true
  );
  expect(paths.some((p) => p[0][1] === 15 && p.at(-1)![0] === 0)).toBe(true);
  expect(paths.some((p) => p.some((sample) => sample[4] === 1))).toBe(true);
});

it("leaves crossings disconnected without a shared OSM vertex", () => {
  const { nodes } = network([
    {
      width: 7,
      path: [
        [-10, 0],
        [10, 0],
      ],
    },
    {
      width: 7,
      path: [
        [0, -10],
        [0, 10],
      ],
    },
  ]);

  expect(nodes.size).toBe(4);
});

it("draws upward-facing asphalt and interrupts lines at a junction", () => {
  const { geometry } = buildStreets({
    roads: [
      {
        paint: true,
        rows: [0, 0, 0, -50, 0, 0, 0, 0, 1, 50, 0, 0, -50, 0, 0, 0, 50, 0],
      },
    ],
    tracks: [],
    corners: [],
  });

  expect(geometry.getAttribute("normal").getY(0)).toBeCloseTo(1);
  expect(geometry.getAttribute("mark").getW(0)).toBe(0);
  expect(geometry.getAttribute("mark").getW(3)).toBe(-1);
});

it("keeps the edge lines off a street with kerbs, and its middle one on it", () => {
  const across = (kerbed: boolean) => {
    const { geometry } = buildStreets({
      roads: [
        {
          paint: true,
          kerbed,
          rows: [0, 0, 0, -50, 0, 0, 0, 0, 1, 50, 0, 0, -50, 0, 0, 0, 50, 1],
        },
      ],
      tracks: [],
      corners: [],
    });

    return [0, 1, 2].map((i) => geometry.getAttribute("mark").getX(i));
  };

  // Lines are at 0, 1 and 2 lanes from the left kerb.
  const [left, middle, right] = across(true);
  expect(left).toBeGreaterThan(0);
  expect(middle).toBe(1);
  expect(right).toBeLessThan(2);
  const open = across(false);
  expect(open[0]).toBeLessThan(0);
  expect(open[2]).toBeGreaterThan(2);
});

it("assigns a car to exactly one tile at a boundary, keeping pitch, braking and range", () => {
  const track = { phase: 0, period: 10000, count: 1 };
  const row = (x: number) => [x * 10, 0, x * 10, x * 100, 1];

  const halves = [0, 50].map((x) => ({
    ...track,
    points: [...row(x), ...row(x + 50)],
  }));

  const place = new Float32Array(8),
    shape = place.slice(),
    glow = place.slice(),
    grade = place.slice();

  const draw = (seconds: number, x = 0) =>
    placeCars(
      halves,
      seconds,
      new Vector3(x, 0, 0),
      new Frustum(),
      place,
      shape,
      glow,
      grade,
      0
    );

  for (const time of [4.99, 5, 5.01, 15]) {
    expect(draw(time)).toBe(1);
    expect(place[0]).toBeCloseTo((time % 10) * 10);
    expect(grade[0]).toBeCloseTo(0.115);
    expect(glow[1]).toBeGreaterThan(0);
  }

  expect(draw(5, 3000)).toBe(0);
});
