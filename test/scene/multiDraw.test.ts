import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BufferGeometry,
  IndirectStorageBufferAttribute,
  InstancedBufferGeometry,
  WebGPUBackend,
} from "three/webgpu";
import {
  drawDirectly,
  DrawList,
  InstanceRuns,
  RangePool,
} from "../../src/components/scene/multiDraw";

describe("RangePool", () => {
  it("gives out runs first fit, end to end", () => {
    const pool = new RangePool(100);
    expect(pool.allocate(30)).toBe(0);
    expect(pool.allocate(30)).toBe(30);
    expect(pool.allocate(30)).toBe(60);
    expect(pool.allocate(30)).toBeNull();
    expect(pool.used).toBe(90);
  });

  it("reuses a run given back, and merges neighbours", () => {
    const pool = new RangePool(100);
    const a = pool.allocate(20)!;
    const b = pool.allocate(20)!;
    const c = pool.allocate(20)!;
    pool.release(b, 20);
    expect(pool.allocate(10)).toBe(20);
    pool.release(20, 10);
    pool.release(a, 20);
    pool.release(c, 20);
    // All of it free again, in one run.
    expect(pool.used).toBe(0);
    expect(pool.allocate(100)).toBe(0);
  });

  it("grows into a run that joins the free tail", () => {
    const pool = new RangePool(50);
    pool.allocate(40);
    expect(pool.allocate(30)).toBeNull();
    pool.grow(100);
    expect(pool.allocate(30)).toBe(40);
    expect(pool.allocate(30)).toBe(70);
    expect(pool.used).toBe(100);
  });

  it("grows a full pool", () => {
    const pool = new RangePool(10);
    pool.allocate(10);
    pool.grow(20);
    expect(pool.allocate(10)).toBe(10);
  });

  it("gives an empty run nothing", () => {
    const pool = new RangePool(0);
    expect(pool.allocate(0)).toBe(0);
    expect(pool.allocate(1)).toBeNull();
  });
});

describe("DrawList", () => {
  it.each([true, false])(
    "orders only the offsets by distance (indexed %s)",
    (indexed) => {
      const list = new DrawList(4, indexed);
      const geometry = new InstancedBufferGeometry();
      const stride = indexed ? 20 : 16;
      list.attach(geometry);
      list.begin();
      list.push(0, 6, 64, 7, 900);
      list.push(0, 6, 128, 0, 1);
      list.push(0, 6, 256, 4, 100);
      list.push(0, 6, 512, 5, 100);
      const args = list.attribute.array.slice();
      expect(list.end()).toBe(3);
      expect(geometry.indirectOffset).toEqual([stride, 2 * stride, 0]);
      expect(list.attribute.array).toEqual(args);
      expect(list.instancesIn(512, 16)).toBe(5);
      expect(list.instancesIn(128, 16)).toBe(0);

      list.begin();
      list.push(0, 6, 64, 7);
      list.push(0, 6, 256, 4);
      list.end();
      expect(geometry.indirectOffset).toEqual([0, stride]);
      expect(list.instancesIn(512, 16)).toBe(0);
    }
  );

  it("writes each draw's indices and instances, and points the geometry at them", () => {
    const list = new DrawList(4);
    const geometry = new InstancedBufferGeometry();
    list.attach(geometry);
    list.begin();
    list.push(0, 36, 100, 7);
    list.push(36, 18, 300, 0); // none: skipped
    list.push(36, 18, 500, 3);
    expect(list.end()).toBe(2);

    const args = list.attribute.array;
    expect([...args.subarray(0, 10)]).toEqual([
      36, 7, 0, 0, 100, 18, 3, 36, 0, 500,
    ]);
    expect(geometry.indirectOffset).toEqual([0, 20]);
    expect(geometry.instanceCount).toBe(1);
    // Only the draws written are sent.
    expect(list.attribute.updateRanges).toEqual([{ start: 0, count: 10 }]);
  });

  it("starts over each frame, and says when it's full", () => {
    const list = new DrawList(1);
    list.attach(new BufferGeometry());
    list.begin();
    expect(list.push(0, 3, 0, 1)).toBe(true);
    expect(list.push(0, 3, 1, 1)).toBe(false);
    expect(list.end()).toBe(1);
    list.begin();
    expect(list.end()).toBe(0);
  });

  it("writes four u32s a draw for a geometry with no index", () => {
    const list = new DrawList(4, false);
    const geometry = new BufferGeometry();
    list.attach(geometry);
    list.begin();
    list.push(600, 90, 0, 1);
    list.push(30, 12, 0, 1);
    expect(list.end()).toBe(2);

    // Vertex count, instances, first vertex, first instance.
    expect([...list.attribute.array.subarray(0, 8)]).toEqual([
      90, 1, 600, 0, 12, 1, 30, 0,
    ]);
    expect(geometry.indirectOffset).toEqual([0, 16]);
    expect(list.attribute.updateRanges).toEqual([{ start: 0, count: 8 }]);
  });
});

it("joins consecutive instance ranges only across matching geometry", () => {
  const runs = new InstanceRuns(6);
  const geometry = new InstancedBufferGeometry();
  runs.attach(geometry);

  const frame = () => {
    runs.begin();
    runs.append(0, 6, 4, 2);
    runs.append(0, 6, 6, 3);
    runs.append(0, 6, 10, 1);
    runs.append(6, 6, 11, 3);
    runs.append(6, 12, 14, 1);
    runs.append(6, 12, 15, 2);

    return runs.end();
  };

  expect(frame()).toBe(4);
  expect(geometry.indirectOffset).toEqual([0, 20, 40, 60]);
  expect([...runs.attribute.array.subarray(0, 20)]).toEqual([
    6, 5, 0, 0, 4, 6, 1, 0, 0, 10, 6, 3, 6, 0, 11, 12, 3, 6, 0, 14,
  ]);
  const version = runs.attribute.version;
  frame();
  expect(runs.attribute.version).toBe(version);
});

