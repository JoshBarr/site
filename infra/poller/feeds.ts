import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import { fetchCloudMap } from "../../src/lib/cloudMap";
import { HISTORY, type RouteEnd } from "../../src/lib/flights";
import { fetchAirspace, LatLon, lookupRoutes } from "../../src/lib/flightStore";
import { fetchGridFlow } from "../../src/lib/gridFlow";
import {
  buses,
  clouds,
  flights,
  grid,
  headings,
  type LiveData,
  type LiveRecord,
  metar,
  quakes,
  radar,
  rain,
  routePrefix,
  routes,
  signs,
  tide,
  toRecord,
  traffic,
  trains,
  vessels,
  waves,
  weather,
  windStations,
} from "../../src/lib/liveRecords";
import { fetchMetar } from "../../src/lib/metar";
import { fetchBuses, fetchTrains } from "../../src/lib/metlink";
import { fetchSigns, fetchTraffic } from "../../src/lib/nzta";
import { fetchQuakes } from "../../src/lib/quakes";
import { fetchRadar } from "../../src/lib/radar";
import { RADAR_FRAME, RADAR_KEPT } from "../../src/lib/radarGrid";
import { fetchGaugeSites, fetchRainfall } from "../../src/lib/rainGauges";
import { fetchMeanLevel, fetchTide } from "../../src/lib/tide";
import { onMap, TRAIL } from "../../src/lib/trains";
import { pollHarbour, reportedHeading } from "../../src/lib/vesselStore";
import {
  TRAIL as VESSEL_TRAIL,
  UNDER_WAY,
  type Vessel,
} from "../../src/lib/vessels";
import { fetchWaves } from "../../src/lib/waves";
import { forecastHour, getConditions } from "../../src/lib/weather";
import { fetchWind } from "../../src/lib/windStations";
import type { LiveBucket } from "./positions";
import { all, LiveTable, newest, put } from "./table";

// The live feeds as the poller runs them: each polled about as often as it
// changes (measured in plans/infra.md), and each poll that brings something
// new appended to its log as it was fetched (see plans/dynamo.md). Each
// keeps what it's stored over its window, for the positions published from
// them (./positions.ts).

type LogCollection =
  | typeof trains
  | typeof buses
  | typeof flights
  | typeof vessels
  | typeof traffic
  | typeof signs
  | typeof weather
  | typeof quakes
  | typeof tide
  | typeof rain
  | typeof radar
  | typeof windStations
  | typeof metar
  | typeof waves
  | typeof clouds
  | typeof grid;

interface Spec<L extends LogCollection> {
  log: L;
  /** How often it's polled, ms. */
  every: number;
  /** How far into each invocation it's first polled, ms. */
  offset: number;
  /** How far back what it's stored is kept, ms: 0 for only the newest. */
  window: number;
  /**
   * Polls the feed, given what it last stored: what to store, or null if
   * there's nothing new.
   */
  poll(
    previous: LiveRecord<L> | null
  ): Effect.Effect<LiveData<L> | null, unknown, LiveTable>;
}

export interface Feed {
  readonly name: string;
  readonly every: number;
  readonly offset: number;
  /** Polls the feed, and stores what's new. */
  readonly poll: Effect.Effect<void, unknown, LiveTable | LiveBucket>;
  /** Logs what this invocation polled and wrote. */
  readonly report: Effect.Effect<void>;
}

/** A feed logged in the table. */
interface LogFeed<L extends LogCollection> extends Feed {
  /**
   * What it's stored over its window, oldest first, and the newest however
   * old: read from the table when the container's cold.
   */
  readonly polls: Effect.Effect<LiveRecord<L>[], unknown, LiveTable>;
  /** How many items it's written: when it changes, there's something new. */
  readonly writes: Effect.Effect<number>;
}

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

/** Fix times lag poll times (edge case 3), so a minute more is kept. */
const LAG = 60_000;

