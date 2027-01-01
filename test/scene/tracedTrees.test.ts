import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  inTile,
  replacedBy,
  tracedRecord,
  tracedTrees,
} from "../../scripts/trees/traced";
import {
  TreeIndex,
  groundOf,
  kindOf,
  type TreesManifest,
} from "../../src/components/scene/trees/manifest";
import { NORFOLK } from "../../src/components/scene/trees/species";
import { speciesOf } from "../../src/components/scene/trees/speciesOf";

const survey: TreesManifest = JSON.parse(
  readFileSync("public/trees/manifest.json", "utf8")
);

const { encoding } = survey;
const { tiles } = new TreeIndex(survey);
const trees = tracedTrees(survey.origin);
const pines = trees.filter(({ kind }) => kind === NORFOLK);

it("lines Oriental Parade with Norfolk Island pines, 20 m apart or so", () => {
  expect(pines.length).toBeGreaterThan(40);

  trees.slice(1).forEach(({ x, z }, i) => {
    const apart = Math.hypot(x - trees[i].x, z - trees[i].z);

    expect(apart).toBeGreaterThan(14);
    expect(apart).toBeLessThan(34);
  });
});

it("packs each where it is, at its size and in its shape", () => {
  for (const tree of trees) {
    const own = tiles.filter((tile) => inTile(tree, tile));

    expect(own).toHaveLength(1);
    const [tile] = own;
    const [x, z, word, size] = tracedRecord(tree, tile, encoding);
    const height = (size >> 8) * encoding.heightStep;
    const radius = (size & 255) * encoding.radiusStep;

    expect(tile.minX + (x / 65535) * tile.size).toBeCloseTo(tree.x, 0);
    expect(tile.minZ + (z / 65535) * tile.size).toBeCloseTo(tree.z, 1);
    expect(height).toBeCloseTo(tree.height);
    expect(radius).toBeCloseTo(tree.radius);
    expect(kindOf(word, encoding)).toBe(tree.kind);
    expect(tree.ground - groundOf(word, encoding)).toBeGreaterThanOrEqual(0);
    expect(tree.ground - groundOf(word, encoding)).toBeLessThan(0.26);

    if (tree.variant !== undefined)
      expect(speciesOf(x, z, height, radius, tree.kind).variant).toBe(
        tree.variant
      );
  }
});

it("takes the survey's tree out from under one, and no others", () => {
  const [tree] = trees;
  const tile = tiles.find((own) => inTile(tree, own))!;

  const at = (dx: number) => [
    ((tree.x + dx - tile.minX) / tile.size) * 65535,
    ((tree.z - tile.minZ) / tile.size) * 65535,
    0,
    0,
  ];

  const data = Uint16Array.from([...at(1.5), ...at(tree.radius + 2), ...at(0)]);

  expect(replacedBy([tree], data, tile)).toEqual([0, 2]);
});
