import type { Traffic } from "./sim";
import type { Asphalt } from "./surface";

// The traffic running on the highways, for other layers' vehicles on the
// same roads (buses) to share them with: set while the traffic layer's up.

interface Highways {
  traffic: Traffic | null;
  /** The streets as they're drawn, for as far round the camera as they are. */
  surface: Asphalt | null;
}

export const highways: Highways = { traffic: null, surface: null };
