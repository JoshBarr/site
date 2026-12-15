"""Offline scene build checks. Run with .venv-terrain/bin/python -I test/scene/test_scene_assets.py."""
import importlib.util
import unittest
from pathlib import Path

import numpy as np
from affine import Affine
from shapely import box


def script(name):
    path = Path(__file__).resolve().parents[2] / "scripts" / name
    spec = importlib.util.spec_from_file_location(path.stem, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


trees = script("trees/build_trees.py")
shrubs = script("trees/build_shrubs.py")
species = script("trees/build_species.py")
outlines = script("buildings/fetch_outlines.py")


class SceneAssets(unittest.TestCase):
    def test_shrubs_require_greenery_in_town_and_retain_the_best_return(self):
        height = np.zeros((512, 512), dtype=np.float32)
        allowed = np.ones_like(height, dtype=bool)
        green = np.zeros_like(allowed)
        cover = np.full_like(height, shrubs.URBAN, dtype=np.uint8)
        height[:2, :8] = 1.6
        height[1, 1] = 2.35
        green[:2, :2] = True
        allowed[:, 4:6] = False
        cover[:, 4:] = shrubs.FINE
        result = shrubs.observations(height, allowed, cover, green)
        self.assertEqual(result[0, 0], (3 << 6) | 10)
        self.assertEqual(result[0, 1], 0)
        self.assertEqual(result[0, 2], 0)
        self.assertEqual(result[0, 3], (shrubs.FINE << 4) | 5)

    def test_outline_merge(self):
        house = box(0, 0, 20, 12)
        shed = box(21, 0, 26, 6)
        outlines_by_id = [
            (1, [list(house.exterior.coords)]),
            (2, [list(shed.exterior.coords)]),
            (3, [list(box(4, 4, 8, 8).exterior.coords)]),
            (4, [list(box(30, 0, 31, 1).exterior.coords)]),
        ]
        result = outlines.merge([(7, house)], outlines_by_id)
        self.assertEqual(result["confirmed"], [7])
        self.assertEqual(result["extra"], [[-2, list(shed.exterior.coords)[:-1]]])

    def test_terrace_requires_full_roof_coverage(self):
        units = [(n, box(n * 5, 0, n * 5 + 5, 10)) for n in range(1, 4)]
        terrace = [(42, [list(box(5, 0, 20, 10).exterior.coords)])]
        self.assertEqual(outlines.merge(units, terrace), {"extra": [], "confirmed": [1, 2, 3]})
        self.assertEqual(outlines.merge(units[:2], terrace)["confirmed"], [])

    def test_waitangi_planting_defers_to_surveyed_crowns(self):
        empty = (np.array([]),) * 4
        bounds = trees.tile_bounds(33, 32)
        park = trees.add_waitangi(*bounds, *empty)
        self.assertEqual(len(park[0]), 25)
        self.assertEqual(len(trees.add_waitangi(*trees.tile_bounds(34, 32), *empty)[0]), 0)
        surveyed = tuple(np.array([v]) for v in (1749391, 5427440, 6, 2))
        east, north, height, _ = trees.add_waitangi(*bounds, *surveyed)
        self.assertEqual(len(east), 25)
        self.assertEqual(height[0], 6)
        self.assertFalse(np.any((east == 1749390) & (north == 5427440)))

    def test_crown_infill_respects_clearings(self):
        rng = np.random.default_rng(34)
        canopy = rng.uniform(4, 7, size=(50, 50))
        mask = np.zeros_like(canopy)
        mask[:, 19:31] = 1
        row, col, height, radius = trees.crowns(canopy, mask)
        self.assertTrue(np.all((col < 19) | (col >= 31)))
        self.assertTrue(np.all((height >= 3) & (height < 8)))
        self.assertTrue(np.all(radius <= trees.MAX_RADIUS))
        self.assertGreater(len(row), 40)
        self.assertIsNone(trees.crowns(canopy, np.ones_like(mask)))

    def test_crown_cover_preserves_fractional_edges(self):
        discs = np.array([[-0.25, 3, 2.4], [2, 4.1, 3], [8.4, 10, 3.5], [2, -4, 1]])
        y, x = np.ogrid[:8, :9]
        expected = np.logical_or.reduce([
            (y - r)**2 + (x - c)**2 <= radius**2 for r, c, radius in discs
        ])
        np.testing.assert_array_equal(trees.crown_cover(expected.shape, *discs.T), expected)

    def test_forest_edges_still_need_canopy(self):
        canopy = np.zeros((50, 50))
        canopy[20:23, 3:-3] = np.random.default_rng(0).uniform(4, 7, (3, 44))
        empty = np.zeros_like(canopy)
        mapped = np.ones_like(canopy, dtype=bool)
        ordinary = trees.crowns(canopy, empty)
        row, col, _, _ = trees.crowns(canopy, empty, mapped)
        self.assertGreater(len(row), len(ordinary[0]))
        self.assertTrue(np.all(canopy[row.round().astype(int), col.round().astype(int)] > 0))
        self.assertIsNone(trees.crowns(empty, empty, mapped))
        self.assertIsNone(trees.crowns(canopy, mapped, mapped))

    def test_forest_window_preserves_holes_and_clips_edges(self):
        terrain = trees.terrain
        west, _, _, north = terrain.LANDCOVER_BOUNDS
        step = terrain.LANDCOVER_RES / terrain.LANDCOVER_SUPERSAMPLE
        grid = Affine(step, 0, west - step, 0, -step, north + step)
        forest = np.ones((3, 3), dtype=bool)
        forest[1, 1] = False
        window = (slice(0, 5), slice(0, 5))
        np.testing.assert_array_equal(trees.forest_window(forest, grid, window), np.pad(forest, 1))

    def test_garden_photos_follow_pixel_centres_and_survey_priority(self):
        yards = trees.gardens.Gardens.__new__(trees.gardens.Gardens)
        tile = box(0, 0, 4, 4)
        yards.bounds = trees.gardens.STRtree([tile, tile])
        sheets = [
            (np.array([[False, True], [True, False]]), (1, 3, 1, -1)),
            (np.ones((2, 2), dtype=bool), (0, 4, 2, -2)),
        ]
        yards.photo = lambda i: sheets[i]
        expected = np.ones((4, 4), dtype=bool)
        expected[1, 1] = expected[2, 2] = False
        np.testing.assert_array_equal(yards.greenery(tile, 0, 4, 4), expected)

    def test_garden_heights_need_greenery_and_clear_ground(self):
        # Six patches, only one is both raised, green and unoccupied.
        height = np.zeros((36, 36), dtype=np.float32)
        rgb = np.zeros((3, 36, 36), dtype=np.uint8)
        allowed = np.ones_like(height, dtype=bool)
        for x, y in [(5, 5), (17, 5), (29, 5), (5, 25), (17, 25), (29, 25)]:
            patch = np.s_[y-1:y+2, x-1:x+2]
            height[patch] = 2
            rgb[:, patch[0], patch[1]] = np.array([50, 85, 45])[:, None, None]
        height[:10, 12:22] = 0.25  # lawn
        rgb[:, :10, 24:] = 100  # grey
        allowed[20:, :10] = False  # street
        coarse = np.ones((22, 22))
        built = np.zeros_like(coarse)
        built[12:18, 8:14] = 1  # roof
        found = tuple(np.array([v]) for v in (14.75, 16.75, 7, 4))
        samples = (height, trees.gardens.green_pixels(rgb), allowed)
        row, col, h, _ = trees.add_gardens(found, samples, coarse, built, 2, 2, 2)
        np.testing.assert_array_equal(h, [7, 2])
        self.assertEqual((row[1], col[1]), (4.75, 4.75))
        coarse[:] = 0  # tower and wire clearances survive the garden pass
        self.assertIsNone(trees.add_gardens(None, samples, coarse, built, 2, 2, 2))

    def test_tall_crowns_follow_land_cover(self):
        cover = np.array([[species.NATIVE, species.DECIDUOUS, species.NEEDLES]])
        x = np.arange(3)
        kinds, _ = species.decide(
            x, x * 0, np.array([20, 20, 20]), np.array([3, 3, 12]),
            x, x, cover, Affine.identity()
        )
        self.assertEqual(kinds.tolist(), [species.RIMU, species.POPLAR, species.MACROCARPA])
        self.assertEqual(species.kind_of_name("Cupressus macrocarpa"), species.MACROCARPA)


if __name__ == "__main__":
    unittest.main()
