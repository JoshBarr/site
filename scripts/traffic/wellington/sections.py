"""Cross-sections out from a kerb: the kerb, a verge, the footpath and its back."""

import numpy as np
from model import unit

# A bank draws a footpath in no further than this from its kerb, m, and by no
# more than this for each metre along it.
LEAST = 0.95
EASE = 0.3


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


def climb(out):
    """How far over its kerb the ground may be this far out, m, before it's a
    bank: a footpath falls to its kerb by no more than this."""
    return 0.12 + 0.08 * out


def draw_in(xy, a, b, top, way, start, end, reach, ground, raised):
    """
    Stop the paving at the foot of a bank, in place, where it would climb it.
    The back of the footpath eases in and out along the kerb, as following the
    bank point by point tears it into plates.
    """
    # The kerbs' own points, once each.
    used = np.unique(np.r_[a, b])
    used = used[~raised[used] & (reach[used] > 0.3)]
    room = np.full(len(xy), np.inf)
    shares = np.arange(1, 13) / 12
    over = np.stack(
        [
            ground(xy[used] + way[used] * (end[used] * k)[:, None]) - top[used] - climb(end[used] * k)
            for k in shares
        ],
        axis=1,
    )
    bank = (over > 0).any(axis=1)
    room[used[bank]] = (end[used] * shares[(over > 0).argmax(axis=1)])[bank]
    room = np.maximum(room, LEAST)
    along = np.linalg.norm(xy[b] - xy[a], axis=1) * EASE
    for _ in range(12):
        room[a] = np.minimum(room[a], room[b] + along)
        room[b] = np.minimum(room[b], room[a] + along)
    near = room < end
    berm = (reach - end)[near]
    end[near] = room[near]
    start[near] = np.minimum(start[near], np.maximum(end[near] - 1.54, 0.24)).clip(
        None, end[near] * 0.8
    )
    reach[near] = end[near] + berm
    print(near.sum(), "kerb points with the paving drawn in at a bank")


def levels(xy, top, way, start, end, reach, ground, met=False):
    """
    Heights of the footpath's two edges, and of the bank behind it. Where one's
    `met` another there's no bank: they'd leave a ditch between two roads.
    """
    outside = ground(xy + way * reach[:, None])
    foot = np.maximum(
        top + (outside - top).clip(-0.04, 0.065),
        ground(xy + way * end[:, None]) + 0.04,
    )
    foot = np.minimum(foot, top + climb(end))
    inner = np.maximum(top, ground(xy + way * start[:, None]) + 0.04)
    inner = np.minimum(inner, top + (foot - top).clip(0) * start / end)
    toe = np.maximum(
        foot - np.where(met, 0, 0.8), np.minimum(outside - 0.065, foot + 0.18)
    )
    return inner, foot, toe, np.minimum(toe, outside) - 0.45


def columns(way, rise, start, end, reach, heights, flags):
    """A section a kerb point, in the units the pages keep."""
    return np.c_[
        way * 10000,
        rise * 1000,
        start * 100,
        end * 100,
        reach * 100,
        np.stack(heights, axis=1) * 100,
        flags,
    ]
