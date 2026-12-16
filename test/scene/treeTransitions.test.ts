import { MathUtils } from "three/webgpu";
import { expect, it } from "vitest";
import { compileTransitions } from "../../src/components/scene/assets/transitions";
import {
  treeDistances,
  treeTransitions,
} from "../../src/components/scene/trees/lod";

it("rejects overlapping mesh bands, duplicate IDs and invalid fades", () => {
  const card = { id: "card", startFraction: 0.8 };
  const first = { id: "a" };
  const second = { id: "b", fadeIn: [1, 2] } as const;
  expect(() =>
    compileTransitions([first, second, { id: "c", fadeIn: [1.5, 3] }], card)
  ).toThrow(/disjoint/);
  expect(() =>
    compileTransitions([first, { id: "b", fadeIn: [1, 1] }], card)
  ).toThrow(/disjoint/);
  expect(() =>
    compileTransitions([first, second], { ...card, id: "b" })
  ).toThrow(/unique/);
  expect(() =>
    compileTransitions([first], { ...card, startFraction: 1 })
  ).toThrow(/limit/);
  const one = compileTransitions([first], card);
  expect(one.coverage(0, 90, 100)).toBe(0.5);
  expect(one.coverage(1, 90, 100)).toBe(0.5);
});

it.each([
  [60, 200],
  [60, 100],
  [60, 125],
  [90, 100],
  [40, 60],
])(
  "preserves the packed renderer's dither intervals at treeclose=%i and treenear=%i",
  (close, near) => {
    const lod = treeTransitions(close);
    const { smoothstep } = MathUtils;
    const guard = (near + 1) ** 2;

    const samples = [
      0,
      close * 0.8,
      close,
      close * 1.8,
      close * 2,
      near * 0.84,
      near,
      near + 1,
    ];

    for (let d = 0; d <= 205; d += 0.5) samples.push(d);

    for (const d of samples) {
      const detail =
        smoothstep(d, close * 0.8, close) +
        smoothstep(d, close * 1.8, close * 2);

      const card = smoothstep(d, near * 0.84, near);

      const allowed = [
        d < close,
        d > close * 0.8 && d < close * 2,
        d > close * 1.8,
      ];

      const widths = lod.ranges.map((range, i) => {
        const low = Math.max(detail - i, card);
        const high = Math.min(detail - i + 1, 1);
        const admitted = range.admitsSquared(d * d, guard);
        expect(admitted).toBe(allowed[i] && d < near + 1);
        const width = lod.coverage(i, d, near);
        expect(width).toBeCloseTo(Math.max(0, high - low), 12);

        if (!admitted) expect(width).toBe(0);

        return width;
      });

      expect(lod.coverage(3, d, near)).toBeCloseTo(card, 12);
      expect(widths.reduce((sum, width) => sum + width, card)).toBeCloseTo(
        1,
        12
      );
    }
  }
);

it("preserves the runtime quality cap, including query fallbacks", () => {
  const quality = { nearDistance: 100, fullDistance: 2500 };

  const read = (query: string) =>
    treeDistances(new URLSearchParams(query), quality);

  expect(read("treenear=0")).toEqual({ near: 100, full: 2500 });
  expect(read("treenear=Infinity&treefull=-10")).toEqual({
    near: 100,
    full: 2500,
  });
  expect(read("treenear=180")).toEqual({ near: 180, full: 2500 });
  expect(read("treenear=180&treefull=90")).toEqual({ near: 90, full: 90 });
});
