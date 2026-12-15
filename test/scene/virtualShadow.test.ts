import { Box3, Vector3 } from "three/webgpu";
import { CardTiles, changedCards } from "../../src/components/scene/vsm/trees";
import { afterEach, describe, expect, it } from "vitest";
import { BLOCK, layout, TRIANGLES } from "../../src/components/scene/vsm/pages";

describe("the virtual shadow geometry buffer", () => {
  it("copies enclosing words and preserves odd offsets for 16-bit indices", () => {
    const src = new Uint16Array([99, 3, 1, 2, 1, 3, 0, 99]);
    const plan = layout(4, 1, 6, false);
    const copy = new Uint16Array(plan.blocks * BLOCK * 2);
    copy.set(
      src.subarray(
        plan.sourceWord * 2,
        (plan.sourceWord + plan.indexWords) * 2
      ),
      plan.indexStart * 2
    );
    expect(copy.slice(plan.index, plan.index + 6)).toEqual(src.slice(1, 7));
    expect(plan.indexWords).toBe(4);
  });

  it("keeps wide indices in whole words", () => {
    expect(layout(10, 7, 12, true)).toMatchObject({
      indexStart: 30,
      sourceWord: 7,
      index: 30,
      indexWords: 12,
      clusters: 1,
    });
  });

  it("gives a final partial cluster its own box without crossing tile boundaries", () => {
    for (const wide of [true, false]) {
      for (const offset of [0, 1]) {
        for (const triangles of [
          1,
          TRIANGLES - 1,
          TRIANGLES,
          TRIANGLES + 1,
          45429,
        ]) {
          const shape = layout(3, offset, triangles * 3, wide);
          expect(shape.clusters).toBe(Math.ceil(triangles / TRIANGLES));
          expect(shape.blocks).toBeGreaterThanOrEqual(shape.clusters);
          expect(shape.indexStart + shape.indexWords).toBeLessThanOrEqual(
            shape.blocks * BLOCK
          );
        }
      }
    }
  });
});

describe("cached tree card shadows", () => {
  const box = new Box3(new Vector3(1, 2, 3), new Vector3(4, 5, 6));
  const data = new Uint16Array(8);

  afterEach(() => changedCards.clear());

  it("tracks streamed, thinned and removed tiles without redoing an unchanged tile", () => {
    const cards = new CardTiles();
    const scratch = box.clone();
    cards.add("A", data, 1, scratch);
    cards.end();
    scratch.makeEmpty();
    expect(changedCards.get("A")).toEqual(box);
    changedCards.clear();
    cards.add("A", data, 1, box);
    cards.end();
    expect(changedCards.size).toBe(0);
    cards.add("A", data, 2, box);
    cards.end();
    expect(changedCards.get("A")).toEqual(box);
    changedCards.clear();
    cards.add("A", data.slice(), 2, box);
    cards.end();
    expect(changedCards.get("A")).toEqual(box);
    changedCards.clear();
    cards.end();
    expect(changedCards.get("A")).toEqual(box);
  });

  it("retains pending removals until a shadow tick and invalidates on atlas replacement", () => {
    const cards = new CardTiles();
    cards.add("A", data, 1, box);
    cards.end();
    changedCards.clear();
    cards.end();
    cards.add("B", data, 1, box);
    cards.end();
    expect([...changedCards.keys()]).toEqual(["A", "B"]);
    changedCards.clear();
    cards.invalidate();
    expect([...changedCards.keys()]).toEqual(["B"]);
  });
});
