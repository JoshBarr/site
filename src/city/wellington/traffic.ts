/**
 * Traffic per lane, vehicles an hour, each hour from midnight, as NZTA's
 * counters (TMS, CC BY 4.0) had it in June 2024, a month of NZ standard
 * time, so local. On the commuter motorways north of the city (SH1 at Tawa
 * and Newlands, SH2 north of Ngauranga in; SH1 and SH2 at Ngauranga and
 * the Terrace Tunnel out), weekdays toward the city and away from it, and
 * weekends either way: the morning comes in early from Porirua and the
 * Hutt, busiest from 6 to 7 at Tawa.
 */
const COMMUTE_IN = [
  40, 30, 40, 70, 110, 340, 1130, 1290, 1160, 920, 780, 780, 760, 770, 820, 890,
  1010, 940, 620, 400, 320, 260, 160, 90,
];

const COMMUTE_OUT = [
  60, 30, 30, 30, 50, 120, 360, 720, 740, 610, 580, 640, 710, 740, 860, 830,
  880, 770, 740, 550, 460, 360, 200, 120,
];

const COMMUTE_WEEKEND = [
  120, 80, 60, 60, 60, 80, 170, 260, 400, 600, 760, 860, 920, 920, 910, 900,
  860, 740, 560, 420, 340, 280, 200, 130,
];

/**
 * South of the city, through Te Aro and out to the airport: the shape of
 * Ruahine St, Calabar Rd, Patterson St and Vivian St, either way, at the
 * mean of those, Cobham Dr's and Arthur St's weekday counts. Busy all day,
 * but later in the morning than the motorways.
 */
const CITY_WEEKDAY = [
  90, 50, 30, 70, 120, 240, 520, 780, 850, 770, 720, 740, 790, 780, 800, 860,
  840, 830, 810, 690, 550, 400, 250, 150,
];

const CITY_WEEKEND = [
  190, 130, 90, 110, 130, 120, 190, 390, 520, 640, 760, 850, 860, 860, 860, 860,
  820, 790, 710, 570, 440, 340, 260, 180,
];

/**
 * SH58 over Haywards Hill, at NZTA's Pāuatahanui East counter (TMS site 73,
 * one lane each way), June 2024 like the rest: weekdays west, toward
 * Porirua and Transmission Gully, busiest in the morning, and east, toward
 * the Hutt, in the evening; weekends the mean of both ways. Vehicles an
 * hour each way, however many lanes there are: ~9,500 a weekday.
 */
const HAYWARDS_WEST = [
  30, 20, 10, 30, 40, 130, 620, 1160, 870, 600, 460, 460, 470, 540, 620, 800,
  980, 820, 440, 230, 170, 140, 80, 50,
];

const HAYWARDS_EAST = [
  20, 20, 20, 20, 40, 130, 520, 800, 790, 550, 480, 470, 490, 530, 630, 810,
  1100, 940, 400, 240, 180, 140, 90, 50,
];

const HAYWARDS_WEEKEND = [
  70, 60, 30, 20, 20, 40, 80, 130, 260, 400, 560, 640, 660, 670, 700, 700, 640,
  490, 330, 220, 170, 110, 70, 40,
];

/** The commute either way, for roads it runs both ways round: a ring. */
const COMMUTE_BOTH = [
  50, 30, 40, 50, 80, 230, 740, 1000, 950, 760, 680, 710, 740, 760, 840, 860,
  940, 860, 680, 480, 390, 310, 180, 100,
];

/** Weekdays toward the city and away from it, and weekends, an hour. */
export interface Profiles {
  inbound: readonly number[];
  outbound: readonly number[];
  weekend: readonly number[];
}

const COMMUTE: Profiles = {
  inbound: COMMUTE_IN,
  outbound: COMMUTE_OUT,
  weekend: COMMUTE_WEEKEND,
};

const TOWN: Profiles = {
  inbound: CITY_WEEKDAY,
  outbound: CITY_WEEKDAY,
  weekend: CITY_WEEKEND,
};

/**
 * How busy roads other than SH1 and SH2 are, by roads.json's `road`: as
 * `scale` times a profile, vehicles an hour each way, spread over the
 * lanes (SH1's and SH2's are per lane). Which way's toward the city is
 * taken over the whole carriageway, not bin by bin, since these wind.
 * SH59 has no counter between Linden and the edge of the map (only at
 * Paekākāriki, past it, ~4,500 a day each way): the commute's shape at
 * ~9,600 a day each way is a guess, busier through Porirua than up the
 * coast. The Mungavin Interchange's ring and ramps are guesses too.
 */
const ROAD_DEMAND = new Map<string, { profiles: Profiles; scale: number }>([
  [
    "SH58",
    {
      profiles: {
        inbound: HAYWARDS_WEST,
        outbound: HAYWARDS_EAST,
        weekend: HAYWARDS_WEEKEND,
      },
      scale: 1,
    },
  ],
  ["SH59", { profiles: COMMUTE, scale: 0.7 }],
  [
    "Mungavin Interchange",
    {
      profiles: {
        inbound: COMMUTE_BOTH,
        outbound: COMMUTE_BOTH,
        weekend: COMMUTE_WEEKEND,
      },
      scale: 0.35,
    },
  ],
]);

/**
 * Where "toward the city" is toward, and south of which traffic's the
 * city's: Lambton Quay, NZTM.
 */
const CITY: [number, number] = [1748700, 5427800];

export const traffic = {
  centre: CITY,
  inTown: (_east: number, south: number) => south > 0,
  commute: COMMUTE,
  town: TOWN,
  roads: ROAD_DEMAND,
};

export type LaneZone = "motorway" | "tunnel" | "gorge";
// What a lane sign's likely showing. NZTA doesn't publish what its lane
// control signs show, so this is an estimate: the speed register says the
// limit's variable where they hang (scripts/traffic/build_signs.mjs), NZTA's
// live speeds say how fast traffic's going under them, and the hour says
// how busy it usually is. How each stretch runs is as Wellington's drivers
// know it: the gorge is 80 unless there's a crash; the Terrace Tunnel 70
// unless it's very busy; the motorway between drops to 60 in the morning
// and evening rush, back to 80 as it eases, and 100 once it's clear. The
// thresholds are guesses.

/** Under this, km/h, the gorge has had a crash: 60. */
const CRASH = 30;

/** Under this, km/h, the tunnel's very busy: 60. */
const TUNNEL_BUSY = 45;

/** Under these, km/h, the motorway's queueing (60) or slowed (80). */
const QUEUE = 55;
const SLOWED = 75;

/**
 * At this much traffic, vehicles an hour a lane the busier way, the
 * motorway's in its rush (60), or busy (80): the counters' hours have the
 * morning's at 6 to 9 over 1100, the evening's at 4 to 6 near 1000.
 */
const RUSH = 1000;
const BUSY = 850;

/**
 * The limit a lane sign on `zone` likely shows, km/h: from how fast traffic
 * goes under it (km/h, null with no reading) and how busy the hour usually
 * is (vehicles an hour a lane, the busier way).
 */
export function estimateLimit(
  zone: LaneZone,
  kmh: number | null,
  perLane: number
): number {
  const under = (limit: number) => kmh !== null && kmh < limit;

  if (zone === "gorge") return under(CRASH) ? 60 : 80;

  if (zone === "tunnel") return under(TUNNEL_BUSY) ? 60 : 70;

  if (under(QUEUE) || perLane >= RUSH) return 60;

  if (under(SLOWED) || perLane >= BUSY) return 80;

  return 100;
}
