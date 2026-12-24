// @vitest-environment happy-dom
import ReactThreeTestRenderer from "@react-three/test-renderer";
import { screen } from "@testing-library/react";
import { Group, Mesh } from "three/webgpu";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PerfOverlay } from "../../src/components/scene/PerfOverlay";
import { holdStill } from "../../src/components/scene/still";
import { createRenderer } from "./render";

const press = (target: EventTarget, init: KeyboardEventInit = {}) =>
  ReactThreeTestRenderer.act(async () => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", {
        code: "Backquote",
        bubbles: true,
        ...init,
      })
    );
  });

const readout = () => screen.queryByLabelText("Performance");

let overlay: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>;

async function mount(query = "") {
  history.replaceState(null, "", "/" + query);
  const canvas = document.createElement("canvas");
  const gl = createRenderer({ canvas });

  overlay = await ReactThreeTestRenderer.create(<PerfOverlay />, {
    gl: () => gl,
  });

  return gl;
}

beforeEach(() => {
  document.body.replaceChildren();
});

afterEach(async () => {
  await overlay.unmount();
  expect(readout()).toBeNull();
  history.replaceState(null, "", "/");
});

it("shows and hides the readout from the keyboard, but not while typing", async () => {
  await mount();
  expect(readout()).toBeNull();
  await press(window);
  expect(readout()).not.toBeNull();
  await press(window);
  expect(readout()).toBeNull();

  const field = document.body.appendChild(document.createElement("input"));
  await press(field);
  await press(window, { metaKey: true });
  expect(readout()).toBeNull();
});

it("reads the whole frame's counts, and how late frames ran", async () => {
  const { info } = await mount("?perf");
  info.render.drawCalls = 1234;
  info.render.triangles = 2_500_000;

  for (let i = 0; i < 40; i++)
    await overlay.advanceFrames(1, i % 10 === 5 ? 0.05 : 1 / 60);
  const text = readout()!.textContent;
  expect(text).toContain("draw calls 1,234");
  expect(text).toContain("triangles  2.50 M");
  expect(text).toContain("worst 50.0");
  expect(text).toMatch(/[1-9] late/);
});

it("counts indirect draws while it's up, and only then", async () => {
  const gl = await mount();
  const own = vi.fn();

  // The backend's draw is on its prototype.
  const backend = Object.setPrototypeOf(gl.backend, {
    isWebGPUBackend: true,
    draw: own,
  });

  const drawn = {
    object: new Mesh(),
    getIndirect: () => ({
      array: Uint32Array.of(0, 0, 0, 0, 0, 36, 10, 0, 0, 0, 12, 3, 0, 0, 0),
    }),
    getIndirectOffset: () => [20, 40],
  };

  await press(window);
  gl.info.reset();
  backend.draw(drawn, gl.info);
  expect(own).toHaveBeenCalledOnce();
  expect(gl.info.render.drawCalls).toBe(2);
  expect(gl.info.render.triangles).toBe(12 * 10 + 4 * 3);

  await press(window);
  expect(backend.draw).toBe(own);
});

it("leaves what's held still out of the matrices composed each frame", () => {
  const scene = new Group();
  const tile = new Mesh();
  const sign = new Mesh();
  tile.position.x = 5;
  sign.position.y = 2;
  tile.add(sign);
  scene.add(holdStill(tile));
  scene.updateMatrixWorld();
  expect(sign.matrixWorld.elements.slice(12, 15)).toEqual([5, 2, 0]);
  expect(tile.matrixAutoUpdate || sign.matrixAutoUpdate).toBe(false);
});
