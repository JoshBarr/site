import type { Run } from "./run";
import type { Bus } from "./useBuses";

// Following every bus along its route (run.ts) is a few tens of
// milliseconds for a weekday's fleet, more on a phone, and it was all done
// in the frame each answer from /api/buses arrived in: a dropped frame or
// several every ten seconds. Buses are drawn a minute behind live, so
// there's no hurry: here it's done a few buses a frame, and the runs are
// handed over together once every bus has one. A bus the feed's said
// nothing new about keeps the run it has.

/** What following a bus takes. */
export interface Task {
  /**
   * Does a little of whatever's to be done before `bus` can be followed
   * (its route's shapes put together, the first time one's wanted): true
   * once there's nothing left.
   */
  ready(bus: Bus): boolean;
  /** Its run, or null if there's nothing to place it by. */
  follow(bus: Bus): Run | null;
  /**
   * What its run's made from besides the bus itself: a run made from
   * anything else is made again.
   */
  from: unknown;
}

export interface Following {
  /** These are the buses to follow now: starts over on them. */
  take(buses: Bus[]): void;
  /**
   * Follows buses for up to `budget` ms. The runs of them all, in their
   * order, the frame the last is done; null until then, and after, and
   * when they'd be the very runs handed over last.
   */
  work(budget: number, task: Task): Run[] | null;
}

export function createFollowing(now = () => performance.now()): Following {
  /** Each bus's run as last made, and what from. */
  const made = new Map<string, { bus: Bus; from: unknown; run: Run }>();
  let buses: Bus[] | null = null;
  let next = 0;
  let runs: Run[] = [];
  let last: Run[] = [];

  return {
    take(taken) {
      buses = taken;
      next = 0;
      runs = [];
    },

    work(budget, task) {
      if (!buses) return null;
      const until = now() + budget;

      for (; next < buses.length; next++) {
        const bus = buses[next];
        const had = made.get(bus.id);

        if (had && had.bus === bus && had.from === task.from) {
          runs.push(had.run);
          continue;
        }

        // At least one thing a frame, however long it takes.
        while (!task.ready(bus)) if (now() >= until) return null;

        const run = task.follow(bus);

        if (run) {
          made.set(bus.id, { bus, from: task.from, run });
          runs.push(run);
        } else made.delete(bus.id);

        if (now() >= until && next + 1 < buses.length) {
          next++;

          return null;
        }
      }

      // Buses that have gone take their runs with them.
      const present = new Set(buses.map(({ id }) => id));

      for (const id of made.keys()) if (!present.has(id)) made.delete(id);
      const done = runs;
      buses = null;
      runs = [];

      if (
        done.length === last.length &&
        done.every((run, i) => run === last[i])
      ) {
        return null;
      }

      last = done;

      return done;
    },
  };
}
