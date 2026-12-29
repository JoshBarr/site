// Where a road on a bridge splits in two, or two join, the map has three ways
// meeting at a point: each branch starts in the middle of the road it leaves,
// over the other, and has a parapet on both sides. On the ground it's one
// road until there's a gap between them. This lays the branches side by side
// from the road's own edges, seals the gap while it's narrow, and marks which
// of their edges have no parapet.

/** A gap wider than this between two branches is open, m. */
const SEALED = 4;

/**
 * Two directions of a road mapped apart are on one bridge if the gap between
 * them is no wider than this, m, for at least so far. By the aerial photos,
 * every pair closer than this in the region is one surface with a median, and
 * those further apart are bridges of their own.
 */
export const MEDIAN = 4.3;
const LEAST = 6;

/** Two ways part at no more than this from the way they leave: a cosine. */
const AHEAD = 0.64;

/** A branch is looked at for this far from the fork, m. */
const REACH = 60;

/** Branches ease back to their own places and levels over this far, m. */
const EASE = 20;

/** Roads this much higher or lower than each other aren't side by side, m. */
const LEVEL = 1.2;

/** Roads further apart in height than this, m, are one over the other. */
const STOREY = 3;

/** The grade changes by no more than this from one bridge or road to the next. */
const KINK = 0.09;

/** An edge this near another road, m, has no parapet between them. */
const BESIDE = 0.6;

/** The seal between two branches goes this far under each, m, and this deep. */
const LAP = 0.2;
const DEEP = 0.02;

/** A road's this much wider than its lanes, in lanes: pavement.ts's margin twice. */
const MARGIN = 0.18;

/** Which edges of a cross-section are open: its first and its last level. */
export const FIRST = 1;
export const LAST = 2;

const unit = (x, z) => {
  const d = Math.hypot(x, z) || 1;

  return [x / d, z / d];
};

const half = (row) => Math.hypot(row.dx, row.dz);

/**
 * The cross-sections from a node outwards along a way, and on through any it
 * runs into, each with whether its way was mapped in that direction.
 */
function outward(way, node, ends) {
  const steps = [];
  let length = 0;

  while (way && length < REACH && !steps.some((a) => a.way === way)) {
    const along = way.sections[0].node === node ? 1 : -1;

    const rows = along === 1 ? way.sections : [...way.sections].reverse();

    for (const row of rows) {
      const last = steps.at(-1)?.row;

      if (last) length += Math.hypot(row.x - last.x, row.z - last.z);
      steps.push({ way, row, along });
    }

    node = rows.at(-1).node;
    const from = way;

    way =
      node?.arms.length === 2
        ? ends.get(node)?.find((other) => other !== from)
        : null;
  }

  return steps;
}

/**
 * How much of a move each of a branch's rows takes: none where it runs into
 * other roads at its far end, coming to that over `EASE` or half its length.
 */
function shares(branch) {
  const along = stations(branch);
  const length = along.at(-1);

  return along.map((s) =>
    Math.min(1, (length - s) / Math.min(EASE, length / 2))
  );
}

const heading = ([{ row: a }, { row: b }]) => unit(b.x - a.x, b.z - a.z);

/**
 * The edge of a cross-section towards `side` of the way out, 1 for the left:
 * a point and its level.
 */
function edge({ row, along }, side) {
  const k = side * along;

  return {
    x: row.x + k * row.dx,
    z: row.z + k * row.dz,
    y: row.levels[1 + k],
    open: ((row.open ?? 0) & (k < 0 ? FIRST : LAST)) !== 0,
  };
}

/**
 * The nearest place to a point on a line of points, and how far along it: only
 * where they're `within` so far of one level, since a ramp can loop back under
 * its own bridge.
 */
