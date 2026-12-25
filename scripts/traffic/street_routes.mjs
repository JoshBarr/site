// Directed links meet only at identical OSM vertices. Pair each incoming
// lane with at most one exit so journeys can be timed offline, including
// across tile boundaries. Angles use the scene's east/south coordinates.
const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const dot = (a, b) => a.x * b.x + a.z * b.z;

/** A street's class, as the width its kind usually is: its own can differ. */
export const rankOf = (way) => way.rank ?? way.width;

export function network(ways) {
  const nodes = new Map(),
    edges = [];

  function node(p) {
    const key = String(p);

    if (!nodes.has(key))
      nodes.set(key, { p, incoming: [], outgoing: [], arms: [] });

    return nodes.get(key);
  }

  function link(from, to, way, allowed, forward) {
    const d = distance(from.p, to.p);

    const x = (to.p[0] - from.p[0]) / d,
      z = (to.p[1] - from.p[1]) / d;

    from.arms.push({
      x,
      z,
      width: way.width,
      lanes: way.lanes,
      rank: rankOf(way),
    });

    if (!allowed) return;

    const edge = {
      from,
      to,
      way,
      x,
      z,
      d,
      direction: forward !== !!way.reversed ? "forward" : "backward",
    };

    from.outgoing.push(edge);
    to.incoming.push(edge);
    edges.push(edge);
  }

  for (const way of ways) {
    for (let i = 1; i < way.path.length; i++) {
      const a = node(way.path[i - 1]),
        b = node(way.path[i]);

      link(a, b, way, true, true);
      link(b, a, way, !way.one, false);
    }
  }

  let junctions = 0,
    turns = 0;

  for (const n of nodes.values()) {
    const choices = [];
    const rank = Math.max(...n.arms.map((a) => a.rank));

    if (n.arms.length >= 3) {
      junctions++;
      n.radius = Math.max(...n.arms.map((a) => a.width)) / 2 + 1.6;
    }

    // On some three-way junctions feed a terminating lane into the
    // through road. Keep most of the main road traffic going straight.
    const turn = n.arms.length === 3 && junctions % 4 === 0;

    for (const a of n.incoming) {
      for (const b of n.outgoing) {
        const cosine = dot(a, b);

        if (a.from === b.to || cosine < -0.78) continue;

        const same = a.way.name && a.way.name === b.way.name;
        const side = turn && !n.outgoing.some((e) => dot(a, e) > 0.8);

        const score =
          cosine +
          (same ? 0.4 : 0) +
          (side ? 2 : 0) +
          (a.way.ring !== b.way.ring ? 1.6 : 0);

        choices.push({ a, b, score, cosine });
      }
    }

    choices.sort((a, b) => b.score - a.score);

    for (const { a, b, cosine } of choices) {
      if (a.next || b.prev) continue;
      a.next = b;
      b.prev = a;

      if (cosine < 0.8 && n.radius) turns++;

      if (n.radius) {
        a.giveWay = !a.way.ring && (rankOf(a.way) < rank || b.way.ring);
      }
    }
  }

  console.log(junctions, "junctions,", turns, "turns");

  return { nodes, edges };
}

function lane(edge, p) {
  const n = edge.way.lanes || 1;

  const offset = edge.way.one
    ? n % 2 === 0
      ? edge.way.width / (2 * n)
      : 0
    : Math.min(1.5, edge.way.width / 4);

  return [p[0] + offset * edge.z, p[1] - offset * edge.x];
}

