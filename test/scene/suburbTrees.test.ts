// @vitest-environment node
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import list from "../../scripts/cities/wellington/suburbs/suburbs.json";
import { suburbAt } from "../../scripts/cities/wellington/suburbs/where";
import {
  goneFrom,
  goneTrees,
  isClear,
  suburbTrees,
  type Gone,
  type Row,
} from "../../scripts/trees/traced";
import { SPECIES } from "../../src/components/scene/trees/species";

const root = "scripts/cities/wellington/suburbs/";

const read = <T>(file: string) =>
  readdirSync(root)
    .filter((id) => existsSync([root, id, "/", file].join("")))
    .map((id): [string, T[]] => [
      id,
      JSON.parse(readFileSync([root, id, "/", file].join(""), "utf8")),
    ]);

const kinds = new Set<string>(SPECIES.map(({ name }) => name));

/** The ones that aren't as they should be, so a fault names itself. */
const wrong = <T>(rows: T[], right: (row: T) => boolean) =>
  rows.filter((row) => !right(row));

describe.each(read<Row>("trees.json"))("the trees put into %s", (id, rows) => {
  it("are in it, and it's a suburb", () => {
    expect(Object.keys(list.suburbs)).toContain(id);
    expect(wrong(rows, ([e, n]) => suburbAt(e, n) === id)).toEqual([]);
  });

  it("are of kinds there are, and the size of trees", () => {
    expect(wrong(rows, (row) => kinds.has(row[5]))).toEqual([]);

    expect(
      wrong(
        rows,
        ([, , ground, height, radius]) =>
          ground > 0 &&
          ground < 500 &&
          height >= 2 &&
          height < 40 &&
          radius >= 0.5 &&
          radius <= 12 &&
          radius <= height
      )
    ).toEqual([]);
  });

  it("each have their own place", () => {
    const places = new Set(rows.map(([e, n]) => e + "_" + n));

    expect(places.size).toBe(rows.length);
  });
});

it.each(read<Gone>("gone.json"))(
  "only clears trunks in %s, one at a time",
  (id, rows) => {
    expect(wrong(rows, ([e, n]) => suburbAt(e, n) === id)).toEqual([]);
    expect(wrong(rows, ([, , r]) => r > 0 && r <= 20)).toEqual([]);
  }
);

/** The ones in the parks' plans. */
const planted = readdirSync(root)
  .filter((id) => existsSync([root, id, "/planted.json"].join("")))
  .map((id): [string, { trees: Row[]; gone: Gone[] }] => [
    id,
    JSON.parse(readFileSync([root, id, "/planted.json"].join(""), "utf8")),
  ]);

it("reads every suburb's", () => {
  const sum = (files: [string, unknown[]][]) =>
    files.reduce((total, [, rows]) => total + rows.length, 0);

  const [trees, gone] = (["trees", "gone"] as const).map((list) =>
    sum(planted.map(([id, plans]) => [id, plans[list]]))
  );

  const all = suburbTrees();

  // A found one goes where a plan has it, or has none.
  expect(all.length).toBeLessThanOrEqual(sum(read("trees.json")) + trees);
  expect(all.length).toBeGreaterThanOrEqual(sum(read("trees.json")) * 0.9);
  expect(all.slice(all.length - trees)).toEqual(
    planted.flatMap(([, plans]) => plans.trees)
  );
  expect(goneTrees([0, 0])).toHaveLength(sum(read("gone.json")) + gone);
});

it("plants the plans' trees at a tree's size", () => {
  const rows = planted.flatMap(([, { trees }]) => trees);

  expect(
    wrong(
      rows,
      ([, , ground, height, radius, kind]) =>
        kinds.has(kind) &&
        ground > 0 &&
        height >= 1 &&
        height < 45 &&
        radius >= 0.4 &&
        radius <= 16
    )
  ).toEqual([]);
});

it("clears a court that's turned, and not the hedge along it", () => {
  const turn = Math.PI / 6;

  const on = isClear([
    {
      x: 50,
      z: 80,
      radius: 20,
      court: { cos: Math.cos(turn), sin: Math.sin(turn), long: 16, wide: 7.5 },
    },
  ]);

  // 15 m along it, which is north of east: north is down in z.
  expect(on(50 + 15 * Math.cos(turn), 80 - 15 * Math.sin(turn))).toBe(true);
  expect(on(50 + 15 * Math.cos(turn), 80 + 15 * Math.sin(turn))).toBe(false);
  expect(on(50 - 8 * Math.sin(turn), 80 - 8 * Math.cos(turn))).toBe(false);
});

it("takes out the trees within a cleared place, and no others", () => {
  const tile = { key: "", x: 0, y: 0, minX: 100, minZ: 200, size: 1000 };
  const at = (x: number) => [((x - 100) / 1000) * 65535, 0.5 * 65535, 0, 0];
  const data = Uint16Array.from([...at(300), ...at(303), ...at(299.8)]);

  expect(
    goneFrom(
      [{ x: 300, z: 700, radius: 0.6 }],
      [data],
      // SAFETY: only where the tile is and how wide are read.
      tile as Parameters<typeof goneFrom>[2]
    )
  ).toEqual([0, 2]);
});
