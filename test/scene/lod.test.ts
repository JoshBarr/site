import { expect, it } from "vitest";
import { compileLOD } from "../../src/components/scene/assets/lod";
import { featureLOD } from "../../src/components/scene/assets/featureLOD";

it("preserves the side of each projected cut in both units and with hysteresis", () => {
  const lod = compileLOD([
    { kind: "mesh", id: "body", minPixels: 96 },
    { kind: "mesh", id: "simple", minPixels: 22, includeMin: true },
    { kind: "mesh", id: "shared" },
  ]);

  expect(lod.thresholds).toEqual([22, 96]);
  expect(lod.selectPixels(96)).toBe("simple");
  expect(lod.selectPixels(22)).toBe("simple");
  expect(lod.selectPixels(21.99)).toBe("shared");
  const metres = 0.17;
  expect(lod.selectExtent(96 * metres, metres)).toBe("simple");
  expect(lod.selectExtent(22 * metres, metres)).toBe("simple");
  expect(lod.selectExtent(5, 0)).toBe("body");
  const hold = lod.withHysteresis(1);
  expect(hold(23, "shared")).toBe("simple");
  expect(hold(21, "simple")).toBe("simple");
  expect(hold(20.99, "simple")).toBe("shared");
  expect(lod.meshDistance(5, 1200)).toBe(Infinity);
  expect(() =>
    compileLOD([{ kind: "mesh", id: "only", includeMin: true }])
  ).toThrow(RangeError);
});

it("inverts the final mesh cut independently of a later card cull", () => {
  const lod = compileLOD([
    { kind: "mesh", id: "full", minPixels: 100 },
    { kind: "mesh", id: "simple", minPixels: 20 },
    { kind: "impostor", id: "card", minPixels: 1 },
    { kind: "cull", id: "hidden" },
  ]);

  expect(lod.meshDistance(5, 1200)).toBe(300);
  expect(lod.selectExtent(5, 299 / 1200)).toBe("simple");
  expect(lod.selectExtent(5, 300 / 1200)).toBe("card");
  const shaft = featureLOD({ minDevicePixels: 0.5, maxDistance: 1200 });
  expect(shaft.reach(0.164, 1000)).toBe(328);
  expect(shaft.reach(0.164, 2000)).toBe(656);
  expect(shaft.reach(0.164, 4000)).toBe(1200);

  for (const value of [-1, 0, NaN, Infinity]) {
    expect(() => featureLOD({ minDevicePixels: value })).toThrow(RangeError);
    expect(() =>
      featureLOD({ minDevicePixels: 1, maxDistance: value })
    ).toThrow(RangeError);
  }
});

it("falls through to cheaper representations at equality in CSS pixels", () => {
  const { selectPixels } = compileLOD([
    { kind: "mesh", id: "detailed", minPixels: 100 },
    { kind: "mesh", id: "simple", minPixels: 25 },
    { kind: "impostor", id: "card", minPixels: 1 },
    { kind: "cull", id: "hidden" },
  ]);

  expect(selectPixels(100.01)).toBe("detailed");
  expect(selectPixels(100)).toBe("simple");
  expect(selectPixels(25)).toBe("card");
  expect(selectPixels(1)).toBe("hidden");
});

it("supports ordered mesh cuts with a terminal mesh or a cull", () => {
  const single = compileLOD([{ kind: "mesh", id: "only" }]);
  expect(single.selectPixels(0)).toBe("only");
  expect(single.select(2_000, 0.01)).toBe("only");
  expect(single.meshReach).toBe(Infinity);

  const allMeshes = compileLOD([
    { kind: "mesh", id: "near", minPixels: 25 },
    { kind: "mesh", id: "far" },
  ]);

  expect(allMeshes.selectPixels(0)).toBe("far");

  const lod = compileLOD([
    { kind: "mesh", id: "near", maxMetresPerPixel: 0.05, maxDistance: 20 },
    { kind: "mesh", id: "far", maxDistance: 50 },
    { kind: "cull", id: "hidden" },
  ]);

  expect(lod.meshReach).toBe(50);
  expect(lod.select(19, 0.001)).toBe("near");
  expect(lod.select(19, 0.01)).toBe("far");
  expect(lod.selectSquared(20 ** 2, 0.001, 2)).toBe("far");
  expect(lod.selectSquared(50 ** 2, 0.001, 2)).toBe("hidden");
});

it("holds the previous view's request through projected size jitter", () => {
  const lod = compileLOD([
    { kind: "mesh", id: "close", minPixels: 100 },
    { kind: "mesh", id: "low", minPixels: 50 },
    { kind: "impostor", id: "card" },
  ]);

  const stable = lod.withHysteresis(2);
  expect(stable(50)).toBe("card");
  expect(stable(51)).toBe("low");
  expect(stable(52, "card")).toBe("card");
  expect(stable(52.01, "card")).toBe("low");
  expect(stable(49, "low")).toBe("low");
  expect(stable(48, "low")).toBe("card");
  expect(stable(100, "close")).toBe("close");
  expect(stable(100, "card")).toBe("low");
  expect(stable(104, "card")).toBe("close");
  expect(stable(20, "close")).toBe("card");
  expect(stable(100)).toBe("low");
  expect(lod.withHysteresis(0)(50, "low")).toBe(lod.selectPixels(50));

  for (const margin of [-1, 50, Infinity, NaN])
    expect(() => lod.withHysteresis(margin)).toThrow(RangeError);
});

it("rejects missing, unreachable or ambiguous cuts at definition time", () => {
  const near = { kind: "mesh", id: "near", minPixels: 100 } as const;
  const card = { kind: "impostor", id: "card", minPixels: 5 } as const;
  const far = { kind: "mesh", id: "far" } as const;
  const hidden = { kind: "cull", id: "hidden" } as const;

  expect(() => compileLOD([])).toThrow(RangeError);
  expect(() => compileLOD([card, hidden])).toThrow(RangeError);
  expect(() => compileLOD([near, card, far])).toThrow(RangeError);
  expect(() => compileLOD([near, hidden, far])).toThrow(RangeError);
  expect(() => compileLOD([near, card])).toThrow(RangeError);
  expect(() => compileLOD([far, hidden])).toThrow(RangeError);
  expect(() => compileLOD([near, { ...far, id: near.id }])).toThrow(RangeError);

  for (const minPixels of [0, -1, NaN, Infinity, 100, 101])
    expect(() => compileLOD([near, { ...card, minPixels }, hidden])).toThrow(
      RangeError
    );

  expect(() =>
    compileLOD([
      { kind: "mesh", id: "near", maxDistance: 50 },
      { kind: "mesh", id: "far", maxDistance: 20 },
      hidden,
    ])
  ).toThrow(RangeError);
});