// Lane centre, with corners rounded through the intersection. Each knot
// carries a speed limit. A forward and backward pass limit acceleration
// to 1.6 m/s² and braking to 2.5 m/s².
function drive(chain) {
  const path = [];
  const controls = [];

  let way = chain[0].way;

  function add(p, v) {
    const last = path.at(-1);
    const d = last ? distance(last.p, p) : 0;

    if (last && d < 0.2) {
      last.v = Math.min(v, last.v);

      return;
    }

    path.push({ p, d, v, way });
  }

  const speed = (e) => (e.way.ring ? 5 : rankOf(e.way) >= 9 ? 11 : 7);
  add(lane(chain[0], chain[0].from.p), speed(chain[0]));

  for (const [i, a] of chain.entries()) {
    way = a.way;
    const b = chain[i + 1];
    const end = lane(a, a.to.p);

    if (a.control) controls.push({ control: a.control, near: path.length });

    if (!b) {
      add(end, speed(a));
      break;
    }

    const start = lane(b, b.from.p);
    const c = dot(a, b);
    const v = Math.min(speed(a), speed(b), c < 0.7 ? 4 : c < 0.94 ? 6 : 11);
    const mid = [(end[0] + start[0]) / 2, (end[1] + start[1]) / 2];

    if (c > 0.985 && !a.giveWay) {
      add(mid, v);
      continue;
    }

    const back = Math.min(a.d * 0.44, 6),
      ahead = Math.min(b.d * 0.44, 6);

    const p = [end[0] - a.x * back, end[1] - a.z * back];
    const q = [start[0] + b.x * ahead, start[1] + b.z * ahead];
    add(p, a.giveWay ? 1.8 : v);

    for (const t of [0.25, 0.5, 0.75, 1]) {
      add(
        p.map(
          (x, k) => x * (1 - t) ** 2 + 2 * t * (1 - t) * mid[k] + t * t * q[k]
        ),
        v
      );
    }
  }

  // Put a knot a half-car back from each line on the rounded lane.
  // Work backwards so inserting it doesn't change earlier knot indices.
  for (const { control, near } of controls.reverse()) {
    const { x, z, dx, dz, kind } = control;
    const stop = [x - dx * 3, z - dz * 3];

    let best = 9,
      knot;

    for (
      let i = Math.max(1, near - 12);
      i < Math.min(near + 5, path.length);
      i++
    ) {
      const a = path[i - 1].p,
        b = path[i].p;

      const u = b[0] - a[0],
        v = b[1] - a[1];

      if (u * dx + v * dz <= 0) continue;

      const t = Math.max(
        0,
        Math.min(
          1,
          ((stop[0] - a[0]) * u + (stop[1] - a[1]) * v) / (u * u + v * v)
        )
      );

      const p = [a[0] + t * u, a[1] + t * v];
      const error = distance(p, stop);

      if (error < best) {
        best = error;
        knot = { i, p };
      }
    }

    if (!knot) continue;
    const { i, p } = knot;
    let j = i;

    if (distance(p, path[i - 1].p) < 0.3) j--;
    else if (distance(p, path[i].p) >= 0.3) {
      path[i].d = distance(path[i].p, p);
      path.splice(i, 0, {
        p,
        way: path[i].way,
        v: path[i].v,
        d: distance(p, path[i - 1].p),
      });
    }

    path[j].control = control;

    if (kind === "give_way") path[j].v = Math.min(path[j].v, 1.8);

    if (kind === "stop") path[j].v = 0.15;
  }

  return path;
}

function limitSpeeds(path) {
  for (let i = path.length - 2; i >= 0; i--) {
    const next = path[i + 1];
    path[i].v = Math.min(path[i].v, Math.sqrt(next.v ** 2 + 5 * next.d));
  }

  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];

    b.v = Math.min(b.v, Math.sqrt(a.v ** 2 + 3.2 * b.d));
  }
}

// Test arrival on green at normal speed. Each newly required stop changes
// the braking profile and therefore the arrival time at subsequent lights.
// Speeds only decrease, so at most one pass per signal plus the final pass.
function schedule(path, start) {
  for (;;) {
    limitSpeeds(path);
    let time = start;
    let braking = false;

    for (const [i, b] of path.entries()) {
      const a = path[i - 1] ?? b;
      time += (2 * b.d) / (a.v + b.v);

      if (!b.control) continue;
      b.wait = b.control.kind === "stop" ? 1.25 : 0;

      if (b.control.kind === "traffic_signals") {
        const light = (time + b.control.phase) % 30;

        // Leave time for the front bumper to reach the line.
        if (light >= 10) {
          if (b.v > 0.15) {
            b.v = 0.15;
            braking = true;
            break;
          }

          b.wait = 30 - light + 0.4;
        }
      }

      time += b.wait;
    }

    if (!braking) return;
  }
}

