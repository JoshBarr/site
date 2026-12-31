"""Street build checks. Run with .venv-terrain/bin/python -I test/scene/test_street_build.py."""
import os
import sys
import unittest
import unittest.mock
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
os.chdir(ROOT)
sys.path.insert(0, str(ROOT / "scripts/traffic/wellington"))

import bridges
import fronts
import joints
import lidar
import model
import numpy as np
import shapely as g
from scipy.sparse import coo_matrix


class GroundByStreets(unittest.TestCase):
    """A street on the left, its footpath 3 m wide, and what's beyond it."""

    def square(self, ground, roof=None, foot=0.0):
        street = np.full((40, 40), np.nan)
        street[:, :8] = 0
        paved = np.zeros((40, 40), bool)
        paved[:, 5:8] = True
        height = np.zeros((40, 40)) + ground
        height[:, :8] = 0
        over = np.full((2, 40, 40), np.nan)
        if roof is not None:
            over[0, :, roof:] = 12
            over[1, :, roof:] = foot
        return street, paved, over[0], over[1], height

    def test_a_heap_against_a_shopfront_goes_down_to_the_street(self):
        cap = fronts.held(*self.square(5, roof=8))
        self.assertLess(cap[20, 10], 0.3)
        # And up again further in, under the roof.
        self.assertGreater(cap[20, 20], cap[20, 14] + 3)

    def test_a_heap_on_the_footpath_stays_under_it(self):
        street, paved, roof, foot, height = self.square(0, roof=8)
        self.assertAlmostEqual(fronts.held(street, paved, roof, foot, height)[20, 6], -fronts.UNDER)

    def test_a_house_up_a_bank_keeps_it(self):
        self.assertTrue(np.isinf(fronts.held(*self.square(3, roof=14, foot=3))[20, 8:]).all())

    def test_an_open_bank_is_left_and_level_ground_isnt_raised(self):
        self.assertTrue(np.isinf(fronts.held(*self.square(3))[20, 8:]).all())
        self.assertGreater(fronts.held(*self.square(0))[20, 10], 0)

    def test_only_tall_buildings_hide_the_lie_of_the_land(self):
        flat = np.zeros((80, 80))
        self.assertEqual(fronts.tall(np.full((80, 80), 2.0), flat).max(), 0)
        self.assertEqual(fronts.tall(np.full((80, 80), 20.0), flat).min(), 1)
        self.assertEqual(fronts.tall(np.full((80, 80), np.nan), flat).max(), 0)


class DeckEnds(unittest.TestCase):
    """A deck 8 m wide that ends at x = 0, with the street east of it."""

    centre, half, out = np.zeros(2), np.array([0.0, -4.0]), np.array([1.0, 0.0])

    def test_the_seal_is_brought_to_a_slanting_end(self):
        seal = g.Polygon([(2, -4), (30, -4), (30, 4), (-2, 4)])
        more = joints.ahead(seal, self.centre, self.half, self.out)
        less = list(joints.under(seal, self.centre, self.half, self.out))
        (whole,) = bridges.trimmed(seal, less, [more])
        edge = whole.intersection(g.box(-9, -9, 0.01, 9))
        self.assertAlmostEqual(whole.bounds[0], 0, 1)
        self.assertAlmostEqual(edge.bounds[3] - edge.bounds[1], 8, 1)

    def test_the_road_below_isnt_cut(self):
        seal = g.union_all([g.box(0.5, -4, 30, 4), g.box(-13, -40, -5, 40)])
        self.assertEqual(list(joints.under(seal, self.centre, self.half, self.out)), [])

    def test_the_seal_comes_to_the_decks_height_and_eases_off(self):
        across = np.array([-4, 0, 4])
        x = np.arange(0, 41, 2)
        xyz = np.array([(i, j, 0) for i in x for j in across], float)
        n = len(xyz)
        i = np.arange(n - 3)
        graph = coo_matrix((np.full(n - 3, 2.0), (i, i + 3)), shape=(n, n)).tocsr()
        joints.pin(xyz, graph, [(1, self.centre, self.half, self.out, np.array([0.4, 0.3, 0.2]))])
        np.testing.assert_allclose(xyz[:3, 2], [0.2, 0.3, 0.4])
        self.assertTrue(0 < xyz[7, 2] < 0.3)
        np.testing.assert_allclose(xyz[x.searchsorted(20) * 3 :, 2], 0)


class CutEdges(unittest.TestCase):
    """
    A road 10 m up along x, 8 m wide, with a bank taken out of the lidar along
    its south side, and a lane 6 m below that goes under its bridge.
    """

    def heights(self):
        heights = model.Heights.__new__(model.Heights)
        heights.seal = g.union_all([g.box(-40, -4, 40, 4), g.box(-3, -40, 3, 40)])
        g.prepare(heights.seal)
        # The deck's over the lane, from one side of the road to the other.
        deck = lambda xy: (abs(xy[:, 0]) < 8) & (abs(xy[:, 1]) < 7)
        cut = lambda xy: xy[:, 1] < -2
        lane = lambda xy: abs(xy[:, 0]) < 8
        heights.ground = lambda xy: np.where(lane(xy) | cut(xy), 4.0, 10.0) * model.SCALE
        surface = lambda xy: np.where(lane(xy) & ~deck(xy), 4.0, 10.0)
        return heights, surface

    def falls(self, xy):
        heights, surface = self.heights()
        xy = np.array(xy, float)
        with unittest.mock.patch.object(lidar, "surface", surface):
            return heights.falls(xy, np.full(len(xy), 10.0), np.full(len(xy), -6.0)).tolist()

    def test_a_roads_edge_stays_up_where_the_lidar_has_cut_the_bank_away(self):
        self.assertEqual(self.falls([[25, -3.5], [-30, -3.5]]), [True, True])

    def test_a_deck_doesnt_lift_the_lane_that_goes_under_it(self):
        self.assertEqual(self.falls([[0, 6], [2, -6], [-2, 5.5]]), [False] * 3)


class Beams(unittest.TestCase):
    """A bridge mapped 20 m long, of a deck that goes on, over falling ground."""

    class Decks:
        def across(self, p, side, z):
            return (4, 4) if -30 < p[0] < 50 else None

    def test_they_run_on_into_the_bank(self):
        chain = np.array([[x, 0, 0, 1, 10.0] for x in (0, 10, 20)])
        ground = lambda xy: np.where((xy[:, 0] < -3) | (xy[:, 0] > 27), 10.0, 0)
        along = np.sort(bridges.carried(chain, self.Decks(), ground)[:, 0])
        self.assertLess(along[0], -3)
        self.assertGreater(along[-1], 27)
        self.assertLessEqual(along[-1], 20 + bridges.ONWARD)
        # A bridge that's drawn to its end already has them there.
        on_bank = lambda xy: np.full(len(xy), 10.0)
        self.assertEqual(len(bridges.carried(chain, self.Decks(), on_bank)), 3)


if __name__ == "__main__":
    unittest.main()
