import {
  readPack,
  ViewBlend,
  views,
  FRAME,
  layerBytes,
  frameSize,
} from "../../src/components/scene/vessels/shipBake";
import {
  ferryNames,
  panels,
  panelHeight,
  panelWidth,
} from "../../src/components/scene/vessels/ferryPaint";
import { readFileSync } from "node:fs";
import { Matrix4, Vector3 } from "three/webgpu";
import {
  designs,
  designForCard,
} from "../../src/components/scene/vessels/shipDesigns";
import { bakeView, loadPaint, shipSource } from "../../scripts/vessels/raster";
import type { Point } from "../../src/components/scene/vessels/models";
import { createShipCards } from "../../src/components/scene/vessels/shipCards";
import { describe, expect, it, vi } from "vitest";
import { fleet, harbourShip } from "../../src/city/wellington/harbourShips";
import { hullFor } from "../../src/components/scene/vessels/hulls";
import {
  createShipModel,
  shipLevel,
  shipThresholds,
} from "../../src/components/scene/vessels/models";

const paint = await loadPaint();

describe("Wellington ships", () => {
  it("keeps the coarser hull at each model browser threshold", () => {
    expect(shipThresholds).toEqual([50, 100, 260]);
    expect(
      shipThresholds.flatMap((px) => [shipLevel(px), shipLevel(px + 0.01)])
    ).toEqual(["Far", "Low", "Low", "Medium", "Medium", "Close"]);
  });

  it.each(fleet)(
    "builds four ranges for $name without AIS dimensions",
    ({ name, length, beam }) => {
      const vessel = { name, mmsi: 512000001, type: 0, dimension: null };
      const hull = hullFor(vessel);
      expect(hull).toMatchObject({ length, beam });
      expect(hull.parts.length).toBeLessThanOrEqual(2);

      const { geometry, lights, mediumCount } = createShipModel({
        ...hull,
        ...vessel,
      });

      const count = geometry.attributes.position.count;
      expect(mediumCount % 3).toBe(0);
      expect(mediumCount).toBeGreaterThan(0);
      expect(mediumCount).toBeLessThan(count);

      for (const attribute of Object.values(geometry.attributes)) {
        expect(attribute.count).toBe(count);
        expect(attribute.array.every(Number.isFinite)).toBe(true);
      }

      expect(Object.values(lights).flat().every(Number.isFinite)).toBe(true);
      geometry.dispose();
    }
  );

  it.each(designs)(
    "retains the lights and silhouette on the low mesh for $id",
    (spec) => {
      const low = createShipModel(spec, true);
      const full = createShipModel(spec);
      expect(low.lights).toEqual(full.lights);
      expect(low.geometry.attributes.position.count).toBeLessThan(
        full.mediumCount
      );
      expect(low.geometry.attributes.finish).toBeUndefined();
      low.geometry.computeBoundingBox();
      const box = low.geometry.boundingBox!;
      expect(box.min.z).toBeLessThanOrEqual(-spec.length * 0.49);
      expect(box.max.z).toBeGreaterThanOrEqual(spec.length * 0.49);
      expect(box.max.y).toBeGreaterThan(spec.freeboard);
      low.geometry.dispose();
      full.geometry.dispose();
    }
  );

  it("keeps ship paint, glazing, cabin glow and fallback colours neutral", () => {
    const designs = [
      ...fleet.map(({ name }) => ({ name, type: 0, length: 0 })),
      ...[0, 30, 36, 37, 50, 52, 60, 70, 80].map((type) => ({
        name: null,
        type,
        length: 0,
      })),
      { name: null, type: 60, length: 170 },
      { name: "MSC TEST", type: 70, length: 160 },
    ];

    for (const { name, type, length } of designs) {
      const spec = { name, type, mmsi: 512000001 };

      const hull = hullFor({
        ...spec,
        dimension: length ? [30, length - 30, 12, 12] : null,
      });

      const label = name ?? hull.kind;

      for (const hex of [
        hull.hull,
        hull.deck,
        ...hull.parts.map((part) => part.color),
      ]) {
        expect(hex, label).toBe((hex & 255) * 0x010101);
      }

      const { geometry } = createShipModel({ ...spec, ...hull });

      for (const channel of ["color", "glow"]) {
        const rgb = geometry.attributes[channel].array;
        const tinted = rgb.findIndex((value, i) => value !== rgb[i - (i % 3)]);
        expect(tinted, label + " " + channel).toBe(-1);
      }

      geometry.dispose();
    }
  });

  it.each([
    ["Hikitia", 3],
    ["Kaitaki", 2],
    ["Tapuhi", 2],
    ["Ika Rere", 1],
  ] as const)("uses the appropriate hull finish for %s", (name, profile) => {
    const spec = { ...harbourShip(name)!, antenna: null, mmsi: 512000001 };
    const { geometry } = createShipModel(spec);
    const { finish } = geometry.attributes;
    const skins = new Set<number>();

    for (let i = 0; i < finish.count; i++) skins.add(finish.getZ(i));
    expect(skins).toEqual(new Set([0, profile]));
    geometry.dispose();
  });

  it("recognises AIS spelling and keeps reported antenna offsets", () => {
    expect(harbourShip("MV KAIARAHI")?.name).toBe("Kaiārahi");
    expect(harbourShip("MD TAPUHI")?.name).toBe("Tapuhi");
    expect(harbourShip("IKA-RERE")?.name).toBe("Ika Rere");
    expect(
      hullFor({
        name: "MV LIVIA",
        mmsi: 1,
        type: 70,
        dimension: [36, 151, 12, 14],
      })
    ).toMatchObject({
      kind: "passenger",
      length: 187,
      beam: 26,
      offset: [-57.5, 1],
    });
  });
});

