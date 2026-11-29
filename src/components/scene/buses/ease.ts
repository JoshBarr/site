// Where a bus is between its fixes: eased through them, not straight from
// one to the next. Buses report their own times (every 20 s as kept, 25 s
// at the 90th percentile, 30 s at the 99th: a weekday peak, 2026-11-27),
// so the fixes are right; drawn straight between them, though, a bus's
// speed steps every time it passes one. Through them on a monotone cubic
// (Fritsch–Carlson's, as PCHIP), its speed runs on smoothly through each
// fix, it never overshoots one or goes back, and a bus that stood between
// two fixes at the same place stands there.

/** A bus's fixes: distance along its run, m, and time, s. */
type Fixes = readonly { s: number; time: number }[];

/** The cubic's slope at each fix, m/s. */
export function easeSlopes(fixes: Fixes): number[] {
  const n = fixes.length;

  if (n < 2) return fixes.map(() => 0);

  const step = (k: number) => fixes[k + 1].time - fixes[k].time;
  const pace = (k: number) => (fixes[k + 1].s - fixes[k].s) / (step(k) || 1);

  return fixes.map((_, k) => {
    // At either end, the pace to or from it.
    if (k === 0) return pace(0);

    if (k === n - 1) return pace(n - 2);
    const before = pace(k - 1);
    const after = pace(k);

    // Standing either side, or turning about: still there.
    if (before <= 0 || after <= 0) return 0;

    // Between, a mean of the two weighted by how long each took, which
    // keeps the curve from overshooting either (Fritsch–Butland).
    const a = 2 * step(k) + step(k - 1);
    const b = step(k) + 2 * step(k - 1);

    return (a + b) / (a / before + b / after);
  });
}

/** The interval of `fixes` that `time` falls in, by its first fix. */
function intervalOf(fixes: Fixes, time: number) {
  let lo = 0;
  let hi = fixes.length - 1;

  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;

    if (fixes[mid].time <= time) lo = mid;
    else hi = mid;
  }

  return lo;
}

/** The cubic between fixes `k` and `k + 1` at `time`. */
function cubic(fixes: Fixes, slopes: number[], k: number, time: number) {
  const a = fixes[k];
  const b = fixes[k + 1];
  const h = b.time - a.time;
  const t = (time - a.time) / h;
  const t2 = t * t;
  const t3 = t2 * t;

  return (
    (2 * t3 - 3 * t2 + 1) * a.s +
    (t3 - 2 * t2 + t) * h * slopes[k] +
    (-2 * t3 + 3 * t2) * b.s +
    (t3 - t2) * h * slopes[k + 1]
  );
}

/**
 * How far along a bus is at `time`, eased through its fixes by `slopes`:
 * at the first before them and the last after.
 */
export function easedDistance(fixes: Fixes, slopes: number[], time: number) {
  const last = fixes.length - 1;

  if (time <= fixes[0].time) return fixes[0].s;

  if (time >= fixes[last].time) return fixes[last].s;
  const k = intervalOf(fixes, time);

  // Within its fixes, as rounding can't put it outside them.
  return Math.min(
    Math.max(cubic(fixes, slopes, k, time), fixes[k].s),
    fixes[k + 1].s
  );
}

/**
 * When the cubic from fix `k` to the next is at `distance`, which lies
 * between the two: it gets there only once. By Newton's steps, halving
 * the stretch it's known to be in whenever one would leave it (as where
 * the curve's flat, at a stand), so it's found in five or six tries, not
 * the forty that halving alone takes.
 */
function reached(fixes: Fixes, slopes: number[], k: number, distance: number) {
  const a = fixes[k];
  const b = fixes[k + 1];
  const h = b.time - a.time;
  const out = h * slopes[k];
  const into = h * slopes[k + 1];

  // The cubic in t, 0 at the first fix to 1 at the next, less `distance`.
  const c0 = a.s - distance;
  const c2 = 3 * (b.s - a.s) - 2 * out - into;
  const c3 = 2 * (a.s - b.s) + out + into;
  let lo = 0;
  let hi = 1;
  let t = 0.5;

  for (let i = 0; i < 60; i++) {
    const short = c0 + t * (out + t * (c2 + t * c3));

    if (short < 0) lo = t;
    else hi = t;
    const pace = out + t * (2 * c2 + t * 3 * c3);
    let next = pace > 0 ? t - short / pace : NaN;

    if (!(next > lo && next < hi)) next = (lo + hi) / 2;
    const step = Math.abs(next - t);
    t = next;

    if (step < 1e-13) break;
  }

  return a.time + t * h;
}

/**
 * When a bus eased through its fixes by `slopes` reached `distance` along
 * (`last` false) or left it (`last` true), s; NaN outside its fixes.
 * Within a hundredth of a metre of a fix is at it.
 */
export function easedTime(
  fixes: Fixes,
  slopes: number[],
  distance: number,
  last: boolean
) {
  const end = fixes.length - 1;

  if (distance < fixes[0].s - 0.01 || distance > fixes[end].s + 0.01) {
    return NaN;
  }

  // At a fix: the first time it's there, or the last.
  let k = last ? end : 0;

  if (last) {
    while (k > 0 && fixes[k].s > distance + 0.01) k--;
  } else {
    while (k < end && fixes[k].s < distance - 0.01) k++;
  }

  if (Math.abs(fixes[k].s - distance) <= 0.01) return fixes[k].time;

  // Between two: where the cubic gets there.
  return reached(fixes, slopes, last ? k : k - 1, distance);
}

/**
 * `easedTime` for each of `distances`, both ways: when the bus reached
 * each, and when it left. They differ only at a fix, where it may have
 * stood, so between fixes the one answer serves for both.
 */
export function easedTimes(
  fixes: Fixes,
  slopes: number[],
  distances: readonly number[]
) {
  const end = fixes.length - 1;
  const arrived: number[] = [];
  const left: number[] = [];

  for (const distance of distances) {
    if (distance < fixes[0].s - 0.01 || distance > fixes[end].s + 0.01) {
      arrived.push(NaN);
      left.push(NaN);
      continue;
    }

    let k = 0;

    while (k < end && fixes[k].s < distance - 0.01) k++;

    if (Math.abs(fixes[k].s - distance) > 0.01) {
      const time = reached(fixes, slopes, k - 1, distance);
      arrived.push(time);
      left.push(time);
      continue;
    }

    arrived.push(fixes[k].time);

    // The last fix that's here: it stood from that one to this.
    while (k < end && fixes[k + 1].s <= distance + 0.01) k++;
    left.push(fixes[k].time);
  }

  return { arrived, left };
}
