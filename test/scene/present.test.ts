// @vitest-environment happy-dom
import {
  NodeFrame,
  PerspectiveCamera,
  RenderPipeline,
  Scene,
} from "three/webgpu";
import { reflector, vec4 } from "three/tsl";
import { afterEach, expect, it, vi } from "vitest";
import { createPresenter } from "../../src/components/scene/frame/present";
import { shareHazeVolume } from "../../src/components/scene/hazeVolume";
import {
  drawInMirrorFog,
  mirrorFogs,
} from "../../src/components/scene/ocean/mirrorFog";
import * as pipelines from "../../src/components/scene/pipelines";
import { createRenderer } from "./render";

const canvas = () =>
  createRenderer({ canvas: document.createElement("canvas") });

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Which of the two a frame draws, in turn. */
function presented(shows: () => boolean) {
  const whole = vec4(1);
  const plain = vec4(0);
  const drawn: string[] = [];

  vi.spyOn(RenderPipeline.prototype, "render").mockImplementation(function (
    this: RenderPipeline
  ) {
    drawn.push(this.outputNode === whole ? "whole" : "plain");
  });

  const presenter = createPresenter(canvas());
  presenter.show(whole, { plain, shows });

  return {
    presenter,
    frame() {
      drawn.length = 0;
      presenter.render();

      return [...drawn];
    },
  };
}

it("draws the whole picture over the plain one until that's compiled", () => {
  let built = () => {};

  vi.spyOn(pipelines, "letWait").mockImplementation((_, __, done) => {
    built = done;

    return true;
  });
  const { presenter, frame } = presented(() => false);

  expect(frame()).toEqual(["plain", "whole"]);
  expect(frame()).toEqual(["plain", "whole"]);
  built();
  expect(frame()).toEqual(["plain"]);
  presenter.dispose();
});

it("draws the whole picture alone while something in it shows", () => {
  let wet = true;
  const { presenter, frame } = presented(() => wet);

  expect(frame()).toEqual(["whole"]);
  wet = false;
  // Compiled as it's drawn here, so it's had its one frame of both.
  expect(frame()).toEqual(["plain", "whole"]);
  expect(frame()).toEqual(["plain"]);
  wet = true;
  expect(frame()).toEqual(["whole"]);
  presenter.dispose();
});

it("has only the whole picture with ?off=plainframe", () => {
  vi.stubGlobal("location", new URL("https://example.test/?off=plainframe"));
  const { presenter, frame } = presented(() => false);

  expect(frame()).toEqual(["whole"]);
  presenter.dispose();
});

it("keeps the haze volume for the frame's next passes, and frees it after the last", async () => {
  const renderer = canvas();
  const camera = new PerspectiveCamera();
  const first = shareHazeVolume(renderer, camera, false);
  const freed = vi.spyOn(first.volume, "dispose");

  // As a graph's made again: the old one given up, the new one made.
  first.dispose();
  const second = shareHazeVolume(renderer, camera, false);
  await Promise.resolve();
  expect(second.volume).toBe(first.volume);
  expect(freed).not.toHaveBeenCalled();

  // Another camera's is another volume.
  const other = shareHazeVolume(renderer, new PerspectiveCamera(), false);
  expect(other.volume).not.toBe(first.volume);
  expect(freed).toHaveBeenCalledOnce();

  const last = vi.spyOn(other.volume, "dispose");
  second.dispose();
  other.dispose();
  await Promise.resolve();
  expect(last).toHaveBeenCalledOnce();
});

it("draws the sea's mirror in its own fog, and puts the scene's back", () => {
  const scene = new Scene();
  const own = vec4(0);
  const mirrored = vec4(1);
  const { reflector: mirror } = reflector();
  const seen: unknown[] = [];
  let fails = false;

  mirror.updateBefore = () => {
    seen.push(scene.fogNode);

    if (fails) throw Error("lost device");
  };

  drawInMirrorFog(mirror);
  scene.fogNode = own;
  const frame = Object.assign(new NodeFrame(), { scene });

  mirror.updateBefore(frame);
  mirrorFogs.set(scene, mirrored);
  mirror.updateBefore(frame);
  expect(seen).toEqual([own, mirrored]);
  expect(scene.fogNode).toBe(own);

  fails = true;
  expect(() => mirror.updateBefore(frame)).toThrow("lost device");
  expect(scene.fogNode).toBe(own);
});
