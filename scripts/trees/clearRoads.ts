/** Filter after validating the original band length, before either
 * the close models or impostors see these records. */
export function clearRoads(
  data: Uint16Array<ArrayBuffer>,
  start: number,
  indices?: number[]
) {
  if (!indices?.length) return data;

  let write = 0,
    read = 0;

  for (const n of indices) {
    const offset = (n - start) * 4;

    if (offset < 0) continue;

    if (offset >= data.length) break;
    data.copyWithin(write, read, offset);
    write += offset - read;
    read = offset + 4;
  }

  data.copyWithin(write, read);

  return data.subarray(0, write + data.length - read);
}