describe("Cook Strait liveries", () => {
  it.each(ferryNames)(
    "paints both sides of %s on the low and full meshes",
    (name) => {
      expect(paint.length).toBe(panelWidth * panelHeight * panels);
      const spec = { ...harbourShip(name)!, mmsi: 512000001, antenna: null };
      const blank = new Uint8Array(paint.length);

      for (const low of [false, true]) {
        const { geometry } = createShipModel(spec, low);
        const { uv } = geometry.attributes;
        expect(uv.array.every((n) => n >= 0 && n <= 1)).toBe(true);

        for (const x of [-1, 1]) {
          const side: Point = [x, 0, 0];
          const { pixels } = bakeView(geometry, side, FRAME, paint);
          const bare = bakeView(geometry, side, FRAME, blank).pixels;
          let ink = 0;

          for (let p = 0; p < FRAME * FRAME * 4; p += 4) {
            if (Math.abs(pixels[p] - bare[p]) > 20) ink++;
          }

          expect(ink).toBeGreaterThan(45);
        }

        geometry.dispose();
      }
    }
  );
});

describe("ship impostors", () => {
  it.each(fleet)("bakes $name from the bow, side and overhead", (ship) => {
    const spec = { ...ship, antenna: null, mmsi: 512000001 };
    const { geometry } = createShipModel(spec);

    const angles: Point[] = [
      [0, 0, -1],
      [-1, 0, 0],
      [0, 1, 0],
    ];

    for (const direction of angles) {
      const { pixels, span } = bakeView(geometry, direction, FRAME, paint);

      expect(span).toBeGreaterThanOrEqual(ship.length);
      expect(pixels.byteLength).toBe(layerBytes(FRAME));

      let covered = 0,
        maxDepth = 0;

      for (let p = layerBytes(FRAME) / 2; p < layerBytes(FRAME); p += 4) {
        if (!pixels[p + 2]) continue;
        covered++;
        maxDepth = Math.max(maxDepth, pixels[p]);
      }

      expect(covered).toBeGreaterThan(20);
      expect(maxDepth).toBeGreaterThan(128);
    }

    geometry.dispose();
  });
});

