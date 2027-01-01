"""Kerb, paving, lane and post checks. Run with .venv-terrain/bin/python -I test/scene/test_street_edges.py."""
import json
import os
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
os.chdir(ROOT)
sys.path.insert(0, str(ROOT / "scripts/traffic/wellington"))

import highways
import numpy as np
import outline
import parade
import paving
import posts
import sections
import shapely as g
import tracks


def kerbs(seal):
    """The edges of the seal as the packer has them: points, and from a to b."""
    xy, a, b = [], [], []
    for ring in g.get_rings(g.get_parts(g.orient_polygons(g.segmentize(seal, 3)))):
        ring = g.get_coordinates(ring)[:-1]
        ids = np.arange(len(ring)) + sum(map(len, xy))
        xy.append(ring)
        a.extend(ids)
        b.extend(np.roll(ids, -1))
    return np.vstack(xy), np.array(a), np.array(b)


def paved(seal, start=0.24, end=1.78):
    """The bands from the kerbs of a seal to the back of its footpaths."""
    xy, a, b = kerbs(seal)
    normal = sections.outward(xy, a, b)[0]
    n = len(xy)
    way, start, end, reach, kept, _ = paving.lay(
        xy, a, b, normal, np.full(n, start), np.full(n, end), lambda p: g.contains_xy(seal, *p.T)
    )
    paving.flatten(xy, a[kept], b[kept], way, start, end, reach)
    a, b, back = a[kept], b[kept], xy + way * end[:, None]
    return np.stack([xy[a], xy[b], back[b], back[a]], axis=1)


class Paving(unittest.TestCase):
    """Two streets that meet in a tight corner, and what's laid round them."""

    def check(self, seal):
        quads = paved(seal)
        shapes = g.polygons(quads)
        # One that folds over itself crosses its own sides.
        self.assertTrue(g.is_valid(shapes[g.area(shapes) > 0.01]).all())
        both = g.intersection(g.union_all(g.make_valid(shapes)), seal)
        self.assertLess(both.area, 0.05 * len(quads) ** 0.5)
        return shapes

    def test_a_sharp_corner_doesnt_fold(self):
        a = g.LineString([(0, 0), (60, 0)]).buffer(4, cap_style="flat")
        b = g.LineString([(0, 0), (55, 25)]).buffer(4, cap_style="flat")
        shapes = self.check(a | b | g.Point(0, 0).buffer(4))
        self.assertGreater(sum(g.area(shapes)), 60)

    def test_two_kerbs_nearer_than_their_footpaths_share_the_room(self):
        a = g.box(0, 0, 60, 6)
        b = g.box(0, 8, 60, 14)
        shapes = self.check(a | b | g.box(-6, 0, 0, 14))
        between = g.union_all(shapes) & g.box(5, 6, 55, 8)
        # It meets in the middle, and each stays on its own side of it.
        self.assertLessEqual(sum(g.area(shapes & g.box(5, 6, 55, 8))), between.area + 1)

    def test_no_ditch_is_left_between_two_footpaths(self):
        seal = g.box(0, 0, 60, 6) | g.box(0, 8, 60, 14) | g.box(-6, 0, 0, 14)
        xy, a, b = kerbs(seal)
        n = len(xy)
        way, start, end, reach, _, met = paving.lay(
            xy, a, b, sections.outward(xy, a, b)[0], np.full(n, 0.24), np.full(n, 1.78),
            lambda p: g.contains_xy(seal, *p.T),
        )
        between = (abs(xy[:, 1] - 7) < 1.1) & (xy[:, 0] > 5) & (xy[:, 0] < 55)
        self.assertTrue(met[between].all())
        self.assertFalse(met[(xy[:, 1] == 0) & (xy[:, 0] > 5)].any())
        # The ground's cut down under the seal, and a little way past it.
        low = lambda p: np.full(len(p), -0.5)
        _, foot, toe, _ = sections.levels(xy, np.zeros(n), way, start, end, reach, low, met)
        self.assertLess(abs(toe - foot)[between].max(), 0.01)
        self.assertGreater((foot - toe)[~met].min(), 0.4)

    def test_a_slit_between_two_footpaths_closes(self):
        seal = g.box(0, 0, 60, 6) | g.box(0, 10, 60, 16) | g.box(-6, 0, 0, 16)
        xy, a, b = kerbs(seal)
        n, down = len(xy), np.zeros(len(xy), bool)
        way = sections.outward(xy, a, b)[0]
        facing = (abs(xy[:, 1] - 8) < 2.1) & (xy[:, 0] > 5) & (xy[:, 0] < 55)
        for reach, closes in ((1.6, True), (1.2, False)):
            end, reach, met = np.full(n, 1.0), np.full(n, reach), down.copy()
            before = reach.copy()
            paving.close(xy, a, b, way, end, reach, met, down)
            self.assertEqual(met[facing].all(), closes)
            self.assertEqual(met[facing].any(), closes)
            self.assertAlmostEqual(reach[facing].max(), 2.04 if closes else 1.2)
            self.assertTrue((reach[~met] == before[~met]).all())


