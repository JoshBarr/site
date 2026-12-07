import { beforeEach, describe, expect, it } from "vitest";
import { Vector3 } from "three/webgpu";
import {
  clearModelled,
  modelled,
  setModelled,
} from "../../src/components/scene/buildings/modelled";

// How far out every building's a model, for the terrain's painted footprints.

describe("setModelled", () => {
  const eye = new Vector3(10, 20, 30);

  beforeEach(clearModelled);

  it("starts with nothing modelled", () => {
    expect(modelled.within.value).toBe(0);
  });

  it("grows a step a frame, so the paint fades off", () => {
    setModelled(eye, 2500, 1 / 60);

    expect(modelled.within.value).toBeGreaterThan(0);
    expect(modelled.within.value).toBeLessThan(100);

    for (let i = 0; i < 120; i++) setModelled(eye, 2500, 1 / 60);

    expect(modelled.within.value).toBe(2500);
  });

  it("shrinks at once: a nearer tile has buildings left out", () => {
    for (let i = 0; i < 120; i++) setModelled(eye, 2500, 1 / 60);

    setModelled(eye, 900, 1 / 60);

    expect(modelled.within.value).toBe(900);
  });

  it("holds a reach when no tile leaves any out", () => {
    for (let i = 0; i < 6000; i++) setModelled(eye, Infinity, 1 / 60);

    expect(Number.isFinite(modelled.within.value)).toBe(true);
    expect(modelled.within.value).toBeGreaterThan(50_000);
  });

  it("keeps the camera it's measured from", () => {
    setModelled(eye, 2500, 1 / 60);

    expect(modelled.from.value.toArray()).toEqual([10, 20, 30]);
  });
});
