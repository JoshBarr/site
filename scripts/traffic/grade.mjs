// Work in real metres, before quantising or splitting into streaming tiles.
// The centre is shared at a graph node. A crossing with no common OSM
// vertex keeps two independent centre heights.
const clamp = (v, r) => Math.max(-r, Math.min(r, v));
const crossfall = 0.055;
const passes = 6;

export function solveGrades(ways) {
  const stations = [];

  for (const way of ways) {
    let last;

    for (const row of way.sections) {
      const { node, x, z, levels } = row;
      const h = levels[1];
      let station = node?.station;

      if (!station) {
        station = { x, z, h, links: [], floor: -Infinity, cap: Infinity };

        if (node) node.station = station;
        stations.push(station);
      }

      // A surveyed deck or its abutment is a lower bound, even if
      // another approaching arm has only sampled the valley floor.
      station.h = Math.max(station.h, h);

      if (way.bridge || row.raised) station.floor = Math.max(station.floor, h);

      if (row.floor !== undefined)
        station.floor = Math.max(station.floor, row.floor);

      if (row.cap !== undefined) station.cap = Math.min(station.cap, row.cap);

      if (row.anchor !== undefined) station.anchor = row.anchor;
      row.station = station;

      if (last) {
        const d = Math.hypot(x - last.x, z - last.z);
        const rise = d * (way.ramp ? 0.18 : 0.3);
        last.links.push({ other: station, d, rise });
        station.links.push({ other: last, d, rise });
      }

      last = station;
    }
  }

  // A bridge may have several minimum heights, e.g. over a road,
  // river and railway. Span the gaps between them with a straight
  // grade instead of dipping back down to bare earth between obstacles.
  // Keep measured council decks and surveyed motorway ramps intact.
  for (const way of ways) {
    if (!way.bridge || way.ramp || way.profile?.some((a) => a.council))
      continue;
    const rows = way.sections;
    const height = (i) => Math.max(rows[i].station.h, rows[i].station.floor);
    const slope = (a, b) => (height(b) - height(a)) / (rows[b].s - rows[a].s);
    const hull = [];

    for (let i = 0; i < rows.length; i++) {
      while (
        hull.length >= 2 &&
        slope(hull.at(-2), hull.at(-1)) <= slope(hull.at(-1), i)
      )
        hull.pop();
      hull.push(i);
    }

    for (let i = 1; i < hull.length; i++) {
      const a = hull[i - 1],
        b = hull[i],
        grade = slope(a, b);

      for (let j = a + 1; j < b; j++) {
        const { station, s } = rows[j];
        station.floor = Math.max(
          station.floor,
          height(a) + (s - rows[a].s) * grade
        );
      }
    }
  }

  // Ease into newly lifted spans at the same grade as rail crossings.
  const raised = stations.filter((s) => s.floor > s.h);

  for (let i = 0; i < raised.length; i++) {
    const s = raised[i];
    s.h = s.floor;

    for (const { other, d } of s.links) {
      const y = s.h - 0.085 * d;

      if (y > other.h && y > other.floor) {
        other.floor = y;
        raised.push(other);
      }
    }
  }

  // Blend down into cuttings below fixed decks along the graph.
  const cuts = [];

  for (const s of stations) {
    if (s.anchor !== undefined) {
      s.h = s.anchor;
      s.floor = s.cap = s.anchor;
    } else if (s.cap < s.h) {
      s.h = s.cap;
      cuts.push(s);
    }
  }

  for (let i = 0; i < cuts.length; i++) {
    const s = cuts[i];

    for (const { other, d } of s.links) {
      const y = Math.max(other.floor, s.h + 0.1 * d);

      if (other.h > y) {
        other.h = y;
        cuts.push(other);
      }
    }
  }

  const fit = (s, y) => Math.min(s.cap, Math.max(s.floor, y));

  // Remove sharp changes of pitch while preserving a constant grade on
  // irregularly spaced stations. Jacobi updates make every pass simultaneous.
  const line = stations.filter((s) => s.links.length === 2);

  function smooth() {
    for (let pass = 0; pass < passes; pass++) {
      for (const s of line) {
        const [a, b] = s.links;
        const kink = (a.other.h - s.h) / a.d + (b.other.h - s.h) / b.d;
        s.next = fit(
          s,
          s.h + (0.65 * (kink - clamp(kink, 0.035))) / (1 / a.d + 1 / b.d)
        );
      }

      for (const s of line) s.h = s.next;
    }
  }

  smooth();

  // Least upward correction satisfying each link's maximum rise. Never
  // lower a surveyed bridge to meet a steep approach.
  const queue = [];

  function relax(s) {
    for (const { other, rise } of s.links) {
      const floor = Math.min(other.cap, s.h - rise);

      if (other.h < floor) {
        other.h = floor;
        queue.push(other);
      }
    }
  }

  // A hard grade limit alone can leave a V at a valley bottom.
  // Round those new creases, then enforce the limit once more.
  function bound() {
    queue.length = 0;

    for (const s of stations) relax(s);

    for (let i = 0; i < queue.length; i++) relax(queue[i]);
  }

  bound();
  smooth();
  smooth();
  bound();
  roundCreases(stations, ways, fit);

  for (const s of stations) {
    if (s.links.length < 3) continue;

    // Least squares plane for the junction apron. Fit the approach
    // slopes with equal weights, independent of segment lengths.
    let xx = 0.01,
      xz = 0,
      zz = 0.01,
      xh = 0,
      zh = 0;

    for (const { other, d } of s.links) {
      const u = (other.x - s.x) / d,
        v = (other.z - s.z) / d,
        g = (other.h - s.h) / d;

      xx += u * u;
      xz += u * v;
      zz += v * v;
      xh += u * g;
      zh += v * g;
    }

    const det = xx * zz - xz * xz;

    const u = (xh * zz - zh * xz) / det,
      v = (zh * xx - xh * xz) / det;

    const k = Math.min(1, crossfall / Math.hypot(u, v));
    s.plane = [u * k, v * k];
  }

  // A continuation has a single cross-section even when only one
  // approach was sampled from the elevated deck. Average the two
  // measured slopes in world coordinates to handle reversed ways.
  for (const { sections } of ways) {
    for (const row of [sections[0], sections.at(-1)]) {
      const { station: s, dx, dz, levels } = row;

      if (s.links.length !== 2) continue;
      const w = Math.hypot(dx, dz);
      const k = clamp((levels[2] - levels[0]) / (2 * w), crossfall) / (2 * w);
      s.plane ??= [0, 0];
      s.plane[0] += dx * k;
      s.plane[1] += dz * k;
    }
  }

  for (const way of ways) {
    for (const row of way.sections) {
      const { station: s, dx, dz, levels } = row;

      const tilt = s.plane
        ? dx * s.plane[0] + dz * s.plane[1]
        : clamp((levels[2] - levels[0]) / 2, Math.hypot(dx, dz) * crossfall);

      row.ground = levels;
      row.levels = [s.h - tilt, s.h, s.h + tilt];
    }
  }
}

