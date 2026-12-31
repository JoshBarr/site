import type { Civic } from "./types";
import { waiteata } from "./waiteataParts";

// The southern of the three blocks of flats on Waiteata Road, and the one in
// the university's photo. A timber deck carries the parking along its front
// over the bank. See waiteataParts.ts for what they're made from.

export const waiteataC: Civic = {
  id: "waiteata-c",
  name: "Waiteata Apartments C",
  osm: 768706522,
  site: [1748133.1, 5427454.4, 79.4],
  instead: "building",
  create: () =>
    waiteata({
      bearing: 2.23,
      front: [-1.77, -0.64],
      top: 12.6,
      foot: -3.5,
      yard: 2.2,
      deck: { u: [0.6, 9.4], out: [1.45, 6.4] },
    }),
};