/** A feed, with what it remembers while the container's warm. */
const feed = <L extends LogCollection>(spec: Spec<L>) =>
  Effect.gen(function* () {
    // Undefined until read from the table.
    const recent = yield* Ref.make<LiveRecord<L>[] | undefined>(undefined);
    const written = yield* Ref.make(0);
    const stats = yield* Ref.make({ polls: 0, writes: 0, size: 0 });
    const keep = spec.window && spec.window + LAG;

    const polls = Effect.gen(function* () {
      const known = yield* Ref.get(recent);

      if (known) return known;

      const now = yield* Clock.currentTimeMillis;
      let stored = keep ? yield* all(spec.log, now - keep) : [];

      // None that recent: the newest, however old (edge case 1).
      if (!stored.length) {
        const latest = yield* newest(spec.log);
        stored = latest ? [latest] : [];
      }

      yield* Ref.set(recent, stored);

      return stored;
    });

    const poll = Effect.gen(function* () {
      yield* Ref.update(stats, (s) => ({ ...s, polls: s.polls + 1 }));
      const previous = (yield* polls).at(-1) ?? null;
      const data = yield* spec.poll(previous);

      if (data === null) return;

      const time = yield* Clock.currentTimeMillis;
      const size = yield* put(spec.log, time, data, time);
      const record = toRecord(spec.log, time, data, time);

      // Another invocation polling at the same time (a late schedule, a slow
      // NZTA) appends its own items; whoever reads them dedupes.
      yield* Ref.update(recent, (known = []) => [
        ...known.filter(({ sk }) => sk > time - keep),
        record,
      ]);

      yield* Ref.update(written, (n) => n + 1);

      yield* Ref.update(stats, (s) => ({
        ...s,
        writes: s.writes + 1,
        size,
      }));
    });

    const report = Effect.gen(function* () {
      const { polls, writes, size } = yield* Ref.getAndSet(stats, {
        polls: 0,
        writes: 0,
        size: 0,
      });

      yield* Effect.log(
        `[${spec.log.pk}] ${polls} polls, ${writes} writes of ${kb(size)}`
      );
    });

    return {
      name: spec.log.pk,
      every: spec.every,
      offset: spec.offset,
      poll,
      report,
      polls,
      writes: Ref.get(written),
    } satisfies LogFeed<L>;
  });

/**
 * Whether any of `next` has a newer fix than `previous` had for it, matched
 * by `key`.
 */
function anyNewer<T>(
  next: T[],
  previous: T[] | undefined,
  key: (item: T) => string,
  time: (item: T) => number
) {
  const before = new Map(previous?.map((item) => [key(item), time(item)]));

  return next.some((item) => time(item) > (before.get(key(item)) ?? -Infinity));
}

/** Without fixes' trails: each is only its own position. */
const withoutTrail = <T extends { trail: unknown }>({
  trail: _trail,
  ...fix
}: T) => fix;

/** How long until a route's looked up again, ms. */
const ROUTE_AGAIN = 24 * 3600_000;

/** Until one adsb.im didn't know is. */
const UNKNOWN_AGAIN = 3600_000;

/** Until one adsb.im didn't answer for is. */
const FAILED_AGAIN = 60_000;

/** adsb.im requires at least 30 s of callsigns per batch. */
const ROUTE_BATCH = 30_000;

const lookUpAgain = (airports: unknown[] | null) =>
  airports ? ROUTE_AGAIN : UNKNOWN_AGAIN;

/** What a container knows of routes, by callsign. */
interface Routes {
  /** Every airport on each one's route, or null if it isn't known. */
  known: Map<string, RouteEnd[] | null>;
  /** When each one's to be looked up again, epoch ms. */
  due: Map<string, number>;
  /** Last position of each callsign due during this batch. */
  pending: Map<string, LatLon>;
  nextBatch?: number;
}

/**
 * Looks up the routes of the callsigns in `wanted` (each where it is) that
 * are due, and stores them. Each callsign's is read from the table the
 * first time this container sees it.
 */
