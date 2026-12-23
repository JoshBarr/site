"""Join local streets omitted from the seal survey before fitting the kerbs."""

import json
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely as g


def branches(streets):
    # A way can straddle several kilometre tiles. Recover its stations in
    # order and split at graph junctions, never at the display tile edge.
    source = Path(".cache/terrain/osm_roads.json")
    kinds = {"residential", "living_street", "unclassified"}
    local = {
        w["id"]
        for w in json.loads(source.read_bytes())["elements"]
        if w.get("tags", {}).get("highway") in kinds
    }
    ways = defaultdict(list)
    for file in sorted(streets.glob("*_*.json")):
        for road in json.loads(file.read_bytes())["roads"]:
            if road["id"] in local and not road.get("deck") and not road.get("ramp"):
                ways[road["id"]].append(road)
    for pieces in ways.values():
        stations, joins = {}, {}
        for piece in pieces:
            rows = np.array(piece["rows"]).reshape(-1, 9)
            stations.update(zip(rows[:, 7], rows))
            for i, node in np.array(piece.get("joins", []), int).reshape(-1, 2):
                joins[rows[i, 7]] = node
        s = sorted(stations)
        rows = np.array([stations[k] for k in s])
        cuts = sorted({0, len(s) - 1, *np.searchsorted(s, list(joins))})
        for a, b in zip(cuts, cuts[1:]):
            yield rows[a : b + 1], (joins.get(s[a]), joins.get(s[b]))


def extend(network, streets):
    g.prepare(network)
    links = defaultdict(list)
    arms = []
    seeds = []
    for rows, nodes in branches(streets):
        xy = rows[:, :2] * [0.1, -0.1]
        inside = g.contains_xy(network, *xy.T)
        if inside.all():
            continue
        # Follow branches through unsurveyed junctions only. A crossing
        # in plan, without a shared network node, cannot start a new road.
        mouths = []
        for i, node in zip((0, -1), nodes):
            if node is None:
                continue
            if not inside[i]:
                links[node].append(len(arms))
            elif np.linalg.norm(xy[~inside][i] - xy[i]) < 12:
                mouths.append(xy[i])
        if mouths:
            seeds.append(len(arms))
        arms.append((rows, nodes, mouths))

    used = set()
    additions, junctions = [], []
    for seed in seeds:
        if seed in used:
            continue
        group, stack = [], [seed]
        while stack:
            i = stack.pop()
            if i in used:
                continue
            used.add(i)
            rows, nodes, mouths = arms[i]
            group.append((rows, mouths))
            for node in nodes:
                stack.extend(links.get(node, ()))
        # Ignore small survey offsets, and leave long regional routes
        # under the ownership of the regional bake.
        length = sum(r[-1, 7] - r[0, 7] for r, _ in group) / 10
        # A route below sea level (Clyde Quay Wharf) needs separate
        # structure geometry. Kerbs store unsigned heights above datum.
        if length > 512 or any((r[:, 4:7] < 0).any() for r, _ in group):
            continue
        pts = np.vstack([r for r, _ in group])[:, :2] * [0.1, -0.1]
        if g.contains_xy(network, *pts.T).mean() > 0.5:
            continue
        for rows, mouths in group:
            xy = rows[:, :2] * [0.1, -0.1]
            half = rows[:, 2:4] * [0.1, -0.1]
            polygon = g.Polygon(np.vstack([xy - half, (xy + half)[::-1]])).buffer(0)
            additions.append(polygon)
            junctions.extend(mouths)
    print(len(additions), "local branches,", len(junctions), "survey connections")
    if not additions:
        return network, []
    roads = g.simplify(g.union_all(additions), 0.12)
    # Round the two inside corners of each mouth. Restrict the closing
    # operation to the junction so it cannot fill islands elsewhere.
    corners = []
    for x, y in junctions:
        bounds = (x - 11, y - 11, x + 11, y + 11)
        main = g.clip_by_rect(network, *bounds)
        side = g.clip_by_rect(roads, *bounds)
        local = main | side
        rounded = local.buffer(3.2, quad_segs=4).buffer(-3.2, quad_segs=4)
        for part in g.get_parts(rounded - local):
            if part.area > 0.15 and part.dwithin(main, 0.01) and part.dwithin(side, 0.01):
                # Overlap the 2 cm grid to avoid hairline cracks.
                corners.append(part.buffer(0.025, quad_segs=1))
    merged = network | g.union_all([roads, *corners])
    # Remove tiny edges at tangencies. Shorter than the kerb segment
    # threshold, they would pinch the path to a point beside the corner.
    return g.orient_polygons(merged.simplify(0.06)), junctions
