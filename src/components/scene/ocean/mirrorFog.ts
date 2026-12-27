import {
  type Camera,
  type Mesh,
  type Node,
  NodeFrame,
  type Object3D,
  type ReflectorNode,
} from "three/webgpu";
import { drawAhead } from "../frame/ahead";

/**
 * The fog on what a scene's sea mirrors, where it isn't what's on the scene:
 * the city's glow in it, that the haze volume has for the camera's own view
 * (see glowLeftToVolume in ../hazeVolume.ts).
 */
export const mirrorFogs = new WeakMap<Object3D, Node>();

/** Has the mirror drawn in it, whatever else it does as it's drawn. */
export function drawInMirrorFog(mirror: ReflectorNode["reflector"]) {
  const draw = mirror.updateBefore.bind(mirror);

  mirror.updateBefore = (frame) => {
    const { scene } = frame;
    const fog = scene && mirrorFogs.get(scene);

    if (!fog) return draw(frame);

    const own = scene.fogNode;
    scene.fogNode = fog;

    try {
      return draw(frame);
    } finally {
      scene.fogNode = own;
    }
  };
}

/** Whether an object's drawn, as far as it and what it's in say. */
function isShown(object: Object3D | null): boolean {
  return !object || (object.visible && isShown(object.parent));
}

/**
 * Has `sea`'s mirror drawn before the pass `camera` draws of it is started
 * (../frame/ahead.ts), rather than in the middle of it. Any other draw of the
 * sea has its mirror drawn as three would. Returns how to stop it.
 */
export function drawMirrorAhead(
  mirror: ReflectorNode["reflector"],
  camera: Camera,
  sea: Mesh
) {
  const draw = mirror.updateBefore.bind(mirror);
  const ahead = new NodeFrame();
  let drawn = false;

  mirror.updateBefore = (frame) => {
    if (frame.camera !== camera || !drawn) return draw(frame);

    drawn = false;
  };

  const stop = drawAhead(camera, (renderer, scene) => {
    drawn = isShown(sea);

    if (!drawn) return;

    const { material } = sea;
    const [own] = Array.isArray(material) ? material : [material];
    draw(
      Object.assign(ahead, {
        renderer,
        scene,
        camera,
        object: sea,
        material: own,
      })
    );
  });

  return () => {
    stop();
    mirror.updateBefore = draw;
  };
}