// Drop redundant samples on straight, steady stretches. Check every
// omitted position at its original time to preserve speed and grade.
function simplify(points) {
  const kept = [points[0]];
  let start = 0;

  for (let i = 2; i < points.length; i++) {
    const a = points[start],
      b = points[i];

    let split = distance(a, b) > 120;

    for (let j = start + 1; j < i && !split; j++) {
      const m = points[j];
      const t = (m[3] - a[3]) / (b[3] - a[3]);
      const error = (k) => Math.abs(m[k] - a[k] - (b[k] - a[k]) * t);
      split = m[4] !== b[4] || error(0) > 1 || error(1) > 1 || error(2) > 6;
    }

    if (split) {
      start = i - 1;
      kept.push(points[start]);
    }
  }

  kept.push(points.at(-1));

  return kept;
}

export async function journeys(edges, height, emit, overlap) {
  let seed = 45,
    vehicles = 0;

  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  // Start at unpaired approaches, then cover any closed circuits.
  for (const first of [...edges.filter((e) => !e.prev), ...edges]) {
    if (first.used) continue;
    const chain = [];

    let density = 0,
      length = 0;

    for (let e = first; e && !e.used; e = e.next) {
      e.used = true;
      chain.push(e);
      length += e.d;
      density +=
        e.d /
        (e.way.ramp
          ? 130
          : rankOf(e.way) >= 10
            ? 105
            : rankOf(e.way) >= 9
              ? 220
              : 680) /
        (e.way.one ? 1 : 2);
    }

    const crossing = chain.some((e) => e.way.bridge || e.way.ramp);
    const count = Math.max(crossing ? 1 : 0, Math.floor(density + random()));

    if (length < (crossing ? 30 : 80) || !count) continue;
    const path = drive(chain);
    const phase = random();
    const signalled = path.some((b) => b.control?.kind === "traffic_signals");
    // Signal routes repeat at the same point in the 30 s cycle. Keep
    // the driving duration separate from the gap between departures.
    const start = signalled ? phase * 30 : 0;
    schedule(path, start);
    let seconds = 0;
    const samples = [];

    let firstClear = -1,
      lastClear = -1;

    const gates = [];

    for (const [i, b] of path.entries()) {
      const a = path[i - 1] ?? b;
      const steps = Math.max(1, Math.ceil(b.d / 5));

      for (let j = 1; j <= steps; j++) {
        const t = j / steps,
          x = a.p[0] + t * (b.p[0] - a.p[0]),
          z = a.p[1] + t * (b.p[1] - a.p[1]);

        const v = Math.sqrt(a.v ** 2 + (b.v ** 2 - a.v ** 2) * t);
        const ms = Math.round(1000 * (seconds + (2 * b.d * t) / (a.v + v)));
        const y = await height(x, z, b.way);

        if (
          !b.way.ramp ||
          !overlap ||
          !overlap(x, z, y, b.p[0] - a.p[0], b.p[1] - a.p[1])
        ) {
          if (firstClear === -1 && i > 0) firstClear = samples.length;
          lastClear = samples.length;
        }

        samples.push([
          Math.round(x * 10),
          Math.round(z * 10),
          Math.round(y * 100),
          ms,
          b.v < a.v - 0.3 ? 1 : 0,
        ]);
      }

      seconds += (2 * b.d) / (a.v + b.v);

      if (b.wait) {
        seconds += b.wait;
        const [x, z, y] = samples.at(-1);
        samples.push([x, z, y, Math.round(seconds * 1000), 1]);
      }

      if (b.control?.kind === "traffic_signals")
        gates.push(Math.round(seconds * 1000), b.control.phase);
    }

    const period = samples.at(-1)[3];
    // Preserve the original departure clock and the phases of any
    // signals. Trim only the approach shared with motorway traffic.
    const startAt = firstClear > 1 ? firstClear : 0;

    const endAt =
      lastClear >= samples.length - 2 ? samples.length - 1 : lastClear;

    if (endAt <= startAt) continue;
    const departures = signalled ? Math.ceil(period / 30000) : count;
    vehicles += departures;
    emit(simplify(samples.slice(startAt, endAt + 1)), {
      begin: startAt ? samples[startAt][3] : undefined,
      finish: endAt < samples.length - 1 ? samples[endAt][3] : undefined,
      count: departures,
      phase,
      period,
      gates: signalled ? gates : undefined,
      interval: signalled ? 30000 : undefined,
    });
  }

  console.log(vehicles, "vehicles");
}
