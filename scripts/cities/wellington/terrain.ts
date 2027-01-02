import world from "../../../src/city/wellington/world.json";
import {
  BOATSHED_REACH,
  BOATSHED_STEPS,
  DIVING_INLET,
  NORTH_STEPS,
  offQuay,
  PLATFORM,
  type Plan,
  QUAYS,
  TE_PAPA_OPENING,
  terraced,
  WATERFRONT_ORIGIN,
} from "../../../src/components/scene/port/wharfPlan";
import type {
  TileIndex,
  TileInfo,
} from "../../../src/components/scene/terrain/manifest";
import { CUT } from "./waterfront/freyberg";
import { CUT as KUMUTOTO } from "./waterfront/kumutoto";

/** What's under a flight of steps: from `back` m past its top out to `reach`. */
const under = (top: Plan[], back: number, reach: number): Plan[][] =>
  top.slice(1).map((b, i) => {
    const a = top[i];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // The water's on the right of whoever goes along the top.
    const [e, n] = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];

    const out = ([x, y]: Plan, off: number): Plan => [x + e * off, y + n * off];

    return [out(a, back), out(b, back), out(b, reach), out(a, reach)];
  });

/** Round Whairepo Lagoon: the models of these stand on nothing but the bed. */
const stepped: Plan[][] = [
  ...under(BOATSHED_STEPS, 0.5, BOATSHED_REACH + 2),
  [...NORTH_STEPS[0], ...NORTH_STEPS[1].toReversed()],
  // The terraces, and between them and the wide ramp.
  [
    terraced(218, -283),
    terraced(235.6, -283),
    terraced(235.6, -313.6),
    terraced(222.4, -317.4),
    terraced(218, -317.4),
  ],
  // The round platform's front.
  Array.from({ length: 9 }, (_, i): Plan => {
    const angle = Math.PI * (1.02 + (i / 8) * 0.96);
    const [e, n] = PLATFORM.at;

    return [
      e + Math.cos(angle) * (PLATFORM.step + 0.5),
      n + Math.sin(angle) * (PLATFORM.step + 0.5),
    ];
  }),
  // The boat ramp.
  [
    [-67, -257.6],
    [-49.5, -256.6],
    [-49.5, -265],
    [-67, -265],
  ],
];

/** Point Jerningham's steps, which the lidar has as a mound over the slabs. */
const SLABS: Plan[] = [
  [2011.5, -59.4],
  [2018.5, -59.4],
  [2018.5, -62.6],
  [2011.5, -62.6],
];

/** A ring the way round that the openings are read. */
function clockwise(ring: Plan[]) {
  const turn = ring.reduce((sum, [a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length];

    return sum + a * d - c * b;
  }, 0);

  return turn > 0 ? ring.toReversed() : ring;
}

// The survey fills the tidal openings to about mean sea level and
// interpolates a bank up the museum wall in the ornamental lagoon.
// Extend the bed under the deck to hide the interpolated slope.
const openings = [
  { ring: TE_PAPA_OPENING, margin: 3 },
  { ring: DIVING_INLET, margin: 1.6 },
  // Only the outer pool needs cutting. The inner shore follows the
  // garden, and the pond sits above the tide at 1.92 m.
  {
    ring: [
      [239, -436],
      [288, -430.5],
      [292.8, -436],
      [286, -443],
      [249, -470],
      [238, -459],
    ] satisfies Plan[],
    margin: 0.3,
    floor: 1,
  },
  ...stepped.map((ring) => ({ ring: clockwise(ring), margin: 0, floor: -2.6 })),
  { ring: clockwise(SLABS), margin: 0, floor: 1.2 },
  ...[...CUT, ...KUMUTOTO].map(({ ring, floor }) => ({
    ring: clockwise(ring),
    margin: 0,
    floor,
  })),
].map(({ ring, margin, floor = -3 }) => ({
  ring,
  margin,
  floor,
  west: Math.min(...ring.map(([x]) => x)) - margin,
  east: Math.max(...ring.map(([x]) => x)) + margin,
  north: Math.min(...ring.map(([, n]) => -n)) - margin,
  south: Math.max(...ring.map(([, n]) => -n)) + margin,
}));

/** Under a deck, from its top down to the ground, m: inside its slab. */
const SUNK = 0.35;

/** The sea floor beside a wharf, m. */
const SEABED = -3;

/**
 * How far in from the edge the drop is, m, so that the slope down from there
 * comes out of the sea behind the dark back of the piles. The deck hides it.
 */
const DROP = 1.9;

/** How far out the survey's smoothed edge of a wharf reaches, m. */
const SPILL = 5;

/** The streets are graded on the ground a sample past the edge, m. */
const BRINK = 2.5;

const quays = Object.values(QUAYS)
  .flat()
  .map((quay) => {
    const { path, apron = 5, below } = quay;
    const [es, ns] = [path.map(([e]) => e), path.map(([, n]) => n)];
    const around = Math.max(apron, SPILL, below?.reach ?? 0);

    return {
      ...quay,
      apron,
      west: Math.min(...es) - around,
      east: Math.max(...es) + around,
      south: Math.min(...ns) - around,
      north: Math.max(...ns) + around,
    };
  });

