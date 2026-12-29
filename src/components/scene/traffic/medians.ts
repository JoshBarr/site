import type { Carriageway, Roads } from "./roads";

// Where the two ways of a highway run close together, there's no room
// between them for both shoulders and the slopes down from them: they'd cut
// through each other, with slivers of ground showing between. There the
// seal carries on from one to the other, and they meet in the middle.

/** Closer than this, m, the ways are sealed across. */
const SEALED = 4.8;

/** Further apart by this much again, m, each has its ordinary shoulder. */
const EASED = 2.4;

/** Ways this much higher or lower than each other, m, aren't joined. */
const LEVEL = 1;

/** Squares for finding the other way, m. */
const CELL = 40;

/** Running the other way: a cosine. */
const OPPOSITE = -0.8;

/** A road's inside edge at each point. */
export interface Median {
  /** From its lanes to the edge of its seal, m. */
  width: Float32Array;
  /** Up from the road to that edge, m: half way to the other way's level. */
  up: Float32Array;
  /** 1 where the other way's seal meets it there, else 0. */
  joined: Uint8Array;
}

const key = (x: number, z: number) =>
  (Math.floor(x / CELL) + 32768) * 65536 + Math.floor(z / CELL) + 32768;

export function medians(roads: Roads): Map<Carriageway, Median> {
  const { twoWay, tunnel } = roads.flags;
  const cells = new Map<number, [Carriageway, number][]>();

  for (const road of roads.carriageways) {
    for (let i = 0; i < road.count - 1; i++) {
      if (road.flags[i] & tunnel) continue;
      const at = key(road.x[i], road.z[i]);
      const cell = cells.get(at);

      if (cell) cell.push([road, i]);
      else cells.set(at, [[road, i]]);
    }
  }

  /** The gap to the nearest way coming back, and how far up it is, m. */
  function across(road: Carriageway, i: number) {
    const edge = road.kerbAt(i) + road.pavedLanes[i] * road.laneWidth[i];
    const rx = road.rightX[i];
    const rz = road.rightZ[i];
    const x = road.x[i];
    const z = road.z[i];
    let gap = Infinity;
    let up = 0;

    for (let cx = -CELL; cx <= CELL; cx += CELL) {
      for (let cz = -CELL; cz <= CELL; cz += CELL) {
        for (const [other, k] of cells.get(key(x + cx, z + cz)) ?? []) {
          if (other === road) continue;

          if (rx * other.rightX[k] + rz * other.rightZ[k] > OPPOSITE) continue;

          const inside = (j: number) => {
            const lateral =
              other.kerbAt(j) + other.pavedLanes[j] * other.laneWidth[j];

            const dx = other.x[j] + other.rightX[j] * lateral - x;
            const dz = other.z[j] + other.rightZ[j] * lateral - z;

            return {
              along: dx * rz - dz * rx,
              lateral: dx * rx + dz * rz - edge,
            };
          };

          const a = inside(k);
          const b = inside(k + 1);

          if (Math.min(a.along, b.along) > 0 || Math.max(a.along, b.along) < 0)
            continue;
          const t = a.along / (a.along - b.along || 1);
          const lateral = a.lateral + (b.lateral - a.lateral) * t;

          // Overlapping a little, they still meet half way.
          if (lateral < -SEALED / 2 || lateral >= gap) continue;
          gap = lateral;
          up = other.y[k] + (other.y[k + 1] - other.y[k]) * t - road.y[i];
        }
      }
    }

    return { gap, up };
  }

  return new Map(
    roads.carriageways.map((road) => {
      const width = new Float32Array(road.count);
      const up = new Float32Array(road.count);
      const joined = new Uint8Array(road.count);

      for (let i = 0; i < road.count; i++) {
        const shared =
          (road.flags[i] & twoWay) !== 0 ||
          (i > 0 && (road.flags[i - 1] & twoWay) !== 0);

        // The other way's seal is this road's, right up to its lanes.
        if (shared) {
          joined[i] = 1;
          continue;
        }

        width[i] = road.shoulder(i);
        const other = across(road, i);

        if (Math.abs(other.up) > LEVEL) continue;
        const half = other.gap / 2;

        if (other.gap <= SEALED) {
          width[i] = half;
          up[i] = other.up / 2;
          joined[i] = 1;
        } else if (other.gap < SEALED + EASED) {
          const t = (other.gap - SEALED) / EASED;
          width[i] = SEALED / 2 + (width[i] - SEALED / 2) * t;
        }
      }

      return [road, { width, up, joined }];
    })
  );
}
