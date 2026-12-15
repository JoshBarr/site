import { VERTICAL_SCALE } from "../terrain/scale";
import { STREET_TOP } from "./pavement";
import type { Carriageway, Roads } from "./roads";

export const MERGE_BLEND = 25;

// The street bake walks from the junction towards the separate ramp.
// start and fork are highway point indices. cut is along the ramp in dm.
export interface RampMerge {
  road: string;
  start: number;
  fork: number;
  width: number;
  lanes?: number;
  id: number;
  cut: number;
  hidden?: number[];
}

interface Strip {
  id?: number;
  rows: number[];
  counts?: number[];
  piers?: number[];
  fill?: number[];
}

interface Join {
  road: Carriageway;
  merge: RampMerge;
}

type Taper = { from: number; to: number; full: number; lanes: number };

export function taperWidth(
  road: Carriageway,
  { start, fork, width }: RampMerge,
  i: number
) {
  return width * ((road.s[i] - road.s[start]) / (road.s[fork] - road.s[start]));
}

export class RampMerges {
  // A fork point has two widths: full on the taper, zero on the next
  // segment, where the ramp takes over. Store both ends per segment.
  readonly widths = new Map<Carriageway, Map<number, Taper>>();
  private joins = new Map<number, Join[]>();
  private hidden = new Set<number>();

  constructor(roads: Roads, merges: RampMerge[]) {
    for (const merge of merges) {
      const { start, fork, width, id, hidden } = merge;
      const road = roads.carriageways.find((c) => c.name === merge.road);

      if (!road || Math.max(start, fork) >= road.count) continue;

      const segments = this.widths.get(road) ?? new Map<number, Taper>();

      this.widths.set(road, segments);

      for (let i = Math.min(start, fork); i < Math.max(start, fork); i++)
        segments.set(i, {
          from: taperWidth(road, merge, i),
          to: taperWidth(road, merge, i + 1),
          full: width,
          lanes: merge.lanes ?? 1,
        });

      const ends = this.joins.get(id) ?? [];
      ends.push({ road, merge });
      this.joins.set(id, ends);

      for (const way of hidden ?? []) this.hidden.add(way);
    }
  }

  // Trim once before building the visible mesh, wheel surface and caster.
  // The cut is absolute along a way, even if it spans several tiles.
  trim<T extends Strip>(parts: T[]): T[] {
    const result: T[] = [];

    for (let part of parts) {
      if (part.id !== undefined && this.hidden.has(part.id)) continue;
      const ends = part.id !== undefined && this.joins.get(part.id);

      if (ends) {
        for (const join of ends) part = trimEnd(part, join);

        if (part.rows.length < 18) continue;
      }

      result.push(part);
    }

    return result;
  }
}

function trimEnd<T extends Strip>(part: T, { road, merge }: Join): T {
  const { cut, start, fork, width } = merge;
  const step = Math.sign(fork - start);
  const source = part.rows;

  let first = 0,
    last = source.length / 9;

  if (step > 0) {
    while (first < last && source[first * 9 + 7] < cut) first++;
  } else {
    while (last && source[last * 9 - 2] > cut) last--;
  }

  const rows = source.slice(first * 9, last * 9);

  const rebase = (pairs?: number[]) => {
    if (!pairs) return;
    const kept: number[] = [];

    for (let i = 0; i < pairs.length; i += 2)
      if (pairs[i] >= first && pairs[i] < last)
        kept.push(pairs[i] - first, pairs[i + 1]);

    return kept;
  };

  // Use the actual shoulder vertices. Street normals point left, while
  // the highway stores its unit right vector. Don't re-quantise the seam.
  const rx = road.rightX[fork],
    rz = road.rightZ[fork];

  const middle = road.leftEdge(fork) - width / 2;

  const grade =
    (road.y[fork] - road.y[fork - step]) / (road.s[fork] - road.s[fork - step]);

  for (let i = 0; i < rows.length; i += 9) {
    const distance = (rows[i + 7] - cut) / 10;

    if (Math.abs(distance) >= MERGE_BLEND) continue;

    if (!distance) {
      rows[i] = (road.x[fork] + rx * middle) * 10;
      rows[i + 1] = (road.z[fork] + rz * middle) * 10;
      rows[i + 2] = -rx * width * 5;
      rows[i + 3] = -rz * width * 5;
      rows[i + 8] = 1;
    }

    // The independent surveys can disagree by a metre on a viaduct.
    // Ease out of the motorway grade over the first few ramp sections.
    const t = Math.abs(distance) / MERGE_BLEND;
    const blend = t * t * (3 - 2 * t);

    const along =
      (rows[i] / 10 - road.x[fork]) * rz -
      (rows[i + 1] / 10 - road.z[fork]) * rx;

    const level =
      ((road.y[fork] + grade * along - STREET_TOP) * 100) / VERTICAL_SCALE;

    for (let j = i + 4; j <= i + 6; j++)
      rows[j] = level + (rows[j] - level) * blend;
  }

  return {
    ...part,
    rows,
    counts: part.counts?.slice(first, last),
    piers: rebase(part.piers),
    fill: rebase(part.fill),
  };
}
