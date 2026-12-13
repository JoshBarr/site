import type { BuildingTile } from "./manifest";

// A camera turn can hide a tile while its shadow still falls into view.
// Retain those casters in the mid map until its footprint moves away.
// Keep tile identities only. Pool slots may be reused between refreshes.
export class MidCoverage {
  private drawn = new Set<BuildingTile>();
  private visible = new Set<BuildingTile>();
  private pending = new Set<BuildingTile>();
  private branches = new Set<string>();
  private keys = new Set<string>();

  begin() {
    this.visible.clear();
  }

  include(tile: BuildingTile) {
    this.visible.add(tile);

    if (!this.drawn.has(tile)) this.pending.add(tile);
  }

  get missing() {
    return this.pending.size > 0;
  }

  // Tiles are keyed by quadtree level and integer grid coordinates.
  // A tile and one of its descendants must never both cast.
  private parents(tile: BuildingTile, reserve: boolean) {
    for (let level = tile.level - 1; level >= 0; level--) {
      const shift = tile.level - level;
      const key = `${level}/${tile.x >> shift}/${tile.y >> shift}`;

      if (reserve) this.branches.add(key);
      else if (this.keys.has(key)) return true;
    }

    return false;
  }

  refresh(drawExtra: (tile: BuildingTile) => boolean) {
    // The current LOD always wins. Include tiles seen between refreshes
    // next, so a quick turn and return needn't request the same tile again.
    this.branches.clear();
    this.keys.clear();

    for (const tile of this.visible) {
      this.keys.add(tile.key);
      this.parents(tile, true);
    }

    for (const set of [this.pending, this.drawn]) {
      for (const tile of set) {
        if (
          this.visible.has(tile) ||
          this.branches.has(tile.key) ||
          this.parents(tile, false) ||
          !drawExtra(tile)
        )
          continue;

        this.visible.add(tile);
        this.keys.add(tile.key);
        this.parents(tile, true);
      }
    }

    this.pending.clear();
    const old = this.drawn;
    this.drawn = this.visible;
    this.visible = old;
  }
}