const updateRoutes = (memory: Routes, wanted: Map<string, LatLon>) =>
  Effect.gen(function* () {
    const { known, due, pending } = memory;

    yield* Effect.forEach(
      [...wanted.keys()].filter((callsign) => !due.has(callsign)),
      (callsign) =>
        newest(routes, routePrefix(callsign)).pipe(
          Effect.map((route) => {
            if (!route) return due.set(callsign, 0);

            known.set(callsign, route.data.airports);
            due.set(callsign, route.sk.time + lookUpAgain(route.data.airports));
          })
        ),
      { concurrency: 10, discard: true }
    );

    const now = yield* Clock.currentTimeMillis;
    memory.nextBatch ??= now + ROUTE_BATCH;

    // Keep even those seen on just one poll. A later fix replaces an earlier one.
    for (const [callsign, at] of wanted) {
      if ((due.get(callsign) ?? 0) <= now) pending.set(callsign, at);
    }

    if (now < memory.nextBatch) return;
    memory.nextBatch = now + ROUTE_BATCH;

    if (!pending.size) return;

    // Start a fresh batch even if this request fails.
    memory.pending = new Map();

    for (const callsign of pending.keys()) {
      due.set(callsign, now + FAILED_AGAIN);
    }

    const found = yield* Effect.tryPromise(() => lookupRoutes(pending));

    yield* Effect.forEach(
      found,
      ([callsign, airports]) =>
        put(routes, { callsign, time: now }, { airports }, now).pipe(
          Effect.map(() => {
            known.set(callsign, airports);
            due.set(callsign, now + lookUpAgain(airports));
          })
        ),
      { concurrency: 10, discard: true }
    );
  });

// adsb.lol answers some polls every 5 s with HTTP 429; none every 10 s.
const flightsFeed = (routeMemory: Routes) =>
  feed({
    log: flights,
    every: 10_000,
    offset: 0,
    window: HISTORY,
    poll: (previous) =>
      Effect.gen(function* () {
        const fetched = yield* Effect.tryPromise(fetchAirspace);

        const wanted = new Map(
          fetched.flatMap(({ aircraft: { callsign }, at }) =>
            callsign && at ? [[callsign, at] as const] : []
          )
        );

        // Without routes, trails just end where the aircraft were first and
        // last seen: no reason not to store them.
        yield* updateRoutes(routeMemory, wanted).pipe(
          Effect.catchCause((cause) => Effect.logError("[routes]", cause))
        );

        const sightings = fetched.map(({ aircraft, fix }) => ({
          aircraft,
          fix,
        }));

        return anyNewer(
          sightings,
          previous?.data.sightings,
          ({ aircraft }) => aircraft.hex,
          ({ fix }) => fix[3]
        )
          ? { sightings }
          : null;
      }),
  });

/**
 * Stores which way each ship points when that's changed, and fills in the
 * last one known for those moored without one. `known` is read from the
 * table when the container's cold.
 */
const rememberHeadings = (
  known: Ref.Ref<Map<number, number> | null>,
  ships: Vessel[]
) =>
  Effect.gen(function* () {
    let remembered = yield* Ref.get(known);

    if (!remembered) {
      const stored = yield* all(headings);
      remembered = new Map(stored.map(({ sk, data }) => [sk, data.heading]));
      yield* Ref.set(known, remembered);
    }

    const now = yield* Clock.currentTimeMillis;

    yield* Effect.forEach(
      ships,
      (ship) => {
        const reported = reportedHeading(ship);

        // Under way, the scene goes by its course instead.
        if (reported === null && ship.speed <= UNDER_WAY) {
          ship.heading = remembered.get(ship.mmsi) ?? null;
        }

        // Whole degrees, so a wandering course isn't a write a minute.
        const heading = reported === null ? null : Math.round(reported);

        if (heading === null || remembered.get(ship.mmsi) === heading) {
          return Effect.void;
        }

        return put(headings, ship.mmsi, { heading }, now).pipe(
          Effect.map(() => {
            remembered.set(ship.mmsi, heading);
          }),
          Effect.catchCause((cause) =>
            Effect.logError(`[headings] ${ship.mmsi}:`, cause)
          )
        );
      },
      { concurrency: 10, discard: true }
    );
  });

