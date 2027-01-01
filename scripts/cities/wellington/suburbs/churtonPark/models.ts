import type { Monument } from "../../monuments/types";
import { DARK_RAIL, footbridge } from "../paparangi/models";

// The footbridge on the track through Lakewood Reserve, traced off the council's
// aerial photo of 2025. Its rails are guesses.

export const churtonParkModels: Monument[] = [
  footbridge({
    id: "churtonParkLakewoodBridge",
    name: "the footbridge in Lakewood Reserve",
    path: [
      [2362.2, 8803.4],
      [2367.6, 8807.6],
    ],
    heights: [102.6, 102.9],
    wide: 1.9,
    rail: DARK_RAIL,
  }),
];
