import type { Claim } from "./residency";

/** Worker-local durations exclude the message round trip. */
export interface DecodeTimes {
  transfer: number;
  decode: number;
  /** Input file and temporary typed arrays, excluding the returned payload. */
  scratch?: number;
}

interface Sample {
  layer: number;
  demand: number;
  start: number;
  wait: number;
  ready?: number;
  installed?: number;
  times?: DecodeTimes;
}

/** Only active during a ?cost&readtrace recording. Track consecutive
 * demand so leaving a view and returning doesn't charge the whole trip. */
export class ReadTrace {
  private frame = 0;
  private time = 0;
  private samples?: Sample[];
  private wanted = new Map<
    string,
    { since: number; last: number; demand: number }
  >();

  begin() {
    if (!this.samples) return;
    this.frame++;
    this.time = performance.now();

    for (const [key, entry] of this.wanted) {
      if (entry.last < this.frame - 1) this.wanted.delete(key);
    }
  }

  want(layer: number, key: string | number, { demand }: Claim) {
    if (!this.samples) return;
    const id = layer + "/" + key;
    const entry = this.wanted.get(id);

    if (entry && entry.demand === demand) entry.last = this.frame;
    else this.wanted.set(id, { since: this.time, last: this.frame, demand });
  }

  start(layer: number, key: string | number, claim: Claim) {
    if (!this.samples) return;
    const id = layer + "/" + key;
    const since = this.wanted.get(id)?.since ?? this.time;
    this.wanted.delete(id);

    const sample: Sample = {
      layer,
      demand: claim.demand,
      start: performance.now(),
      wait: this.time - since,
    };

    this.samples.push(sample);

    return {
      ready(times?: DecodeTimes) {
        sample.ready = performance.now();
        sample.times = times;
      },
      installed() {
        sample.installed = performance.now();
      },
    };
  }

  record() {
    this.wanted.clear();
    this.samples = [];
  }

  take() {
    const samples = this.samples;
    this.samples = undefined;
    this.wanted.clear();

    return samples;
  }
}