class Outline(unittest.TestCase):
    def test_a_spike_of_land_is_rounded_and_a_square_corner_kept(self):
        spike = g.Polygon([(20, 0), (22, 0), (21, 12)])
        seal = g.multipolygons([g.orient_polygons(g.box(0, 0, 40, 30) - spike)])
        done = outline.blunt(seal)
        self.assertFalse([p for p in outline.points(done) if p[1]])
        self.assertAlmostEqual(done.area, 40 * 30, delta=30)
        self.assertLess(g.Point(0, 30).distance(done), 0.01)

    def test_a_footpaths_square_corner_is_rounded_but_not_an_islands(self):
        cross = g.union_all([g.box(-40, -5, 40, 5), g.box(-5, -40, 5, 40)])
        seal = g.multipolygons([g.orient_polygons(cross - g.box(-1, -1, 1, 1))])
        done = outline.corners(seal)
        # A corner of 1.2 m radius takes off 0.31 m2, and one of chords a little more.
        self.assertAlmostEqual(done.area - seal.area, 4 * 0.35, delta=0.25)
        self.assertAlmostEqual(g.Polygon(done.geoms[0].interiors[0]).area, 4)


class Posts(unittest.TestCase):
    """A street 12 m wide, east and west, with a give-way line for its south lane."""

    def control(self, x=0, y=-3.0, width=6.0):
        # Heading east, the driver's left is north.
        return [x * 10, -y * 10, 0, round(np.pi / 2 * 1e4), width, posts.GIVE_WAY, 0]

    def test_a_post_by_the_kerb_stays_and_one_on_the_seal_goes_to_it(self):
        street = g.box(-40, -6, 40, 6)
        left = posts.line(self.control())[2][1]
        control = self.control(y=left[1])
        posts.stand(control, g.box(-40, -6, 40, control[1] / -10 + 3))
        self.assertEqual(len(control), 7)
        posts.stand(control, street | g.box(-40, 0, 40, 9))
        self.assertGreater(len(control), 7)
        point, axis, _, ahead = posts.line(control)
        post = point - axis * control[7] + ahead * control[8]
        self.assertFalse((street | g.box(-40, 0, 40, 9)).contains(g.Point(post)))

    def test_no_post_where_theres_no_kerb_near(self):
        control = self.control()
        posts.stand(control, g.box(-60, -60, 60, 60))
        self.assertEqual(control[7], 0)

    def test_the_lesser_of_two_crossing_lines_goes(self):
        main, minor = self.control(), self.control(x=0.5)
        main[5] = posts.SIGNAL
        self.assertEqual(posts.crowded([minor, main]), {0})


class Tracks(unittest.TestCase):
    """A street along the x axis whose kerb steps out into the lane."""

    def track(self, y, way=1, phase=0.5):
        x = np.arange(-60, 61, 5)[::way]
        rows = np.c_[x * 10, np.full(len(x), -y * 10), 0 * x, np.arange(len(x)) * 500, 0 * x]
        points = rows.astype(int).ravel().tolist()
        return {"phase": phase, "period": points[-2], "points": points}

    def settle(self, seal, *found):
        squares = {"0_0": {"tracks": list(found), "roads": []}}
        tracks.drivable, kept = lambda _, paved: paved, tracks.drivable
        try:
            tracks.settle(squares, seal, lambda p: np.zeros(len(p)))
        finally:
            tracks.drivable = kept
        return [g.LineString(np.array(t["points"]).reshape(-1, 5)[:, :2] * [0.1, -0.1]) for t in found]

    def test_a_car_moves_over_for_a_kerb_that_steps_out_and_back_again(self):
        seal = g.box(-70, -5, 70, 5) - g.box(0, 2, 10, 6)
        track = self.track(2)
        (line,) = self.settle(seal, track)
        self.assertFalse(line.buffer(0.85, cap_style="flat").intersects(g.box(0, 2, 10, 6)))
        self.assertEqual(track["points"][:2], [-600, -20])
        self.assertEqual(track["points"][-2], 24 * 500)
        # No sharper than a driver would turn.
        steps = np.diff(g.get_coordinates(line), axis=0)
        self.assertLess(abs(steps[:, 1] / steps[:, 0]).max(), 0.35)

    def test_a_stray_line_in_the_outline_hides_no_kerbs(self):
        # Thinner than the grid it's joined on, so it comes out as a line.
        seal = g.multipolygons([g.box(-70, -5, 70, 5), g.box(75, 0, 80, 0.004)])
        # A mapped street that's still drawn, further on.
        rows = [900, 0, 0, 40, 0, 0, 0, 0, 0, 1200, 0, 0, 40, 0, 0, 0, 0, 0]
        whole = tracks.drivable({"0_0": {"roads": [{"rows": rows}]}}, seal)
        self.assertEqual(whole.geom_type, "MultiPolygon")
        self.assertEqual(len(whole.geoms), 2)

    def test_a_car_well_clear_of_the_kerb_keeps_its_track(self):
        track = self.track(2)
        before = list(track["points"])
        self.settle(g.box(-70, -5, 70, 5), track)
        self.assertEqual(track["points"], before)

    def test_the_one_coming_the_other_way_makes_room(self):
        seal = g.box(-70, -4, 70, 5) - g.box(-10, 1, 20, 6)
        ours, theirs = self.settle(seal, self.track(1.5), self.track(-1.5, -1, 0.7))
        across = [line.interpolate(0.5, normalized=True).y for line in (ours, theirs)]
        self.assertLess(across[0], 0.2)
        self.assertGreater(across[0] - across[1], 1.8)


