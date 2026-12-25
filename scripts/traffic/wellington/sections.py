"""Cross-sections out from a kerb: the kerb, a verge, the footpath and its back."""

import numpy as np
from model import unit


def outward(xy, a, b):
    """Which way is out from the street at each point along its kerbs, longer
    round a corner, and the points before and after it."""
    incoming, outgoing = np.arange(len(xy)), np.arange(len(xy))
    incoming[b] = a
    outgoing[a] = b
    prev = unit(xy - xy[incoming])
    nxt = unit(xy[outgoing] - xy)
    normal = unit(prev + nxt)[:, ::-1] * [1, -1]
    normal /= (normal * (nxt[:, ::-1] * [1, -1])).sum(axis=1)[:, None].clip(0.78)
    return normal, incoming, outgoing


def unpinched(xy, a, b, normal, start, end):
    """The footpath's edges and as far as the berm goes, drawn in where they'd
    cross opposite kerbs at tight corners and island tips."""
    reach = end + 0.95
    tangent = unit(xy[b] - xy[a])
    active = np.arange(len(a))
    for _ in range(17):
        u, v = a[active], b[active]
        span = xy[v] - xy[u] + normal[v] * reach[v, None] - normal[u] * reach[u, None]
        active = active[(span * tangent[active]).sum(axis=1) < 0.035]
        if not len(active):
            break
        reach[a[active]] *= 0.83
        reach[b[active]] *= 0.83
    reach = reach.clip(0.25)
    end = np.minimum(end, reach * 0.86)
    return np.minimum(start, end * 0.8), end, reach


def levels(xy, top, normal, start, end, reach, ground):
    """Heights of the footpath's two edges, and of the bank behind it."""
    outside = ground(xy + normal * reach[:, None])
    foot = np.maximum(
        top + (outside - top).clip(-0.04, 0.065),
        ground(xy + normal * end[:, None]) + 0.04,
    )
    inner = np.maximum(top, ground(xy + normal * start[:, None]) + 0.04)
    toe = np.maximum(foot - 0.8, np.minimum(outside - 0.065, foot + 0.18))
    return inner, foot, toe, np.minimum(toe, outside) - 0.45


def columns(normal, rise, start, end, reach, heights, flags):
    """A section a kerb point, in the units the pages keep."""
    return np.c_[
        normal * 10000,
        rise * 1000,
        start * 100,
        end * 100,
        reach * 100,
        np.stack(heights, axis=1) * 100,
        flags,
    ]