// Height of a point on the owning strip. Track generation, stop lines
// and wheels must refer to the same profile even where roads overlap.
export function stripHeight({ sections }, x, z) {
  let best = Infinity,
    height;

  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i];

    const dx = b.x - a.x,
      dz = b.z - a.z,
      u = x - a.x,
      v = z - a.z;

    const t = Math.max(0, Math.min(1, (u * dx + v * dz) / (dx * dx + dz * dz)));

    const ex = u - t * dx,
      ez = v - t * dz,
      d = ex * ex + ez * ez;

    if (d >= best) continue;
    best = d;

    const at = (r) => {
      const offset = clamp(
        (ex * r.dx + ez * r.dz) / (r.dx * r.dx + r.dz * r.dz),
        1
      );

      return r.levels[1] + offset * (r.levels[2] - r.levels[1]);
    };

    height = (1 - t) * at(a) + t * at(b);
  }

  return height;
}

// Unit angle bisector, including at a boundary between two OSM ways.
// Reversing either way swaps its kerbs without moving them.
export function normal(node, a, b, half) {
  let x = b[0] - a[0],
    z = b[1] - a[1];

  if (node?.arms.length === 2) {
    const [l, r] = node.arms;

    const u = l.x - r.x,
      v = l.z - r.z;

    if (Math.hypot(u, v) > 1e-6) {
      const sign = u * x + v * z < 0 ? -1 : 1;
      x = sign * u;
      z = sign * v;
    }
  }

  const k = half / (Math.hypot(x, z) || 1);

  return [z * k, -x * k];
}

