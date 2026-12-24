import type { Conditions } from "../lib/weather";

type Pair = [number, number];

/** Latitude and longitude in degrees, projected east and north in metres. */
export interface Projection {
  project(latitude: number, longitude: number): Pair;
  unproject(easting: number, northing: number): Pair;
}

/** Projected positions are [east, north] in metres. Local directions
 * and offsets are [east, south], following the terrain's X and Z axes. */
export interface Airfield {
  code: string;
  centre: Pair;
  path: string;
  lights: string;
  /** Optional hours of reduced traffic, local minutes after midnight. */
  curfew?: Pair;
  designators: [string, string];
  markings: {
    thresholdPairs: number;
    aiming: { from: number; length: number; inner: number; width: number };
    touchdown: Pair[];
  };
  buildings: number[][];
  textures: {
    bounds: [number, number, number, number];
    lineRange: number;
    paveRange: number;
    holdingDepth: number;
  };
  /** Distances along the projected axis from the surveyed reference end. */
  runway: {
    start: Pair;
    axis: Pair;
    length: number;
    width: number;
    thresholds: Pair;
    stopway: Pair;
  };
}

export interface CityConfig {
  projection: Projection;
  origin: Pair;
  rootSize: number;
  timeZone: string;
  observer: { latitude: number; longitude: number };
  camera: {
    position: Pair;
    altitude: number;
    target: Pair;
    targetAltitude: number;
    northLimit: number;
  };
  shadows: { centre: Pair; extent: number };
  backdrops: readonly { name: string; url: string }[];
  coast: { url: string; extent: number };
  snow: { low: number; high: number; highestDay: number };
  fallbackWeather: Conditions;
  rainThreshold: number;
  holidays: { country: string; region: string };
  airfield: Airfield | null;
  parking?: string[];
  windField: string;
  windCalibration: string;
  ocean: {
    harbourFetch: number;
    initial: { fetch: number; swell: number };
    exposure(direction: number): { fetch: number; swell: number };
  };
  skyglow: [number, number, number];
  probe?: Pair;
  fog: {
    origin: Pair;
    sea: { skew: number; width: Pair; start: Pair };
    valley: { offset: Pair; axis: Pair; width: Pair; start: Pair };
  } | null;
}
