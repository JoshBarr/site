// Where the railway's bridges can stand on something: at the banks, and at
// every so many metres between them, clear of the roads and tracks below.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createJiti } from "jiti";
import { createGroundSampler } from "../lib/geo.mjs";
import { lowerRoutes, obstructed } from "../traffic/overpasses.mjs";

const load = createJiti(import.meta.url);

const { DECK_HALF, SOFFIT } = load(
  "../../src/components/scene/trains/bridgeDeck.ts"
);

const { RailNetwork } = load("../../src/components/scene/trains/network.ts");

const { TileIndex } = load("../../src/components/scene/terrain/manifest.ts");

const { VERTICAL_SCALE } = load("../../src/components/scene/terrain/scale.ts");

/** The longest a deck goes without one, m, where there's room. */
const SPAN = 24;

/** No pier's further than this from where the spans would be even, m. */
const SHIFT = 8;

/** One's sunk this far into the ground, and isn't worth it for less over it. */
const SUNK = 2;
const LOW = 1;

/** A track this much lower goes underneath, m. */
const UNDER = 3;

const SQUARE = 1024;

const json = async (path) => JSON.parse(await readFile(path, "utf8"));

/** Whether a street's within `reach` m of a point, besides its own width. */
async function streetsNear(x, z, reach, squares) {
  const [i, j] = [Math.floor(x / SQUARE), Math.floor(z / SQUARE)];

  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++) {
      const file = `public/roads/streets/${a}_${b}.json`;

      if (!squares.has(file))
        squares.set(
          file,
          existsSync(file)
            ? (await json(file)).roads.filter((r) => !r.deck)
            : []
        );

      for (const { rows } of squares.get(file))
        for (let k = 9; k < rows.length; k += 9) {
          const [ax, az, bx, bz] = [k - 9, k - 8, k, k + 1].map(
            (n) => rows[n] / 10
          );

          const [dx, dz] = [bx - ax, bz - az];

          const t = Math.max(
            0,
            Math.min(
              1,
              ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)
            )
          );

          const half = Math.hypot(rows[k + 2], rows[k + 3]) / 10;

          if (Math.hypot(ax + dx * t - x, az + dz * t - z) < half + reach)
            return true;
        }
    }

  return false;
}

/** Each bridge's piers, by its way: the point one's at, and its foot, m. */
export async function railPiers() {
  const { manifest, groundHeight } =
    await createGroundSampler("public/terrain");

  const network = new RailNetwork(
    await json("public/rail/network.json"),
    new TileIndex(manifest)
  );

  const routes = await lowerRoutes(
    manifest,
    await json("public/roads/roads.json")
  );

  const [east, north] = manifest.origin;
  const squares = new Map();
  const piers = new Map();

  for (const [id, { flags, points }] of network.ways.entries()) {
    if (!(flags & network.flags.bridge)) continue;

    const places = points.map((i) => network.point(i));
    const along = [0];

    for (let k = 1; k < places.length; k++)
      along.push(
        along[k - 1] +
          Math.hypot(
            places[k][0] - places[k - 1][0],
            places[k][2] - places[k - 1][2]
          )
      );

    const last = places.length - 1;
    const can = [];

    for (const [k, [x, y, z]] of places.entries()) {
      const ground =
        ((await groundHeight(east + x, north - z)) ?? 0) * VERTICAL_SCALE;

      const bank = k === 0 || k === last;

      if (!bank && y + SOFFIT - ground < LOW) continue;

      // Tracks at its own height are beside it, or itself carrying on.
      const below = () =>
        routes(x, z).filter((e) => e.kind !== "rail" || e.y < y - UNDER);

      if (obstructed(below, x, z, DECK_HALF)) continue;

      if (await streetsNear(x, z, DECK_HALF + 1, squares)) continue;
      can.push([k, ground - SUNK]);
    }

    const spans = Math.ceil(along[last] / SPAN);
    const own = new Map(can.filter(([k]) => k === 0 || k === last));

    for (let n = 1; n < spans; n++) {
      const at = (along[last] * n) / spans;
      const off = ([k]) => Math.abs(along[k] - at);

      const best = can
        .filter((a) => off(a) <= SHIFT)
        .sort((a, b) => off(a) - off(b))[0];

      if (best) own.set(...best);
    }

    if (own.size) piers.set(id, [...own]);
  }

  return piers;
}
