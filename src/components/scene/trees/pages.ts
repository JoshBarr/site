import {
  bandEnd,
  TREE_BYTES,
  TREES_URL,
  type TreeIndex,
  type TreeTile,
} from "./manifest";

// At the desktop distance limit the first band covers just 1/64 of
// the tile, so almost every visible tile also needs the second band.
// Keep the larger, less frequently used bands individually addressable.
const SIDE = 4;
export const PACKED_BANDS = 2;

interface Page {
  path: string;
  bytes: number;
  tiles: TreeTile[];
}

/** The packer and reader derive the same byte ranges from the manifest. */
export function treePages({ manifest, tiles }: TreeIndex) {
  const pages = new Map<string, Page>();

  const ranges = new Map<
    TreeTile,
    { page: Page; start: number; end: number }
  >();

  if (manifest.version && manifest.bands.length >= PACKED_BANDS) {
    for (const tile of tiles) {
      const x = Math.floor(tile.x / SIDE);
      const y = Math.floor(tile.y / SIDE);
      const path = `pages/${manifest.version}/${x}_${y}.bin`;
      let page = pages.get(path);

      if (!page) {
        page = { path, bytes: 0, tiles: [] };
        pages.set(path, page);
      }

      const start = page.bytes;
      page.tiles.push(tile);
      page.bytes +=
        bandEnd(tile.count, manifest.bands[PACKED_BANDS - 1]) * TREE_BYTES;
      ranges.set(tile, { page, start, end: page.bytes });
    }
  }

  return { pages, ranges, bands: PACKED_BANDS };
}

/** Share pending requests and keep the small prefixes until memory
 * pressure. All pages together are 1.8 MB for the current survey. */
export function treeReader(index: TreeIndex) {
  const { ranges } = treePages(index);
  const loaded = new Map<Page, Promise<ArrayBuffer | null>>();
  const ready = new Set<Page>();
  let retained = 0;
  const { bands, version } = index.manifest;

  async function read(url: string, bytes: number) {
    const response = await fetch(url, {
      cache: version ? "force-cache" : "default",
    });

    if (!response.ok) throw new Error(`${response.status}`);
    const data = await response.arrayBuffer();

    if (data.byteLength !== bytes) throw new Error("unexpected size");

    return data;
  }

  async function bandData(tile: TreeTile, band: number) {
    const range = band === 0 && ranges.get(tile);

    if (range) {
      const { page, start, end } = range;
      let pending = loaded.get(page);

      if (!pending) {
        // Older asset hosts can still serve the original bands.
        pending = read(`${TREES_URL}/${page.path}`, page.bytes).catch(
          () => null
        );
        loaded.set(page, pending);
      }

      const data = await pending;

      // clearRoads edits in place. Keep the cached records intact for reloads.
      if (data) {
        // Keep the least recently copied pages first.
        if (!ready.delete(page)) retained += page.bytes;
        ready.add(page);

        return {
          added: new Uint16Array(data.slice(start, end)),
          start: 0,
          bandsLoaded: PACKED_BANDS,
        };
      }
    }

    const start = band ? bandEnd(tile.count, bands[band - 1]) : 0;
    const end = bandEnd(tile.count, bands[band]);
    const bytes = (end - start) * TREE_BYTES;

    // Small tiles can have an empty band, with no file.
    const added = bytes
      ? new Uint16Array(await read(index.url(tile, band), bytes))
      : new Uint16Array(0);

    return { added, start, bandsLoaded: band + 1 };
  }

  // A pending or failed page may still hit the network for a fallback.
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
    cached(tile: TreeTile) {
      const range = ranges.get(tile);

      return !!range && ready.has(range.page);
    },
  });
}