function nearest(line, p, within = Infinity) {
  let best = { d: Infinity };

  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i];

    const dx = b.x - a.x,
      dz = b.z - a.z;

    const t = Math.max(
      0,
      Math.min(
        1,
        ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)
      )
    );

    const x = a.x + t * dx,
      z = a.z + t * dz;

    const d = Math.hypot(p.x - x, p.z - z);
    const y = a.y + t * (b.y - a.y);

    if (d < best.d && !(Math.abs(y - p.y) > within))
      best = { d, at: i - 1 + t, x, z, y, heading: unit(dx, dz) };
  }

  return best;
}

/** The ways that end at each node. */
function endsOf(ways) {
  const ends = new Map();

  for (const way of ways) {
    for (const node of new Set([
      way.sections[0].node,
      way.sections.at(-1).node,
    ])) {
      if (!ends.has(node)) ends.set(node, []);
      ends.get(node).push(way);
    }
  }

  return ends;
}

/** The forks with a bridge in them: the road, and its branches left and right. */
export function forksOf(ways, isDeck) {
  const ends = endsOf(ways);
  const forks = [];

  for (const [node, met] of ends) {
    if (
      node.arms.length !== 3 ||
      met.length !== 3 ||
      !met.some(isDeck) ||
      !met.every((way) => way.one && !way.ring)
    )
      continue;
    const arms = met.map((way) => outward(way, node, ends));
    // One goes in and two out, or two in and one out: it's the odd one.
    const leaving = arms.filter(([{ along }]) => along === 1).length;

    if (leaving !== 1 && leaving !== 2) continue;
    const alone = leaving === 1 ? 1 : -1;
    const road = arms.find(([{ along }]) => along === alone);
    const [a, b] = arms.filter((arm) => arm !== road);
    const [u, v] = heading(road);
    const [p, q] = [heading(a), heading(b)];

    if ([p, q].some(([x, z]) => -(x * u + z * v) < AHEAD)) continue;
    // East and south, so what's to the right of `p` has a positive product.
    const [left, right] = p[0] * q[1] - p[1] * q[0] > 0 ? [a, b] : [b, a];
    forks.push({ node, road, left, right });
  }

  return forks;
}

/** How far `row` is to the left of a line, m. */
function across(line, row) {
  const near = nearest(line, row);
  const [u, v] = near.heading;

  return (row.x - near.x) * v - (row.z - near.z) * u;
}

/**
 * Gives each branch its lanes' share of the road's width at a fork, easing to
 * its own, so that every line carries on. Only where no lane starts or ends.
 */
function shareOut(end, ...branches) {
  const lanes = ({ row, way }) => row.count ?? way.lanes;
  const count = lanes(end);

  if (
    !count ||
    branches.reduce((sum, [step]) => sum + lanes(step), 0) !== count
  )
    return;

  for (const branch of branches) {
    const [first] = branch;

    const by =
      (half(end.row) * (lanes(first) + MARGIN)) /
      (count + MARGIN) /
      half(first.row);

    // Back to its own by where it's mapped as another road.
    const own = branch.filter(({ way }) => way === first.way);
    const along = stations(own);
    const ease = Math.min(EASE, along.at(-1));

    for (const [i, { row }] of own.entries()) {
      const scale = 1 + (by - 1) * Math.max(0, 1 - along[i] / ease);
      row.dx *= scale;
      row.dz *= scale;
    }
  }
}

/**
 * Opens a fork. Returns the seal between its branches, as cross-sections, or
 * null if they part at once.
 */