// The smoothing pass holds junctions and measured crests in place. At
// a remaining kink project the three heights onto a bound on the change
// of grade. Moving the neighbours as well lets a fixed crest keep its
// surveyed height. Revisit only constraints touched by a correction.
function roundCreases(stations, ways, fit) {
  const queue = [];

  const plan = (a, b) =>
    Math.hypot(
      Math.round(a.x * 10) - Math.round(b.x * 10),
      Math.round(a.z * 10) - Math.round(b.z * 10)
    ) / 10;

  function pair(s, a, b) {
    const l = plan(s, a),
      r = plan(s, b);

    if (l && r) (s.pairs ??= []).push({ a, b, l, r });
  }

  // Preserve through movements at a fork even if OSM splits the
  // street there. Also include bends that stay on one mapped way.
  for (const s of stations) {
    if (s.links.length < 3) continue;

    for (const [i, a] of s.links.entries())
      for (const b of s.links.slice(i + 1)) {
        const dot =
          (a.other.x - s.x) * (b.other.x - s.x) +
          (a.other.z - s.z) * (b.other.z - s.z);

        if (dot < -0.9 * a.d * b.d) pair(s, a.other, b.other);
      }
  }

  for (const { sections } of ways) {
    for (let i = 1; i < sections.length - 1; i++) {
      const s = sections[i].station;

      if (s.links.length < 3) continue;

      const a = sections[i - 1].station,
        b = sections[i + 1].station;

      if (
        !s.pairs?.some(
          (p) => (p.a === a && p.b === b) || (p.b === a && p.a === b)
        )
      )
        pair(s, a, b);
    }
  }

  function enqueue(s) {
    if (!s.pending) {
      s.pending = true;
      queue.push(s);
    }
  }

  function move(s, y) {
    const h = fit(s, y);

    if (Math.abs(s.h - h) < 0.0001) return;
    s.h = h;
    enqueue(s);

    for (const { other } of s.links) enqueue(other);
  }

  function correct(s, a, b, l, r) {
    if (!l || !r) return;
    const diff = (a.h - s.h) / l + (b.h - s.h) / r;
    const excess = diff - clamp(diff, 0.07);

    if (!excess) return;

    // Orthogonal projection onto the allowed change of grade,
    // followed by clipping to the survey bounds in move().
    const left = 1 / l,
      right = 1 / r,
      centre = left + right;

    const k = excess / (centre * centre + left * left + right * right);
    move(s, s.h + centre * k);
    move(a, a.h - left * k);
    move(b, b.h - right * k);
  }

  function visit(s) {
    s.pending = false;

    if (s.links.length === 2) {
      const a = s.links[0].other,
        b = s.links[1].other;

      correct(s, a, b, plan(s, a), plan(s, b));
    }

    if (s.pairs) for (const { a, b, l, r } of s.pairs) correct(s, a, b, l, r);

    for (const { other, rise } of s.links) {
      if (other.h < s.h - rise) {
        const delta = (s.h - other.h - rise) / 2;
        move(other, other.h + delta);
        move(s, s.h - delta);
      }
    }
  }

  for (const s of stations) visit(s);
  // Bound work even when two incompatible survey anchors are adjacent.
  // The independent packed-geometry audit reports any unsatisfied limits.
  let start = 0;

  for (let pass = 0; pass < 512 && start < queue.length; pass++) {
    const end = queue.length;

    for (; start < end; start++) visit(queue[start]);
  }
}
