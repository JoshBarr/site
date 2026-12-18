import { expect, it, vi } from "vitest";
import { ResidencyBudget } from "../../src/components/scene/world/budget";
import { WorldMemory } from "../../src/components/scene/world/memory";
import { Layer } from "../../src/components/scene/world/residency";

const MIB = 1024 * 1024;

it("leaves first paint alone, then applies the current quality profile", () => {
  const budget = new ResidencyBudget();
  budget.watch(Layer.Terrain, { retainedBytes: 120 * MIB });
  budget.begin(false, true, 0);
  expect(budget.canPreload).toBe(true);
  budget.begin(true, true, 0);
  expect(budget.canPreload).toBe(false);
  expect(budget.inspect(0)).toMatchObject({ limit: 112 * MIB, over: 8 * MIB });
  budget.begin(true, false, 0);
  expect(budget.canPreload).toBe(true);
  expect(budget.inspect(0).limit).toBe(256 * MIB);
});

it("pauses for a decode burst without evicting and resumes after headroom returns", () => {
  const budget = new ResidencyBudget(100);
  const memory = new WorldMemory(budget, false);
  const store = { retainedBytes: 99 * MIB, trim: vi.fn(() => 0) };
  const stop = memory.watch(Layer.Buildings, () => {}, store);
  const release = memory.hold(Layer.Trees, MIB);
  memory.begin(true, false);
  budget.trim();
  expect(budget.canPreload).toBe(false);
  expect(store.trim).not.toHaveBeenCalled();
  release();
  memory.begin(true, false);
  expect(budget.canPreload).toBe(false);
  store.retainedBytes -= 2 * MIB;
  memory.begin(true, false);
  expect(budget.canPreload).toBe(true);
  stop();
  expect(budget.inspect(0).retained).toBe(0);
});

it("credits actual backing bytes, shares a disposal limit and backs off at the fixed floor", () => {
  const budget = new ResidencyBudget(1);
  const stale = budget.watch(Layer.Terrain, { retainedBytes: 8 * MIB });
  budget.watch(Layer.Terrain, { retainedBytes: 2 * MIB });
  stale();
  const city = { retainedBytes: 100, trim: vi.fn(() => 0) };

  const trees = {
    retainedBytes: 400,
    trim: vi.fn((_bytes: number, count: number) => {
      const removed = Math.min(count, trees.retainedBytes / 100);
      trees.retainedBytes -= removed * 100;

      return removed;
    }),
  };

  budget.watch(Layer.Buildings, city);
  budget.watch(Layer.Trees, trees);
  budget.begin(true, false, 0);
  budget.trim();
  expect(trees.trim).toHaveBeenCalledWith(MIB + 500, 4);
  expect(budget.inspect(0)).toMatchObject({
    over: MIB + 100,
    released: { terrain: 0, buildings: 0, trees: 400 },
  });

  for (let i = 0; i < 24; i++) {
    budget.begin(true, false, 0);
    budget.trim();
  }

  expect(city.trim).toHaveBeenCalledTimes(2);
  expect(trees.trim).toHaveBeenCalledTimes(2);
});

it("passes only the remaining byte and disposal allowance to the next store", () => {
  const budget = new ResidencyBudget(1);

  const city = {
    retainedBytes: MIB,
    trim: () => {
      city.retainedBytes -= 20;

      return 1;
    },
  };

  const trees = { retainedBytes: 100, trim: vi.fn(() => 0) };
  budget.watch(Layer.Buildings, city);
  budget.watch(Layer.Trees, trees);
  budget.begin(true, false, 0);
  budget.trim();
  expect(trees.trim).toHaveBeenCalledWith(80, 3);
});
