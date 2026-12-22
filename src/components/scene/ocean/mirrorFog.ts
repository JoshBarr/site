import type { Node, Object3D, ReflectorNode } from "three/webgpu";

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
