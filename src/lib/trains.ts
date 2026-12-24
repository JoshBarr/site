import { city } from "../city";
import { current } from "./fold";

import type { Line } from "../city/transit";

export type { Line };

/** A train's latest fix. Units: metres, degrees from true north. */
export interface Train {
  /** Metlink's id for the unit reporting. */
  id: string;
  line: Line;
  /** GTFS direction: 0 out of Wellington, 1 in. */
  direction: number;
  /** NZTM2000 easting and northing. */
  position: [number, number];
  /** Which way it was going, or null when not reported. */
  bearing: number | null;
  /** When the fix was taken, epoch ms. */
  time: number;
  /**
   * Where it's been lately, oldest first, ending at `position`: easting,
   * northing and time, as `position` and `time`.
   */
  trail: [number, number, number][];
}

export interface TrainsResponse {
  /** Server clock, epoch ms, so clients can correct for their own. */
  time: number;
  trains: Train[];
}

/**
 * How far back trails go: they've faded out two minutes behind a train,
 * which is drawn 90 s behind live (the scene's trains/Trains.tsx DELAY),
 * so 3.5 minutes at least.
 */
export const TRAIL = 4 * 60_000;

/** A train not heard from in this long has gone out of service, or dark. */
const STALE = 5 * 60_000;

/**
 * The terrain root the scene covers, NZTM [west, south, east, north]:
 * trains beyond it aren't sent.
 */
const [east, north] = city.origin;
const half = city.rootSize / 2;

const [WEST, SOUTH, EAST, NORTH] = [
  east - half,
  north - half,
  east + half,
  north + half,
];

/** Whether a vehicle is within MAP_BOUNDS. */
export const onMap = ({ position: [e, n] }: { position: [number, number] }) =>
  e > WEST && e < EAST && n > SOUTH && n < NORTH;

/** The whole feed quiet this long, and what it last said goes too. */
const QUIET = 20 * 60_000;

/** Those of `trains` recent enough to show at `now` (see `current`). */
export const fresh = <T extends Pick<Train, "time">>(
  trains: T[],
  now = Date.now()
) => current(trains, now, STALE, QUIET);
