import {
  Mesh,
  NodeFrame,
  PerspectiveCamera,
  type Renderer,
  Scene,
} from "three/webgpu";
import { reflector } from "three/tsl";
import { expect, it, vi } from "vitest";
import { drawAhead, runAhead } from "../../src/components/scene/frame/ahead";
import { drawMirrorAhead } from "../../src/components/scene/ocean/mirrorFog";

// SAFETY: only handed on.
const renderer = {} as Renderer;

it("draws what a camera's pass reads ahead of it, until told to stop", () => {
  const scene = new Scene();
  const [camera, other] = [new PerspectiveCamera(), new PerspectiveCamera()];
  const draw = vi.fn();
  const stop = drawAhead(camera, draw);
  runAhead(renderer, scene, other);
  expect(draw).not.toHaveBeenCalled();
  runAhead(renderer, scene, camera);
  expect(draw).toHaveBeenCalledExactlyOnceWith(renderer, scene);
  stop();
  runAhead(renderer, scene, camera);
  expect(draw).toHaveBeenCalledOnce();
});

it("draws the sea's mirror once a frame, ahead of the pass or in it", () => {
  const scene = new Scene();
  const [camera, other] = [new PerspectiveCamera(), new PerspectiveCamera()];
  const sea = new Mesh();
  scene.add(sea);
  const draw = vi.fn();

  const mirror = reflector().reflector;
  mirror.updateBefore = draw;

  const stop = drawMirrorAhead(mirror, camera, sea);

  const reach = (eye: PerspectiveCamera) => {
    const frame = new NodeFrame();
    frame.camera = eye;
    mirror.updateBefore(frame);
  };

  runAhead(renderer, scene, camera);
  expect(draw).toHaveBeenCalledOnce();
  expect(draw.mock.calls[0][0]).toMatchObject({ camera, scene, object: sea });
  // The pass comes to the sea, and its mirror's there.
  reach(camera);
  expect(draw).toHaveBeenCalledOnce();
  // Another camera's has to be drawn.
  runAhead(renderer, scene, camera);
  reach(other);
  expect(draw).toHaveBeenCalledTimes(3);
  reach(camera);
  expect(draw).toHaveBeenCalledTimes(3);
  // With the sea hidden there's nothing to draw ahead, and if it's come to
  // all the same it's drawn there.
  scene.visible = false;
  runAhead(renderer, scene, camera);
  expect(draw).toHaveBeenCalledTimes(3);
  reach(camera);
  expect(draw).toHaveBeenCalledTimes(4);
  scene.visible = true;
  stop();
  runAhead(renderer, scene, camera);
  expect(draw).toHaveBeenCalledTimes(4);
});