class Parade(unittest.TestCase):
    """Oriental Parade, by how far along it and how far to the left."""

    def test_a_place_goes_to_the_map_and_back(self):
        s, v = np.array([200.0, 700, 1300, 1850]), np.array([-4.0, 0, 6, 8])
        there, left, _ = parade.line().of(parade.line().at(s, v))
        np.testing.assert_allclose(there, s, atol=0.6)
        np.testing.assert_allclose(left, v, atol=0.1)

    def test_the_sea_is_to_the_left(self):
        # North of the road, all along Oriental Bay.
        road, sea = parade.line().at([500, 900, 1200], 0), parade.line().at([500, 900, 1200], 10)
        self.assertTrue((sea[:, 1] > road[:, 1]).all())

    def test_a_line_of_paint_keeps_its_width_round_a_bend(self):
        quads = parade.along([(1100, 3), (1500, 3)], 0.12)
        wide = np.linalg.norm(quads[:, 0] - quads[:, 1], axis=1)
        np.testing.assert_allclose(wide, 0.12, atol=0.01)
        np.testing.assert_allclose(quads[1:, 0], quads[:-1, 2], atol=1e-6)

    def test_dashes_leave_their_gaps(self):
        found = list(parade.dashes([(100, 0), (130, 0)], 0.1, 3, 7))
        self.assertEqual(len(found), 3)
        self.assertAlmostEqual(np.linalg.norm(found[0][0, 0] - found[0][-1, 2]), 3, 1)

    def test_a_car_keeps_to_the_lane_on_its_own_left(self):
        p = parade.line().at([700, 700], 0)
        way = np.diff(parade.line().at([699, 701], 0), axis=0)[0]
        way /= np.linalg.norm(way)
        left = np.array([-way[1], way[0]])
        to, here = parade.sides(p, np.array([left, -left]))
        self.assertTrue(here.all())
        self.assertTrue((to > 0.5).all(), to)

    def test_point_jerninghams_inner_wall_is_at_the_cycle_paths_edge(self):
        with open("scripts/cities/wellington/waterfront/jerningham.json") as file:
            edge = np.array(json.load(file)["edge"])[:, :2]
        s, v, _ = parade.line().of(edge + parade.WATERFRONT - parade.ORIGIN)
        np.testing.assert_allclose(v, parade.table("walk", s), atol=0.1)
        np.testing.assert_allclose(s[[0, -1]], parade.WALLED, atol=0.6)

    def test_panels_that_meet_are_lifted_together(self):
        flat = lambda s: [[s, 0, 1], [s, 2, 1], [s + 3, 0, 1], [s + 3, 2, 1]]
        face = [[0, 2, 1], [0, 2, 2], [3, 2, 1], [3, 2, 2]]
        quads = np.array([flat(0), flat(3), flat(6), face], float)
        level = np.array([True, True, True, False])
        up = parade.eased(quads, level, np.array([0.0, 0.09, 0.0]))
        np.testing.assert_allclose(up[:3], [[0, 0, 0.09, 0.09], [0.09] * 4, [0.09, 0.09, 0, 0]])
        # The face goes up where it's under them, and not at its top.
        np.testing.assert_allclose(up[3], [0, 0, 0.09, 0])

    def test_nothing_grows_on_the_cycle_path_but_the_bay_keeps_its_trees(self):
        self.assertEqual(parade.planted(parade.line().at([1500, 700], 6.5)).tolist(), [True, False])


class Highways(unittest.TestCase):
    def test_a_length_widens_the_same_on_both_sides(self):
        corners = np.array([[[0, 0, 5], [0, -8, 5], [30, 0, 5], [30, -8, 5]]], float)
        self.assertAlmostEqual(highways.quads(corners)[0].area, 240)
        self.assertAlmostEqual(highways.quads(corners, 1)[0].area, 300)


if __name__ == "__main__":
    unittest.main()
