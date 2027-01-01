import list from "./suburbs.json";

// Which suburb somewhere's in, for what's kept a file to a suburb. It's the
// nearest of their mapped middles, and not the council's boundaries: all it
// decides is which file something goes in.

export type Suburb = keyof typeof list.suburbs;

const SEEDS: [suburb: Suburb | null, east: number, north: number][] = [
  ...Object.entries(list.suburbs).flatMap(([id, { seeds }]) =>
    seeds.map(([e, n]): [Suburb, number, number] => [
      // SAFETY: they're the list's own keys.
      id as Suburb,
      e,
      n,
    ])
  ),
  ...list.outside.map(([e, n]): [null, number, number] => [null, e, n]),
];

const [WEST, SOUTH, EAST, NORTH] = list.done;

/**
 * The suburb a place is in, in NZTM. None past the city, or in the centre: that
 * was gone over square by square (../squares).
 */
export function suburbAt(east: number, north: number): Suburb | null {
  if (east > WEST && east < EAST && north > SOUTH && north < NORTH) return null;

  const [id] = SEEDS.reduce((best, own) =>
    Math.hypot(own[1] - east, own[2] - north) <
    Math.hypot(best[1] - east, best[2] - north)
      ? own
      : best
  );

  return id;
}
