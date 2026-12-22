import { BEARINGS, CHANNELS } from "./atmosphere";

// The sky model's light along the horizon, by the bearing from the sun, as a
// polynomial in that bearing's cosine. The haze on everything drawn reads it,
// and from the table that's an arc cosine, two reads and a mix at every
// vertex; this is three multiply-adds. It's even in the bearing, so smooth in
// its cosine, and with the sun up a cubic's within half a percent of the
// table. With it nine degrees down it's a twentieth of the brightest out, when
// what's left of the light has all but faded into the night's.

/** Powers of the cosine, from none. */
export const HORIZON_TERMS = 4;

/** The light's values that are read: air's, haze's, and of an even light. */
const VALUES = 3;

const powers = Array.from({ length: BEARINGS }, (_, i) => {
  const cosine = Math.cos((Math.PI * i) / (BEARINGS - 1));

  return Array.from({ length: HORIZON_TERMS }, (_, power) => cosine ** power);
});

/** Solves `rows` · x = the last column of each, by elimination. */
function solve(rows: number[][]) {
  const size = rows.length;

  for (let i = 0; i < size; i++) {
    // The normal equations' own: never nought on the diagonal.
    const pivot = rows[i];

    for (let j = 0; j < size; j++) {
      if (j === i) continue;
      const share = rows[j][i] / pivot[i];

      for (let k = i; k < rows[j].length; k++) rows[j][k] -= share * pivot[k];
    }
  }

  return rows.map((row, i) => row.slice(size).map((value) => value / row[i]));
}

/** What the table's bearings are weighed by to give each power's share. */
const weights = solve(
  Array.from({ length: HORIZON_TERMS }, (_, i) => [
    ...Array.from({ length: HORIZON_TERMS }, (_, j) =>
      powers.reduce((sum, row) => sum + row[i] * row[j], 0)
    ),
    ...powers.map((row) => row[i]),
  ])
);

/** The terms of the nearest polynomial to `table`'s first row, value by value. */
export const fitHorizon = (table: ArrayLike<number>) =>
  weights.map((row) =>
    Array.from({ length: VALUES }, (_, value) =>
      row.reduce(
        (sum, weight, i) => sum + weight * table[i * CHANNELS + value],
        0
      )
    )
  );
