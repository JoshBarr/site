// @vitest-environment happy-dom
import { act } from "react";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import {
  CompressedTexture,
  Mesh,
  TextureLoader,
  type Texture,
} from "three/webgpu";
import { afterEach, expect, it, vi } from "vitest";
import { aircraftPreviews } from "../../src/components/scene/flights/AircraftPreview";
import {
  aircraftLevel,
  aircraftThresholds,
} from "../../src/components/scene/flights/fleet";
import { shipPreviews } from "../../src/components/scene/vessels/ShipPreview";
import {
  shipLevel,
  shipThresholds,
} from "../../src/components/scene/vessels/models";
import { grassPreview } from "../../src/components/scene/vegetation/PlantPreview";
import * as sheets from "../../src/components/scene/vegetation/loadSheet";
import { vehiclePreviews } from "../../src/components/scene/traffic/VehiclePreview";
import { vehicleDetails } from "../../src/components/scene/traffic/vehicleDetail";
import {
  adjacent,
  levelsFor,
  previewAngle,
  type Report,
} from "../../src/components/scene/models/preview";
import { createRenderer } from "./render";

afterEach(() => vi.unstubAllGlobals());

it("shows the scene's exact vehicle cuts and only offers shared silhouettes to passenger cars", () => {
  for (const [model, item] of vehiclePreviews.entries()) {
    const { lod } = vehicleDetails[model];
    expect(item.select).toBe(lod.selectPixels);
    expect(item.thresholds).toBe(lod.thresholds);
    expect(levelsFor(item)).toEqual(lod.levels.map(({ id }) => id));
    const box = item.name === "Box truck";
    const rig = item.name.includes(" · ");
    const close = rig ? 148 : 96;
    const medium = rig ? 28 : 22;
    const truck = box || rig;
    expect(lod.thresholds).toEqual(
      truck ? [medium, close] : [9, medium, close]
    );
    expect(
      [close + 1, close, medium, medium - 1, 9, 8].map(lod.selectPixels)
    ).toEqual([
      "Close",
      "Medium",
      "Medium",
      truck ? "Far" : "Low",
      truck ? "Far" : "Low",
      "Far",
    ]);
  }
});

it("uses the scene cuts both ways and keeps the atlas choice independent", () => {
  const angle = previewAngle(600);
  const plane = aircraftPreviews[0];
  const ship = shipPreviews[0];
  expect(plane.select).toBe(aircraftLevel);
  expect(plane.thresholds).toBe(aircraftThresholds);
  expect(ship.select).toBe(shipLevel);
  expect(ship.thresholds).toBe(shipThresholds);
  const sweep = [50, 51, 100, 101, 260, 261, 260, 100, 50];
  expect(sweep.map((px) => ship.select!(px, angle))).toEqual([
    "Far",
    "Low",
    "Low",
    "Medium",
    "Medium",
    "Close",
    "Medium",
    "Low",
    "Far",
  ]);

  for (const [dpr, size] of [
    [1, 64],
    [1.5, 128],
    [2, 128],
  ]) {
    expect(ship.select!(15, angle)).toBe("Far");
    expect(ship.bakeInfo!(15 * dpr).size).toBe(size);
  }
});

it("uses the plant's height and virtual range and compares its two visible forms", () => {
  const select = grassPreview.select!;
  const angle = previewAngle(500);
  expect([2, 8, 56, 57, 56, 7].map((px) => select(px, angle))).toEqual([
    "Hidden",
    "Far",
    "Far",
    "Close",
    "Far",
    "Hidden",
  ]);
  expect(select(57, previewAngle(1000))).toBe("Far");
  const levels = levelsFor(grassPreview);
  expect(adjacent(levels, "Close")).toBe("Far");
  expect(adjacent(levels, "Far")).toBe("Close");
  expect(adjacent(levels, "Hidden")).toBe("Far");
});