const bounds = {
  west: Math.min(...quays.map(({ west }) => west)),
  east: Math.max(...quays.map(({ east }) => east)),
  south: Math.min(...quays.map(({ south }) => south)),
  north: Math.max(...quays.map(({ north }) => north)),
};

/**
 * The ground at a wharf, m, from the survey's `ground`. That follows the deck
 * and rounds its edge off into a slope, or misses the deck where there's water
 * under it. So the ground stands at the deck's height behind the edge, and
 * drops to the sea floor there. For `grading` the streets, which can run right
 * along the edge, it carries on level instead.
 */
export function wharfGround([e, n]: Plan, ground: number, grading = false) {
  const near = quays.flatMap((quay) => {
    if (e < quay.west || e > quay.east || n < quay.south || n > quay.north)
      return [];
    const off = offQuay(quay.path, [e, n]);

    return off === null ? [] : [{ ...quay, off }];
  });

  let height = ground;

  for (const { off, apron, free, bank, height: deck } of near) {
    const edge = grading ? BRINK : bank ? 0 : -DROP;

    if (!free && off > -apron && off <= edge)
      height = Math.max(height, deck - SUNK);
  }

  if (grading) return height;

  for (const { off, bank, below } of near)
    if (!bank && off > -DROP && off < (below?.reach ?? SPILL))
      height = Math.min(height, below ? below.height - SUNK : SEABED);

  return height;
}

export function clearWharves(
  index: TileIndex,
  tile: TileInfo,
  heights: Uint8Array,
  grading = false
) {
  const { samples, manifest } = index;
  const { origin, encoding, apron, tileCells } = manifest;
  const step = index.tileSize(tile.level) / tileCells;

  if (step > 4) return;

  const [west, north] = index.tileOrigin(tile.level, tile.x, tile.y);
  const x = west + origin[0] - WATERFRONT_ORIGIN[0] - apron * step;
  const z = north + WATERFRONT_ORIGIN[1] - origin[1] - apron * step;

  for (let j = 0; j < samples; j++) {
    const n = -z - j * step;

    if (n < bounds.south || n > bounds.north) continue;

    for (let i = 0; i < samples; i++) {
      const e = x + i * step;

      if (e < bounds.west || e > bounds.east) continue;
      const at = 2 * (j * samples + i);
      const packed = heights[at] * 256 + heights[at + 1];
      const ground = packed / encoding.scale - encoding.offset;
      const height = wharfGround([e, n], ground, grading);

      if (height === ground) continue;
      const to = Math.round((height + encoding.offset) * encoding.scale);
      heights[at] = to >> 8;
      heights[at + 1] = to & 255;
    }
  }

  for (const opening of openings) {
    const left = Math.max(0, Math.ceil((opening.west - x) / step));
    const right = Math.min(samples - 1, Math.floor((opening.east - x) / step));

    if (left > right) continue;
    const top = Math.max(0, Math.ceil((opening.north - z) / step));

    const bottom = Math.min(
      samples - 1,
      Math.floor((opening.south - z) / step)
    );

    const { ring, margin, floor } = opening;
    const bed = Math.round((encoding.offset + floor) * encoding.scale);

    for (let j = top; j <= bottom; j++) {
      for (let i = left; i <= right; i++) {
        const inside = ring.every(([a, b], k) => {
          const [c, d] = ring[(k + 1) % ring.length];

          return (
            (d - b) * (x + i * step - a) + (c - a) * (z + j * step + b) >=
            -margin * Math.hypot(c - a, d - b)
          );
        });

        if (!inside) continue;
        const at = 2 * (j * samples + i);

        if (heights[at] * 256 + heights[at + 1] <= bed) continue;
        heights[at] = bed >> 8;
        heights[at + 1] = bed & 255;
      }
    }
  }
}

// Leave the islands across the strait to the distant mesh. Include aprons
// so the filtered heights agree on both sides of a shared tile edge.
function backdropColumns(index: TileIndex, tile: TileInfo) {
  const { origin, tileCells, apron } = index.manifest;
  const [west] = index.tileOrigin(tile.level, tile.x, tile.y);
  const step = index.tileSize(tile.level) / tileCells;

  return Math.min(
    index.samples,
    Math.ceil((world.terrain.replaceWestOf - origin[0] - west) / step) + apron
  );
}

export function touchesBackdrop(index: TileIndex, tile: TileInfo) {
  return backdropColumns(index, tile) > 0;
}

export function prepareGround(
  index: TileIndex,
  tile: TileInfo,
  heights: Uint8Array,
  grading = false
) {
  clearWharves(index, tile, heights, grading);
  const columns = backdropColumns(index, tile);

  if (columns <= 0) return;
  const { offset, scale } = index.manifest.encoding;
  const cap = Math.round((offset + world.terrain.floor) * scale);

  for (let y = 0; y < index.samples; y++) {
    for (let x = 0; x < columns; x++) {
      const at = (y * index.samples + x) * 2;

      if (heights[at] * 256 + heights[at + 1] <= cap) continue;
      heights[at] = cap >> 8;
      heights[at + 1] = cap & 255;
    }
  }
}