export function openFork({ road, left, right }) {
  const [end] = road;
  shareOut(end, left, right);
  const [u, v] = heading(road);
  const [p, q] = [heading(left), heading(right)];
  // All three share a cross-section, square to the way through.
  const [x, z] = unit(p[0] + q[0] - 2 * u, p[1] + q[1] - 2 * v);
  const w = half(end.row);
  const level = end.row.levels[1];

  for (const [{ row, along }, way] of [
    [end, -1],
    [left[0], 1],
    [right[0], 1],
  ]) {
    const width = half(row) * along * way;
    row.dx = z * width;
    row.dz = -x * width;
    row.levels = [level, level, level];
  }

  // At the fork a branch has the road's edge for its own. Further on it's
  // where it's mapped, once that's as far from the other.
  const own = [left, right].map(([{ row }]) => Math.max(0, w - half(row)));
  const apart = own[0] + own[1];

  if (apart > 0) {
    const lines = [left, right].map((branch) =>
      branch.map(({ row }) => ({ x: row.x, z: row.z, y: 0 }))
    );

    for (const [k, branch] of [left, right].entries()) {
      const side = k ? -1 : 1;
      const share = shares(branch);
      let least = 0;

      for (const [i, { row, along }] of branch.entries()) {
        // A row two ways share is in both, at the same place.
        const point = lines[k][i];
        least = Math.max(least, i ? side * across(lines[1 - k], point) : 0);

        const by =
          (along * side * own[k] * share[i] * Math.max(0, apart - least)) /
          (apart * half(row));

        row.x += row.dx * by;
        row.z += row.dz * by;
      }
    }
  }

  // The two were fitted to the ground or the deck apart.
  const until = parting(left, right);
  const free = [left, right].map(shares);

  const lift = [
    [left, right, -1],
    [right, left, 1],
  ].map(([branch, other, side], k) => {
    const line = other.map((step) => edge(step, -side));
    const [share, theirs] = [free[k], free[1 - k]];
    let past = 0;

    return branch.map((step, i) => {
      // All three are level at the fork.
      if (!i) return 0;

      if (i > until[k])
        past += Math.hypot(
          step.row.x - branch[i - 1].row.x,
          step.row.z - branch[i - 1].row.z
        );
      const from = edge(step, side);
      const near = nearest(line, from);
      const by = near.y - from.y;

      if (Math.abs(by) > LEVEL) return 0;

      // They meet in the middle, or nearer to one that's about to join others.
      const j = Math.floor(near.at);

      const other =
        theirs[j] + (near.at - j) * ((theirs[j + 1] ?? theirs[j]) - theirs[j]);

      const own = share[i] / (share[i] + other || 1);

      return by * own * Math.max(0, 1 - past / EASE);
    });
  });

  for (const [k, branch] of [left, right].entries())
    for (const [i, { row }] of branch.entries())
      row.levels = row.levels.map((y) => y + lift[k][i]);

  return between(left, right);
}

/** The last row of each branch before the gap between them is too wide to seal. */
function parting(left, right) {
  return [
    [left, right, -1],
    [right, left, 1],
  ].map(([branch, other, side]) => {
    const line = other.map((step) => edge(step, -side));

    const i = branch.findIndex(
      (step) => side * -across(line, edge(step, side)) >= SEALED
    );

    return i < 0 ? branch.length : i - 1;
  });
}

/**
 * The places the inner edges of two branches face each other, in order, and how
 * wide the gap is there.
 */
function facing(left, right) {
  const inner = left.map((step) => edge(step, -1));
  const outer = right.map((step) => edge(step, 1));
  const pairs = [];

  for (const a of inner) pairs.push([a, nearest(outer, a, STOREY)]);

  for (const b of outer) pairs.push([nearest(inner, b, STOREY), b]);

  // How far along each is, by both edges.
  return pairs
    .flatMap(([a, b]) => {
      if (a.d === Infinity || b.d === Infinity) return [];
      const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, y: (a.y + b.y) / 2 };

      const [p, q] = [inner, outer].map((line) => nearest(line, m, STOREY));

      const [u, v] = unit(
        p.heading[0] + q.heading[0],
        p.heading[1] + q.heading[1]
      );

      return {
        a,
        b,
        at: p.at / inner.length + q.at / outer.length,
        // Across the gap from the right branch to the left: negative, they're
        // still one over the other.
        gap: (a.x - b.x) * v - (a.z - b.z) * u,
        level: a.y - b.y,
        open: a.open || b.open,
        // One's ahead of the other by this much: they don't face each other.
        ahead: Math.abs((a.x - b.x) * u + (a.z - b.z) * v),
        side: [v, -u],
      };
    })
    .sort((m, n) => m.at - n.at);
}

