import { VERTICAL_SCALE } from "../../../../src/components/scene/terrain/scale";
import type { Seen, SettledFlight, Spot } from "./types";

// Works out a flight of stairs from the line it's mapped as and the ground
// under it. The ground's drawn as a ramp there: the steps cut up through it
// as it climbs, closer together where it's steep, and where it's level
// there's a landing.

interface Mapped {
  id: number;
  path: Spot[];
  /** Metres, and how many steps: 0 where they aren't known. */
  wide: number;
  steps: number;
  rails: boolean | null;
}

/** How often the ground's measured along it, m. */
const PACE = 0.1;

/** What a riser mostly is, and the shallowest a tread is, m. */
const RISER = 0.165 * VERTICAL_SCALE;
const TREAD = 0.27;
const WIDE = 2;
const NARROWEST = 1;

/** As high as a riser gets so that a flight keeps up with the ground, m. */
const HIGHEST = 0.215 * VERTICAL_SCALE;
const STEEPEST = 0.34;

/** How far under the ground a step can be before that's tried, m. */
const SUNK = 0.06;

/** And how far out from where it's mapped it may start, m. */
const FURTHER = 2;

/** Less than this isn't worth a step, m. */
const LOWEST = 0.3;

/** Climbs of more than this have a rail, m. */
const RAILED = 0.9;

/** Places along a line every `PACE`, and the way it's going there. */
function along(path: Spot[]) {
  const out: { at: Spot; ahead: Spot }[] = [];
  let over = 0;

  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1];
    const [e, n] = [path[i][0] - a, path[i][1] - b];
    const long = Math.hypot(e, n);

    if (long < 0.01) continue;
    const ahead: Spot = [e / long, n / long];

    for (; over <= long; over += PACE)
      out.push({ at: [a + ahead[0] * over, b + ahead[1] * over], ahead });
    over -= long;
  }

  return out;
}

const beside = ([e, n]: Spot, [x, y]: Spot, left: number): Spot => [
  e - y * left,
  n + x * left,
];

const two = (v: number) => Math.round(v * 100) / 100;

/**
 * So many steps up `heights`, each where the ground comes up to the one below
 * it, with room to tread. And how far under the ground any of them has to be for
 * that, m.
 */
function tread(heights: number[], wanted: number) {
  const last = heights.length - 1;
  const foot = heights.find(Number.isFinite) ?? 0;

  const count = Math.min(
    Math.max(1, wanted),
    Math.max(1, Math.floor((last * PACE) / TREAD))
  );

  const riser = (heights[last] - foot) / count;
  const room = TREAD / PACE;

  const places = Array.from({ length: count }, (_, k) =>
    heights.findIndex((y) => y >= foot + k * riser + 0.01)
  );

  for (let k = count - 1; k >= 0; k--)
    places[k] = Math.min(places[k], (places[k + 1] ?? last) - room);

  for (let k = 0; k < count; k++)
    places[k] = Math.round(Math.max(places[k], k ? places[k - 1] + room : 0));

  const sunk = Math.max(
    ...places.map(
      (_, k) =>
        heights[Math.min(places[k + 1] ?? last, last)] - foot - (k + 1) * riser
    )
  );

  return { places, riser, sunk };
}

/** The ground a flight would cross if it started `out` m before it does. */
function footpath(
  [{ at, ahead }]: ReturnType<typeof along>,
  out: number,
  look: (spot: Spot) => Seen
) {
  const ground = look(at).y;

  return Array.from({ length: Math.floor(out / PACE) }, (_, i) => {
    const back = (Math.floor(out / PACE) - i) * PACE;
    const spot: Spot = [at[0] - ahead[0] * back, at[1] - ahead[1] * back];

    return { at: spot, ahead };
  }).filter((own) => {
    const seen = look(own.at);

    return !seen.road && !seen.blocked && Math.abs(seen.y - ground) < LOWEST;
  });
}

export function climb(
  { id, path, wide, steps, rails }: Mapped,
  look: (spot: Spot) => Seen
): SettledFlight | { why: string } {
  const rising = look(path[0]).y <= look(path.at(-1)!).y;
  const line = along(rising ? path : path.toReversed());

  if (line.length < 4) return { why: "short" };
  const covered = line.filter(({ at }) => look(at).blocked).length;

  if (covered > line.length * 0.25) return { why: "under a building" };

  // As wide as there's room for between the walls.
  let across = wide || WIDE;

  const tight = () =>
    line.filter(({ at, ahead }) =>
      [-1, 1].some(
        (side) => look(beside(at, ahead, (side * across) / 2)).blocked
      )
    ).length >
    line.length * 0.2;

  while (across > NARROWEST && tight()) across -= 0.2;

  // The highest ground across it, and never down again.
  let top = -Infinity;

  const heights = line.map(({ at, ahead }) => {
    const here = [-0.5, 0, 0.5].map((side) =>
      look(beside(at, ahead, side * across))
    );

    const clear = here.flatMap(({ y, blocked }) => (blocked ? [] : [y]));
    top = Math.max(top, ...clear);

    return top;
  });

  const foot = heights.find(Number.isFinite) ?? 0;
  const rise = heights.at(-1)! - foot;

  if (!(rise > LOWEST)) return { why: "level" };
  const counted = steps && rise / steps > 0.1 && rise / steps < 0.26;
  const wanted = counted ? steps : Math.round(rise / RISER);
  let found = { ...tread(heights, wanted), line };

  // Where it climbs faster than that they'd be under the ground, kept back by
  // the room each has to have. So its steps are higher and there are fewer, or
  // it starts further out from the bank.
  for (let out = 0; out <= FURTHER && found.sunk > SUNK; out += FURTHER / 4) {
    const before = footpath(line, out, look);

    if (before.length < Math.floor(out / PACE)) break;

    const under = [...before.map(() => foot), ...heights];

    for (let count = wanted; count > 0 && found.sunk > SUNK; count--) {
      if (rise / count > HIGHEST && count < wanted) break;
      const next = tread(under, count);

      if (next.sunk < found.sunk - 0.01)
        found = { ...next, line: [...before, ...line] };
    }
  }

  const { places, riser } = found;

  // Steeper than any stairs: a wall, or a flight the survey's smoothed away.
  if (riser > STEEPEST) return { why: "too steep" };
  const last = found.line.length - 1;

  const spot = (i: number) => found.line[Math.min(i, last)];

  // The top one may have been pushed right to the end, and has a tread too.
  const { at, ahead } = spot(places.at(-1)!);

  const end: Spot =
    places.at(-1)! < last
      ? found.line[last].at
      : [at[0] + ahead[0] * TREAD, at[1] + ahead[1] * TREAD];

  return {
    id,
    wide: two(across),
    rails: rails ?? rise > RAILED,
    foot: two(foot),
    riser: Math.round(riser * 1000) / 1000,
    steps: places.map((i) => {
      const { at, ahead } = spot(i);

      return [two(at[0]), two(at[1]), [two(ahead[0]), two(ahead[1])]];
    }),
    end: [two(end[0]), two(end[1])],
    sides: [...places, last].map((i) => {
      const { at, ahead } = spot(i);

      const ground = (side: number) => {
        const seen = look(beside(at, ahead, side * (across / 2 + 0.25)));

        return two(seen.y);
      };

      return [ground(1), ground(-1)];
    }),
  };
}
