import { expect, it } from "vitest";
import { InstancedBufferAttribute } from "three/webgpu";
import { uploadPatches } from "../../src/components/scene/terrain/patchUpload";

function patches() {
  const origin = new InstancedBufferAttribute(new Float32Array(16), 4);
  const uv = new InstancedBufferAttribute(new Float32Array(16), 4);

  const nodes = [0, 1, 2, 3].map((slot) => ({
    originX: 0.1 + slot,
    originZ: 3,
    size: 8,
    level: 12,
    slot,
    u0: 0.5,
    v0: 0,
    uvScale: 0.25,
  }));

  uploadPatches(nodes, origin, uv);
  origin.clearUpdateRanges();
  uv.clearUpdateRanges();

  return { origin, uv, nodes };
}

it("keeps rounded values and the unused tail over a shrinking and growing draw", () => {
  const { origin, uv, nodes } = patches();
  uploadPatches(nodes.slice(0, 2), origin, uv);
  uploadPatches([], origin, uv);
  uploadPatches(nodes, origin, uv);
  expect(origin.updateRanges).toEqual([]);
  expect(uv.updateRanges).toEqual([]);
  expect(origin.version).toBe(1);
  expect(uv.version).toBe(1);
});

it("uploads only the span of slots that changed, preserving a pending UV write", () => {
  const { origin, uv, nodes } = patches();
  nodes[1].uvScale = 0.5;
  uploadPatches(nodes, origin, uv);
  expect(origin.updateRanges).toEqual([]);
  nodes[1].slot = 10;
  nodes[3].slot = 12;
  uploadPatches(nodes, origin, uv);
  expect(origin.updateRanges).toEqual([{ start: 4, count: 12 }]);
  expect(uv.updateRanges).toEqual([{ start: 4, count: 4 }]);
  expect(uv.version).toBe(2);
  expect(Array.from(uv.array.slice(4, 8))).toEqual([0.5, 0, 0.5, 12]);
  expect(origin.getW(1)).toBe(10);
  expect(origin.getW(3)).toBe(12);
});
