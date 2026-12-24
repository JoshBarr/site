/**
 * Shrubs standing on the drawn asphalt, as
 * scripts/traffic/wellington/shrubs.py lists them: page in the high bits,
 * cell in the low 20, sorted and stored as differences. The terrain's kerb
 * field can't keep these off: it's cleared under Wellington's surveyed seal
 * and can be off the drawn kerb elsewhere.
 */
export function decodeCleared(buffer: ArrayBuffer) {
  const cells = new Uint32Array(buffer);

  for (let i = 1; i < cells.length; i++) cells[i] += cells[i - 1];

  return cells;
}

/** Empties a page's cells that are in `cleared`. */
export function clearPage(
  page: Uint8Array,
  cleared: Uint32Array,
  x: number,
  z: number
) {
  const first = (x * 16 + z) * page.length;

  for (const cell of cleared) {
    if (cell >= first + page.length) break;

    if (cell >= first) page[cell - first] = 0;
  }

  return page;
}
