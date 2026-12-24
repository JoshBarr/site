import { useEffect, useState } from "react";
import type { GridFlow } from "../../../lib/gridFlow";
import { layerUrl, sceneNow, useSeek } from "../clock";
import { arrive } from "../time/jump";
import { sceneShown } from "../visibility";
import { carried, tried, type Carried } from "../../../city/power";

// What the grid's carrying (lib/gridFlow.ts), as the scene shows it: which
// way the HVDC link's sending and how hard, how hard each substation's
// lines are working, and how much of what they could the wind farms are
// sending out. All of it's only seen once the grid's lit (energise.ts),
// bar the link's quiet running lights at night and the turbines' turning.

/** /api/grid is asked every five minutes: the poller asks as often. */
const POLL = 5 * 60_000;

/** Whether two readings of the grid come to the same thing drawn. */
const same = (a: Carried, b: Carried) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * What the grid's carrying at the scene's time (../clock.ts), asked for
 * again as it runs on and when it's set. Until it's heard from, and when
 * what's known has gone stale, nothing's known: the link's not, every
 * substation's taken to be at its most, and the farms go by the wind.
 */
export function useGridFlow(): Carried {
  const seek = useSeek();

  const [known, setKnown] = useState(() =>
    carried(null, 0, tried(globalThis.location?.search ?? ""))
  );

  useEffect(() => {
    const overrides = tried(location.search);
    const arrived = arrive();
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let asked = false;
    let flow: GridFlow | null = null;

    const poll = async () => {
      if (sceneShown() || !asked) {
        const url = layerUrl("/api/grid", 60_000);

        asked = true;

        try {
          const response = url ? await fetch(url) : null;

          if (response?.ok) flow = await response.json();
        } catch (e) {
          console.error("[grid]", e);
        }

        if (!stopped) {
          // Worked out again even with nothing new: what's known goes stale.
          const next = carried(flow, sceneNow(), overrides);

          setKnown((shown) => (same(shown, next) ? shown : next));
        }

        arrived();
      }

      if (!stopped) timer = setTimeout(poll, POLL);
    };

    poll();

    return () => {
      stopped = true;
      arrived();
      clearTimeout(timer);
    };
  }, [seek]);

  return known;
}
