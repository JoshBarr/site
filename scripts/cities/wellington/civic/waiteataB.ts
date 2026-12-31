import type { Civic } from "./types";
import { waiteata } from "./waiteataParts";

// The middle one of the three blocks of flats on Waiteata Road. See
// waiteataParts.ts for what they're made from. The council's model has its
// southern box 0.9 m higher than the northern, with a tree over it: they're
// level here, as the other blocks' are.

export const waiteataB: Civic = {
  id: "waiteata-b",
  name: "Waiteata Apartments B",
  osm: 768706521,
  site: [1748139.9, 5427483, 81.9],
  instead: "building",
  create: () =>
    waiteata({
      bearing: 37.7,
      front: [-0.36, -0.28],
      top: 11.3,
      foot: -4.5,
      yard: 1.75,
    }),
};
