import type { Monument } from "../../monuments/types";
import { DARK_RAIL, footbridge, PALE_RAIL } from "../paparangi/models";

// Two footbridges over the stream in Glenside Reserve, and the boardwalk at the
// foot of the zigzag track down from Stebbings Valley's new street. They're
// traced off the council's aerial photo of 2025, and their rails are guesses.

export const glensideModels: Monument[] = [
  footbridge({
    id: "glensideReserveNorthBridge",
    name: "the north footbridge in Glenside Reserve",
    path: [
      [2724.1, 9621.7],
      [2726.8, 9627.4],
    ],
    heights: [76.7, 76.7],
    wide: 1.2,
    rail: DARK_RAIL,
  }),
  footbridge({
    id: "glensideReserveSouthBridge",
    name: "the south footbridge in Glenside Reserve",
    path: [
      [2730.2, 9509.5],
      [2731.9, 9515],
    ],
    heights: [75, 75.05],
    wide: 1.6,
    rail: DARK_RAIL,
  }),
  footbridge({
    id: "glensideStebbingsBoardwalk",
    name: "the boardwalk below Stebbings Valley's playground",
    path: [
      [2690, 10275.8],
      [2692.7, 10275.9],
      [2695.3, 10275.2],
      [2698.5, 10273.5],
    ],
    heights: [89.95, 90.1, 90.5, 91.15],
    wide: 1.2,
    rail: PALE_RAIL,
  }),
];
