// Where one road goes under another through a short box, the map has the
// lower one in a tunnel and nothing of the upper one. Drawn so, the lower
// road would get a hill tunnel's portals, and the upper one would follow the
// bare earth down into the cutting. These are the lower roads: the street
// builder lays them on the ground, straight through, and build_decks.py (which
// has the same rule) carries the highways over them.
import { toNztm } from "./geo.mjs";

/** No longer than this, m, a tunnel's an underpass. */
const LONGEST = 60;

const DRIVEN =
  /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)(_link)?$/;

const key = ({ lat, lon }) => lat + "," + lon;

/** The ids of the mapped roads that are underpasses, of ways with `geometry`. */
export function underpasses(ways) {
  const tunnels = ways.filter(
    ({ tags, geometry }) =>
      geometry && tags?.tunnel === "yes" && DRIVEN.test(tags.highway)
  );

  const ends = new Map();

  for (const { geometry } of tunnels)
    for (const end of [geometry[0], geometry.at(-1)])
      ends.set(key(end), (ends.get(key(end)) ?? 0) + 1);

  return new Set(
    tunnels
      .filter(({ geometry }) => {
        // A piece of a longer tunnel isn't one.
        if (ends.get(key(geometry[0])) + ends.get(key(geometry.at(-1))) > 2)
          return false;
        const p = geometry.map(({ lat, lon }) => toNztm(lat, lon));

        const length = p
          .slice(1)
          .reduce(
            (sum, [e, n], i) => sum + Math.hypot(e - p[i][0], n - p[i][1]),
            0
          );

        return length <= LONGEST;
      })
      .map(({ id }) => id)
  );
}
