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
species = script("trees/build_species.py")
outlines = script("buildings/fetch_outlines.py")


class SceneAssets(unittest.TestCase):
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
