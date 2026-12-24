import type { Feeding } from "../../../src/components/scene/power/feed";
import { SUBSTATIONS as ratings } from "../../../src/city/wellington/power";
import type { Span, Structure } from "../../../src/components/scene/power/grid";
import { HVDC_KV } from "../../../src/components/scene/power/towers";

// Transpower open data (CC BY 4.0). Keep survey positions out of the live feed.
const locations = new Map<string, [number, number]>([
  ["CPK", [1748149, 5426363]],
  ["GFD", [1760647, 5432797]],
  ["HAY", [1766258, 5442603]],
  ["KWA", [1750000, 5430943]],
  ["MLG", [1760654, 5437236]],
  ["PNI", [1761116, 5447292]],
  ["TKR", [1757034, 5442090]],
  ["UHT", [1775872, 5448080]],
  ["WIL", [1747404, 5431048]],
  ["WWD", [1740613.8, 5429842.1]],
]);

export const SUBSTATIONS = ratings.map((site) => {
  const position = locations.get(site.code);

  if (!position) throw Error("Missing substation " + site.code);
  const [easting, northing] = position;

  return { ...site, easting, northing };
});

// Whose load each tower and span is lit by, when the grid's lit (see
// energise.ts and flow.ts): the nearer a substation is along the lines, the
// more it's that one's. The lines really carry every substation's power
// past them on to the next, but there's no telling how much from what's
// published; this is a picture of where the load is, not of the flows.

/** Haywards' converter station, the HVDC link's northern end: NZTM. */
export const HAYWARDS: [easting: number, northing: number] = [1766284, 5442555];

/** A line's gantries this near a substation's point are its own, m. */
const NEAR = 450;

/**
 * A substation's share of a tower falls off as the square of how far along
 * the lines it is, taken to be at least this far, m: so one's own lines
 * are all its own for a kilometre or so, and half and half midway to the
 * next.
 */
const AT_LEAST = 150;

/** How far each structure is from `sources` along the AC spans, m. */
function alongLines(
  structures: Structure[],
  ways: [to: number, length: number][][],
  sources: number[]
) {
  const far = new Float64Array(structures.length).fill(Infinity);
  const done = new Uint8Array(structures.length);

  for (const source of sources) far[source] = 0;

  // A few hundred structures: the nearest not yet settled is just looked for.
  for (;;) {
    let next = -1;

    for (let i = 0; i < far.length; i++) {
      if (!done[i] && far[i] < (next < 0 ? Infinity : far[next])) next = i;
    }

    if (next < 0) return far;
    done[next] = 1;

    for (const [to, length] of ways[next]) {
      far[to] = Math.min(far[to], far[next] + length);
    }
  }
}

/** Each substation's share of every structure, by how far off it is. */
export function feeding(
  structures: Structure[],
  spans: Span[],
  substations: { easting: number; northing: number }[]
): Feeding {
  const link = Uint8Array.from(structures, ([, , , , , kv]) =>
    kv >= HVDC_KV ? 1 : 0
  );

  const ways: [number, number][][] = structures.map(() => []);

  for (const [a, b] of spans) {
    if (link[a] || link[b]) continue;

    const length = Math.hypot(
      structures[a][0] - structures[b][0],
      structures[a][1] - structures[b][1]
    );

    ways[a].push([b, length]);
    ways[b].push([a, length]);
  }

  const far = substations.map(({ easting, northing }) =>
    alongLines(
      structures,
      ways,
      structures.flatMap(([e, n, , , type], i) =>
        type === "X" && !link[i] && Math.hypot(e - easting, n - northing) < NEAR
          ? [i]
          : []
      )
    )
  );

  const sites = substations.length;
  const shares = new Float32Array(structures.length * sites);

  structures.forEach((_, i) => {
    if (link[i]) return;

    const pulls = far.map((distances) => (distances[i] + AT_LEAST) ** -2);
    const all = pulls.reduce((sum, pull) => sum + pull, 0);

    // Strung to none of them (a line passing through): all alike.
    pulls.forEach((pull, site) => {
      shares[i * sites + site] = all > 0 ? pull / all : 1 / sites;
    });
  });

  return { sites, shares, link };
}
