export const stations = {
  birdRegion: "NZ-WGN",
  harbourBounds: [-41.4, 174.74, -41.19, 174.96],
  airport: { code: "NZWN", height: 12 },
  forecast: { lon: 174.7787, lat: -41.276825 },
  hilltop: "https://hilltop.gw.govt.nz/data.hts",
  tide: "WLGT",
  buoy: /^Wellington Harbour at Baring Head Wave Buoy \((?:North \(A\)|South \(B\))\)$/,
  nzta: {
    region: 9,
    roads: ["SH1", "SH2", "SH58", "SH59"],
    signs: [174.72, -41.36, 175.2, -40.94],
  },
};

/**
 * For speeds in km/h. Hilltop says the fire weather (NRFA) stations' are
 * m/s, but Belmont's would then average 75 km/h.
 */
const KMH = 1 / 3.6;

/** Each site, its measurements, and what its speeds are multiplied by for m/s. */
export const STATIONS = [
  {
    site: "Karori Stream at Samuel Marsden School",
    speed: "Wind Speed",
    direction: "Wind Direction",
    scale: 1,
  },
  {
    site: "NRFA at Belmont",
    speed: "Wind Speed",
    direction: "Wind Direction",
    scale: KMH,
  },
  {
    site: "NRFA at Remutaka Forest Park",
    speed: "Wind Speed",
    direction: "Wind Direction",
    scale: KMH,
  },
  {
    site: "Birch Lane AQ",
    speed: "Wind Speed (10m)",
    direction: "Wind Direction (10m)",
    scale: 1,
  },
  {
    site: "Upper Hutt at Savage Park AQ",
    speed: "Wind Speed (10m)",
    direction: "Wind Direction (10m)",
    scale: 1,
  },
  {
    site: "Willis St AQ",
    speed: "Wind Speed (6m)",
    direction: "Wind Direction (6m)",
    scale: 1,
  },
] as const;
