import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { plants, ships } from "../../scripts/assets/catalogue";
import {
  bakeImpostors,
  indexRecipes,
  type AtlasRecipe,
} from "../../scripts/assets/impostors";
import { sha256 } from "../../scripts/assets/ktx2";
import { plantSheets } from "../../src/components/scene/vegetation/plantSheets";
import { compileLOD } from "../../src/components/scene/assets/lod";
import { wetlandGrass } from "../../src/components/scene/vegetation/wetlandGrass";
import { plantBytes } from "../../src/components/scene/vegetation/cards";
import { readPack, views } from "../../src/components/scene/vessels/shipBake";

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
    const file = readFileSync("public/" + report.path);
    expect(sha256(data)).toBe(report.sha256);

    // Not every machine has the encoder, so hold both ends to its record.
    expect(
      plantSheets.find(({ id }) => id === report.id)!.compressed,
      `the plants changed: run npm run bake:impostors -- ${report.id}`
    ).toEqual({ source: report.sha256, file: sha256(file) });

    // Every grey fits under its sheet's white.
    let white = 0;

    for (let i = 0; i < data.length; i += 4) white = Math.max(white, data[i]);
    expect(white).toBeGreaterThan(150);
    expect(white).toBeLessThan(255);
    expect(report.views).toBe(64);
    paths.push(report.path);

    for (const [i, layer] of report.layers.entries()) {
      expect(layer).toMatchObject({
        offset: i * plantBytes(report.frameSize),
        level: "card",
      });
      expect(layer.coverage).toBeGreaterThan(0);
      expect(layer.coverage).toBeLessThan(1);

      if (report.id === "wetland")
        expect(layer.levels).toEqual(wetlandGrass.lod.levels);
    }
  }

  expect(paths).toEqual([
    "trees/shrubs/atlas.ktx2",
    "trees/shrubs/wetland.ktx2",
    "trees/understorey/atlas.ktx2",
    "trees/gardens/atlas.ktx2",
  ]);
}, 60_000);

it("preserves a range-readable hull pack and disposes the model on early exit", async () => {
  const recipe = ships.find((job) => job.id === "kaitaki");

  if (recipe?.kind !== "rings") throw new Error("Missing Kaitaki");
  const model = recipe.build();
  const dispose = vi.spyOn(model.geometry, "dispose");
  const job = { ...recipe, build: () => model };

  const open = (bytes: Buffer) =>
    readPack(
      async (start, end) => Uint8Array.from(bytes.subarray(start, end)).buffer,
      64
    );

  for await (const { data, report } of bakeImpostors([job])) {
    expect(report).toMatchObject({
      path: "ships/kaitaki-64.bin",
      frameSize: 64,
      views: views[64].directions.length,
      layers: [{ level: "Far" }],
    });

    // gzip includes the baker's OS. Compare the metadata and every decoded
    // view through the same range reads the browser uses.
    const baked = await open(data);
    const published = await open(readFileSync("public/" + report.path));
    expect(baked.frame).toEqual(published.frame);

    for (let i = 0; i < report.views; i++) {
      const pixels = Buffer.from(await baked.image(i));
      expect(pixels.equals(await published.image(i)), `view ${i}`).toBe(true);
    }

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