/** No parapet on the inner edges of two branches between two places. */
function openInner(left, right, from, to) {
  for (const [branch, side, end] of [
    [left, -1, "a"],
    [right, 1, "b"],
  ]) {
    const line = branch.map((step) => edge(step, side));
    const [first, last] = [from, to].map((place) => nearest(line, place[end]));

    for (const [i, { row, along }] of branch.entries())
      if (i >= first.at - 0.01 && i <= last.at + 0.01)
        row.open = (row.open ?? 0) | (side * along < 0 ? FIRST : LAST);
  }
}

function between(left, right) {
  const placed = facing(left, right);
  let last = 0;

  while (last < placed.length && placed[last].gap < SEALED) last++;
  const near = placed.slice(0, last);

  if (!near.length) return null;
  openInner(left, right, near[0], near.at(-1));

  return sealed(near);
}

/** The seal in a gap, as cross-sections from the right side to the left. */
function sealed(places) {
  const first = places.findIndex(({ gap }) => gap > 0);

  if (first < 0) return null;
  const last = places.findLastIndex(({ gap }) => gap > 0);
  const seal = [];
  let s = 0;

  for (const { a, b, gap, side } of places.slice(
    Math.max(0, first - 1),
    last + 2
  )) {
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    const before = seal.at(-1);
    const step = before ? Math.hypot(x - before.x, z - before.z) : 0;

    // The two edges' corners can be all but side by side.
    if (before && step < 0.3) continue;
    s += step;
    const w = Math.max(gap, 0) / 2 + LAP;

    // Where they've met, it goes under both.
    const levels =
      gap > 0
        ? [b.y, (a.y + b.y) / 2, a.y]
        : [0, 1, 2].map(() => Math.min(a.y, b.y));

    seal.push({
      x,
      z,
      dx: side[0] * w,
      dz: side[1] * w,
      s,
      levels: levels.map((y) => y - DEEP),
      open: FIRST | LAST,
    });
  }

  return seal.length > 1 ? seal : null;
}

/** The bridges in one direction, each as the cross-sections of all its ways. */
function chainsOf(ways, isDeck) {
  const left = new Set(
    ways.filter((way) => way.one && !way.ring && isDeck(way))
  );

  const ends = endsOf(left);

  /** The bridge that carries on from a way's last node, or up to its first. */
  const beyond = (way, on) => {
    const { node } = way.sections.at(on ? -1 : 0);

    return node.arms.length === 2
      ? ends
          .get(node)
          .find((other) => other.sections.at(on ? 0 : -1).node === node)
      : undefined;
  };

  const chains = [];

  for (const way of left) {
    let first = way;
    let before = beyond(first, false);

    while (before && before !== way) {
      first = before;
      before = beyond(first, false);
    }

    const steps = [];

    // Each way's once in one chain.
    for (let on = first; on && left.delete(on); on = beyond(on, true))
      for (const row of on.sections) steps.push({ way: on, row, along: 1 });

    chains.push(steps);
  }

  return chains;
}

const boxOf = (steps) => {
  const [xs, zs] = ["x", "z"].map((k) => steps.map(({ row }) => row[k]));

  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
};

