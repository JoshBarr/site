"""Join WCC sections in local east/north metres and fit their 3D kerbs."""

from dataclasses import dataclass

import numpy as np
import shapely as g

from survey import SITES, download


@dataclass
class Section:
    number: int
    name: str
    start: str
    end: str
    axis: g.LineString
    seal: g.Polygon

    @property
    def bridge(self):
        return all("overbridge" in label.lower() for label in (self.start, self.end))


def sections(site, names):
    axes = {f["attributes"]["carr_way_no"]: f for f in download(site, "axis")}
    for f in download(site, "seal"):
        a = f["attributes"]
        key = a["carr_way_no"]
        if a["road_name"] not in names or key not in axes:
            continue
        axis = axes[key]
        assert axis["attributes"]["ramm_road_id"] == a["road_id"]
        (path,) = axis["geometry"]["paths"]
        outer, *holes = [np.array(r)[:, :2] - SITES[site] for r in f["geometry"]["rings"]]
        yield Section(
            key, a["road_name"], a["start_name"], a["end_name"],
            g.LineString(np.array(path)[:, :2] - SITES[site]), g.Polygon(outer, holes),
        )


def junction(site, names):
    # Require reciprocal street names, neighbouring asphalt and coincident
    # endpoints. A plan-view crossing alone never qualifies.
    arms, ends = [], []
    for road in sections(site, names):
        if road.bridge:
            continue
        for label, point in zip((road.start, road.end), (road.axis.coords[0], road.axis.coords[-1])):
            if label in names and label != road.name:
                arms.append(road)
                ends.append(point)
    assert len(arms) >= 3 and {r.name for r in arms} == set(names)
    ends = np.array(ends)
    gap = np.linalg.norm(ends[:, None] - ends, axis=2).max()
    assert gap < 0.75, (names, gap)
    centre = ends.mean(axis=0)
    seal = g.union_all([a.seal for a in arms]).buffer(0.04).buffer(-0.04)
    assert seal.geom_type == "Polygon" and seal.contains(g.Point(centre))
    print(site, "WCC arms", [a.number for a in arms], "endpoint spread m", round(gap, 3))
    return arms, centre, seal


def approaches(data, offset, centre, arms):
    # Locate the matching traffic graph node, then walk out along each
    # incident road. Stop short of the next node, island or WCC section.
    incident = []
    for road in data["roads"]:
        if road.get("deck"):
            continue
        xy = np.array(road["rows"]).reshape(-1, 9)[:, :2] * [0.1, -0.1] - offset
        joins = dict(np.array(road.get("joins", [])).reshape(-1, 2))
        for i, key in joins.items():
            if np.linalg.norm(xy[i] - centre) < 2:
                incident.append((road, xy, i, key, joins))
    assert len({item[3] for item in incident}) == 1
    matched, cuts = set(), []
    for road, xy, i, _, joins in incident:
        limits = []
        for step in (-1, 1):
            if not 0 <= i + step < len(xy):
                limits.append(0 if step < 0 else None)
                continue
            indices = list(range(i + step, len(xy) if step > 0 else -1, step))
            sample = g.Point(xy[indices[min(3, len(indices) - 1)]])
            arm = min(arms, key=lambda a: a.axis.distance(sample))
            assert arm.axis.distance(sample) < 3 and arm.number not in matched
            matched.add(arm.number)
            limit = i
            for j in indices:
                pos = g.Point(xy[j])
                if pos.distance(g.Point(centre)) < 9 and j not in joins:
                    continue
                if (j in joins or pos.distance(g.Point(centre)) > 95
                        or not arm.seal.contains(pos) or arm.axis.distance(pos) > 3):
                    break
                # Keep the taper out of turning heads and traffic islands.
                if any(h.distance(pos) < 6 for h in arm.seal.interiors):
                    break
                if min(g.Point(end).distance(pos) for end in (arm.axis.coords[0], arm.axis.coords[-1])) > 14:
                    limit = j
            assert abs(limit - i) >= 5, (road["id"], arm.number, i, limit)
            limits.append(limit)
        cuts.append((road, *limits))
    assert len(matched) == len(arms)
    return cuts


def observations(site, seal, prior):
    # Resample along continuous kerb lines in XY. Avoid giving a tight
    # corner with dozens of digitised points more weight than a straight.
    runs = []
    for f in download(site, "kerb"):
        if f["attributes"]["feat_code"] != "kerb":
            continue
        for path in f["geometry"]["paths"]:
            xyz = np.array(path, float)[:, :3]
            xyz[:, :2] -= SITES[site]
            if not np.isfinite(xyz).all() or g.LineString(xyz).distance(seal.boundary) > 0.8:
                continue
            dist = np.r_[0, np.linalg.norm(np.diff(xyz[:, :2], axis=0), axis=1).cumsum()]
            s = np.linspace(0, dist[-1], int(np.ceil(dist[-1] / 1.5)) + 1)
            runs.append(np.column_stack([np.interp(s, dist, col) for col in xyz.T]))
    xyz = np.vstack(runs)
    xyz = xyz[g.distance(g.points(xyz[:, :2]), seal.boundary) < 0.8]
    # Prior is the existing traffic profile in real metres. This gate
    # separates coincident bridge and motorway kerbs before regression.
    keep = abs(xyz[:, 2] - prior(xyz[:, :2])) < 2.0
    print(site, "kerb samples", keep.sum(), "level rejects", (~keep).sum())
    assert keep.sum() >= 12
    return xyz[keep]


def planes(xyz, xy, radius):
    """Robust moving least squares. Each local plane includes crossfall."""
    design = np.c_[xyz[:, :2], np.ones(len(xyz))]
    d2 = ((xy[:, None] - xyz[None, :, :2]) ** 2).sum(axis=2)
    spatial = np.exp(-0.5 * d2 / radius**2)
    w = spatial
    for _ in range(3):
        left = design.T * w[:, None]
        # Weak slope regularisation for sections with just one kerb.
        lhs = left @ design + np.diag([0.5, 0.5, 0])
        coef = np.linalg.solve(lhs, left @ xyz[:, 2:])[:, :, 0]
        error = coef @ design.T - xyz[:, 2]
        w = spatial / (1 + (error / 0.22) ** 2)
    return coef


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


class JunctionGrade:
    def __init__(self, xyz, centre, portals, prior):
        self.centre = centre
        self.portals = portals
        self.prior = prior
        self.xyz = xyz
        self.plane = planes(self.xyz, centre[None], 9)[0]

    def __call__(self, xy):
        # Use a common plane through the entire junction, transition to
        # local planes on each arm and exactly meet the old cut rows.
        base = self.prior(xy)
        pts = g.points(xy)
        edge = g.distance(pts, self.portals)
        if not len(xy) or np.all(edge < 0.001):
            return base
        design = np.c_[xy, np.ones(len(xy))]
        local = (planes(self.xyz, xy, 6) * design).sum(axis=1)
        weight = smooth((np.linalg.norm(xy - self.centre, axis=1) - 7) / 10)
        junction = design @ self.plane
        fitted = junction + (local - junction) * weight
        return base + (fitted - base) * smooth(edge / 12)

    def report(self):
        print("shared plane gradients", self.plane[:2].round(4))
        xy, z = self.xyz[:, :2], self.xyz[:, 2]
        for name, fn in [("old", self.prior), ("fitted", self)]:
            print(name, "kerb residual p50/p90 m", np.round(np.percentile(abs(fn(xy) - z), [50, 90]), 3))