describe("impostor resolution", () => {
  it("caps distant hulls at twice the mesh cutoff or better", () => {
    for (const design of designs) {
      const size = frameSize(98, design.frames);
      expect(size).toBe(128);
      expect(design.frames).toContain(size);
    }
  });
  it.each([
    [12, 1, 64],
    [12, 2, 128],
    [30, 1, 128],
    [30, 1.5, 128],
    [31, 1.5, 128],
    [100, 1, 128],
    [100, 1.5, 128],
  ])("chooses a bake for %i CSS pixels at %f×", (css, dpr, expected) => {
    expect(frameSize(css * dpr)).toBe(expected);
  });
  it("reuses the prepared mesh at each resolution as baked frames arrive", async () => {
    const spec = designs[0];
    const eye = new Vector3(1, 1, 1);
    const matrix = new Matrix4();

    const fetchPack = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(
        async (url) =>
          new Response(Uint8Array.from(readFileSync("public" + url)))
      );

    let loaded = Promise.withResolvers<void>();
    const cards = createShipCards(1, () => loaded.resolve());

    try {
      const prepared = [...cards.group.children];
      expect(prepared).toHaveLength(spec.frames.length);
      expect(prepared.every((mesh) => !mesh.visible)).toBe(true);

      for (const [i, pixels] of [10, 30].entries()) {
        loaded = Promise.withResolvers<void>();
        cards.begin();
        cards.add(spec, matrix, eye, pixels);
        cards.end();
        await loaded.promise;
        cards.begin();
        expect(cards.add(spec, matrix, eye, pixels)).toBeTruthy();
        cards.end();
        const visible = cards.group.children.filter((mesh) => mesh.visible);
        expect(visible).toHaveLength(1);
        expect(visible[0]).toBe(prepared[i]);
      }
    } finally {
      cards.dispose();
      fetchPack.mockRestore();
    }
  });

  it.each(designs)("matches the pre-baked views of $id", async (spec) => {
    expect(designForCard(spec)).toBe(spec);
    const { geometry, lights } = createShipModel(spec);
    const source = shipSource(geometry, paint);

    for (const size of spec.frames) {
      const bytes = readFileSync(`public/ships/${spec.id}-${size}.bin`);

      const pack = await readPack(
        async (start, end) =>
          Uint8Array.from(bytes.subarray(start, end)).buffer,
        size
      );

      expect(pack.frame.source, "run npm run build:assets -- ships").toBe(
        source
      );
      expect(pack.frame.lights).toEqual(lights);

      const { indices, weights } = views[size].blend(
        new Vector3(-1, 0, 0),
        new ViewBlend()
      );

      const index = indices[weights.indexOf(Math.max(...weights))];
      const pixels = await pack.image(index);

      const reference = bakeView(
        geometry,
        views[size].directions[index],
        size,
        paint
      );

      expect(Buffer.from(pixels).equals(Buffer.from(reference.pixels))).toBe(
        true
      );
    }

    geometry.dispose();
  });

  it("blends continuously across azimuth and elevation boundaries", () => {
    for (const layout of Object.values(views)) {
      function shares(az: number, tilt: number) {
        const toward = new Vector3(
          Math.sin(az) * Math.cos(tilt),
          Math.sin(tilt),
          Math.cos(az) * Math.cos(tilt)
        );

        const { indices, weights } = layout.blend(toward, new ViewBlend());
        const result = new Float64Array(layout.directions.length);
        indices.forEach((i, k) => {
          result[i] += weights[k];
        });

        return result;
      }

      for (const [x, y, z] of layout.directions) {
        const a = Math.atan2(x, z),
          b = Math.asin(y);

        const before = shares(a - 1e-7, b - 1e-7),
          after = shares(a + 1e-7, b + 1e-7);

        expect(
          before.every((weight, i) => Math.abs(weight - after[i]) < 0.00001)
        ).toBe(true);
      }

      const mid = shares(0.11, 0.05);
      expect(mid.filter((w) => w > 0)).toHaveLength(4);
      expect(mid.reduce((a, b) => a + b)).toBeCloseTo(1, 10);
    }
  });
  it("finds every baked view including the pole and azimuth wrap", () => {
    for (const layout of Object.values(views)) {
      layout.directions.forEach((direction, index) => {
        const { indices, weights } = layout.blend(
          new Vector3(...direction),
          new ViewBlend()
        );

        let share = 0;
        indices.forEach((i, k) => {
          if (i === index) share += weights[k];
        });
        expect(share).toBeCloseTo(1, 9);
      });
    }
  });
});