/** How far along a branch each of its rows is, m. */
function stations(branch) {
  const along = [0];

  for (let i = 1; i < branch.length; i++) {
    const [a, b] = [branch[i - 1].row, branch[i].row];
    along.push(along[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
  }

  return along;
}

/** Where two bridges run beside each other with only a median between them. */
function besideEachOther(a, b) {
  const centres = (steps) =>
    steps.map(({ row }) => ({ x: row.x, z: row.z, y: row.levels[1] }));

  const line = centres(b);
  let near = { d: Infinity };

  for (const [i, p] of centres(a).entries()) {
    const at = nearest(line, p, STOREY);

    if (at.d >= near.d) continue;
    const [u, v] = heading(a.slice(Math.min(i, a.length - 2)));
    const along = u * at.heading[0] + v * at.heading[1];

    if (Math.abs(along) > 0.9) near = { ...at, i, u, v, same: along > 0 };
  }

  if (near.d === Infinity) return [];
  const { u, v, same } = near;
  const other = same ? b : b.map((step) => ({ ...step, along: -1 })).reverse();
  const mine = a[near.i].row;
  const isLeft = (mine.x - near.x) * v - (mine.z - near.z) * u > 0;
  const [left, right] = isLeft ? [a, other] : [other, a];
  const runs = [];
  let run;
  let last;

  for (const place of facing(left, right)) {
    const { gap, ahead, level } = place;

    const on =
      gap > -MEDIAN && gap < MEDIAN && ahead < 0.5 && Math.abs(level) < LEVEL;

    if (!on || place.open) run = undefined;
    else if (run) run.push(place);
    // It carries on from what a fork's sealed.
    else runs.push((run = last?.open ? [last, place] : [place]));
    last = on ? place : undefined;
  }

  return runs.flatMap((run) => {
    const [from, to] = [run[0].a, run.at(-1).a];
    const length = Math.hypot(from.x - to.x, from.z - to.z);

    return length < LEAST ? [] : [[left, right, run]];
  });
}

/**
 * Brings two bridges to one level where they face each other, and seals them.
 * The roads they run into ease back to their own levels.
 */
function joined(left, right, run, ends) {
  const reach = [run[0], run.at(-1)];

  const lift = [
    [left, right, -1, "a"],
    [right, left, 1, "b"],
  ].map(([branch, other, side, end]) => {
    const line = other.map((step) => edge(step, -side));
    const mine = branch.map((step) => edge(step, side));
    const along = stations(branch);
    const length = along.at(-1);
    const ease = Math.min(EASE, length / 2);

    const [from, to] = reach.map((place) => {
      const { at } = nearest(mine, place[end]);
      const i = Math.min(Math.floor(at), along.length - 2);

      return along[i] + (at - i) * (along[i + 1] - along[i]);
    });

    const held = [branch[0], branch.at(-1)].map(
      (step) => !movable(step, other, ends)
    );

    return along.map((s, i) => {
      const past = Math.max(0, from - s, s - to);

      const share = Math.min(
        1,
        held[0] ? s / ease : 1,
        held[1] ? (length - s) / ease : 1
      );

      const by = nearest(line, mine[i], LEVEL).y - mine[i].y;

      return by ? (by / 2) * share * Math.max(0, 1 - past / EASE) : 0;
    });
  });

  for (const [k, branch] of [left, right].entries()) {
    for (const [i, step] of branch.entries()) raise(step.row, lift[k][i]);

    for (const i of [0, branch.length - 1])
      if (lift[k][i]) lead(branch[i], lift[k][i], ends);
  }

  // At their new levels.
  const places = facing(left, right).filter(
    ({ at }) => at >= reach[0].at && at <= reach[1].at
  );

  openInner(left, right, ...reach);

  return sealed(places);
}

function raise(row, by) {
  row.levels = row.levels.map((y) => y + by);
}

/** Whether a bridge's end can move: every road there stops at it. */
function movable({ row }, other, ends) {
  const met = ends.get(row.node);

  return (
    met?.length === row.node.arms.length &&
    met.every((way) => !way.ring && !other.some((step) => step.way === way))
  );
}

/** Brings the roads a bridge runs into along with its end. */
function lead({ way, row: { node } }, by, ends) {
  const met = ends.get(node);

  for (const other of met) if (other !== way) easeOut(other, node, by, ends);

  if (met.length !== 2) return;

  // They can have come to a crest or a dip there.
  const [a, b] = met.map((other) =>
    other.sections[0].node === node
      ? other.sections.slice(0, 2)
      : other.sections.slice(-2).toReversed()
  );

  const [m, n] = [a, b].map(([from, to]) =>
    Math.hypot(to.x - from.x, to.z - from.z)
  );

  const kink =
    (a[1].levels[1] - a[0].levels[1]) / m +
    (b[1].levels[1] - b[0].levels[1]) / n;

  const over = kink - Math.max(-KINK, Math.min(KINK, kink));

  for (const [row] of [a, b]) raise(row, over / (1 / m + 1 / n));
}

/** Lifts a road at one end, and less and less along it and what it runs into. */
function easeOut(way, node, by, ends) {
  const steps = outward(way, node, ends);
  const along = stations(steps);
  const ease = Math.min(EASE, along.at(-1));
  const done = new Set([node]);

  for (const [i, { row }] of steps.entries()) {
    const share = Math.max(0, 1 - along[i] / ease);

    raise(row, by * share);

    // Another road can join on the way.
    if (row.node && !done.has(row.node) && share > 0) {
      done.add(row.node);

      for (const side of ends.get(row.node) ?? [])
        if (!steps.some((step) => step.way === side))
          easeOut(side, row.node, by * share, ends);
    }
  }
}

/**
 * Joins up the bridges that are one surface with a median. Returns the seals
 * between the two directions. Any fork's opened first: what it sealed is done.
 */
export function joinTwins(ways, isDeck) {
  const chains = chainsOf(ways, isDeck).map((steps) => ({
    steps,
    box: boxOf(steps),
  }));

  const ends = endsOf(ways);
  const seals = [];

  for (const [i, a] of chains.entries())
    for (const b of chains.slice(i + 1)) {
      if (
        a.box[0] > b.box[2] + REACH ||
        b.box[0] > a.box[2] + REACH ||
        a.box[1] > b.box[3] + REACH ||
        b.box[1] > a.box[3] + REACH
      )
        continue;

      for (const run of besideEachOther(a.steps, b.steps)) {
        const seal = joined(...run, ends);

        if (seal) seals.push(seal);
      }
    }

  return seals;
}

const CELL = 16;

/**
 * Marks the edges of bridges that are in another road, or right beside one:
 * two directions mapped apart on one deck, with a painted line between them.
 */
export function openEdges(decks) {
  const cells = new Map();
  const cell = (v) => Math.floor(v / CELL);

  for (const way of decks)
    for (let i = 1; i < way.sections.length; i++) {
      const [a, b] = [way.sections[i - 1], way.sections[i]];
      const reach = Math.max(half(a), half(b));

      for (
        let x = cell(Math.min(a.x, b.x) - reach);
        x <= cell(Math.max(a.x, b.x) + reach);
        x++
      )
        for (
          let z = cell(Math.min(a.z, b.z) - reach);
          z <= cell(Math.max(a.z, b.z) + reach);
          z++
        ) {
          const key = x + "," + z;

          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push({ way, a, b });
        }
    }

  let opened = 0;

  for (const way of decks)
    for (const row of way.sections)
      for (const [side, bit] of [
        [-1, FIRST],
        [1, LAST],
      ]) {
        if (row.open & bit) continue;
        const w = half(row);

        const p = {
          x: row.x + side * row.dx * (1 + BESIDE / w),
          z: row.z + side * row.dz * (1 + BESIDE / w),
        };

        const y = row.levels[1 + side];

        const beside = cells
          .get(cell(p.x) + "," + cell(p.z))
          ?.some(({ way: other, a, b }) => {
            if (other === way) return false;

            const dx = b.x - a.x,
              dz = b.z - a.z;

            const t =
              ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1);

            if (t < 0 || t > 1) return false;

            const d = Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
            const level = a.levels[1] + t * (b.levels[1] - a.levels[1]);

            return (
              d < half(a) + t * (half(b) - half(a)) &&
              Math.abs(level - y) < LEVEL
            );
          });

        if (!beside) continue;
        row.open = (row.open ?? 0) | bit;
        opened++;
      }

  return opened;
}
