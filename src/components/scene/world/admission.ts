import type { Camera } from "three/webgpu";
import { switchedOff } from "../stats";
import { WorldMemory } from "./memory";
import { ResidencyBudget } from "./budget";
import { ReadTrace } from "./readTrace";
import { type Claim, Demand, Layer } from "./residency";

// Keep the existing network limits. Terrain overlaps two reads per worker.
export const TERRAIN_WORKERS = 3;

export const STREAM_SLOTS = {
  terrain: TERRAIN_WORKERS * 2,
  buildings: 4,
  trees: 6,
};

const limits = [
  STREAM_SLOTS.terrain,
  STREAM_SLOTS.buildings,
  STREAM_SLOTS.trees,
];

const TOTAL = limits.reduce((sum, slots) => sum + slots, 0);

interface Offer {
  layer: number;
  claim: Claim;
  start: () => void;
  decline?: () => void;
  cached?: boolean;
}

// Serve ordinary camera reads before lending spare slots for cached
// copies. Each selector has already sorted within its own demand class.
function order(a: Offer, b: Offer) {
  const first = a.cached ? Demand.Detail : a.claim.demand;
  const second = b.cached ? Demand.Detail : b.claim.demand;

  return (
    first - second ||
    Number(!!a.cached) - Number(!!b.cached) ||
    a.layer - b.layer
  );
}

/** A single selection's offers. Slots stay occupied through installation.
 * Recount from the owners every frame so failure, disposal and cuts cannot
 * strand permits or carry obsolete requests into the next view. */
export class ReadAdmission {
  private collecting = false;
  private readonly held = [0, 0, 0];
  private readonly offers: Offer[] = [];

  constructor(
    private readonly enabled = true,
    readonly trace?: ReadTrace,
    readonly memory?: WorldMemory
  ) {}

  begin(streaming: boolean) {
    this.trace?.begin();
    this.collecting = streaming && this.enabled;
    this.held.fill(0);
    this.offers.length = 0;
  }

  occupy(layer: number, count: number) {
    if (this.collecting) this.held[layer] += count;
  }

  canBorrow(offered: number) {
    return this.collecting && offered < TOTAL;
  }

  get canPreload() {
    return this.memory?.budget?.canPreload ?? true;
  }

  offer(job: Offer) {
    if (this.collecting) this.offers.push(job);
    else job.start();
  }

  dispatch() {
    this.collecting = false;

    if (!this.offers.length) return;
    this.offers.sort(order);
    const held = this.held;
    let used = held[Layer.Terrain] + held[Layer.Buildings] + held[Layer.Trees];

    for (const job of this.offers) {
      // Leave one slot for each idle family. A loan or a secondary
      // view must also leave room for a turn in each partly busy pool.
      let reserved = 0;
      const spare = job.cached || job.claim.demand >= Demand.Secondary;

      for (let i = 0; i < held.length; i++) {
        const count = held[i] + Number(i === job.layer);

        if (!count || (spare && count < limits[i])) reserved++;
      }

      if (used + reserved >= TOTAL) {
        job.decline?.();
        continue;
      }

      job.start();
      held[job.layer]++;
      used++;
    }

    this.offers.length = 0;
  }
}

/** Caches used without the scene frame loop start immediately. */
export const unpaced = new ReadAdmission(false);

const admissions = new WeakMap<Camera, ReadAdmission>();

export function admissionFor(camera: Camera) {
  let reads = admissions.get(camera);

  if (!reads) {
    const browser = typeof location !== "undefined";
    const params = browser && new URLSearchParams(location.search);

    const trace =
      params && params.has("cost") && params.has("readtrace")
        ? new ReadTrace()
        : undefined;

    const diagnostics = !!params && params.has("cost") && params.has("memory");

    const budget =
      params && !switchedOff("budget")
        ? new ResidencyBudget(Number(params.get("residencymb")))
        : undefined;

    const memory =
      budget || diagnostics ? new WorldMemory(budget, diagnostics) : undefined;

    reads = new ReadAdmission(
      !browser || !switchedOff("admission"),
      trace,
      memory
    );
    admissions.set(camera, reads);
  }

  return reads;
}
