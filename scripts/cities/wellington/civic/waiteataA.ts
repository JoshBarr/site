import type { Civic } from "./types";
import { waiteata } from "./waiteataParts";

// The northern of the three blocks of flats on Waiteata Road, over the steepest
// part of the bank. See waiteataParts.ts for what they're made from.

export const waiteataA: Civic = {
  id: "waiteata-a",
  name: "Waiteata Apartments A",
  osm: 768706520,
  site: [1748155.4, 5427503.9, 85],
  instead: "building",
  create: () =>
    waiteata({
      bearing: 34.4,
      front: [-1.51, 0.22],
      top: 11.1,
      foot: -9.5,
      yard: 1.55,
    }),
};
