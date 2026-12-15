import { type Box3 } from "three/webgpu";

// Updates can span several camera frames between shadow refreshes. Keep
// one conservative bound per changed card tile until the next refresh.
export const changedCards = new Map<string, Box3>();

export class CardTiles {
  private previous = new Map<
    string,
    { data: Uint16Array; count: number; bounds: Box3 }
  >();
  private next = new Map<
    string,
    { data: Uint16Array; count: number; bounds: Box3 }
  >();

  add(key: string, data: Uint16Array, count: number, box: Box3) {
    const old = this.previous.get(key);
    this.previous.delete(key);

    if (old && old.data === data && old.count === count) {
      this.next.set(key, old);

      return;
    }

    const bounds = box.clone();
    changedCards.set(key, bounds);
    this.next.set(key, { data, count, bounds });
  }

  end() {
    for (const [key, tile] of this.previous) changedCards.set(key, tile.bounds);
    this.previous.clear();
    [this.previous, this.next] = [this.next, this.previous];
  }

  invalidate() {
    for (const [key, tile] of this.previous) changedCards.set(key, tile.bounds);
  }
}
