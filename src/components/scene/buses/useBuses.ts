import { useEffect, useState } from "react";
import { layerUrl, sceneNow, type Seek, skewFrom, useSeek } from "../clock";
import { sceneShown } from "../visibility";
import { fresh } from "../../../lib/buses";
import type { Bus, BusesResponse } from "../../../lib/buses";
import { arrive } from "../time/jump";

export type { Bus };

const NONE: Bus[] = [];

/** As often as /api/buses refreshes. */
const POLL = 10_000;

/**
 * Whether the feed says of a bus just what it did: on the same trip, with
 * the same fixes in its trail.
 */
const nothingNew = (was: Bus, is: Bus) =>
  was.route === is.route &&
  was.direction === is.direction &&
  was.time === is.time &&
  was.trail.length === is.trail.length &&
  was.trail.every(([, , time], i) => time === is.trail[i][2]);

/**
 * Buses on the road and their trails, polled from /api/buses, which
 * answers with everything it knows each time. A failed poll keeps the last
 * answer. Times are on the scene's clock (../clock.ts); setting it starts
 * over from then. A bus an answer has nothing new about is the same object
 * as last time, so what's made from it (its run, buses/following.ts) needn't
 * be made again.
 */
export function useBuses() {
  const seek = useSeek();

  const [shown, setShown] = useState<{ seek: Seek; buses: Bus[] }>({
    seek,
    buses: [],
  });

  useEffect(() => {
    const arrived = arrive();
    let known: Bus[] = [];
    /** Each bus as the feed last had it, and as that was handed on. */
    const heard = new Map<string, { said: Bus; bus: Bus }>();
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;

    const poll = async () => {
      if (sceneShown()) {
        const url = layerUrl("/api/buses");

        try {
          const response = url ? await fetch(url) : null;

          if (response?.ok) {
            const body: BusesResponse = await response.json();
            const skew = skewFrom(body.time);
            known = body.buses.map((said) => {
              const had = heard.get(said.id);

              if (had && nothingNew(had.said, said)) return had.bus;

              const bus: Bus = {
                ...said,
                time: said.time + skew,
                trail: said.trail.map(([e, n, t]) => [e, n, t + skew]),
              };

              heard.set(said.id, { said, bus });

              return bus;
            });

            if (heard.size > known.length) {
              const here = new Set(known.map(({ id }) => id));

              for (const id of heard.keys())
                if (!here.has(id)) heard.delete(id);
            }
          }
        } catch (e) {
          console.error("[buses]", e);
        }

        known = fresh(known, sceneNow());

        if (stopped) return;
        setShown({ seek, buses: known });
        arrived();
      }

      timer = setTimeout(poll, POLL);
    };

    poll();

    return () => {
      stopped = true;
      arrived();
      clearTimeout(timer);
    };
  }, [seek]);

  // Until the first answer after the clock's set, nothing.
  return shown.seek === seek ? shown.buses : NONE;
}
