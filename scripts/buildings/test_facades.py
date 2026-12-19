"""Run with the façade environment's Python from the project root."""
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

from classify_facades import CLASSES, cross_validate
from facade_roofs import family, roof_features
from facade_sheets import HEIGHT, WIDTH, meshes, paint
from facade_sources import sample
from find_openings import detect, walls
from tower_patterns import rhythm, PPM as TOWER_PPM


class Facades(unittest.TestCase):
    def test_bay_before_villa_and_unmapped_styles(self):
        self.assertEqual(family({"Arch_style": "Edwardian Bay Villa"}), "bay")
        self.assertEqual(family({"Arch_style": "Post 1930"}), "later")
        self.assertIsNone(family({"Arch_style": "Inter-war Neo-Georgian"}))

    def test_sampling_is_nested_and_independent_of_page_order(self):
        nodes = [{"index": i} for i in range(20)]
        self.assertEqual(sample("Newtown", nodes, 4), sample("Newtown", nodes[::-1], 10)[:4])

    def test_roof_features_do_not_depend_on_map_position(self):
        roof = np.array([[[0, 0, 0], [10, 0, 1], [10, 8, 2]],
                         [[0, 0, 0], [10, 8, 2], [0, 8, 1]]], dtype=float)
        moved = roof @ np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1]]) + [10, 20, 30]
        np.testing.assert_allclose(roof_features(roof, 7), roof_features(moved, 7), atol=1e-8)

    def test_multi_house_atlas(self):
        features = np.array([[0]] * 3 + [[1]] * 3)
        regions = np.array([[0, 0, 30000, 65535]] * 3 + [[30000, 0, 65535, 65535]] * 3)
        mesh = SimpleNamespace(
            points=np.zeros((6, 3)), tex_coord=np.ones((6, 2)),
            faces=np.arange(6).reshape(2, 3),
            attributes=[dict(num_components=a.shape[1], data=a, attribute_type=4)
                        for a in [features, regions]],
        )
        with patch("facade_sheets.DracoPy.decode", return_value=mesh):
            a, b = meshes({"obb": {"center": [19457035, -5058458, 40]}}, b"")
            self.assertEqual((a[0], b[0]), (0, 1))
            np.testing.assert_allclose(a[2][:, :, 0], 30000 / 65535)
            np.testing.assert_allclose(b[2], 1)

    def test_front_wall_wins_in_either_order(self):
        texture = np.array([[[1], [2]]])
        for order in ((1, 0), (0, 1)):
            pixels = np.zeros((HEIGHT, WIDTH, 1))
            depth = np.full((HEIGHT, WIDTH), -np.inf)
            for z in order:
                tri = np.array([[0, 0, z], [0, 4, z], [4, 0, z]])
                paint(pixels, depth, tri, np.full((3, 2), z), texture)
            self.assertEqual(pixels[0, 0, 0], 2)
            self.assertEqual(pixels[4, 4, 0], 0)

    def test_wall_projection_preserves_scale_and_direction(self):
        vertices = np.array([[10., 20., 3.], [14., 20., 3.],
                             [14., 20., 6.], [10., 20., 6.]])
        xyz = vertices[[[0, 1, 2], [0, 2, 3]]]
        photo = np.full((1, 1, 4), 255, dtype=np.uint8)
        ((pixels, origin, right, top),) = walls(xyz, np.zeros((2, 3, 2)), photo)
        self.assertEqual(pixels.shape, (36, 48, 4))
        np.testing.assert_allclose(origin, [10, 20])
        np.testing.assert_allclose(right, [1, 0])
        self.assertEqual(top, 6)

    def test_detect_requires_frame_contrast_and_low_doors(self):
        pixels = np.full((48, 96, 4), 255, dtype=np.uint8)
        scores = np.zeros((3, 48, 96))
        scores[0] = 1
        for kind, x, y, h in [(1, 5, 4, 15), (2, 26, 20, 24), (2, 48, 2, 24), (1, 69, 8, 15)]:
            region = np.s_[y:y+h, x:x+10]
            scores[0][region] = 0
            scores[kind][region] = 1
            if x < 69:
                pixels[region][:, :, :3] = 50
        self.assertEqual(list(detect(pixels, scores)),
                         [["window", 5, 4, 10, 15], ["door", 26, 20, 10, 24]])

    def test_tower_spacing_and_phase_through_shadows(self):
        y, x = np.indices((72, 288))
        valid = (x > 25) | (y < 56)
        pixels = (144 - 75*np.cos(2*np.pi*((x+.5)/18-.35))) * (1-.4*(x > 120))
        pitch, phase, score = rhythm(pixels, valid, 1.05, 4.25)
        self.assertAlmostEqual(pitch, 18/TOWER_PPM, delta=.04)
        self.assertAlmostEqual(phase, .15, delta=.04)
        self.assertGreater(score, .7)
        self.assertIsNone(rhythm(np.full_like(pixels, 88), valid, 1, 4))

    def test_whole_areas_held_out(self):
        class Probe:
            def fit(self, x, y):
                self.classes_ = np.unique(y)
                self.training = set(x)

            def predict_proba(self, x):
                if self.training.intersection(x):
                    raise AssertionError("training and validation areas overlap")
                return np.full((len(x), len(CLASSES)), 0.25)

        groups = np.repeat(["A", "B", "C"], len(CLASSES))
        scores = cross_validate(Probe(), groups, np.tile(CLASSES, 3), groups)
        np.testing.assert_allclose(scores, 0.25)


if __name__ == "__main__":
    unittest.main()
