import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { expect, it, vi } from "vitest";
import { plants, ships } from "../../scripts/assets/catalogue";
import {
  bakeImpostors,
  indexRecipes,
  type AtlasRecipe,
} from "../../scripts/assets/impostors";
import { compileLOD } from "../../src/components/scene/assets/lod";
import { wetlandGrass } from "../../src/components/scene/vegetation/wetlandGrass";
import { PLANT_BYTES } from "../../src/components/scene/vegetation/cards";

it("detects collisions across the catalogue before publishing any files", () => {
  const all = [...plants, ...ships];
  expect(indexRecipes(all).size).toBe(all.length);
  expect(() => indexRecipes([...all, plants[0]])).toThrow("unique atlas ID");
  expect(() => indexRecipes([...all, { ...ships[0], id: "copy" }])).toThrow(
    "Duplicate atlas"
  );
});

it("bakes every plant in the reader's order and reports the runtime cuts", async () => {
  const paths: string[] = [];

  for await (const { data, report } of bakeImpostors(plants)) {
    expect(data.equals(readFileSync("public/" + report.path))).toBe(true);
    expect(createHash("sha256").update(data).digest("hex")).toBe(report.sha256);
    expect(report.views).toBe(64);
    paths.push(report.path);

    for (const [i, layer] of report.layers.entries()) {
      expect(layer).toMatchObject({ offset: i * PLANT_BYTES, level: "card" });
      expect(layer.coverage).toBeGreaterThan(0);
      expect(layer.coverage).toBeLessThan(1);

      if (report.id === "wetland")
        expect(layer.levels).toEqual(wetlandGrass.lod.levels);
    }
  }

  expect(paths).toEqual(["trees/shrubs/atlas.bin", "trees/shrubs/wetland.bin"]);
});

it("preserves a range-readable hull pack and disposes the model on early exit", async () => {
  const recipe = ships.find((job) => job.id === "kaitaki");

  if (recipe?.kind !== "rings") throw new Error("Missing Kaitaki");
  const model = recipe.build();
  const dispose = vi.spyOn(model.geometry, "dispose");
  const job = { ...recipe, build: () => model };

  for await (const { data, report } of bakeImpostors([job])) {
    expect(report).toMatchObject({
      path: "ships/kaitaki-64.bin",
      frameSize: 64,
      layers: [{ level: "Far" }],
    });
    expect(data.equals(readFileSync("public/ships/kaitaki-64.bin"))).toBe(true);
    break;
  }

  expect(dispose).toHaveBeenCalledOnce();
});

it("rejects invalid authoring inputs before writing a plant sheet", async () => {
  const mesh = wetlandGrass.geometry();
  const dispose = vi.spyOn(mesh, "dispose");

  const bake = (radius: number) => {
    const recipe: AtlasRecipe = {
      id: "invalid",
      kind: "octahedral",
      path: "unused",
      species: [{ ...wetlandGrass, radius, geometry: () => mesh }],
    };

    return bakeImpostors([recipe]).next();
  };

  await expect(bake(0.01)).rejects.toThrow("card bounds");
  expect(dispose).toHaveBeenCalledOnce();
});

it("copies the authoring declaration so a later edit cannot move the reported cut", () => {
  const near = { kind: "mesh" as const, id: "model", minPixels: 20 };
  const lod = compileLOD([near, { kind: "impostor", id: "card" }]);
  near.minPixels = 40;
  expect(lod.levels[0].minPixels).toBe(20);
  expect(lod.selectPixels(21)).toBe("model");
});
