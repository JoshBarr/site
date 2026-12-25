import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { drafts } from "../../scripts/assets/drafts";
import { sha256 } from "../../scripts/assets/ktx2";
import {
  matchReference,
  copyReference,
} from "../../scripts/assets/lodReference.mjs";
import { planTrial } from "../../scripts/assets/lodScore";
import {
  grassPreview,
  plantPreviews,
} from "../../src/components/scene/vegetation/PlantPreview";
import {
  levelsFor,
  previewAngle,
} from "../../src/components/scene/models/preview";
import { plantBytes } from "../../src/components/scene/vegetation/cards";
import { shipPreviews } from "../../src/components/scene/vessels/ShipPreview";
import { vehiclePreviews } from "../../src/components/scene/traffic/VehiclePreview";
import {
  SHRUB_FRAME,
  shrubs,
} from "../../src/components/scene/vegetation/shrubs";
import shrubsBake from "../../src/components/scene/vegetation/shrubsBake.json";
import { readPack } from "../../src/components/scene/vessels/shipBake";

const options = { height: 800, dpr: 2 };
const ship = shipPreviews.find((item) => item.name === "Ika Rere")!;
const car = vehiclePreviews.find((item) => item.name === "RAV4")!;

describe("planning an isolated draft", () => {
  it("uses the runtime recipe and reader, including the exact frame boundaries", () => {
    const sample = { ...options, pair: "Low-Far", sizes: [23, 9, 22.5, 9] };
    const plan = planTrial(ship, sample);
    expect(plan.recipe).toBe("ikarere");
    expect(plan.frames).toEqual([64, 128]);
    expect(plan.cuts[0].steps).toEqual([9, 22.5, 23]);

    const trial = planTrial(ship, { ...sample, frame: 128 });
    expect(trial.frames).toEqual([128]);
    expect(trial.cuts).toEqual(plan.cuts);
    expect(ship.atlas!.withFrame(64).bakeInfo!(46).size).toBe(64);
    expect(ship.bakeInfo!(46).size).toBe(128);
    expect(planTrial(ship, { ...options, pair: "Medium-Low" }).frames).toEqual(
      []
    );
  });

  it("compares a skipped tier at the existing cut without modifying the source", () => {
    const job = { ...options, pair: "Medium-Low" };
    const [cut] = planTrial(car, job).cuts;
    expect(planTrial(car, { ...job, candidate: "Far" }).cuts).toEqual([
      { ...cut, coarse: "Far" },
    ]);
    expect(car.select!(22, previewAngle(800))).toBe("Medium");
    expect(planTrial(car, job).cuts[0].coarse).toBe("Low");
    expect(() => planTrial(car, { ...job, candidate: "Close" })).toThrow(
      /visible level/
    );
    expect(() => planTrial(car, { ...options, candidate: "Far" })).toThrow(
      /--pair/
    );
    expect(() => planTrial(car, { ...job, frame: 32 })).toThrow(/cannot bake/);
    expect(() =>
      planTrial(grassPreview, {
        ...options,
        pair: "Close-Far",
        candidate: "Hidden",
      })
    ).toThrow(/visible level/);
    expect(() => planTrial(grassPreview, { ...options, frame: 33 })).toThrow(
      /cannot bake/
    );
  });

  it("respects chunk-owned shrub culling and uses the right layer in a shared sheet", async () => {
    const plants = plantPreviews.filter((m) => m.atlas?.recipe === "shrubs");
    expect(plants.map((p) => p.name)).toEqual(shrubs.map((s) => s.name));
    const dir = await mkdtemp(join(tmpdir(), "lod-plants-"));

    try {
      // Not every machine has the encoder, so keep the pictures as drawn.
      const stage = drafts(dir, (data) => data);

      for (const p of plants) {
        expect(levelsFor(p)).toEqual(["Close", "Far"]);
        expect(p.select!(0.1, previewAngle(800))).toBe("Far");
        const plan = planTrial(p, { ...options, frame: 64 });
        expect(plan.cuts).toHaveLength(1);
        expect(plan.cuts[0].start).toBeCloseTo(
          p.length / (45 * previewAngle(800))
        );
        expect(p.atlas!.withFrame(64).bakeInfo!(80).size).toBe(64);
        const routes = await stage.prepare(plan);
        expect(routes.get("/trees/shrubs/atlas.ktx2")!.byteLength).toBe(
          3 * plantBytes(64)
        );
      }

      const manifest = stage.manifest();
      expect(manifest).toHaveLength(1);
      expect(manifest[0].layers).toMatchObject(
        shrubs.map((s, i) => ({ name: s.name, offset: i * plantBytes(64) }))
      );

      const standard = await stage.prepare({
        recipe: "shrubs",
        frames: [SHRUB_FRAME],
      });

      // What was published came from the same picture.
      expect(sha256(standard.get("/trees/shrubs/atlas.ktx2")!)).toBe(
        shrubsBake.source
      );
      expect(stage.manifest()).toHaveLength(2);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("rebuilds just the required ship pack with all range-readable images", async () => {
    const dir = await mkdtemp(join(tmpdir(), "lod-ship-"));

    try {
      const stage = drafts(dir);

      const routes = await stage.prepare(
        planTrial(ship, { ...options, frame: 64 })
      );

      expect([...routes.keys()]).toEqual(["/ships/ikarere-64.bin"]);
      const data = routes.get("/ships/ikarere-64.bin")!;
      const bytes = await readFile(join(dir, stage.manifest()[0].file));
      expect(data.equals(bytes)).toBe(true);

      const pack = await readPack(
        async (a, b) => Uint8Array.from(data.subarray(a, b)).buffer,
        64
      );

      expect(await pack.image(0)).toHaveLength(64 * 64 * 8);
      await expect(stage.prepare({ frames: [128] })).rejects.toThrow(
        /separate baker/
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("saved references", () => {
  const sample = {
    pixels: 32,
    cases: [{ view: "End", sky: "noon", strip: "images/ref.png" }],
  };

  const cut = { fine: "Low", coarse: "Far", samples: [sample] };

  const model = {
    id: "test",
    results: [cut],
    views: [{ name: "End", azimuth: 4 }],
    skies: ["noon"],
  };

  const report = { ...options, backend: "WebGPU", models: [model] };
  const request = { ...options, id: "test", webgl: false };

  it("retains the sampled grid and rejects incompatible settings", () => {
    expect(matchReference(report, request)).toMatchObject({
      pair: "Low-Far",
      sizes: [32],
    });
    expect(() => matchReference(report, { ...request, dpr: 1 })).toThrow(/DPR/);
    expect(() => matchReference(report, { ...request, height: 600 })).toThrow(
      /height/
    );
    expect(() => matchReference(report, { ...request, webgl: true })).toThrow(
      /backend/
    );
    expect(() => matchReference(report, { ...request, sizes: [31] })).toThrow(
      /sizes/
    );
    expect(() =>
      matchReference(report, { ...request, pair: "Close-Medium" })
    ).toThrow(/transition/);
  });

  it("requires the same angles before copying a reference", async () => {
    const saved = matchReference(report, request);
    await expect(
      copyReference(
        saved,
        { ...model, views: [{ name: "End", azimuth: 5 }] },
        ".",
        "out"
      )
    ).rejects.toThrow(/angles/);
  });
});
