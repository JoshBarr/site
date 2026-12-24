import { toNztm, fromNztm } from "../../lib/nztm";
import type { CityConfig } from "../config";
import { RUNWAY, AIRFIELD_TEXTURES, BUILDINGS } from "./airport";
import world from "./world.json";

export const city: CityConfig = {
  projection: { project: toNztm, unproject: fromNztm },
  origin: [world.origin[0], world.origin[1]],
  rootSize: world.rootSize,
  timeZone: "Pacific/Auckland",
  observer: { latitude: -41.2865, longitude: 174.7762 },
  camera: {
    position: [1752500, 5429000],
    altitude: 900,
    target: [1747500, 5428700],
    targetAltitude: 150,
    northLimit: 5450500,
  },
  shadows: { centre: [1745500, 5429000], extent: 32000 },
  backdrops: world.backdrops,
  coast: { url: "/farland/coast.png", extent: 512000 },
  snow: { low: 1200, high: 2600, highestDay: 55 },
  fallbackWeather: {
    time: new Date(0).toISOString(),
    cloudCover: 0.35,
    cloudBase: 900,
    visibility: 30000,
    humidity: 0.7,
    precipitation: 0,
    wind: { speed: 7, direction: 340 },
    windAloft: { speed: 10, direction: 340 },
  },
  rainThreshold: 0.3,
  holidays: { country: "NZ", region: "NZ-WGN" },
  airfield: {
    code: "WLG",
    lights: "/scenery/airfield.bin",
    runway: RUNWAY,
    textures: AIRFIELD_TEXTURES,
    buildings: BUILDINGS,
    centre: [-41.327, 174.805],
    path: "/airport",
    curfew: [60, 330],
    designators: ["34", "16"],
    // Pairs of threshold stripes and touchdown rows for this 45 m runway.
    markings: {
      thresholdPairs: 6,
      aiming: { from: 300, length: 45, inner: 9, width: 6 },
      touchdown: [
        [150, 3],
        [450, 2],
        [600, 2],
      ],
    },
  },
  parking: ["/scenery/details/parking.bin"],
  probe: [1749280, 5427744],
  windCalibration: "/wind/stations.json",
  ocean: {
    harbourFetch: 12000,
    initial: { fetch: 60000, swell: 0.3 },
    // Southerlies arrive off the Southern Ocean. Northerlies cross Cook Strait.
    exposure: (direction) =>
      direction > 120 && direction < 240
        ? { fetch: 500000, swell: 0.6 }
        : { fetch: 80000, swell: 0.3 },
  },
  skyglow: [0.92, 0.95, 1],
  windField: "/wind/field.png",
  fog: {
    origin: [1754000, 5431000],
    // World metres relative to the harbour centre. Each band widens
    // across its axis and fades in along it.
    sea: { skew: 0.28, width: [2400, 6800], start: [-5400, -1500] },
    valley: {
      offset: [4300, -3800],
      axis: [0.72, -0.694],
      width: [1100, 3600],
      start: [-1800, 450],
    },
  },
};
