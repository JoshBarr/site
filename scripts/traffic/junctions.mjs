import { rankOf } from "./street_routes.mjs";

// Signs mapped at a shared vertex control approaches. Those on a separate
// node normally face away from the junction, on the arriving side only.
export function lanesFor(tags, one, width) {
  if (
    tags.junction === "roundabout" ||
    tags.lane_markings === "no" ||
    tags.lanes === "1"
  )
    return 0;
  const lanes = Number(tags.lanes);

  if (one) return lanes >= 2 ? Math.min(lanes, 4) : 0;

  if (
    tags.lane_markings === "yes" ||
    tags.road_marking === "yes" ||
    lanes >= 2 ||
    width >= 7
  )
    return lanes >= 2 ? Math.min(lanes, 6) : 2;

  return 0;
}

const alignment = (a, b) => a.x * b.x + a.z * b.z;

function junction(edge) {
  let d = 0;

  for (let e = edge; e && d < 28; e = e.next) {
    d += e.d;

    if (e.to.radius) return { node: e.to, d };
  }
}

// Anchor the limit line on the actual incoming link, walking back through
// short segments at bends. Offset is in metres back from its end.
function approach(edge, offset) {
  while (edge.prev && offset > edge.d) {
    offset -= edge.d;
    edge = edge.prev;
  }

  offset = Math.min(offset, edge.d);

  return {
    edge,
    x: edge.to.p[0] - edge.x * offset,
    z: edge.to.p[1] - edge.z * offset,
  };
}

export function controlsFor(nodes, mapped) {
  const controls = [];
  const signed = new Set();
  const approaches = new Map();

  function set(a, kind, offset, intersection) {
    if (a.way.ring || signed.has(a)) return;
    signed.add(a);
    const { edge, x, z } = approach(a, offset);

    if (edge.control) return;
    const n = intersection ?? a.to;
    const axis = n.incoming[0];
    const existing = approaches.get(n) ?? [];

    if (existing.some((e) => alignment(e, a) > 0.85)) return;
    existing.push(a);
    approaches.set(n, existing);

    // Shared cycle for facing approaches. Crossing traffic starts half
    // a cycle later. The offset staggers neighbouring intersections.
    const phase =
      (Math.round(Math.abs(n.p[0] + n.p[1])) +
        (Math.abs(alignment(axis, a)) < 0.7 ? 15 : 0)) %
      30;

    const control = {
      kind,
      x,
      z,
      dx: edge.x,
      dz: edge.z,
      way: edge.way,
      width: edge.way.width,
      one: edge.way.one,
      phase,
    };

    controls.push(control);
    edge.control = control;

    if (kind === "give_way") a.giveWay = true;
    else a.giveWay = false;
  }

  // Prefer the mapped line on a directed approach over a generic tag
  // at its intersection when both are present.
  const entries = [...mapped].sort(
    ([a], [b]) =>
      Number(!!nodes.get(a)?.radius) - Number(!!nodes.get(b)?.radius)
  );

  for (const [key, { kind, direction }] of entries) {
    const node = nodes.get(key);

    if (!node) continue;
    let arrivals = node.incoming;

    if (direction) arrivals = arrivals.filter((e) => e.direction === direction);
    else if (!node.radius && arrivals.length > 1) {
      const exits = node.outgoing.map((e) => [e, junction(e)]);
      exits.sort((a, b) => (a[1]?.d ?? Infinity) - (b[1]?.d ?? Infinity));

      if (exits[0]?.[1]) {
        const exit = exits[0][0];
        arrivals = arrivals.filter((e) => e.from !== exit.to);
      } else if (kind !== "traffic_signals") continue;
    }

    for (const a of arrivals) {
      const next = node.radius ? null : junction(a.next);

      if (next) {
        for (const incoming of next.node.incoming)
          if (alignment(a, incoming) > 0.7) {
            signed.add(incoming);

            if (kind !== "give_way") incoming.giveWay = false;
          }
      }

      set(a, kind, node.radius ?? 0, next?.node);
    }
  }

  // For unmapped T junctions, only the stem gives way. A roundabout's
  // entering lane gives way to circulating traffic. Never infer a stop
  // sign or a set of signals.
  for (const n of nodes.values()) {
    if (!n.radius || n.incoming.some((e) => signed.has(e))) continue;

    for (const a of n.incoming) {
      if (a.way.ring) continue;
      const ring = n.outgoing.some((b) => b.way.ring);
      const through = n.outgoing.some((b) => alignment(a, b) > 0.73);

      const side =
        n.arms.length === 3 &&
        !through &&
        n.arms.some((b) => n.arms.some((c) => alignment(b, c) < -0.86));

      const minor = n.arms.some(
        (b) => b.rank > rankOf(a.way) + 1 && Math.abs(alignment(a, b)) < 0.55
      );

      if (ring || side || minor) set(a, "give_way", n.radius);
    }
  }

  return controls;
}