it("keeps adjacent airframes drawn while their shared paint sheet loads or fails", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const paint = Promise.withResolvers<Texture<HTMLImageElement>>();

  const load = vi
    .spyOn(TextureLoader.prototype, "loadAsync")
    .mockReturnValue(paint.promise);

  const a = aircraftPreviews[0].build("Low", false, 0);
  const b = aircraftPreviews[0].build("Far", false, 0);
  const first = vi.fn<Report>();
  const second = vi.fn<Report>();

  const root = await ReactThreeTestRenderer.create(
    <>
      {a.draw(false, 32, false, first)}
      {b.draw(false, 32, false, second)}
    </>
  );

  try {
    expect(load).toHaveBeenCalledOnce();
    expect(first).toHaveBeenLastCalledWith({
      drawn: "Low",
      triangles: a.triangles,
      state: "loading",
    });
    expect(second).toHaveBeenLastCalledWith({
      drawn: "Far",
      triangles: b.triangles,
      state: "loading",
    });
    await act(async () => paint.reject(new Error("Missing paint sheet")));
    expect(first).toHaveBeenLastCalledWith({
      drawn: "Low",
      triangles: a.triangles,
      state: "error",
    });
    expect(second).toHaveBeenLastCalledWith({
      drawn: "Far",
      triangles: b.triangles,
      state: "error",
    });
    expect(root.scene.children).toHaveLength(2);
  } finally {
    await root.unmount();
    a.dispose?.();
    b.dispose?.();
  }
});

it("keeps a hull visible and reports a missing ship atlas", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const response = Promise.withResolvers<Response>();
  vi.spyOn(globalThis, "fetch").mockReturnValue(response.promise);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const report = vi.fn<Report>();
  const model = shipPreviews[0].build("Far", false, 0);

  const root = await ReactThreeTestRenderer.create(
    <>{model.draw(false, 30, false, report)}</>
  );

  try {
    await root.advanceFrames(1, 0.016);
    expect(report).toHaveBeenLastCalledWith(
      expect.objectContaining({ drawn: "Low", state: "loading" })
    );
    response.resolve(new Response(null, { status: 404 }));
    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("[ships] Could not load"),
        expect.any(Error)
      )
    );
    await root.advanceFrames(1, 0.016);
    expect(report).toHaveBeenLastCalledWith(
      expect.objectContaining({ drawn: "Low", state: "error" })
    );
    const hull = root.scene.children.find((x) => x.instance instanceof Mesh);
    expect(hull?.instance.visible).toBe(true);
  } finally {
    await root.unmount();
    model.dispose?.();
  }
});

it("draws a grass mesh until its baked card arrives, and on without one", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const load = vi.spyOn(sheets, "loadPlantSheet");
  const model = grassPreview.build("Far", false, 0);

  try {
    for (const valid of [false, true]) {
      const pending = Promise.withResolvers<CompressedTexture>();
      load.mockReturnValueOnce(pending.promise);
      const map = new CompressedTexture([], 1, 1);
      const dropped = vi.spyOn(map, "dispose");
      const report = vi.fn<Report>();

      const root = await ReactThreeTestRenderer.create(
        <>{model.draw(false, 24, false, report)}</>,
        {
          gl: () =>
            createRenderer({ canvas: document.createElement("canvas") }),
        }
      );

      try {
        expect(report).toHaveBeenLastCalledWith({
          drawn: "Close",
          state: "loading",
          triangles: 36,
        });

        await act(async () =>
          valid ? pending.resolve(map) : pending.reject(Error("missing"))
        );
        await vi.waitFor(() =>
          expect(report).toHaveBeenCalledWith(
            expect.objectContaining({ state: valid ? "ready" : "error" })
          )
        );
        expect(report).toHaveBeenLastCalledWith(
          valid
            ? { drawn: "Far", state: "ready", triangles: 2, frame: 128 }
            : { drawn: "Close", state: "error", triangles: 36 }
        );
        await root.advanceFrames(1, 0.016);
        const mesh = root.scene.children[0].instance;

        if (!(mesh instanceof Mesh)) throw Error("Missing plant");
        expect(
          mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count
        ).toBe(valid ? 6 : 108);
      } finally {
        await root.unmount();
      }

      expect(dropped).toHaveBeenCalledTimes(valid ? 1 : 0);
    }
  } finally {
    model.dispose?.();
  }
});
