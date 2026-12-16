import { useEffect, useMemo, useRef, useState } from "react";
import { sceneNow } from "../clock";
import { switchedOff } from "../stats";
import type { TileIndex } from "../terrain/manifest";
import type { Train } from "./useTrains";
import type { Point, RailNetwork } from "./network";
import { drive, followSteps, isPeak, type Routes, type Run } from "./run";

export const MAX_TRAINS = 64;

/**
 * Trains are drawn this far behind live, ms, so the fix after where one's
 * drawn is nearly always in hand for its pace (pace.ts) to be fitted to,
 * not guessed at: they report in a batch every 30 seconds, each position
 * up to 30 s older than its stamp, and the newest reaches the page some
 * seconds after that. The "up to ~55 s old" measured 2026-11-04 was before
 * the AWS poller; a live check on 2026-11-27 had buses' newest fixes
 * reaching the page 2–32 s old.
 */
export const DELAY = 90_000;

/** Time for matching live fixes per frame, checked between searches. */
const FIT_MS = 1.5;

const NO_RUNS: Run[] = [];

export function useRuns(
  trains: Train[],
  network: RailNetwork,
  index: TileIndex,
  stations: [number, number][],
  epoch: number
) {
  const cache = useRef({
    network,
    routes: new Map<string, Point[] | null>(),
    epoch,
    runs: new Map<string, Run>(),
  });

  const driven = useMemo(() => !switchedOff("pace"), []);

  const [fitted, setFitted] = useState<{ epoch: number; runs: Run[] }>({
    epoch,
    runs: [],
  });

  const runs = fitted.epoch === epoch ? fitted.runs : NO_RUNS;

  useEffect(() => {
    // Ways between fixes are found once, and kept while they're in use.
    const before = cache.current;

    const previous =
      before.network === network
        ? before.routes
        : new Map<string, Point[] | null>();

    const kept = new Map<string, Point[] | null>();

    const cached: Routes = (key, find) => {
      const route = kept.has(key)
        ? kept.get(key)!
        : previous.has(key)
          ? previous.get(key)!
          : find();

      kept.set(key, route);

      return route;
    };

    const peak = isPeak(new Date(sceneNow()));

    const result: Run[] = [];

    const previousRuns =
      before.epoch === epoch && before.network === network
        ? before.runs
        : undefined;

    const count = Math.min(trains.length, MAX_TRAINS);
    let i = 0;
    let frame: number;
    let work: ReturnType<typeof followSteps> | undefined;

    // A busy live feed can take 100 ms to match to the tracks. Keep drawing
    // the previous runs until every train in this poll has been fitted.
    const fit = () => {
      const start = performance.now();

      while (i < count) {
        work ??= followSteps(trains[i], network, index, epoch, cached, peak);
        const step = work.next();

        if (step.done) {
          const run = step.value;

          if (run && driven) {
            const now = (sceneNow() - DELAY - epoch) / 1000;
            drive(run, stations, previousRuns?.get(run.train.id), now);
          }

          if (run) result.push(run);
          work = undefined;
          i++;
        }

        if (i < count && performance.now() - start >= FIT_MS) {
          frame = requestAnimationFrame(fit);

          return;
        }
      }

      cache.current = {
        network,
        routes: kept,
        epoch,
        runs: new Map(result.map((run) => [run.train.id, run])),
      };
      setFitted({ epoch, runs: result });
    };

    frame = requestAnimationFrame(fit);

    return () => cancelAnimationFrame(frame);
  }, [trains, network, index, epoch, stations, driven]);

  return runs;
}
