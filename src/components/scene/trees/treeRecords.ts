interface Records {
  data: Uint16Array;
}

/** For standalone meshes and the CPU fallback if the shared buffer fills. */
export function joinBands(
  previous: Uint16Array | undefined,
  added: Uint16Array
) {
  if (!previous?.length) return added;
  const records = new Uint16Array(previous.length + added.length);
  records.set(previous);
  records.set(added, previous.length);

  return records;
}

/** CPU probes and near models read views of the instance attribute itself.
 * Rebind all live views on growth so none keep the previous buffer alive. */
export class TreeRecords {
  private data = new Uint16Array(0);
  private live = new Set<Records>();

  resize(count: number) {
    const data = new Uint16Array(count * 4);
    data.set(this.data);

    for (const entry of this.live) {
      const start = entry.data.byteOffset / data.BYTES_PER_ELEMENT;
      entry.data = data.subarray(start, start + entry.data.length);
    }

    this.data = data;

    return data;
  }

  /** Follow a released prefix with the new band. Return how many words
   * are already in place on the GPU. A relocated prefix may overlap. */
  place(entry: Records, first: number, previous?: Uint16Array) {
    const start = first * 4;
    const prefix = previous?.length ?? 0;

    const kept =
      previous?.buffer === this.data.buffer &&
      previous.byteOffset === start * this.data.BYTES_PER_ELEMENT;

    if (previous && !kept) this.data.set(previous, start);
    this.data.set(entry.data, start + prefix);
    entry.data = this.data.subarray(start, start + prefix + entry.data.length);
    this.live.add(entry);

    return kept ? prefix : 0;
  }

  remove(entry: Records) {
    this.live.delete(entry);
  }
}
