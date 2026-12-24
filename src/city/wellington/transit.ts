// Typical carriage counts off peak and at peak. Hauled sets also need a locomotive.
export const railLines = {
  KPL: { route: 2, name: "Kāpiti Line", hauled: false, cars: [4, 6] },
  HVL: { route: 5, name: "Hutt Valley Line", hauled: false, cars: [4, 6] },
  MEL: { route: 3, name: "Melling Line", hauled: false, cars: [2, 2] },
  WRL: { route: 4, name: "Wairarapa Line", hauled: true, cars: [6, 6] },
  JVL: { route: 6, name: "Johnsonville Line", hauled: false, cars: [2, 2] },
} as const;

export const weekdayPeaks = [
  [7 * 60, 9 * 60],
  [16 * 60, 18.5 * 60],
];

/** Said shorter on a sign than in the timetable. */
export const SHORTER: [RegExp, string][] = [
  [/Victoria University of Wellington/i, "Victoria Uni"],
];

/**
 * Routes that aren't buses or trains: the Days Bay ferry (on AIS, so it's
 * among the ships already) and the cable car.
 */
export const NOT_BUSES = new Set([8, 9]);
