// The road tunnels, for the buses through them: shared by the routes' build
// and the heights they're then given.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const TUNNELS = fileURLToPath(
  new URL("../../public/tunnels/tunnels.json", import.meta.url)
);

/**
 * A road this near a tunnel's line, m, running this nearly the way it does
 * (as a cosine), goes through it: a street crossing over the hill doesn't.
 * A bus in its lane there can be further over, up to IN_LANE.
 */
const IN_TUNNEL = 6;
export const IN_LANE = 8;
const ALONG_TUNNEL = 0.8;

/**
 * Out from a portal, a road's brought onto the tunnel's line over this
 * far, m: a timetable's shape and the map's tunnel are a metre or three
 * apart, and a bus would come in through the wall.
 */
export const APPROACH = 40;

const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** public/tunnels/tunnels.json's tunnels, as `tunnelAt` wants them. */
export async function readTunnels() {
  const { tunnels } = JSON.parse(await readFile(TUNNELS, "utf8"));

  return tunnels.map(({ points, top }) => {
    const line = [];

    for (let i = 0; i < points.length; i += 3) {
      line.push(points.slice(i, i + 3));
    }

    const along = [0];

    for (let i = 1; i < line.length; i++) {
      along.push(along[i - 1] + distance(line[i - 1], line[i]));
    }

    return { line, along, length: along[along.length - 1], top };
  });
}

/**
 * Where the point `p` of a road is in one of `tunnels`, or on its way into
 * one, given the ways the road runs there (unit vectors): how far to the
 * right of the tunnel's line, which way that is, how far out from the portal
 * (0 inside), and inside, the floor's height and how far its road's laid
 * above that as drawn (`top`). Null if it's in neither, or more than
 * `within` m from every tunnel's line.
 *
 * @returns {null | { lateral: number, right: number[], out: number,
 *   top: number, floor: number | null }}
 */
export function tunnelAt(tunnels, p, directions, within = IN_TUNNEL) {
  /** @type {ReturnType<typeof tunnelAt>} */
  let best = null;

  for (const { line, along, length, top } of tunnels) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1];
      const b = line[i];
      const l = distance(a, b);

      if (l < 1e-6) continue;
      const te = (b[0] - a[0]) / l;
      const tn = (b[1] - a[1]) / l;
      const s = (p[0] - a[0]) * te + (p[1] - a[1]) * tn;

      // The line runs straight on out of each portal.
      if (s < (i === 1 ? -APPROACH : 0)) continue;

      if (s > (i === line.length - 1 ? l + APPROACH : l)) continue;
      const lateral = (p[0] - a[0]) * tn - (p[1] - a[1]) * te;

      if (Math.abs(lateral) > within) continue;

      if (
        !directions.some(([e, n]) => Math.abs(e * te + n * tn) > ALONG_TUNNEL)
      )
        continue;

      if (best && Math.abs(lateral) >= Math.abs(best.lateral)) continue;
      const at = along[i - 1] + s;
      const out = Math.max(-at, at - length, 0);

      best = {
        lateral,
        right: [tn, -te],
        out,
        top,
        floor:
          out > 0
            ? null
            : a[2] + (b[2] - a[2]) * Math.min(Math.max(s / l, 0), 1),
      };
    }
  }

  return best;
}
