import { HEROES } from "./heroes";
import type { Landmark } from "../../buildings/landmarks";

// Looks from photos at dusk; how strong is eyeballed.
const LIGHTING: Record<keyof typeof HEROES, Landmark["lighting"]> = {
  // Floodlit stone, a lit roof crown, the glazed entrance hall aglow.
  tePapa: { flood: 1, reach: 6, windows: 0.55, crown: 0.4 },
  // Glass walls lit from inside.
  takina: { flood: 0.6, reach: 5, windows: 0.8, crown: 0 },
  michaelFowler: { flood: 1.2, reach: 8, windows: 0.4, crown: 0 },
  // Queens Wharf: heritage fronts washed, restaurants and offices lit.
  museum: { flood: 2, reach: 10, windows: 0.4, crown: 0 },
  harbourBoard: { flood: 1.5, reach: 8, windows: 0.5, crown: 0 },
  shed6: { flood: 1.2, reach: 6, windows: 0.75, crown: 0 },
  shed5: { flood: 1.2, reach: 5, windows: 0.75, crown: 0 },
  queensWharf: { flood: 0.6, reach: 5, windows: 0.75, crown: 0 },
  meridian: { flood: 0.3, reach: 5, windows: 0.7, crown: 0 },
  deloitte: { flood: 0.3, reach: 6, windows: 0.85, crown: 0 },
};

export const landmarks: Landmark[] = Object.entries(HEROES).map(
  ([id, footprint]) => ({
    id,
    footprint,
    // SAFETY: Object.entries supplies HEROES keys and LIGHTING covers all of them.
    lighting: LIGHTING[id as keyof typeof HEROES],
  })
);
