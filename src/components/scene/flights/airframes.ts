import { aircraftDesign, fleet, sharedTypes, type DesignId } from "./fleet";
import type { Aircraft } from "../../../lib/flights";

// What to draw for an aircraft: a shape and how long it is, from its ICAO
// type where we know it, else its ADS-B category.

export type Shape = "jet" | "prop" | "twin" | "light" | "helicopter";

export interface Airframe {
  shape: Shape;
  /** Metres, nose to tail. */
  length: number;
}

/** Other visitors outside the modelled fleet. Length in metres. */
const TYPES = new Map(
  Object.entries({
    E190: ["jet", 36.2],
    B788: ["jet", 56.7],
    B77W: ["jet", 73.9],
    B772: ["jet", 63.7],
    A359: ["jet", 66.8],
    A333: ["jet", 63.7],
    C56X: ["jet", 16],
    DH8D: ["prop", 32.8],
    B190: ["twin", 17.6],
    PC12: ["prop", 14.4],
    P68: ["prop", 9.4],
    C210: ["light", 8.6],
    BE36: ["light", 8.4],
    // Topdressers.
    P750: ["light", 11.8],
    AS55: ["helicopter", 12.9],
    AW09: ["helicopter", 12.7],
    B407: ["helicopter", 12.7],
    R22: ["helicopter", 8.8],
    R66: ["helicopter", 11.6],
  } satisfies Record<string, [Shape, number]>)
);

/** By ADS-B emitter category when the type isn't known. */
const CATEGORIES = new Map(
  Object.entries({
    A1: ["light", 9],
    A2: ["prop", 26],
    A3: ["jet", 38],
    A4: ["jet", 47],
    A5: ["jet", 65],
    A6: ["jet", 20],
    A7: ["helicopter", 12],
  } satisfies Record<string, [Shape, number]>)
);

// A neutral silhouette keeps unidentified traffic in the same
// four detail levels. Keep this separate from positive identification
// so the audit and operator paint never treat a guess as a match.
export function airframeFor(
  aircraft: Aircraft
): Airframe & { design: DesignId | null } {
  const identified = aircraftDesign(aircraft);

  if (identified) {
    const { shape, length } = fleet[identified];

    const shared = sharedTypes.get(aircraft.type?.trim().toUpperCase() ?? "");

    return {
      design: identified,
      shape,
      length: shared?.[0] === identified ? shared[1] : length,
    };
  }

  const [shape, length] = TYPES.get(aircraft.type ?? "") ??
    CATEGORIES.get(aircraft.category ?? "") ?? ["light", 9];

  const design =
    shape === "light"
      ? "cessna"
      : shape === "helicopter"
        ? "AS50"
        : shape === "jet" && length >= 30
          ? length >= 43
            ? "a321"
            : "a320"
          : null;

  return { shape, length, design };
}
