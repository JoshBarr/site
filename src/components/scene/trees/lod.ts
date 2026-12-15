// Finish the blends at the original 60 m and 120 m cutoffs so high-detail
// geometry doesn't reach farther. ?treeclose= sets the first cutoff.
const close = Number(
  (typeof location !== "undefined" &&
    new URLSearchParams(location.search).get("treeclose")) ||
    60
);

export const CLOSE_TO_MID = [close * 0.8, close] as const;
export const MID_TO_FAR = [close * 1.8, close * 2] as const;

/** Distances at which a model can contribute to the picture, in metres. */
export const MODEL_RANGES = [
  [0, CLOSE_TO_MID[1]],
  [CLOSE_TO_MID[0], MID_TO_FAR[1]],
  [MID_TO_FAR[0], Infinity],
] as const;
