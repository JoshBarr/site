import { PAD, type Spot, type Yard } from "./kit";

// What more than one yard has, put together out of the kit's pieces.

/** Concrete lids, paler than the gravel. */
const LID = 0x828282;

/** From one `u` or `v` to another. */
type Range = [from: number, to: number];

/** Lights and lightning masts. */
export function poles(y: Yard, places: Spot[], high = 11) {
  for (const p of places) y.bar(p, 0, p, high, 0.2);
}

/** Gaps between lengths of busbar, bridged lower down by flexible tails. */
export function jumps(
  y: Yard,
  vs: number[],
  spans: [number, number][],
  high: number
) {
  if (y.lod) return;

  for (const v of vs)
    for (let i = 1; i < spans.length; i++) {
      const [a, b] = [spans[i - 1][1], spans[i][0]];

      if (b - a > 5) continue;
      const mid: Spot = [(a + b) / 2, v];
      y.bar([a, v], high + 0.1, mid, high - 0.5, 0.06);
      y.bar(mid, high - 0.5, [b, v], high + 0.1, 0.06);
    }
}

/** What's in a bay, by how far along it each thing is. */
export interface Bay {
  at: number;
  gap: number;
  tube?: [number, number];
  posts?: number[];
  isolators?: number[];
  breakers?: number[];
  meters?: number[];
}

export function bays(y: Yard, list: Bay[], high = 5.3) {
  for (const { at, gap, tube, ...sets } of list)
    y.phases(at, gap, (u) => {
      if (tube && y.lod < 2)
        y.bar([u, tube[0]], high + 0.1, [u, tube[1]], high + 0.1, 0.1);

      for (const v of sets.posts ?? []) y.post([u, v], high);

      for (const v of sets.isolators ?? []) y.isolator([u, v], high - 0.2, 3);

      for (const v of sets.breakers ?? []) y.breaker([u, v], high);

      for (const v of sets.meters ?? []) y.meter([u, v], high);
    });
}

/** The lids of a trench that cables run in. */
export function trench(y: Yard, path: Spot[], wide = 0.9) {
  for (let i = 1; i < path.length; i++) {
    const [[u0, v0], [u1, v1]] = [path[i - 1], path[i]];
    const long = Math.hypot(u1 - u0, v1 - v0);

    const [du, dv] = [
      (((v1 - v0) / long) * wide) / 2,
      ((-(u1 - u0) / long) * wide) / 2,
    ];

    y.pad(
      [
        [u0 + du, v0 + dv],
        [u1 + du, v1 + dv],
        [u1 - du, v1 - dv],
        [u0 - du, v0 - dv],
      ],
      LID,
      0.04
    );
  }
}

/** A ring, from where it starts back round to there. */
export const closed = (ring: Spot[]): Spot[] => [...ring, ring[0]];

/**
 * A yard's box frame: lattice columns at each of `us` in each row, beams along
 * the rows, each at its own height, and across from row to row.
 */
export function boxFrame(
  y: Yard,
  us: number[],
  rows: [v: number, high: number][],
  { beam = 0.75, foot = 1.1, wide = 0.7 } = {}
) {
  for (const [i, u] of us.entries())
    for (const [row, [v, high]] of rows.entries()) {
      y.lattice([u, v], 0, [u, v], high, foot, wide, 1.5);
      const top = high - beam / 2;

      if (i) y.lattice([us[i - 1], v], top, [u, v], top, beam);

      if (!row) continue;
      const [from, h] = rows[row - 1];
      const across = Math.min(high, h) - beam / 2;
      y.lattice([u, from], across, [u, v], across, beam);
    }
}

/** Busbars slung slack from frame to frame, rather than tubes on posts. */
export function slung(y: Yard, us: number[], vs: number[], high: number) {
  if (y.lod === 2) return;

  for (let i = 1; i < us.length; i++)
    for (const v of vs) {
      const mid: Spot = [(us[i - 1] + us[i]) / 2, v];
      y.bar([us[i - 1], v], high, mid, high - 0.7, 0.05);
      y.bar(mid, high - 0.7, [us[i], v], high, 0.05);
    }
}

/** What oil would be caught in: a slab, and the kerb round it. */
export function pit(
  y: Yard,
  [u0, u1]: Range,
  [v0, v1]: Range,
  high = 0.6,
  tone = PAD
) {
  y.pad(
    [
      [u0, v0],
      [u1, v1],
    ],
    tone
  );
  y.wall(
    closed([
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ]),
    high,
    { thick: 0.25 }
  );
}

/** A transformer with its length across the yard, its fins at the `v` end. */
export function across(
  y: Yard,
  at: Spot,
  size: Spot,
  high: number,
  options?: Parameters<Yard["transformer"]>[3]
) {
  y.turned(at, 90, () => y.transformer([0, 0], size, high, options));
}