// Each poll fetches tracks from where trails end, so polling less often
// loses no trail, only how live the ships' positions are. Written every
// poll: moored ships are in each one.
const vesselsFeed = Effect.gen(function* () {
  // When each ship's trail ends, by MMSI.
  const ends = new Map<number, number>();
  const known = yield* Ref.make<Map<number, number> | null>(null);

  return yield* feed({
    log: vessels,
    every: 60_000,
    offset: 15_000,
    window: VESSEL_TRAIL,
    poll: () =>
      Effect.gen(function* () {
        const ships = yield* Effect.tryPromise(() => pollHarbour(ends));

        for (const { mmsi, trail } of ships) {
          const end = trail.at(-1);

          if (end) ends.set(mmsi, end[2]);
        }

        yield* rememberHeadings(known, ships);

        return { vessels: ships };
      }),
  });
});

/**
 * How often MetService is asked, ms, at least: its conditions are for the
 * hour nearest, so they're asked for again as soon as that's another.
 */
const WEATHER_EVERY = 30 * 60_000;

/** How often NZTA's message signs are asked, ms: the travel times on them move every few minutes. */
const SIGNS_EVERY = 2 * 60_000;

/** Unchanged, they're written again this often, ms: what's stored is then known not to be stale. */
const SIGNS_AGAIN = 10 * 60_000;

// Written when any sign's message has changed, and every ten minutes
// regardless. NZTA answers in two seconds or so, while other feeds sleep.
const signsFeed = Effect.gen(function* () {
  // When they were last asked, by this container.
  const asked = yield* Ref.make(-Infinity);

  return yield* feed({
    log: signs,
    every: 60_000,
    offset: 15_000,
    window: 0,
    poll: (previous) =>
      Effect.gen(function* () {
        const now = yield* Clock.currentTimeMillis;

        if (now - (yield* Ref.get(asked)) < SIGNS_EVERY) return null;

        // A cold container goes by the last write: no sooner than asked.
        if (previous && now - previous.sk < SIGNS_EVERY) return null;

        // Failing, it's asked again in two minutes, not one.
        yield* Ref.set(asked, now);

        const fetched = yield* Effect.tryPromise(fetchSigns);

        return previous &&
          now - previous.sk < SIGNS_AGAIN &&
          JSON.stringify(previous.data.messages) ===
            JSON.stringify(fetched.messages)
          ? null
          : fetched;
      }),
  });
});

/** How often the tide gauge is asked, ms: the tide's carried on between. */
const TIDE_EVERY = 5 * 60_000;

/** How long the gauge's 30-day mean is trusted, ms. */
const MEAN_AGAIN = 24 * 3600_000;

const tideFeed = Effect.gen(function* () {
  // The gauge's mean, and when it was fetched: once a day is plenty.
  const mean = yield* Ref.make<{ level: number; fetched: number } | null>(null);

  return yield* feed({
    log: tide,
    every: 60_000,
    offset: 25_000,
    window: 0,
    poll: (previous) =>
      Effect.gen(function* () {
        const now = yield* Clock.currentTimeMillis;

        if (previous && now - previous.sk < TIDE_EVERY) return null;

        let known = yield* Ref.get(mean);

        if (!known || now - known.fetched >= MEAN_AGAIN) {
          known = {
            level: yield* Effect.tryPromise(fetchMeanLevel),
            fetched: now,
          };

          yield* Ref.set(mean, known);
        }

        const { level } = known;

        return yield* Effect.tryPromise(() => fetchTide(level));
      }),
  });
});

/** How often the rain gauges are asked, ms: they're telemetered about as often. */
const RAIN_EVERY = 5 * 60_000;

/** How long the gauges' sites are trusted, ms. */
const SITES_AGAIN = 24 * 3600_000;

