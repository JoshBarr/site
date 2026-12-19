"""Regression checks against the cached pilot extracts. No server required."""

import unittest

import numpy as np
import shapely as g

from bake import Ground, Mesh, ORIGIN, SCALE, SITES, TILES, footprint, grade, read
from bridge import fit_bridge
from network import JunctionGrade, observations


class StreetStudy(unittest.TestCase):
    def test_grade(self):
        for site, count in [("owen", 3), ("ludlam", 4)]:
            with self.subTest(site=site):
                data = read(f"roads/streets/{TILES[site]}.json")
                origin = SITES[site]
                seal, portals, routes, height, centre = footprint(
                    site, data, origin - ORIGIN, Ground(origin)
                )
                self.assertEqual(len(portals.geoms), count)
                self.assertTrue(seal.contains(g.Point(centre)))
                # Match both ends and crown of each native cross-section.
                checked = 0
                for pts, half, levels in routes:
                    for i in [0, -1]:
                        if portals.distance(g.Point(pts[i])) < 0.001:
                            edge = pts[i] + np.arange(-1, 2)[:, None] * half[i]
                            np.testing.assert_allclose(height(edge), levels[i], atol=1e-6)
                            checked += 1
                self.assertEqual(checked, count)

                def prior(xy):
                    return grade(routes, xy) / SCALE

                # Block validation within the resampled survey. Exclude each
                # 10 m square in turn, plus a halo around its test samples.
                xyz = observations(site, seal, prior)
                xy, z = xyz[:, :2], xyz[:, 2]
                blocks = np.floor(xy / 10)
                predicted = np.zeros(len(xy))
                for cell in np.unique(blocks, axis=0):
                    test = (blocks == cell).all(axis=1)
                    d = np.linalg.norm(xy[:, None] - xy[test], axis=2)
                    train = xyz[d.min(axis=1) > 2]
                    model = JunctionGrade(train, centre, portals, prior)
                    predicted[test] = model(xy[test])
                before = np.median(abs(prior(xy) - z))
                after = np.percentile(abs(predicted - z), [50, 90])
                print(site, "withheld blocks p50/p90 m", np.round(after, 3))
                self.assertLess(after[0], before / 2)
                self.assertLess(after[1], 0.35)

    def test_bridge(self):
        site = "easdale"
        data = read(f"roads/streets/{TILES[site]}.json")
        original = {r["id"]: r["rows"] for r in data["roads"]}
        origin = SITES[site]
        mesh = Mesh(origin - ORIGIN)
        fit_bridge(site, "Bolton St", data, mesh, SCALE, Ground(origin))
        changed = [r for r in data["roads"] if original[r["id"]] != r["rows"]]
        self.assertEqual(len(changed), 2)
        (deck,) = [r for r in changed if r.get("pilotWalks")]
        (link,) = [r for r in changed if not r.get("deck")]
        self.assertEqual(deck["rows"][-9:-2], link["rows"][:7])
        self.assertEqual(deck["rows"][:9], original[deck["id"]][:9])
        self.assertEqual(link["rows"][-9:], original[link["id"]][-9:])
        self.assertFalse(mesh.asphalt)  # Native deck owns all wheel contacts.
        self.assertGreater(len(mesh.near), len(mesh.far))
        self.assertGreater(len(mesh.far), 0)


if __name__ == "__main__":
    unittest.main()
