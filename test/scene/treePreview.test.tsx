// @vitest-environment happy-dom
import { act } from "react";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import { CompressedTexture, Mesh, Vector3 } from "three/webgpu";
import { afterEach, expect, it, vi } from "vitest";
import {
  levelsFor,
  type Report,
} from "../../src/components/scene/models/preview";
import { kanukaPreview } from "../../src/components/scene/trees/TreePreview";
import * as atlas from "../../src/components/scene/trees/bakedAtlas";
import { FRAME } from "../../src/components/scene/trees/impostor";

import { createRenderer } from "./render";
import * as materials from "../../src/components/scene/trees/octMaterial";
import { bindingsFor } from "../../src/components/scene/lighting/bindings";

afterEach(() => vi.unstubAllGlobals());

it("uses both sides of the scene's three bands in either direction", () => {
  const levels = levelsFor(kanukaPreview);
  expect(levels).toEqual(["Close", "Medium", "Low", "Far"]);
  const select = kanukaPreview.overlap!;
  const sweep = [48, 54, 60, 114, 168, 184, 200];

  const expected = [
    ["Close"],
    ["Close", "Medium"],
    ["Medium"],
    ["Medium", "Low"],
    ["Low"],
    ["Low", "Far"],
    ["Far"],
  ];

  expect(sweep.map((d) => select(d))).toEqual(expected);
  expect(sweep.reverse().map((d) => select(d))).toEqual(expected.reverse());
});

it.each([false, true])(
  "shares a tree atlas and keeps its fallback resident (succeeds=%s)",
  async (valid) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const pending = Promise.withResolvers<CompressedTexture>();

    const load = vi
      .spyOn(atlas, "loadTreeAtlas")
      .mockReturnValue(pending.promise);

    const leaves = vi.spyOn(materials, "createLeafyMaterial");

    const renderer = createRenderer({
      canvas: document.createElement("canvas"),
    });

    const { sunDirection } = bindingsFor(renderer);
    const original = sunDirection.value.clone();
    const map = new CompressedTexture([], 1, 1);
    const dispose = vi.spyOn(map, "dispose");
    const first = vi.fn<Report>();
    const second = vi.fn<Report>();
    const a = kanukaPreview.build("Low", false, 0);
    const b = kanukaPreview.build("Far", false, 0);

    const root = await ReactThreeTestRenderer.create(
      <>
        <directionalLight position={[3, 4, 0]} />
        {a.draw(false, 64, false, first, 184)}
        {b.draw(false, 64, false, second)}
      </>,
      { gl: () => renderer }
    );

    try {
      const visible = () =>
        root.scene.children
          .map(({ instance }) => instance)
          .filter((mesh) => mesh instanceof Mesh && mesh.visible);

      await root.advanceFrames(1, 0.016);
      expect(load).toHaveBeenCalledOnce();
      const light = leaves.mock.calls[0][1]?.sun;
      expect(light).toMatchObject({ value: new Vector3(3, 4, 0).normalize() });
      expect(sunDirection.value).toEqual(original);
      expect(visible()).toHaveLength(2);

      const fallback = expect.objectContaining({
        state: "loading",
        layers: ["Low"],
      });

      expect(first).toHaveBeenLastCalledWith(fallback);
      expect(second).toHaveBeenLastCalledWith(fallback);
      await act(async () => {
        if (valid) pending.resolve(map);
        else pending.reject(new Error("No atlas"));
      });
      await root.advanceFrames(1, 0.016);
      expect(visible()).toHaveLength(valid ? 3 : 2);
      expect(first).toHaveBeenLastCalledWith(
        expect.objectContaining(
          valid
            ? { state: "ready", layers: ["Low", "Far"], frame: FRAME }
            : { state: "error", layers: ["Low"] }
        )
      );
      expect(second).toHaveBeenLastCalledWith(
        expect.objectContaining(
          valid
            ? { state: "ready", layers: ["Far"], triangles: 2 }
            : { state: "error", layers: ["Low"] }
        )
      );
    } finally {
      await root.unmount();
    }

    expect(dispose).toHaveBeenCalledTimes(valid ? 1 : 0);
  }
);
