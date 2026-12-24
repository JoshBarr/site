import {
  TREE_BYTES,
  TREES_URL,
  type TreeIndex,
  type TreeTile,
} from "./manifest";

// Tiny prefixes share 4x4 pages. At the next density, 2x2 keeps
// boundary overfetch low. The densest band stays individually addressable.
export const PACKED_BANDS = 2;

const layouts = [
  { first: 0, next: PACKED_BANDS, side: 4 },
  { first: PACKED_BANDS, next: PACKED_BANDS + 1, side: 2 },
];

export const pageLayout = JSON.stringify(layouts);

interface Page {
  path: string;
  first: number;
  next: number;
  bytes: number;
  tiles: TreeTile[];
}

interface Slice {
  page: Page;
  start: number;
  end: number;
}

/** The packer and reader derive identical ranges from the post-exclusion counts. */
export function treePages(index: TreeIndex) {
  const { manifest, tiles } = index;
  const pages = new Map<string, Page>();
  const ranges = new Map<number, Map<TreeTile, Slice>>();
  let loose = 0;

  for (const { first, next, side } of layouts) {
    if (
      !manifest.version ||
      next > manifest.bands.length ||
      (first && next === manifest.bands.length)
    )
      break;
    const group = new Map<TreeTile, Slice>();
    ranges.set(first, group);
    loose = next;

    for (const tile of tiles) {
      const bytes =
        (index.end(tile, next - 1) - index.end(tile, first - 1)) * TREE_BYTES;

      if (!bytes) continue;
      const x = Math.floor(tile.x / side);
      const y = Math.floor(tile.y / side);
      const path = `pages/${manifest.version}/${first ? first + "/" : ""}${x}_${y}.bin`;
      let page = pages.get(path);

      if (!page) {
        page = { path, first, next, bytes: 0, tiles: [] };
        pages.set(path, page);
      }

      const start = page.bytes;
      page.tiles.push(tile);
      page.bytes += bytes;
      group.set(tile, { page, start, end: page.bytes });
    }
  }

  return {
    pages,
    loose,
    range: (tile: TreeTile, band: number) => ranges.get(band)?.get(tile),
  };
}

/** Birds and trees share pending pages and evict idle ones under pressure. */
const readers = new WeakMap<TreeIndex, ReturnType<typeof createReader>>();

export function treeReader(index: TreeIndex) {
  let read = readers.get(index);

  if (!read) readers.set(index, (read = createReader(index)));

  return read;
}

function createReader(index: TreeIndex) {
  const { range } = treePages(index);
  const loaded = new Map<Page, Promise<ArrayBuffer>>();
  const ready = new Set<Page>();
  let retained = 0;
  const { version } = index.manifest;

  async function read(url: string, bytes: number) {
    const response = await fetch(url, {
      cache: version ? "force-cache" : "default",
    });

    if (!response.ok) throw new Error(`${response.status}`);
    const data = new Uint8Array(await response.arrayBuffer());

    if (data.byteLength !== bytes) throw new Error("unexpected size");

    return unpackRecords(data);
  }

  async function bandData(tile: TreeTile, band: number) {
    const slice = range(tile, band);

    if (slice) {
      const { page, start, end } = slice;
      let pending = loaded.get(page);

      if (!pending) {
        pending = read(`${TREES_URL}/${page.path}`, page.bytes).catch(
          (error) => {
            loaded.delete(page);
            throw error;
          }
        );
        loaded.set(page, pending);
      }

      const data = await pending;

      // Keep the least recently copied pages first.
      if (!ready.delete(page)) retained += page.bytes;
      ready.add(page);

      return {
        added: new Uint16Array(data.slice(start, end)),
        start: index.end(tile, band - 1),
        bandsLoaded: page.next,
      };
    }

    const start = index.end(tile, band - 1);
    const end = index.end(tile, band);
    const bytes = (end - start) * TREE_BYTES;

    // Small tiles can have an empty band, with no file.
    const added = bytes
      ? new Uint16Array(await read(index.url(tile, band), bytes))
      : new Uint16Array(0);

    return { added, start, bandsLoaded: band + 1 };
  }

  // Only completed page slices can borrow an idle read slot.
  return Object.assign(bandData, {
    pageBytes: () => retained,
    packed: () => Array.from(ready, (page) => page.path),
    trim(bytes: number, count: number, keep: (tile: TreeTile) => boolean) {
      let removed = 0;

      for (const page of ready) {
        if (bytes <= 0 || removed >= count) break;

        if (page.tiles.some(keep)) continue;
        ready.delete(page);
        loaded.delete(page);
        bytes -= page.bytes;
        retained -= page.bytes;
        removed++;
      }

      return removed;
    },
    cached(tile: TreeTile, band = 0) {
      const slice = range(tile, band);

      return !!slice && ready.has(slice.page);
    },
  });
}

// Byte planes put the low-entropy ground, height and radius bytes together.
function unpackRecords(data: Uint8Array) {
  const count = data.length / TREE_BYTES;
  const records = new Uint8Array(data.length);

  for (let i = 0; i < count; i++) {
    for (let j = 0; j < TREE_BYTES; j++)
      records[i * TREE_BYTES + j] = data[j * count + i];
  }

  return records.buffer;
}