const rainFeed = Effect.gen(function* () {
  // Where the gauges are, and when that was fetched: they seldom move.
  const sites = yield* Ref.make<{
    where: Awaited<ReturnType<typeof fetchGaugeSites>>;
    fetched: number;
  } | null>(null);

  return yield* feed({
    log: rain,
    every: 60_000,
    offset: 35_000,
    window: 0,
    poll: (previous) =>
      Effect.gen(function* () {
        const now = yield* Clock.currentTimeMillis;

        if (previous && now - previous.sk < RAIN_EVERY) return null;

        let known = yield* Ref.get(sites);

        if (!known || now - known.fetched >= SITES_AGAIN) {
          known = {
            where: yield* Effect.tryPromise(fetchGaugeSites),
            fetched: now,
          };

          yield* Ref.set(sites, known);
        }

        const { where } = known;

        return yield* Effect.tryPromise(() => fetchRainfall(where, now));
      }),
  });
});

/**
 * How often the weather stations are asked, ms: most send every ten
 * minutes, Karori's every minute.
 */
const WIND_EVERY = 5 * 60_000;

/**
 * How often the airport's METAR is asked for, ms: it's sent on the hour and
 * half hour, and reaches NOAA about four minutes later.
 */
const METAR_EVERY = 5 * 60_000;

/** How often SLIDER's asked for a newer scan, ms: Himawari's every 10 min. */
const CLOUDS_EVERY = 2 * 60_000;

/**
 * How often the wave buoy's asked after, ms: it reports every half hour,
 * and the sea's slow to change.
 */
const WAVES_EVERY = 10 * 60_000;

const wavesFeed = Effect.gen(function* () {
  // When it was last asked: a reading's stored once, so the newest stored
  // doesn't say.
  const asked = yield* Ref.make(-Infinity);

  return yield* feed({
    log: waves,
    every: 60_000,
    offset: 37_000,
    window: 0,
    poll: (previous) =>
      Effect.gen(function* () {
        const now = yield* Clock.currentTimeMillis;

        if (now - (yield* Ref.get(asked)) < WAVES_EVERY) return null;

        const measured = yield* Effect.tryPromise(() => fetchWaves(now));

        // Not before it's answered: failing, it's asked again the next minute.
        yield* Ref.set(asked, now);

        return measured && measured.time > (previous?.data.time ?? -1)
          ? measured
          : null;
      }),
  });
});

/**
 * How often the grid's asked what it's carrying, ms: the substations' loads
 * are dispatched every five minutes, the HVDC link's transfer posted each
 * half hour.
 */
const GRID_EVERY = 5 * 60_000;

/** With no frame for this long, the radar's only asked every fifth minute, ms. */
const RADAR_LATE = 3 * RADAR_FRAME;

/**
 * Where the rain radar sees rain (RainViewer): a frame every ten minutes,
 * so it's not asked until the next is due, then each minute until it's up,
 * within five as a rule. Asking's a 1 KB JSON; a new frame's one picture of
 * 1–50 KB. The last half hour's are kept, for the positions.
 */
const radarFeed = feed({
  log: radar,
  every: 60_000,
  offset: 10_000,
  window: RADAR_KEPT,
  poll: (previous) =>
    Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      const last = previous?.data.time;

      if (last !== undefined) {
        if (now < last + RADAR_FRAME) return null;

        // RainViewer's stopped, or MetService has: asked less.
        if (now > last + RADAR_LATE && Math.floor(now / 60_000) % 5) {
          return null;
        }
      }

      return yield* Effect.tryPromise(() => fetchRadar(last));
    }),
});

