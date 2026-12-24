import { railLines } from "./wellington/transit";

export {
  railLines,
  weekdayPeaks,
  SHORTER,
  NOT_BUSES,
} from "./wellington/transit";

export type Line = keyof typeof railLines;

// SAFETY: the keys of the configured lines, at least one for this provider.
export const lineCodes = Object.keys(railLines) as [Line, ...Line[]];
