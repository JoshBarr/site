// How high a bus stands along a route, from the surfaces that are drawn
// there: which of them it's on, and as few heights as follow it closely.

/** A surface at a place along a route: a road's, or the bare ground's. */
export interface Level {
  y: number;
  /** Air's where a road's drawn to either side of a gap, but not over it. */
  on: "road" | "ground" | "air";
}

/** A place along a route, and what a bus could be standing on there. */
export interface Place {
  /** From the place before it, m. */
  gap: number;
  /** Never none. */
  levels: Level[];
}

/** Steeper than this, a road doesn't join two surfaces: they're two roads. */
const GRADE = 0.25;

/**
 * What a metre along each costs a bus, against a metre up or down to get to
 * something better: under a wide motorway it's still cheaper to keep to the
 * ground than to go up onto it and down again, and a gap in a bridge is
 * cheaper to carry on over than the road it crosses.
 */
const PER_METRE = { road: 0, ground: 0.02, air: 0.05 };

/** The widest gap a road's taken to carry on over, m. */
const WIDEST = 60;

/**
 * `places` with somewhere to be over any gap in a road: where a level stops
 * short, and one it could have led to starts again further on.
 */
function overGaps(places: Place[]): Place[] {
  const out = places.map(({ gap, levels }) => ({ gap, levels: [...levels] }));

  const leads = (y: number, length: number, { levels }: Place) =>
    levels.find((next) => Math.abs(next.y - y) <= GRADE * length + 0.1);

  for (let i = 0; i < places.length - 1; i++)
    for (const { y } of places[i].levels) {
      let length = places[i + 1].gap;

      if (leads(y, length, places[i + 1])) continue;

      for (let j = i + 2; j < places.length; j++) {
        length += places[j].gap;

        if (length > WIDEST) break;
        const far = leads(y, length, places[j]);

        if (!far) continue;
        let along = 0;

        for (let k = i + 1; k < j; k++) {
          along += places[k].gap;
          out[k].levels.push({
            y: y + ((far.y - y) * along) / length,
            on: "air",
          });
        }

        break;
      }
    }

  return out;
}

/**
 * The surface a bus is on at each of `places` along its route: where one road
 * crosses over another, the one it can have got to without a jump, and get
 * on from.
 */
export function followLevel(route: Place[]): Level[] {
  const places = overGaps(route);
  /** The least it's cost to be on each level, and where that came from. */
  let costs: number[] = [];
  const came: number[][] = [];

  places.forEach(({ gap, levels }, i) => {
    const before = places[i - 1]?.levels ?? [];
    const from: number[] = [];

    costs = levels.map(({ y, on }, k) => {
      let least = i ? Infinity : 0;

      before.forEach((last, j) => {
        const cost = costs[j] + Math.max(Math.abs(y - last.y) - GRADE * gap, 0);

        if (cost < least) {
          least = cost;
          from[k] = j;
        }
      });

      return least + PER_METRE[on] * gap;
    });

    came.push(from);
  });

  const out: Level[] = [];
  let k = costs.indexOf(Math.min(...costs));

  for (let i = places.length - 1; i >= 0; i--) {
    out[i] = places[i].levels[k];
    k = came[i][k];
  }

  return out;
}

/** Steepest a bus is let climb or fall where there's no road drawn, m/m. */
const STEEPEST = 0.2;

/**
 * Heights `h`, `gaps` apart, with those that aren't on a road (not `fixed`)
 * no steeper than a road is: where the bare ground drops away beside one, or
 * under a bridge that isn't drawn, dips are filled, then banks are cut.
 */
export function easeGround(h: number[], gaps: number[], fixed: boolean[]) {
  const out = [...h];

  const pass = (pick: (a: number, b: number) => number, sign: number) => {
    for (let i = 1; i < out.length; i++)
      if (!fixed[i])
        out[i] = pick(out[i], out[i - 1] + sign * STEEPEST * gaps[i]);

    for (let i = out.length - 2; i >= 0; i--)
      if (!fixed[i])
        out[i] = pick(out[i], out[i + 1] + sign * STEEPEST * gaps[i + 1]);
  };

  pass(Math.max, -1);
  pass(Math.min, 1);

  return out;
}

/**
 * Which of the heights in each of `profiles`, at distances `s`, to keep so
 * that straight between them every profile's within `tolerance` of what it
 * was. Those in `keep` stay whatever.
 */
export function thin(
  s: number[],
  profiles: number[][],
  tolerance: number,
  keep: number[] = []
): number[] {
  const kept = new Set([0, s.length - 1, ...keep]);
  const ends = [...kept].sort((a, b) => a - b);
  const stack = ends.slice(1).map((b, i) => [ends[i], b]);

  while (stack.length) {
    const [a, b] = stack.pop()!;
    let worst = tolerance;
    let at = -1;

    for (const h of profiles)
      for (let i = a + 1; i < b; i++) {
        const t = (s[i] - s[a]) / (s[b] - s[a] || 1);
        const off = Math.abs(h[i] - h[a] - (h[b] - h[a]) * t);

        if (off > worst) [worst, at] = [off, i];
      }

    if (at < 0) continue;
    kept.add(at);
    stack.push([a, at], [at, b]);
  }

  return [...kept].sort((a, b) => a - b);
}