/** Every feed, made once per container, and what they know of routes. */
export const makeFeeds = Effect.gen(function* () {
  const routeMemory: Routes = {
    known: new Map(),
    due: new Map(),
    pending: new Map(),
  };

  const logs = yield* Effect.all({
    flights: flightsFeed(routeMemory),

    // Buses never go quiet, so every poll writes; they're drawn 60 s behind
    // along their routes, so 20 s apart loses little.
    buses: feed({
      log: buses,
      every: 20_000,
      offset: 5_000,
      window: TRAIL,
      poll: (previous) =>
        Effect.tryPromise(fetchBuses).pipe(
          Effect.map((fetched) => {
            const fixes = fetched.filter(onMap).map(withoutTrail);

            return anyNewer(
              fixes,
              previous?.data.buses,
              ({ id }) => id,
              ({ time }) => time
            )
              ? { buses: fixes }
              : null;
          })
        ),
    }),

    // Trains report in one batch every 30 s: polled every 10 s, a batch is
    // caught within 10 s, and the polls between find nothing to write.
    trains: feed({
      log: trains,
      every: 10_000,
      offset: 3_000,
      window: TRAIL,
      poll: (previous) =>
        Effect.tryPromise(fetchTrains).pipe(
          Effect.map((fetched) => {
            const fixes = fetched.filter(onMap).map(withoutTrail);

            return anyNewer(
              fixes,
              previous?.data.trains,
              ({ id }) => id,
              ({ time }) => time
            )
              ? { trains: fixes }
              : null;
          })
        ),
    }),

    vessels: vesselsFeed,

    // NZTA takes 15 s or so to answer, so it goes first. Written every poll:
    // the scene goes by when speeds were fetched to tell they're stale.
    traffic: feed({
      log: traffic,
      every: 60_000,
      offset: 0,
      window: 0,
      poll: () => Effect.tryPromise(fetchTraffic),
    }),

    signs: signsFeed,

    // getConditions logs its own failures, and says null: asked again the
    // next minute.
    weather: feed({
      log: weather,
      every: 60_000,
      offset: 20_000,
      window: 0,
      poll: (previous) =>
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis;

          if (
            previous &&
            now - previous.sk < WEATHER_EVERY &&
            previous.data.time === forecastHour(now)
          ) {
            return null;
          }

          return yield* Effect.tryPromise(getConditions);
        }),
    }),

    // Written when GeoNet's list changes: a new quake, or one revised.
    quakes: feed({
      log: quakes,
      every: 60_000,
      offset: 30_000,
      window: 0,
      poll: (previous) =>
        Effect.tryPromise(fetchQuakes).pipe(
          Effect.map((fetched) =>
            previous &&
            JSON.stringify(previous.data.quakes) === JSON.stringify(fetched)
              ? null
              : { quakes: fetched }
          )
        ),
    }),

    tide: tideFeed,

    rain: rainFeed,

    wind: feed({
      log: windStations,
      every: 60_000,
      offset: 40_000,
      window: 0,
      poll: (previous) =>
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis;

          if (previous && now - previous.sk < WIND_EVERY) return null;

          return yield* Effect.tryPromise(() => fetchWind(now));
        }),
    }),

    // Written when any of it is newer. What couldn't be fetched stays as it
    // was last stored.
    grid: feed({
      log: grid,
      every: 60_000,
      offset: 47_000,
      window: 0,
      poll: (previous) =>
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis;

          if (previous && now - previous.sk < GRID_EVERY) return null;

          return yield* Effect.tryPromise(() =>
            fetchGridFlow(previous?.data ?? null)
          );
        }),
    }),

    // Written when there's a newer report: each one once.
    metar: feed({
      log: metar,
      every: 60_000,
      offset: 42_000,
      window: 0,
      poll: (previous) =>
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis;

          if (previous && now - previous.sk < METAR_EVERY) return null;

          const observed = yield* Effect.tryPromise(fetchMetar);

          return observed && observed.time > (previous?.data.time ?? -1)
            ? observed
            : null;
        }),
    }),

    // Written when there's a newer scan: each one once. Checking's a small
    // JSON; a new one's a tile of 70–400 KB, about 3 s.
    clouds: feed({
      log: clouds,
      every: 60_000,
      offset: 44_000,
      window: 0,
      poll: (previous) =>
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis;

          if (previous && now - previous.sk < CLOUDS_EVERY) return null;

          return yield* Effect.tryPromise(() =>
            fetchCloudMap(now, previous?.data.time)
          );
        }),
    }),

    // Written when the buoy's sent a newer half hour: each one once.
    waves: wavesFeed,

    // Written when there's a newer frame: each one once.
    radar: radarFeed,
  });

  return { logs, routes: routeMemory.known };
});