it.each([true, false])(
  "keeps pending changes through skipped passes and resends a regrown tail (indexed %s)",
  (indexed) => {
    const list = new DrawList(3, indexed);
    const stride = list.attribute.itemSize;

    const draw = (...starts: number[]) => {
      list.begin();

      for (const first of starts) list.push(first, 3, 0, 1);
      list.end();
    };

    draw(0, 3, 6);
    list.attribute.clearUpdateRanges();
    const version = list.attribute.version;
    draw(0, 3, 6);
    expect(list.attribute.version).toBe(version);
    draw(0, 9, 6);
    expect(list.attribute.updateRanges).toEqual([
      { start: stride, count: stride * 2 },
    ]);
    draw(0, 9, 12);
    expect(list.attribute.updateRanges).toEqual([
      { start: stride, count: stride * 2 },
    ]);
    draw(0);
    draw(0, 9);
    expect(list.attribute.updateRanges).toEqual([
      { start: stride, count: stride },
    ]);
    list.attribute.clearUpdateRanges();
    draw(0, 9, 12);
    expect(list.attribute.updateRanges).toEqual([
      { start: stride * 2, count: stride },
    ]);
  }
);

it("combines adjacent tree patches while keeping sort distances and tile counts", () => {
  const runs = new InstanceRuns(4);
  const geometry = new InstancedBufferGeometry();
  runs.attach(geometry);
  runs.begin();
  runs.append(0, 6, 0, 6, 32);
  runs.append(0, 6, 6, 2, 32);
  runs.append(0, 6, 8, 7, 16);
  runs.append(0, 6, 20, 3, 16);
  expect(runs.end()).toBe(3);
  expect(geometry.indirectOffset).toEqual([20, 40, 0]);
  expect(runs.instancesIn(0, 4)).toBe(4);
  expect(runs.instancesIn(4, 16)).toBe(11);
  expect(runs.instancesIn(15, 5)).toBe(0);
});

describe("drawDirectly", () => {
  beforeEach(() => vi.stubGlobal("location", { search: "" }));
  afterEach(() => vi.unstubAllGlobals());

  /** three's own backend, with no GPU, and what a pass was asked to draw. */
  function pass(
    indexed: boolean,
    indirect: IndirectStorageBufferAttribute,
    offsets: number[]
  ) {
    // SAFETY: three's internals: its real draw, given the least it reads.
    const backend = new WebGPUBackend() as any;
    vi.spyOn(backend, "get").mockReturnValue({ buffer: "the GPU's" });
    const undo = drawDirectly({ backend });
    const drawn: unknown[] = [];

    class Encoder {
      setPipeline() {}
      setIndexBuffer() {}
      draw = (...a: number[]) => drawn.push(["draw", ...a]);
      drawIndexed = (...a: number[]) => drawn.push(["drawIndexed", ...a]);
      drawIndirect(_: string, at: number) {
        drawn.push(["drawIndirect", at]);
      }
      drawIndexedIndirect(_: string, at: number) {
        drawn.push(["drawIndexedIndirect", at]);
      }
    }

    const encoder = new Encoder();

    const draw = () =>
      backend._draw(
        {
          object: {},
          material: {},
          context: {},
          getIndex: () => (indexed ? { array: new Uint32Array(1) } : null),
          getIndirect: () => indirect,
          getIndirectOffset: () => offsets,
        },
        { update() {} },
        {},
        {},
        [],
        [],
        { vertexCount: 1, instanceCount: 1, firstVertex: 0 },
        encoder,
        { attributes: [], bindingGroups: [] }
      );

    return { draw, drawn, undo };
  }

  it("has three make a list's draws itself, nearest first", () => {
    const list = new DrawList(4);
    const geometry = new BufferGeometry();
    list.attach(geometry);
    list.begin();
    list.push(12, 36, 100, 7, 50, -3);
    list.push(60, 18, 300, 2, 10);
    list.end();
    // SAFETY: DrawList gives a geometry a list of offsets.
    const offsets = geometry.indirectOffset as number[];
    const { draw, drawn, undo } = pass(true, list.attribute, offsets);
    draw();
    draw();

    const once = [
      ["drawIndexed", 18, 2, 60, 0, 300],
      ["drawIndexed", 36, 7, 12, -3, 100],
    ];

    expect(drawn).toEqual([...once, ...once]);
    drawn.length = 0;
    undo();
  });

  it("does so for a geometry with no index", () => {
    const list = new DrawList(4, false);
    list.begin();
    list.push(600, 90, 5, 1);
    list.end();
    const { draw, drawn } = pass(false, list.attribute, [0]);
    draw();
    expect(drawn).toEqual([["draw", 90, 1, 600, 5]]);
  });

  it("leaves draws the GPU may have written to be indirect", () => {
    const args = new IndirectStorageBufferAttribute(new Uint32Array(5), 5);
    const { draw, drawn } = pass(true, args, [0]);
    draw();
    expect(drawn).toEqual([["drawIndexedIndirect", 0]]);
  });
});
