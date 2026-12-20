import { Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import {
  LightGrid,
  HEAD,
  POLE,
  WINDOW,
} from "../../src/components/scene/air/localLights";
import { fogStrength } from "../../src/components/scene/air/fogBanks";
import {
  openings,
  windowSpill,
} from "../../src/components/scene/buildings/windowSpill";
import { ABOVE_GROUND } from "../../src/components/scene/buildings/decode";
import {
  WINDOWLESS_SEED,
  OCCUPANCY_OFFSET,
} from "../../src/components/scene/buildings/seed";
import { shaderHash } from "../../src/components/scene/shaderHash";

describe("nearby lights", () => {
  it("bins a forward beam, removes the previous frame and bounds the list", () => {
    const grid = new LightGrid();
    grid.begin(new Vector3(-0.1, 0, 0), true);

    const at = (x: number, z: number) => {
      const index =
        ((Math.floor(z / 5) - grid.corner.y) * 64 +
          Math.floor(x / 5) -
          grid.corner.x) *
        4;

      return Array.from(grid.data.subarray(index, index + 4));
    };

    grid.add(HEAD, 0, 0.7, 0, 0, 1, 0, 1);
    expect(at(0, 20)).toEqual([1, 0, 0, 0]);
    expect(at(0, -15)[0]).toBe(0);
    expect(at(22, 5)[0]).toBe(0);
    expect(grid.moving).toBe(true);
    grid.begin(new Vector3(), true);
    expect(grid.moving).toBe(false);
    expect(at(0, 20)[0]).toBe(0);

    for (let i = 1; i <= 6; i++) grid.add(POLE, 0, 8, 0, 0, 0, 0, i);
    expect(at(0, 0)).toEqual([6, 5, 4, 3]);
    grid.add(WINDOW, 0, 7, 120, 0, 1, 0, 1);
    expect(grid.count).toBe(6);
    grid.begin(new Vector3(), false);
    grid.add(HEAD, 0, 0, 0, 0, 1, 0, 1);
    expect(grid.count).toBe(0);
    expect(at(0, 0)[0]).toBe(0);
  });

  it("counts a pane crossing two triangles just once and follows its occupancy", () => {
    let seed = 0;

    while (shaderHash(seed + OCCUPANCY_OFFSET) < 0.6) seed++;

    const height = (v: number) =>
      Math.round(((v - ABOVE_GROUND.min) / ABOVE_GROUND.range) * 65535);

    const quad = (code: number, raw = seed) => ({
      position: new Float32Array([0, 0, 0, 3, 0, 0, 3, 3.4, 0, 0, 3.4, 0]),
      index: new Uint16Array([0, 1, 2, 2, 3, 0]),
      extra: new Uint16Array(
        [0, 1, 3, 2].flatMap((c) => [
          height(c >> 1 ? 3.4 : 0),
          raw,
          code === 1 ? height(c >> 1 ? 3.4 : 0) : 8 * 23 + c,
          code,
        ])
      ),
    });

    expect(openings(quad(1))).toHaveLength(8);
    expect(openings(quad(0))).toHaveLength(0);
    expect(openings(quad(255))).toHaveLength(0);
    expect(openings(quad(1, WINDOWLESS_SEED + seed))).toHaveLength(0);
    const panel = quad(254);
    const points = openings(panel);
    expect(points).toHaveLength(8);
    expect(points[5]).toBe(
      Math.fround(
        shaderHash(
          Math.fround(100023 + Math.fround(shaderHash(seed * 128) * 1e6))
        )
      )
    );
    const grid = new LightGrid();
    grid.begin(new Vector3(), true);
    windowSpill(grid, panel, () => panel, 1, 0);
    expect(grid.count).toBe(0);
    windowSpill(grid, panel, () => panel, 1, 1);
    expect(grid.count).toBe(1);
    const first = 4096 * 4 + 8;
    expect(grid.data[first + 1]).toBeCloseTo(1.7);
    expect(grid.data[first + 3]).toBe(WINDOW);
    expect(grid.data[first + 7]).toBeCloseTo(points[7]);
  });
});

it("restricts automatic fog to damp low visibility and shelters the valley from wind", () => {
  const still = {
    time: "",
    cloudCover: 0,
    cloudBase: null,
    visibility: 2000,
    humidity: 1,
    precipitation: 0,
    wind: { speed: 0, direction: 0 },
    windAloft: { speed: 0, direction: 0 },
  };

  expect(fogStrength(still, null)).toEqual([1, 1]);
  expect(
    fogStrength({ ...still, wind: { speed: 6, direction: 0 } }, null)
  ).toEqual([6 / 7, 0]);
  expect(fogStrength({ ...still, humidity: 0.75 }, null)).toEqual([0, 0]);
  expect(fogStrength({ ...still, visibility: 12000 }, null)).toEqual([0, 0]);
  expect(fogStrength({ ...still, precipitation: 4 }, null)).toEqual([0, 0]);
  expect(fogStrength(still, "sea")).toEqual([1, 0]);
  expect(fogStrength(still, "valley")).toEqual([0, 1]);
  expect(fogStrength(still, "off")).toEqual([0, 0]);
});
