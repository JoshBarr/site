import type { Fix } from "../../../lib/flights";
import type { Airfield } from "../../../city/config";
import type { ToWorld } from "./path";
import type { Runway } from "./route";

/**
 * Airborne traffic within this far of the runway's middle, metres, along
 * and across it, this low, and tracking within ALIGNED of it, shows which
 * way it's in use.
 */
const NEAR = 12_000;
const ACROSS = 600;
const LOW = 800;
const ALIGNED = (20 * Math.PI) / 180;

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * Which way the runway's in use: as the latest traffic lined up on it used
 * it, or, with none seen, into `windFrom` (degrees true).
 */
export function approaches(
  airport: Airfield | null,
  fixes: Fix[][],
  windFrom: number,
  toWorld: ToWorld
) {
  if (!airport) return {};
  const { runway: RUNWAY, code } = airport;
  const course = Math.atan2(RUNWAY.axis[0], RUNWAY.axis[1]);
  const middle = RUNWAY.length / 2;
  const me = RUNWAY.start[0] + RUNWAY.axis[0] * middle;
  const mn = RUNWAY.start[1] + RUNWAY.axis[1] * middle;
  let latest = -Infinity;
  let seen: boolean | null = null;

  for (const [easting, northing, altitude, time, , track] of fixes.flat()) {
    if (altitude === null || altitude > LOW || track === null) continue;

    if (time <= latest) continue;
    const de = easting - me;
    const dn = northing - mn;
    const along = de * RUNWAY.axis[0] + dn * RUNWAY.axis[1];
    const across = dn * RUNWAY.axis[0] - de * RUNWAY.axis[1];

    if (Math.abs(along) > NEAR || Math.abs(across) > ACROSS) continue;
    const off = Math.abs(wrap((track * Math.PI) / 180 - course));

    if (off < ALIGNED) seen = true;
    else if (off > Math.PI - ALIGNED) seen = false;
    else continue;
    latest = time;
  }

  const forward = seen ?? Math.cos((windFrom * Math.PI) / 180 - course) >= 0;

  function threshold(alongAxis: boolean): Runway {
    const along = RUNWAY.thresholds[alongAxis ? 0 : 1];

    return {
      at: toWorld(
        RUNWAY.start[0] + RUNWAY.axis[0] * along,
        RUNWAY.start[1] + RUNWAY.axis[1] * along
      ),
      course: alongAxis ? course : course + Math.PI,
    };
  }

  return { code, arriving: threshold(forward), departing: threshold(!forward) };
}
