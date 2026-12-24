import { Vector3 } from "three/webgpu";
import { uniform } from "three/tsl";
import { perRenderer } from "../rendererResources";

/** Mutable inputs shared by the sky, cloud lighting, terrain and water
 * within one renderer. The lighting snapshot itself is an immutable value. */
export const bindingsFor = perRenderer(() => ({
  sunDirection: uniform(new Vector3(0, 1, 0)),
  sunIntensity: uniform(1),
  moonlit: uniform(0),
  skyBrightness: uniform(1),
  overcast: uniform(0),
  skylight: uniform(0.25),
  hazeDensity: uniform(1e-4),
  /** The hardest rain anywhere, mm/h (../clouds/rainField.ts has where). */
  rainfall: uniform(0),
  sunUnderCloud: uniform(1),
  sunOnDeck: uniform(0),
  windowLights: uniform(0),
  windowsLit: uniform(0.4),
  limitingMagnitude: uniform(-10),
  clearAround: uniform(new Vector3(0, -1e7, 0)),
  clearRadius: uniform(0),
  // The telescope fades the march at high magnification.
  cloudsSeen: uniform(1),
}));
