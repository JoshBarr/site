import { Layer } from "./residency";

const MIB = 1024 * 1024;

// Soft targets for the three CPU tile stores. Leave headroom over the
// measured two-lap working sets (237 and 101 MiB) for turns and arrivals.
const DESKTOP = 256 * MIB;
const MOBILE = 112 * MIB;

export interface ResidentStore {
  /** Backing buffers, including unused capacity. Constant time. */
  readonly retainedBytes: number;
  /** Release up to count cold entries. Return the number removed. */
  trim?(bytes: number, count: number): number;
}

/** The camera sets the byte target. Only the owners know which buffers can
 * actually be freed after all the views and in-flight reads have claimed them. */
export class ResidencyBudget {
  private readonly stores = new Map<number, ResidentStore>();
  private readonly released = [0, 0, 0];
  private limit = DESKTOP;
  private paused = false;
  private pressureFrames = 0;
  private next: number = Layer.Buildings;
  private cooldown = 0;

  constructor(private readonly overrideMiB?: number) {}

  watch(layer: number, store: ResidentStore) {
    this.stores.set(layer, store);

    return () => {
      if (this.stores.get(layer) === store) this.stores.delete(layer);
    };
  }

  private get retained() {
    return (
      (this.stores.get(Layer.Terrain)?.retainedBytes ?? 0) +
      (this.stores.get(Layer.Buildings)?.retainedBytes ?? 0) +
      (this.stores.get(Layer.Trees)?.retainedBytes ?? 0)
    );
  }

  get canPreload() {
    return !this.paused;
  }

  /** After the upload drain. A transient decode burst can pause optional
   * work, but cannot evict useful data. Keep a small gap before resuming. */
  begin(streaming: boolean, mobile: boolean, decoded: number) {
    const override = this.overrideMiB;
    this.limit =
      override && override > 0 && Number.isFinite(override)
        ? override * MIB
        : mobile
          ? MOBILE
          : DESKTOP;
    this.paused =
      streaming &&
      this.retained + decoded >= this.limit * (this.paused ? 0.98 : 1);

    if (this.paused) this.pressureFrames++;
    else this.cooldown = 0;
  }

  /** After selection and read dispatch. Give each owner a turn, bound
   * disposal work and back off when only protected or fixed storage remains. */
  trim() {
    if (!this.paused) return;

    if (this.cooldown > 0) {
      this.cooldown--;

      return;
    }

    let excess = this.retained - this.limit;

    if (excess <= 0) return;
    let left = 4;
    const first = this.next;

    for (let i = 0; i < this.released.length && left && excess > 0; i++) {
      const layer = (first + i) % this.released.length;
      const store = this.stores.get(layer);

      if (!store?.trim) continue;
      const before = store.retainedBytes;
      left -= store.trim(excess, left);
      const freed = before - store.retainedBytes;
      this.released[layer] += freed;
      excess -= freed;
    }

    this.next = (first + 1) % this.released.length;
    this.cooldown = left === 4 ? 29 : 3;
  }

  inspect(decoded: number) {
    const retained = this.retained;

    return {
      limit: this.limit,
      retained,
      over: Math.max(0, retained + decoded - this.limit),
      paused: this.paused,
      pressureFrames: this.pressureFrames,
      released: {
        terrain: this.released[Layer.Terrain],
        buildings: this.released[Layer.Buildings],
        trees: this.released[Layer.Trees],
      },
    };
  }
}
